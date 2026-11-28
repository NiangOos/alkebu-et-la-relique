// "La barre de Yoff": the Dakar challenge.
// A sea unrolls from the tip of the peninsula and Alkebu brings a painted Lebu pirogue back to the beach.
// First the rocks, then the surf bar where the waves break: let one wave pass, then row hard
// before the next one breaks on the boat. Seen from the side, the open sea on the left, the beach on the right.
import * as THREE from "three";
import { toon, noOutline, setPaint } from "./toon.js";
import { getEngine, sting, kora } from "./audio.js";

// Along the lane: s = 0 out at sea, s = LANE at the beach. Across it: x, positive to the north (up on screen).
const LANE = 64;
const HALF = 5;
const BAR0 = 40;
const BAR1 = 53;
const RESTART = 36.5;
const CRUISE = 4.5;
const FAST = 7;
const SLOW = 0;
const SIDE = 5;
const WAVE_SPEED = 11;
const WAVE_EVERY = 2.2;
const SEA_Y = -0.55;
const BOAT_HALF = 2.6;
const ROCKS = [[10, 0], [15, 2.6], [19, -2.4], [24, 0.5], [29, -1.5], [33, 2.2]];
const FISH = [[6, 1.2], [10, -2], [14, -0.5], [18, 1.5], [23, 2.6], [27, -0.5], [31, 0.4], [37, -1]];
const smooth = (t) => t * t * (3 - 2 * t);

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

export function createPirogueChallenge({ alkebu, camera, onWin, onQuit }) {
	const panel = document.getElementById("pirogue");
	const $ = (sel) => panel.querySelector(sel);

	let mode = "off";
	let region = null;
	let player = null;
	let engine = null;
	let clock = 0;
	let wait = 0;
	let unroll = 0;
	let spawn = 0;
	let fish = 0;
	let capsized = 0;
	let bumps = 0;
	let finale = 0;
	let phase = "";
	let ashore = false;
	const boat = { s: 0, x: 0, speed: 0, roll: 0, bump: 0, hold: 0, turn: 0 };
	const f = new THREE.Vector3(1, 0, 0);
	const n = new THREE.Vector3(0, 0, -1);
	const beach = new THREE.Vector3();
	const origin = new THREE.Vector3();
	const at = (s, x = 0, y = 0) => origin.clone().addScaledVector(f, s).addScaledVector(n, x).setY(y);

	// ---------- Scene pieces ----------

	const sea = new THREE.Group();
	const waterTex = streakTexture("#2f86c9", 26, 0.22);
	waterTex.repeat.set(10, 16);
	const water = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), noOutline(toon("#ffffff", { map: waterTex })));
	water.rotation.x = -Math.PI / 2;
	water.receiveShadow = true;
	sea.add(water);
	const foamTex = streakTexture(null, 60, 0.75);
	foamTex.repeat.set(3, 2);
	const foam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), noOutline(new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.7, depthWrite: false })));
	foam.rotation.x = -Math.PI / 2;
	sea.add(foam);
	const sand = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 4.2), toon("#e9cf8f"));
	sand.receiveShadow = true;
	sea.add(sand);

	const rockMat = toon("#5d5650");
	const rocks = ROCKS.map(([s, x], i) => {
		const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8 + (i % 3) * 0.15, 0), rockMat);
		m.scale.y = 0.8;
		m.rotation.set(i, i * 2, 0);
		m.castShadow = true;
		sea.add(m);
		return { s, x, m };
	});
	const fishTex = fishSprite();
	const fishes = FISH.map(([s, x], i) => {
		const sp = new THREE.Sprite(noOutline(new THREE.SpriteMaterial({ map: fishTex, transparent: true, depthWrite: false })));
		sp.scale.set(1.1, 0.55, 1);
		sea.add(sp);
		return { s, x, sp, phase: i * 1.7, taken: false };
	});

	const waveMat = toon("#3f95d6");
	const crestMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false }));
	const waves = [];
	// A smooth hump of water across the lane that melts into the sea at both ends
	const humpGeo = (() => {
		const geo = new THREE.PlaneGeometry(3.4, HALF * 2 + 8, 16, 12);
		geo.rotateX(-Math.PI / 2);
		const p = geo.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const u = p.getX(i) / 1.7;
			const v = p.getZ(i) / (HALF + 4);
			const across = Math.cos((Math.min(1, Math.abs(u)) * Math.PI) / 2) ** 2;
			const ends = Math.min(1, (1 - Math.abs(v)) * 3);
			p.setY(i, across * ends);
		}
		geo.computeVertexNormals();
		return geo;
	})();
	function makeWave(s) {
		const g = new THREE.Group();
		const ridge = new THREE.Mesh(humpGeo, waveMat);
		ridge.receiveShadow = true;
		g.add(ridge);
		const crest = new THREE.Mesh(new THREE.PlaneGeometry(0.8, HALF * 2 + 3).rotateX(-Math.PI / 2), crestMat.clone());
		g.add(crest);
		sea.add(g);
		const w = { s, g, ridge, crest, prev: s };
		waves.push(w);
		return w;
	}

	const pirogue = buildPirogue();
	sea.add(pirogue);

	// Spray when a wave or a rock hits the boat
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

	// The height of the sea under a point of the lane: each wave is a bump that grows on the bar
	function amp(s) {
		if (s < BAR0 - 8) return 0.35;
		if (s < BAR0) return 0.35 + ((s - (BAR0 - 8)) / 8) * 0.55;
		if (s < BAR1) return 0.9;
		return Math.max(0.15, 0.9 - (s - BAR1) * 0.12);
	}
	function height(s) {
		let h = 0;
		for (const w of waves) h += amp(w.s) * Math.exp(-(((s - w.s) / 1.5) ** 2));
		return h;
	}

	// ---------- The panel's strip: the sea, the bar, the boat and the waves ----------

	const strip = $(".strip");
	const boatTick = strip.querySelector(".boat");
	const waveTicks = [];
	function drawStrip() {
		boatTick.style.left = `${(boat.s / LANE) * 100}%`;
		while (waveTicks.length < waves.length) {
			const el = document.createElement("i");
			el.className = "wave";
			strip.appendChild(el);
			waveTicks.push(el);
		}
		waveTicks.forEach((el, i) => {
			const w = waves[i];
			el.hidden = !w || w.s < 0;
			if (w) {
				el.style.left = `${(w.s / LANE) * 100}%`;
				el.classList.toggle("breaking", w.s >= BAR0 && w.s <= BAR1);
			}
		});
	}

	// ---------- Statue colours ----------

	let stages = [];
	let painted = [];
	function paintStage(i) {
		if (painted[i]) return;
		painted[i] = 0.001;
	}

	// ---------- Flow ----------

	function start(r, p) {
		region = r;
		player = p;
		engine = getEngine();
		// The sea opens to the west of the peninsula's tip, where the Atlantic is
		const tip = region.top.reduce((a, b) => (b.x < a.x ? b : a));
		beach.set(tip.x + 0.6, 0, tip.z);
		f.set(1, 0, 0);
		n.set(0, 0, -1);
		origin.copy(beach).addScaledVector(f, -LANE);
		// The fisherman looks out to sea
		region.statue.rotation.y = Math.atan2(-f.x, -f.z);

		water.scale.set(LANE + 40, HALF * 2 + 150, 1);
		water.position.copy(at(LANE / 2 - 8, 0, SEA_Y));
		foam.scale.set(BAR1 - BAR0, HALF * 2 + 4, 1);
		foam.position.copy(at((BAR0 + BAR1) / 2, 0, SEA_Y + 0.03));
		sand.position.copy(at(LANE - 0.8, 0, -0.2));
		sand.rotation.z = 0.12;
		for (const k of rocks) k.m.position.copy(at(k.s, k.x, SEA_Y + 0.15));
		for (const fi of fishes) {
			fi.taken = false;
			fi.sp.visible = true;
		}
		for (const w of waves.splice(0)) w.g.removeFromParent();
		for (const el of waveTicks) el.hidden = true;
		region.group.add(sea);
		sea.position.set(0, 0, 0);
		unroll = 0;
		sea.scale.set(1, 1, 1);

		stages = region.statue.userData.stages;
		painted = stages.map(() => 0);
		stages.forEach((list) => list.forEach((m) => setPaint(m, 0)));

		boat.s = 0;
		boat.x = 0;
		boat.speed = 0;
		boat.roll = 0;
		boat.bump = 0;
		boat.turn = 0;
		ashore = false;
		fish = 0;
		capsized = 0;
		bumps = 0;
		spawn = 0;
		clock = 0;
		finale = 0;
		alkebu.setSit(true);
		placeBoat(0);
		drawStats();
		setPhase("ready");
		panel.classList.add("on");
		mode = "ready";
		wait = 0;
	}

	function setPhase(p) {
		if (phase === p) return;
		phase = p;
		const [title, tip] = {
			ready: ["Au large", "Prépare-toi. La plage est à droite, tout au bout."],
			rocks: ["Les rochers", "Monte ou descends pour éviter les rochers. Attrape les poissons au passage."],
			bar: ["La barre", "Les vagues cassent dans l'écume. Attends qu'une vague passe, puis rame à fond avant la suivante."],
			beach: ["La plage", "La barre est passée. Ramène la pirogue sur le sable !"],
		}[p];
		$(".level b").textContent = title;
		say("");
		$(".tip").textContent = tip;
	}

	function drawStats() {
		$(".fish b").textContent = `${fish} / ${FISH.length}`;
		$(".spills b").textContent = String(capsized);
	}

	function say(text, kind = "") {
		const msg = $(".msg");
		msg.textContent = text;
		msg.className = "msg" + (text ? " on" : "") + (kind ? ` ${kind}` : "");
	}

	const _q = new THREE.Quaternion();
	const _e = new THREE.Euler();
	function placeBoat(dt) {
		const y = SEA_Y + 0.15 + height(boat.s) * 0.85 - (mode === "capsize" ? Math.min(1, wait) * 0.5 : 0);
		pirogue.position.copy(at(boat.s, boat.x, y));
		const pitch = Math.atan2(height(boat.s + 1.2) - height(boat.s - 1.2), 2.4) * 0.85;
		const turn = THREE.MathUtils.clamp(boat.turn, -0.35, 0.35);
		// Hull along +x: point it at the beach, nose up on the swell, rolling when it capsizes
		_e.set(boat.roll + Math.sin(clock * 1.7) * 0.04, Math.atan2(-f.z, f.x) + turn, pitch, "YXZ");
		pirogue.quaternion.setFromEuler(_e);
		if (boat.bump > 0) pirogue.position.addScaledVector(n, Math.sin(boat.bump * 40) * boat.bump * 0.3);
		pirogue.userData.flag.rotation.y = Math.sin(clock * 9) * 0.25;
		pirogue.updateMatrixWorld(true);
		// Alkebu sits on the back bench, facing the bow
		const seat = pirogue.localToWorld(pirogue.userData.seat.clone());
		alkebu.group.position.copy(seat);
		alkebu.group.quaternion.copy(pirogue.quaternion).multiply(_q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
		player.pos.copy(seat).setY(0);
	}

	// won: the sea and the beached pirogue stay below the fisherman
	function stop(won = false) {
		mode = "off";
		panel.classList.remove("on");
		if (won) for (const w of waves.splice(0)) w.g.removeFromParent();
		else sea.removeFromParent();
		alkebu.setSit(false);
		alkebu.group.quaternion.identity();
	}

	function finish() {
		// The boat runs up the sand; she jumps out onto the beach
		mode = "finale";
		finale = 0;
		boat.speed = 0;
		sting(engine, true);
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

	// ---------- Frame ----------

	function update(dt, inp, axis) {
		if (mode === "off") return;
		clock += dt;
		wait += dt;
		waterTex.offset.x -= dt * 0.12;
		foamTex.offset.x -= dt * 0.35;
		foam.material.opacity = 0.55 + 0.2 * Math.sin(clock * 3);
		if (mode !== "finale" && inp.pressed.has("Escape")) return quit();

		// The sea unrolls from the beach out to the open water
		unroll = Math.min(1, unroll + dt / 1.2);
		const k = smooth(unroll);
		water.scale.x = (LANE + 40) * Math.max(0.02, k);
		water.position.copy(at(LANE + 12 - ((LANE + 40) * Math.max(0.02, k)) / 2, 0, SEA_Y));

		// Waves roll in from the open sea all the time
		spawn -= dt;
		if (spawn <= 0 && mode !== "finale") {
			makeWave(-8);
			spawn = WAVE_EVERY;
		}
		for (const w of waves) {
			w.prev = w.s;
			w.s += WAVE_SPEED * dt;
			const a = amp(w.s);
			w.g.position.copy(at(w.s, 0, SEA_Y - 0.02));
			// Higher and steeper on the bar, the foam riding on its top
			w.ridge.scale.set(1, a * 0.95, 1);
			w.crest.position.y = a * 0.95 + 0.02;
			const breaking = w.s >= BAR0 && w.s <= BAR1 + 2;
			w.crest.material.opacity += ((breaking ? 0.95 : w.s > BAR1 ? 0.45 : 0.25) - w.crest.material.opacity) * Math.min(1, dt * 8);
			w.crest.scale.x = breaking ? 1.6 : 1;
		}
		while (waves.length && waves[0].s > LANE + 1) waves.shift().g.removeFromParent();

		for (const fi of fishes) {
			if (fi.taken) continue;
			fi.sp.position.copy(at(fi.s, fi.x, SEA_Y + 0.6 + Math.abs(Math.sin(clock * 2.6 + fi.phase)) * 1.1));
			fi.sp.material.rotation = Math.cos(clock * 2.6 + fi.phase) * 0.6;
		}
		for (const d of drops) {
			if (!d.m.visible) continue;
			d.life -= dt;
			d.v.y -= 14 * dt;
			d.m.position.addScaledVector(d.v, dt);
			if (d.life <= 0) d.m.visible = false;
		}
		boat.bump = Math.max(0, boat.bump - dt);
		boat.hold = Math.max(0, boat.hold - dt);

		// Statue colours: one stage past the rocks, one past the bar, the last on the beach
		painted.forEach((v, i) => {
			if (v > 0 && v < 1) {
				painted[i] = Math.min(1, v + dt / 1.2);
				for (const m of stages[i]) setPaint(m, painted[i]);
			}
		});

		if (mode === "ready") {
			if (wait > 1.6) {
				mode = "row";
				setPhase("rocks");
				say("");
			}
		} else if (mode === "row") {
			// Right rows hard, left holds back to wait for the right moment; up and down move across
			const want = axis.x > 0.2 ? FAST : axis.x < -0.2 ? SLOW : CRUISE;
			const target = boat.hold > 0 ? 0 : want;
			boat.speed += (target - boat.speed) * Math.min(1, dt * 3);
			boat.s = Math.min(LANE - 1.5, boat.s + boat.speed * dt);
			const dx = axis.y * SIDE * dt;
			boat.x = THREE.MathUtils.clamp(boat.x + dx, -HALF + 0.6, HALF - 0.6);
			boat.turn += (axis.y * 0.3 - boat.turn) * Math.min(1, dt * 5);

			for (const r of rocks) {
				if (boat.bump > 0) break;
				const ds = r.s - boat.s;
				if (ds > -BOAT_HALF && ds < BOAT_HALF + 0.4 && Math.abs(r.x - boat.x) < 1.1) {
					bumps++;
					boat.bump = 0.6;
					boat.hold = 0.5;
					boat.speed = 0;
					boat.s = Math.max(0, boat.s - 1.8);
					splash(at(r.s, r.x, SEA_Y + 0.5), 0.6);
					sting(engine, false);
					say("Un rocher ! Passe au-dessus ou en dessous.", "bad");
				}
			}
			for (const fi of fishes) {
				if (fi.taken || Math.abs(fi.s - boat.s) > 1.8 || Math.abs(fi.x - boat.x) > 1.3) continue;
				fi.taken = true;
				fi.sp.visible = false;
				fish++;
				drawStats();
				kora(engine, [523.25, 587.33, 659.25, 783.99][fish % 4], engine.ctx.currentTime, 0.7);
			}
			// A breaking wave that catches the boat on the bar rolls it over
			for (const w of waves) {
				if (w.prev < boat.s && w.s >= boat.s && boat.s >= BAR0 && boat.s <= BAR1) {
					capsized++;
					drawStats();
					sting(engine, false);
					splash(pirogue.position.clone().setY(SEA_Y + 0.6), 1.3);
					say("Chavirée ! Laisse passer la vague, puis fonce juste derrière elle.", "bad");
					mode = "capsize";
					wait = 0;
					break;
				}
			}
			if (mode === "row") {
				if (boat.s > BAR0 - 2 && phase === "rocks") {
					setPhase("bar");
					paintStage(0);
				}
				if (boat.s > BAR1 && phase === "bar") {
					setPhase("beach");
					paintStage(1);
					sting(engine, true);
					say("La barre est passée !", "good");
				}
				if (boat.s >= LANE - 1.6) finish();
			}
		} else if (mode === "capsize") {
			boat.roll = Math.min(Math.PI * 0.85, (wait / 0.6) * Math.PI * 0.85);
			boat.speed = 0;
			if (wait > 1.5) {
				boat.s = RESTART;
				boat.roll = 0;
				mode = "row";
				say("Encore une fois. Regarde les vagues sur la bande du panneau.", "");
			}
		} else if (mode === "finale") {
			finale += dt;
			if (finale > 0.9 && !ashore) {
				ashore = true;
				// Out of the boat, onto the sand
				alkebu.setSit(false);
				alkebu.group.quaternion.identity();
				player.pos.copy(beach).addScaledVector(f, 1.4);
				player.facing = Math.atan2(region.spot.x - player.pos.x, region.spot.z - player.pos.z);
				alkebu.group.position.copy(player.pos);
				alkebu.group.rotation.set(0, player.facing, 0);
				paintStage(2);
			}
			if (finale > 3.4) {
				stop(true);
				onWin({ fish, capsized, bumps, total: FISH.length });
				return;
			}
		}
		if (!ashore) placeBoat(dt);
		drawStrip();
	}

	// From the side: the open sea on the left, the beach on the right; on the fisherman at the end
	function cameraTarget(pos, look) {
		if (ashore) {
			look.copy(region.spot).add(new THREE.Vector3(0, 2.2, 0));
			pos.copy(region.spot).addScaledVector(f, -7).addScaledVector(n, -4.5).setY(4.2);
			return;
		}
		look.copy(at(Math.min(boat.s + 1.5, LANE - 4), 0, SEA_Y));
		pos.copy(look).addScaledVector(n, -13).addScaledVector(f, -2).setY(6.5);
		// On a narrow screen rise until about twenty units of sea fit across
		const halfWide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
		// An upright phone keeps a closer view: the strip in the panel shows the waves coming
		const need = (camera.aspect < 1 ? 6.5 : 10) / Math.tan(halfWide);
		const have = pos.distanceTo(look);
		if (need > have) pos.sub(look).multiplyScalar(need / have).add(look);
	}

	// Dev shortcut: the boat is carried to the beach, the finale and the story still play
	function skip() {
		if (mode === "off" || mode === "finale") return;
		paintStage(0);
		paintStage(1);
		boat.s = LANE - 1.6;
		boat.roll = 0;
		finish();
	}

	return {
		start,
		update,
		cameraTarget,
		skip,
		peek: () => ({ mode, s: boat.s, x: boat.x, fish, capsized, bumps, waves: waves.map((w) => +w.s.toFixed(1)) }),
		get active() {
			return mode !== "off";
		},
	};
}
