// "La barre de Yoff": the Dakar challenge.
// A painted Lebu pirogue races back to the beach of Yoff on three lanes, seen from behind.
// Swipe (or use the arrows) to change lane around the rocks, the nets and the pirogues heading out,
// catch the golden fish, and on the surf bar swipe up to jump over the waves that cross every lane.
import * as THREE from "three";
import { toon, noOutline, setPaint } from "./toon.js";
import { mergeByMaterial } from "./figures.js";
import { getEngine, sting, kora } from "./audio.js";
import { createDakarScore } from "./score.js";

// Along the run: s = 0 out at sea, s = LANE at the beach. Across it: x, positive to the right on screen.
const LANE = 260;
const GAP = 2.4;
const BAR0 = 150;
const BAR1 = 232;
const SEA_Y = -0.55;
const JUMP = 0.8;
const JUMP_H = 1.8;
const WAVE_SPEED = 2;
const OUT_SPEED = 3;
// Waves and outgoing pirogues only start moving once the boat is this close, so the run plays the same every time
const WAKE = 26;
const smooth = (t) => t * t * (3 - 2 * t);

// [s, lane, kind, lane of the fish riding a wave's crest]
const TRACK = [
	[28, 0, "rock"], [36, -1, "fish"], [36, 1, "fish"], [44, 1, "rock"], [44, -1, "rock"], [52, 0, "fish"],
	[60, -1, "net"], [68, 1, "boat"], [74, 0, "rock"], [80, -1, "fish"], [84, 1, "net"], [92, 0, "boat"],
	[92, -1, "fish"], [100, -1, "rock"], [100, 1, "rock"], [108, 0, "fish"], [116, 1, "boat"], [122, -1, "net"],
	[122, 0, "fish"], [130, 0, "rock"], [130, 1, "rock"], [138, -1, "fish"],
	// The bar: waves across the whole sea, rolling slowly toward the beach
	[158, 0, "wave", 0], [178, 0, "wave", 1], [190, 1, "rock"], [196, 0, "wave", -1], [208, -1, "rock"],
	[212, 0, "wave", 1], [226, 0, "wave", 0], [238, 0, "fish"], [244, -1, "fish"], [250, 1, "fish"],
];
const FISH_TOTAL = TRACK.filter((t) => t[2] === "fish" || t[2] === "wave").length;
// The fisherman only takes the pirogue back with at least this many fish aboard
const FISH_NEEDED = 8;
// How long the missing fish are told before the run starts again out at sea
const RETRY = 3;

// The hull's painted side: white base, a blue band of waves, a zigzag in the flag colours, a red rim,
// a crescent with a star and a few stars, as on the pirogues of Yoff and Soumbédioune
function hullTexture() {
	const c = document.createElement("canvas");
	c.width = 1024;
	c.height = 160;
	const g = c.getContext("2d");
	const W = c.width;
	const H = c.height;
	g.fillStyle = "#f6f1e4";
	g.fillRect(0, 0, W, H);
	g.fillStyle = "#c8322a";
	g.fillRect(0, 0, W, 16);
	g.fillStyle = "#e9b730";
	g.fillRect(0, 16, W, 8);
	// Zigzag band
	const zz = (y, color, amp) => {
		g.strokeStyle = color;
		g.lineWidth = 9;
		g.beginPath();
		for (let x = 0; x <= W; x += 24) g.lineTo(x, y + ((x / 24) % 2 ? amp : -amp));
		g.stroke();
	};
	zz(52, "#2f8f3e", 11);
	zz(70, "#e9b730", 11);
	zz(88, "#c8322a", 11);
	// Blue band of curling waves along the waterline
	g.fillStyle = "#2457a8";
	g.fillRect(0, 108, W, H - 108);
	g.fillStyle = "#f6f1e4";
	for (let x = 0; x < W; x += 40) {
		g.beginPath();
		g.arc(x + 20, 118, 12, Math.PI, 0);
		g.fill();
	}
	g.fillStyle = "#2457a8";
	for (let x = 0; x < W; x += 40) {
		g.beginPath();
		g.arc(x + 26, 120, 7, Math.PI, 0);
		g.fill();
	}
	const star = (x, y, r, color) => {
		g.fillStyle = color;
		g.beginPath();
		for (let i = 0; i < 10; i++) {
			const a = -Math.PI / 2 + (i * Math.PI) / 5;
			const rr = i % 2 ? r * 0.45 : r;
			g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
		}
		g.fill();
	};
	// Crescent and star near the bow, stars further back
	for (const cx of [300, 760]) {
		g.fillStyle = "#2f8f3e";
		g.beginPath();
		g.arc(cx, 72, 30, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = "#f6f1e4";
		g.beginPath();
		g.arc(cx + 12, 66, 26, 0, Math.PI * 2);
		g.fill();
		star(cx + 32, 70, 15, "#2f8f3e");
	}
	for (const x of [150, 520, 900]) star(x, 70, 17, "#c8322a");
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 4;
	return t;
}

// A long narrow hull from a box: pointed at both ends, a V bottom, the bow raised high
function hullGeometry(L, H, W) {
	const geo = new THREE.BoxGeometry(L, H, W, 32, 2, 2);
	const p = geo.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i);
		let y = p.getY(i);
		let z = p.getZ(i);
		const u = x / (L / 2);
		const taper = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.4), 0.55);
		const bottom = y < 0;
		z *= taper * (bottom ? 0.8 : 1);
		y += (u > 0 ? 0.95 : 0.5) * Math.abs(u) ** 3 + (bottom ? 0.2 * Math.abs(u) : 0);
		p.setXYZ(i, x, y, z);
	}
	geo.computeVertexNormals();
	return geo;
}

function buildPirogue() {
	const L = 5.6;
	const H = 1.0;
	const W = 1.15;
	const g = new THREE.Group();
	const paint = toon("#ffffff", { map: hullTexture() });
	const inside = toon("#9a6a3c");
	const keel = toon("#7a2a22");
	// BoxGeometry faces: +x, -x, top, bottom, +z, -z
	const hull = new THREE.Mesh(hullGeometry(L, H, W), [keel, keel, inside, keel, paint, paint]);
	hull.castShadow = true;
	g.add(hull);
	const wood = toon("#8a5a2e");
	for (const x of [-1.4, 0.2, 1.5]) {
		const seat = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, W * 0.85), wood);
		seat.position.set(x, H / 2 - 0.12, 0);
		g.add(seat);
	}
	// The pointed beak of the bow and its little flag
	const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.9, 6), toon("#c8322a"));
	beak.rotation.z = -Math.PI / 2 - 0.5;
	beak.position.set(L / 2 + 0.2, H / 2 + 1.05, 0);
	g.add(beak);
	const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), toon("#3b2a1e"));
	pole.position.set(L / 2 - 0.45, H / 2 + 1.0, 0);
	g.add(pole);
	const flagCanvas = document.createElement("canvas");
	flagCanvas.width = 96;
	flagCanvas.height = 64;
	const fg = flagCanvas.getContext("2d");
	[["#2f8f3e", 0], ["#e9b730", 32], ["#c8322a", 64]].forEach(([c, x]) => {
		fg.fillStyle = c;
		fg.fillRect(x, 0, 32, 64);
	});
	const flagTex = new THREE.CanvasTexture(flagCanvas);
	flagTex.colorSpace = THREE.SRGBColorSpace;
	const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.4), noOutline(new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide })));
	flag.position.set(L / 2 - 0.75, H / 2 + 1.45, 0);
	g.add(flag);
	// The outboard motor at the stern
	const motor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.35), toon("#262626"));
	motor.position.set(-L / 2 + 0.05, H / 2 + 0.55, 0);
	g.add(motor);
	const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), toon("#3a3a3a"));
	shaft.position.set(-L / 2 - 0.05, H / 2, 0);
	g.add(shaft);
	g.userData = { flag, seat: new THREE.Vector3(-0.5, H / 2 - 0.2, 0) };
	return g;
}

function streakTexture(color, lines, alpha) {
	const c = document.createElement("canvas");
	c.width = c.height = 256;
	const g = c.getContext("2d");
	if (color) {
		g.fillStyle = color;
		g.fillRect(0, 0, 256, 256);
	}
	g.strokeStyle = `rgba(255,255,255,${alpha})`;
	g.lineCap = "round";
	let seed = 7;
	const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
	for (let i = 0; i < lines; i++) {
		g.lineWidth = 3 + rnd() * 5;
		const x = rnd() * 256;
		const y = rnd() * 256;
		g.beginPath();
		g.moveTo(x, y);
		g.quadraticCurveTo(x + 6, y + 18, x, y + 30 + rnd() * 30);
		g.stroke();
	}
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return t;
}

function fishSprite() {
	const c = document.createElement("canvas");
	c.width = 128;
	c.height = 64;
	const g = c.getContext("2d");
	g.shadowColor = "#ffd23a";
	g.shadowBlur = 14;
	g.fillStyle = "#ffcf3a";
	g.strokeStyle = "#5a3a00";
	g.lineWidth = 4;
	g.beginPath();
	g.ellipse(58, 32, 36, 16, 0, 0, Math.PI * 2);
	g.moveTo(92, 32);
	g.lineTo(118, 14);
	g.lineTo(118, 50);
	g.closePath();
	g.fill();
	g.stroke();
	g.fillStyle = "#1d1712";
	g.beginPath();
	g.arc(40, 28, 4, 0, Math.PI * 2);
	g.fill();
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

// Dashes of foam along the sea between two lanes, like the lines of a road
function dashTexture() {
	const c = document.createElement("canvas");
	c.width = 128;
	c.height = 32;
	const g = c.getContext("2d");
	g.fillStyle = "rgba(255,255,255,0.9)";
	g.beginPath();
	g.roundRect(10, 8, 70, 16, 8);
	g.fill();
	const t = new THREE.CanvasTexture(c);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	return t;
}

function netTexture() {
	const c = document.createElement("canvas");
	c.width = 128;
	c.height = 32;
	const g = c.getContext("2d");
	g.strokeStyle = "rgba(40,30,20,0.85)";
	g.lineWidth = 2;
	for (let x = -32; x < 160; x += 10) {
		g.beginPath();
		g.moveTo(x, 0);
		g.lineTo(x + 32, 32);
		g.moveTo(x + 32, 0);
		g.lineTo(x, 32);
		g.stroke();
	}
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

export function createPirogueChallenge({ alkebu, camera, clouds, onWin, onQuit }) {
	const panel = document.getElementById("pirogue");
	const $ = (sel) => panel.querySelector(sel);

	let mode = "off";
	let region = null;
	let player = null;
	let engine = null;
	let clock = 0;
	let wait = 0;
	let unroll = 0;
	let fish = 0;
	let hits = 0;
	let finale = 0;
	let phase = "";
	// The run's music and the sea around it
	const score = createDakarScore();
	let ashore = false;
	let msgTime = 0;
	let cue = false;
	const boat = { s: 0, x: 0, lane: 0, speed: 0, air: -1, jumpY: 0, safe: 0, shake: 0 };
	const f = new THREE.Vector3(1, 0, 0);
	const right = new THREE.Vector3(0, 0, 1);
	const beach = new THREE.Vector3();
	const origin = new THREE.Vector3();
	const at = (s, x = 0, y = 0) => origin.clone().addScaledVector(f, s).addScaledVector(right, x).setY(y);

	// ---------- Scene pieces ----------

	const sea = new THREE.Group();
	const waterTex = streakTexture("#2f86c9", 26, 0.22);
	waterTex.repeat.set(36, 18);
	const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), noOutline(toon("#ffffff", { map: waterTex })));
	water.rotation.x = -Math.PI / 2;
	water.receiveShadow = true;
	sea.add(water);
	const dashTex = dashTexture();
	dashTex.repeat.set(LANE / 4, 1);
	const dashes = [-0.5, 0.5].map(() => {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), noOutline(new THREE.MeshBasicMaterial({ map: dashTex, transparent: true, opacity: 0.4, depthWrite: false })));
		m.rotation.x = -Math.PI / 2;
		sea.add(m);
		return m;
	});
	const foamTex = streakTexture(null, 60, 0.75);
	foamTex.repeat.set(8, 2);
	const foam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), noOutline(new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.6, depthWrite: false })));
	foam.rotation.x = -Math.PI / 2;
	sea.add(foam);
	const sand = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 11), toon("#e9cf8f"));
	sand.receiveShadow = true;
	sea.add(sand);

	// ---------- What comes toward the boat ----------

	const rockMat = toon("#5d5650");
	const ringMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, depthWrite: false }));
	const fishTex = fishSprite();
	const netTex = netTexture();
	const floatMat = toon("#f08a24");
	const waveMat = toon("#6fb8ea");
	const crestMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, depthWrite: false }));
	// A smooth hump of water across the whole sea that melts into it at both ends
	const humpGeo = (() => {
		const geo = new THREE.PlaneGeometry(3.6, 20, 16, 12);
		geo.rotateX(-Math.PI / 2);
		const p = geo.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const u = p.getX(i) / 1.8;
			const v = p.getZ(i) / 10;
			const across = Math.cos((Math.min(1, Math.abs(u)) * Math.PI) / 2) ** 2;
			const ends = Math.min(1, (1 - Math.abs(v)) * 2.5);
			p.setY(i, across * ends);
		}
		geo.computeVertexNormals();
		return geo;
	})();

	function fishMesh() {
		const sp = new THREE.Sprite(noOutline(new THREE.SpriteMaterial({ map: fishTex, transparent: true, depthWrite: false })));
		sp.scale.set(1.2, 0.6, 1);
		return sp;
	}

	const things = TRACK.map(([s, lane, kind, fishLane], i) => {
		const g = new THREE.Group();
		const t = { s0: s, s, lane, kind, g, done: false, phase: i * 1.7 };
		if (kind === "rock") {
			const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95 + (i % 3) * 0.12, 0), rockMat);
			m.scale.y = 0.95;
			m.rotation.set(i, i * 2, 0);
			m.position.y = 0.35;
			m.castShadow = true;
			const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.5, 20), ringMat);
			ring.rotation.x = -Math.PI / 2;
			ring.position.y = 0.03;
			g.add(m, ring);
		} else if (kind === "fish") {
			t.sp = fishMesh();
			g.add(t.sp);
		} else if (kind === "net") {
			// A net hanging from a line of orange floats: low enough to jump over
			const net = new THREE.Mesh(new THREE.PlaneGeometry(GAP * 0.95, 0.55), noOutline(new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false })));
			net.rotation.y = Math.PI / 2;
			net.position.y = 0.28;
			g.add(net);
			for (let k = -2; k <= 2; k++) {
				const b = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), floatMat);
				b.position.set(0, 0.6, k * GAP * 0.22);
				g.add(b);
			}
		} else if (kind === "boat") {
			// Another pirogue heading out to sea, bow toward us
			const p = mergeByMaterial(buildPirogue());
			p.rotation.y = Math.PI;
			p.position.y = 0.15;
			t.hull = p;
			g.add(p);
		} else if (kind === "wave") {
			const ridge = new THREE.Mesh(humpGeo, waveMat);
			ridge.scale.y = 1.45;
			ridge.receiveShadow = true;
			const crest = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 18).rotateX(-Math.PI / 2), crestMat);
			crest.position.y = 1.47;
			g.add(ridge, crest);
			// A golden fish leaps above the crest: only a jump in its lane catches it
			t.fishLane = fishLane;
			t.sp = fishMesh();
			t.sp.position.set(0, 3.1, 0);
			g.add(t.sp);
		}
		sea.add(g);
		return t;
	});

	const pirogue = buildPirogue();
	mergeByMaterial(pirogue, [pirogue.userData.flag]);
	sea.add(pirogue);

	// Spray when the boat hits something or lands
	const drops = Array.from({ length: 18 }, () => {
		const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), noOutline(new THREE.MeshBasicMaterial({ color: "#ffffff" })));
		m.visible = false;
		sea.add(m);
		return { m, v: new THREE.Vector3(), life: 0 };
	});
	function splash(p, power = 1) {
		for (const d of drops) {
			d.m.position.copy(p);
			d.v.set((Math.random() - 0.5) * 4, 3 + Math.random() * 4 * power, (Math.random() - 0.5) * 4);
			d.life = 0.8 + Math.random() * 0.5;
			d.m.visible = true;
		}
	}

	// The far clouds ring the map out at sea: the ones over the run step aside while it lasts
	const _c = new THREE.Vector3();
	function clearClouds(on) {
		if (!clouds) return;
		for (const m of clouds.children) {
			if (!on) {
				m.visible = true;
				continue;
			}
			m.getWorldPosition(_c);
			const s = THREE.MathUtils.clamp((_c.x - origin.x) * f.x + (_c.z - origin.z) * f.z, -40, LANE + 10);
			const near = at(s);
			m.visible = Math.hypot(_c.x - near.x, _c.z - near.z) > m.scale.x * 4.6 + 24;
		}
	}

	// ---------- The panel ----------

	const boatTick = $(".strip .boat");
	const jumpCue = document.getElementById("jump-cue");

	let stages = [];
	let painted = [];
	function paintStage(i) {
		if (painted[i]) return;
		painted[i] = 0.001;
	}

	function setPhase(p) {
		if (phase === p) return;
		phase = p;
		score.setLevel({ ready: 0, rocks: 1, bar: 2, beach: 3 }[p]);
		const [title, tip] = {
			ready: ["Au large", `Ramène au moins ${FISH_NEEDED} poissons d'or sur la plage de Yoff.`],
			rocks: ["Les rochers", "Glisse à gauche ou à droite (← →) pour changer de voie. Attrape les poissons d'or."],
			bar: ["La barre", "Les vagues barrent toute la mer : glisse vers le haut (↑) pour sauter par-dessus."],
			beach: ["La plage", "La barre est passée. Ramène la pirogue sur le sable !"],
		}[p];
		$(".level b").textContent = title;
		$(".tip").textContent = tip;
	}

	function drawStats() {
		$(".fish b").textContent = `${fish} / ${FISH_NEEDED}`;
		$(".fish").classList.toggle("enough", fish >= FISH_NEEDED);
		$(".spills b").textContent = String(hits);
	}

	function say(text, kind = "") {
		const msg = $(".msg");
		msg.textContent = text;
		msg.className = "msg" + (text ? " on" : "") + (kind ? ` ${kind}` : "");
		msgTime = clock;
	}

	// ---------- Flow ----------

	function start(r, p) {
		region = r;
		player = p;
		engine = getEngine();
		score.start();
		// The run ends at the tip of the peninsula, facing the open Atlantic to the west
		const tip = region.top.reduce((a, b) => (b.x < a.x ? b : a));
		beach.set(tip.x + 0.6, 0, tip.z);
		f.set(1, 0, 0);
		right.set(-f.z, 0, f.x);
		origin.copy(beach).addScaledVector(f, -LANE);
		// The fisherman looks out to sea
		region.statue.rotation.y = Math.atan2(-f.x, -f.z);

		water.scale.set(LANE + 60, 160, 1);
		water.position.copy(at(LANE / 2 - 10, 0, SEA_Y));
		dashes.forEach((m, i) => {
			m.scale.set(LANE, 0.35, 1);
			m.position.copy(at(LANE / 2, (i - 0.5) * GAP, SEA_Y + 0.02));
		});
		foam.scale.set(BAR1 - BAR0 + 6, 18, 1);
		foam.position.copy(at((BAR0 + BAR1) / 2, 0, SEA_Y + 0.03));
		sand.position.copy(at(LANE + 0.4, 0, -0.2));
		sand.rotation.set(0, 0, 0.12);
		for (const t of things) {
			t.s = t.s0;
			t.done = false;
			t.g.visible = true;
			if (t.sp) t.sp.visible = true;
			t.g.position.copy(at(t.s, t.lane * GAP, SEA_Y));
		}
		region.group.add(sea);
		unroll = 0;

		stages = region.statue.userData.stages;
		painted = stages.map(() => 0);
		stages.forEach((list) => list.forEach((m) => setPaint(m, 0)));

		Object.assign(boat, { s: 0, x: 0, lane: 0, speed: 0, air: -1, jumpY: 0, safe: 0, shake: 0 });
		ashore = false;
		fish = 0;
		hits = 0;
		clock = 0;
		finale = 0;
		alkebu.setSit(true);
		placeBoat();
		drawStats();
		say("");
		setPhase("ready");
		panel.classList.add("on");
		mode = "ready";
		wait = 0;
	}

	const _q = new THREE.Quaternion();
	const _e = new THREE.Euler();
	const UP = new THREE.Vector3(0, 1, 0);
	function placeBoat() {
		const y = SEA_Y + 0.15 + boat.jumpY + Math.sin(clock * 2.3) * 0.04;
		pirogue.position.copy(at(boat.s, boat.x, y));
		if (boat.shake > 0) pirogue.position.addScaledVector(right, Math.sin(boat.shake * 40) * boat.shake * 0.35);
		const lean = THREE.MathUtils.clamp(boat.lane * GAP - boat.x, -1.5, 1.5);
		// Nose up as it takes off, down as it lands
		const pitch = boat.air >= 0 ? Math.cos((Math.PI * boat.air) / JUMP) * 0.32 : 0;
		_e.set(lean * 0.12 + Math.sin(clock * 1.7) * 0.04, Math.atan2(-f.z, f.x) - lean * 0.14, pitch, "YXZ");
		pirogue.quaternion.setFromEuler(_e);
		pirogue.userData.flag.rotation.y = Math.sin(clock * 9) * 0.25;
		pirogue.updateMatrixWorld(true);
		// Alkebu sits on the back bench, facing the bow
		const seat = pirogue.localToWorld(pirogue.userData.seat.clone());
		alkebu.group.position.copy(seat);
		alkebu.group.quaternion.copy(pirogue.quaternion).multiply(_q.setFromAxisAngle(UP, Math.PI / 2));
		player.pos.copy(seat).setY(0);
	}

	// won: the sea and the beached pirogue stay below the fisherman
	function stop(won = false) {
		mode = "off";
		score.stop();
		clearClouds(false);
		cue = false;
		jumpCue.classList.remove("on");
		panel.classList.remove("on");
		if (won) for (const t of things) t.g.visible = false;
		else sea.removeFromParent();
		alkebu.setSit(false);
		alkebu.group.quaternion.identity();
	}

	// On the beach without enough fish: the fisherman says how many are missing, then the run starts again
	function short() {
		mode = "short";
		cue = false;
		jumpCue.classList.remove("on");
		finale = 0;
		boat.speed = 0;
		boat.air = -1;
		boat.jumpY = 0;
		sting(engine, false);
		score.fail();
		const missing = FISH_NEEDED - fish;
		say(`Il manque ${missing} poisson${missing > 1 ? "s" : ""} ! Le pêcheur en veut au moins ${FISH_NEEDED}. On repart au large…`, "bad");
	}

	function finish() {
		mode = "finale";
		cue = false;
		jumpCue.classList.remove("on");
		finale = 0;
		boat.lane = 0;
		boat.air = -1;
		boat.jumpY = 0;
		sting(engine, true);
		score.win();
		say("La pirogue est sur la plage !", "good");
		setPhase("beach");
	}

	function quit() {
		stop();
		stages.forEach((list) => list.forEach((m) => setPaint(m, 0)));
		player.pos.copy(beach).addScaledVector(f, 1.6);
		alkebu.group.position.copy(player.pos);
		onQuit();
	}

	function hit(t, text) {
		t.done = true;
		hits++;
		const lost = fish > 0;
		fish = Math.max(0, fish - 1);
		drawStats();
		boat.speed = 3;
		boat.safe = 1;
		boat.shake = 0.6;
		splash(pirogue.position.clone().setY(SEA_Y + 0.6), t.kind === "wave" ? 1.3 : 0.7);
		score.hit(t.kind === "wave");
		sting(engine, false);
		say(text + (lost ? " Un poisson tombe à l'eau." : ""), "bad");
	}

	function catchFish(t) {
		t.sp.visible = false;
		fish++;
		drawStats();
		kora(engine, [523.25, 587.33, 659.25, 783.99][fish % 4], engine.ctx.currentTime, 0.7);
	}

	// ---------- Frame ----------

	const LEFT = ["ArrowLeft", "KeyA", "KeyQ", "SwipeLeft"];
	const RIGHT = ["ArrowRight", "KeyD", "SwipeRight"];
	const JUMPS = ["ArrowUp", "KeyW", "KeyZ", "Space", "SwipeUp"];
	const any = (inp, codes) => codes.some((c) => inp.pressed.has(c));

	function update(dt, inp) {
		if (mode === "off") return;
		clock += dt;
		wait += dt;
		foamTex.offset.x -= dt * 0.35;
		clearClouds(true);
		foam.material.opacity = 0.5 + 0.15 * Math.sin(clock * 3);
		if (mode !== "finale" && inp.pressed.has("Escape")) return quit();

		// The sea unrolls from the beach out to the open water
		unroll = Math.min(1, unroll + dt / 1.2);
		const k = Math.max(0.02, smooth(unroll));
		water.scale.x = (LANE + 60) * k;
		water.position.copy(at(LANE + 20 - water.scale.x / 2, 0, SEA_Y));

		for (const d of drops) {
			if (!d.m.visible) continue;
			d.life -= dt;
			d.v.y -= 14 * dt;
			d.m.position.addScaledVector(d.v, dt);
			if (d.life <= 0) d.m.visible = false;
		}
		boat.shake = Math.max(0, boat.shake - dt);
		boat.safe = Math.max(0, boat.safe - dt);
		// Blink while the boat recovers from a hit
		pirogue.visible = boat.safe <= 0 || Math.floor(clock * 12) % 2 === 0;

		// Statue colours: one stage at the bar, one past it, the last on the beach
		painted.forEach((v, i) => {
			if (v > 0 && v < 1) {
				painted[i] = Math.min(1, v + dt / 1.2);
				for (const m of stages[i]) setPaint(m, painted[i]);
			}
		});

		// Moving things: outgoing pirogues come toward us, waves roll toward the beach
		for (const t of things) {
			const near = t.s - boat.s < WAKE;
			if (t.kind === "boat" && near) t.s -= OUT_SPEED * dt;
			if (t.kind === "wave" && near && mode !== "finale") t.s += WAVE_SPEED * dt;
			const bob = t.kind === "fish" ? 0.7 + Math.abs(Math.sin(clock * 2.6 + t.phase)) * 0.4 : t.kind === "boat" ? 0.05 * Math.sin(clock * 2 + t.phase) : 0;
			// Only what is near the boat is drawn: the run holds some forty things, a dozen at a time on screen
			const rel = t.s - boat.s;
			t.g.visible = (!t.done || t.kind !== "fish") && rel > -8 && rel < 90;
			if (!t.g.visible) continue;
			t.g.position.copy(at(t.s, t.kind === "wave" ? 0 : t.lane * GAP, SEA_Y + bob));
			if (t.kind === "wave") t.sp.position.copy(right).multiplyScalar(t.fishLane * GAP).setY(3.1);
			if (t.sp) t.sp.material.rotation = Math.cos(clock * 2.6 + t.phase) * 0.5;
		}

		if (mode === "ready") {
			if (wait > 1.6) {
				mode = "run";
				boat.speed = 8;
				setPhase("rocks");
			}
		} else if (mode === "run") {
			if (any(inp, LEFT)) boat.lane = Math.max(-1, boat.lane - 1);
			if (any(inp, RIGHT)) boat.lane = Math.min(1, boat.lane + 1);
			if (any(inp, JUMPS) && boat.air < 0) {
				boat.air = 0;
				score.jump();
			}
			boat.x += (boat.lane * GAP - boat.x) * Math.min(1, dt * 12);
			if (boat.air >= 0) {
				boat.air += dt;
				if (boat.air >= JUMP) {
					boat.air = -1;
					splash(pirogue.position.clone().setY(SEA_Y + 0.3), 0.4);
					score.land();
				}
			}
			boat.jumpY = boat.air >= 0 ? JUMP_H * Math.sin((Math.PI * boat.air) / JUMP) : 0;
			const base = 8 + (3 * boat.s) / LANE;
			boat.speed += (base - boat.speed) * Math.min(1, dt * (boat.speed < base ? 1.2 : 3));
			boat.s = Math.min(LANE - 1.6, boat.s + boat.speed * dt);

			const airborne = boat.jumpY > 0.6;
			for (const t of things) {
				if (t.done) continue;
				const rel = t.s - boat.s;
				const inLane = Math.abs(t.lane * GAP - boat.x) < 1.25;
				if (t.kind === "wave") {
					// The crest passes under the bow: fine in the air, a hit on the water
					if (t.fishLane !== undefined && t.sp.visible && Math.abs(rel) < 1.6 && boat.jumpY > 1 && Math.abs(t.fishLane * GAP - boat.x) < 1.25) catchFish(t);
					if (rel <= 0.4) {
						if (boat.jumpY > 0.35 || boat.safe > 0) t.done = true;
						else hit(t, "La vague t'a frappée ! Saute au moment où elle arrive.");
						t.sp.visible = false;
					}
				} else if (t.kind === "fish") {
					if (inLane && Math.abs(rel) < 1.8) {
						t.done = true;
						catchFish(t);
					}
				} else if (inLane && rel > -2.4 && rel < 2.8 && boat.safe <= 0) {
					if (t.kind === "net" && airborne) continue;
					hit(t, t.kind === "rock" ? "Un rocher !" : t.kind === "net" ? "Pris dans un filet ! Saute par-dessus (↑)." : "Une pirogue ! Change de voie.");
				}
				if (rel < -3 && t.kind !== "wave") t.done = true;
			}

			// The next wave close ahead: tell her to jump, in the middle of the screen
			const next = things.find((t) => t.kind === "wave" && !t.done && t.s > boat.s);
			const close = !!next && next.s - boat.s < 5 && boat.air < 0 && boat.safe <= 0;
			if (close !== cue) {
				jumpCue.classList.toggle("on", (cue = close));
				// The wave is heard rising before it breaks
				if (cue) score.wave();
			}
			if (clock - msgTime > 2.4 && $(".msg").textContent) say("");

			if (boat.s > BAR0 - 12 && phase === "rocks") {
				setPhase("bar");
				paintStage(0);
			}
			if (boat.s > BAR1 + 4 && phase === "bar") {
				setPhase("beach");
				paintStage(1);
				sting(engine, true);
				say("La barre est passée !", "good");
			}
			if (boat.s >= LANE - 1.6) {
				if (fish >= FISH_NEEDED) finish();
				else short();
			}
		} else if (mode === "short") {
			finale += dt;
			if (finale > RETRY) {
				start(region, player);
				return;
			}
		} else if (mode === "finale") {
			finale += dt;
			// The boat glides up the sand
			boat.x += (0 - boat.x) * Math.min(1, dt * 4);
			boat.s = Math.min(LANE - 0.6, boat.s + 3 * dt * Math.max(0, 1 - finale));
			if (finale > 0.9 && !ashore) {
				ashore = true;
				// Out of the boat, onto the sand beside its bow: right ahead, she would stand in its flag
				alkebu.setSit(false);
				alkebu.group.quaternion.identity();
				player.pos.copy(beach).addScaledVector(f, 1.4).addScaledVector(right, 1.3);
				player.facing = Math.atan2(region.spot.x - player.pos.x, region.spot.z - player.pos.z);
				alkebu.group.position.copy(player.pos);
				alkebu.group.rotation.set(0, player.facing, 0);
				paintStage(2);
			}
			if (finale > 3.4) {
				pirogue.visible = true;
				stop(true);
				onWin({ fish, hits, total: FISH_TOTAL });
				return;
			}
		}
		if (!ashore) placeBoat();
		boatTick.style.left = `${(boat.s / LANE) * 100}%`;
	}

	// From behind the boat, the beach ahead; on the fisherman at the end
	function cameraTarget(pos, look) {
		if (ashore) {
			look.copy(region.spot).add(new THREE.Vector3(0, 2.2, 0));
			pos.copy(region.spot).addScaledVector(f, -7.5).addScaledVector(right, 3).setY(3.8);
			return;
		}
		// Back off until the three lanes fit across the screen at the boat
		const halfWide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
		const back = Math.max(8.5, 3.8 / Math.tan(halfWide));
		const s = Math.min(boat.s, LANE - 3);
		pos.copy(at(s - back, boat.x * 0.45, 3 + back * 0.36));
		look.copy(at(s + 7, boat.x * 0.3, 0));
	}

	// Dev shortcut: the boat is carried to the beach, the finale and the story still play
	function skip() {
		if (mode === "off" || mode === "finale") return;
		paintStage(0);
		paintStage(1);
		boat.s = LANE - 1.6;
		fish = Math.max(fish, FISH_NEEDED);
		drawStats();
		finish();
	}

	return {
		start,
		update,
		cameraTarget,
		skip,
		peek: () => ({
			mode, s: +boat.s.toFixed(1), x: +boat.x.toFixed(2), lane: boat.lane, jumpY: +boat.jumpY.toFixed(2), speed: +boat.speed.toFixed(1), fish, hits, phase,
			ahead: things.filter((t) => !t.done && t.s - boat.s > -3 && t.s - boat.s < 24).map((t) => [t.kind, +(t.s - boat.s).toFixed(1), t.lane, t.fishLane]),
		}),
		get active() {
			return mode !== "off";
		},
		// The camera follows the run tightly, then glides to the fisherman
		get ashore() {
			return ashore;
		},
	};
}
