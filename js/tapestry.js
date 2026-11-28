// "La tapisserie de Thiès": the Diander challenge.
// A loom stands next to Senghor's statue, its tapestry cut into bands that got mixed up.
// Pick two bands to swap them until the picture matches the painter's cartoon shown in the panel.
// A band back in its place locks with a gold thread, and the statue takes its colours back as they lock.
import * as THREE from "three";
import { toon, noOutline, setPaint } from "./toon.js";
import { getEngine, sting, kora } from "./audio.js";

const BANDS = 6;
const W = 3.4;
const H = 3.4;
const BAND_H = H / BANDS;
const GAP = 0.06;
// Where things stand, across (a, to the right as seen from Alkebu) and out from the statue (b)
const LOOM_A = 3.8;
const LOOM_B = 3.0;
const BOTTOM = 0.9;
const STAND = [1.7, 5.4];
const NOTES = [392, 440, 523.25, 587.33, 659.25, 783.99];
const SWAP_TIME = 0.35;
const smooth = (t) => t * t * (3 - 2 * t);

// A random order where no band starts in its own place
function derangement(n) {
	for (;;) {
		const a = [...Array(n).keys()];
		for (let i = n - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[a[i], a[j]] = [a[j], a[i]];
		}
		if (a.every((v, i) => v !== i)) return a;
	}
}

// The fewest swaps that sort an order: one less than the length of each cycle
function fewestSwaps(order) {
	const seen = new Set();
	let swaps = 0;
	for (let i = 0; i < order.length; i++) {
		let len = 0;
		for (let j = i; !seen.has(j); j = order[j]) {
			seen.add(j);
			len++;
		}
		if (len) swaps += len - 1;
	}
	return swaps;
}

export function createTapestryChallenge({ alkebu, camera, pointer, onWin, onQuit }) {
	const panel = document.getElementById("tapestry");
	const $ = (sel) => panel.querySelector(sel);

	let mode = "off";
	let region = null;
	let player = null;
	let engine = null;
	let clock = 0;
	let finale = 0;
	let moves = 0;
	let best = 0;
	let picked = null;
	let cursor = -1;
	let msgTime = 0;
	let kept = false;
	const f = new THREE.Vector3(0, 0, 1);
	const right = new THREE.Vector3(1, 0, 0);
	const origin = new THREE.Vector3();
	const at = (a, b, y = 0) => origin.clone().addScaledVector(right, a).addScaledVector(f, b).setY(y);

	// ---------- The loom ----------

	const tex = new THREE.TextureLoader().load("assets/tapestry-thies.webp");
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 4;
	const cloth = new THREE.MeshBasicMaterial({ map: tex });

	const loom = new THREE.Group();
	const wood = toon("#7a4a26");
	const woodDark = toon("#4a2d19");
	const postH = BOTTOM + H + 0.7;
	for (const s of [-1, 1]) {
		const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, postH, 0.22), wood);
		post.position.set(s * (W / 2 + 0.25), postH / 2, 0);
		post.castShadow = true;
		const foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 1.3), woodDark);
		foot.position.set(s * (W / 2 + 0.25), 0.1, 0);
		loom.add(post, foot);
	}
	// The two rollers: the warp comes down from the top one, the woven cloth winds on the bottom one
	for (const y of [BOTTOM + H + 0.45, BOTTOM - 0.18]) {
		const roller = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, W + 0.4, 14), wood);
		roller.rotation.z = Math.PI / 2;
		roller.position.set(0, y, 0);
		roller.castShadow = true;
		loom.add(roller);
	}
	const warpMat = toon("#f1e6cc");
	for (let i = 0; i <= 16; i++) {
		const t = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.4, 4), warpMat);
		t.position.set(-W / 2 + (i / 16) * W, BOTTOM + H + 0.22, 0.02);
		loom.add(t);
	}

	// The bands, each showing its own slice of the picture
	const glowMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd23a", transparent: true, opacity: 0, depthWrite: false }));
	const bands = Array.from({ length: BANDS }, (_, k) => {
		const geo = new THREE.PlaneGeometry(W, BAND_H);
		const uv = geo.attributes.uv;
		for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / BANDS);
		const mesh = new THREE.Mesh(geo, cloth);
		mesh.userData.band = k;
		const glow = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.16, BAND_H + 0.12), glowMat.clone());
		glow.position.z = -0.03;
		const g = new THREE.Group();
		g.add(glow, mesh);
		loom.add(g);
		// A gold bead on each post once the band is back in its place
		return { k, slot: k, g, mesh, glow, y: 0, from: 0, to: 0, t: 1, lift: 0, locked: false };
	});
	const beadMat = toon("#e9b730", { emissive: new THREE.Color("#6a4a00") });
	const beads = Array.from({ length: BANDS }, (_, i) =>
		[-1, 1].map((s) => {
			const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), beadMat);
			b.position.set(s * (W / 2 + 0.25), slotY(i), 0.14);
			b.visible = false;
			loom.add(b);
			return b;
		}),
	);
	function slotY(i) {
		return BOTTOM + H - (i + 0.5) * BAND_H;
	}

	// ---------- Statue colours ----------

	let stages = [];
	let painted = [];
	function paintStage(i) {
		if (!painted[i]) painted[i] = 0.001;
	}

	// ---------- Panel ----------

	function say(text, kind = "") {
		const msg = $(".msg");
		msg.textContent = text;
		msg.className = "msg" + (text ? " on" : "") + (kind ? ` ${kind}` : "");
		msgTime = clock;
	}
	const placed = () => bands.filter((b) => b.locked).length;
	function drawStats() {
		$(".placed b").textContent = `${placed()} / ${BANDS}`;
		$(".moves b").textContent = String(moves);
	}

	// ---------- Flow ----------

	function start(r, p, toward) {
		region = r;
		player = p;
		engine = getEngine();
		f.copy(toward).setY(0).normalize();
		right.set(f.z, 0, -f.x);
		origin.copy(region.spot);
		region.statue.rotation.y = Math.atan2(f.x, f.z);

		if (kept) loom.removeFromParent();
		kept = false;
		loom.position.copy(at(LOOM_A, LOOM_B));
		loom.rotation.y = Math.atan2(f.x, f.z);
		region.group.add(loom);

		const order = derangement(BANDS);
		best = fewestSwaps(order);
		order.forEach((k, slot) => {
			const b = bands[k];
			b.slot = slot;
			b.y = b.from = b.to = slotY(slot);
			b.t = 1;
			b.lift = 0;
			b.locked = false;
			b.g.scale.set(1, 1, 1);
			b.mesh.scale.y = (BAND_H - GAP) / BAND_H;
			b.glow.material.opacity = 0;
		});
		for (const pair of beads) for (const b of pair) b.visible = false;

		stages = region.statue.userData.stages;
		painted = stages.map(() => 0);
		stages.forEach((list) => list.forEach((m) => setPaint(m, 0)));

		player.pos.copy(at(...STAND));
		const loomAt = at(LOOM_A, LOOM_B);
		player.facing = Math.atan2(loomAt.x - player.pos.x, loomAt.z - player.pos.z);
		player.move = 0;
		alkebu.group.position.copy(player.pos);
		alkebu.group.rotation.y = player.facing;

		moves = 0;
		picked = null;
		cursor = -1;
		clock = 0;
		finale = 0;
		drawStats();
		say("");
		panel.classList.add("on");
		mode = "play";
	}

	// won: the loom stays next to the statue, the camera and Alkebu go around it
	function stop(won = false) {
		mode = "off";
		panel.classList.remove("on");
		if (!won) return loom.removeFromParent();
		kept = true;
		loom.updateMatrixWorld(true);
		loom.traverse((m) => m.isMesh && region.blockers.push(m));
		for (let a = -W / 2 - 0.3; a <= W / 2 + 0.3; a += 0.5) {
			const p = at(LOOM_A + a, LOOM_B);
			region.colliders.push({ x: p.x, z: p.z, r: 0.45 });
		}
	}

	function quit() {
		stop();
		stages.forEach((list) => list.forEach((m) => setPaint(m, 0)));
		onQuit();
	}

	const bandAt = (slot) => bands.find((b) => b.slot === slot);

	function pick(b) {
		if (mode !== "play" || !b || b.locked || b.t < 1) return;
		if (!picked) {
			picked = b;
			kora(engine, NOTES[b.slot], engine.ctx.currentTime, 0.5);
			return;
		}
		if (picked === b) {
			picked = null;
			return;
		}
		swap(picked, b);
		picked = null;
	}

	function swap(a, b) {
		moves++;
		[a.slot, b.slot] = [b.slot, a.slot];
		for (const x of [a, b]) {
			x.from = x.y;
			x.to = slotY(x.slot);
			x.t = 0;
		}
		const before = placed();
		for (const x of [a, b]) if (x.slot === x.k) lock(x);
		const now = placed();
		if (now > before) {
			kora(engine, NOTES[(now - 1) % NOTES.length] * 2, engine.ctx.currentTime + 0.25, 0.8);
			say(now === BANDS ? "La tapisserie est entière !" : now - before > 1 ? "Deux bandes d'un coup !" : "Une bande à sa place.", "good");
		} else {
			kora(engine, 220, engine.ctx.currentTime, 0.5);
			if (moves > best + 3 && clock - msgTime > 4) say("Regarde le carton : de haut en bas, le soleil, le baobab, les femmes, les cases, la frise.");
		}
		if (now >= 2) paintStage(0);
		if (now >= 4) paintStage(1);
		drawStats();
		if (now === BANDS) finish();
	}

	function lock(b) {
		b.locked = true;
		for (const bead of beads[b.slot]) bead.visible = true;
	}

	function finish() {
		mode = "finale";
		finale = 0;
		cursor = -1;
		sting(engine, true);
		paintStage(0);
		paintStage(1);
		paintStage(2);
	}

	// ---------- Frame ----------

	const ray = new THREE.Raycaster();
	const ndc = new THREE.Vector2();
	function bandUnder(x, y) {
		ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
		ray.setFromCamera(ndc, camera);
		const hit = ray.intersectObjects(bands.map((b) => b.mesh), false)[0];
		return hit ? bands[hit.object.userData.band] : null;
	}

	const UP = ["ArrowUp", "KeyW", "KeyZ"];
	const DOWN = ["ArrowDown", "KeyS"];
	const any = (inp, codes) => codes.some((c) => inp.pressed.has(c));

	function update(dt, inp) {
		if (mode === "off") return;
		clock += dt;
		if (mode === "play" && inp.pressed.has("Escape")) return quit();

		if (mode === "play") {
			// Keyboard: a cursor moves over the free bands, Space or Enter takes and drops
			const free = bands.filter((b) => !b.locked).map((b) => b.slot).sort((x, y) => x - y);
			const step = any(inp, DOWN) ? 1 : any(inp, UP) ? -1 : 0;
			if (step) {
				if (cursor < 0 || !free.includes(cursor)) cursor = free[step > 0 ? 0 : free.length - 1];
				else cursor = free[(free.indexOf(cursor) + step + free.length) % free.length];
			}
			if (cursor >= 0 && !free.includes(cursor)) cursor = free[0] ?? -1;
			if ((inp.pressed.has("Space") || inp.pressed.has("Enter")) && cursor >= 0) pick(bandAt(cursor));
			for (let i = 0; i < BANDS; i++) if (inp.pressed.has(`Digit${i + 1}`)) pick(bandAt(i));
			if (inp.click) {
				const b = bandUnder(inp.click.x, inp.click.y);
				if (b) {
					cursor = -1;
					pick(b);
				} else picked = null;
			}
			if (clock - msgTime > 3 && $(".msg").textContent) say("");
		}

		// Hover with the mouse, the keyboard cursor, the band in hand lifted toward her
		const hover = mode === "play" && pointer.inside ? bandUnder(pointer.x, pointer.y) : null;
		for (const b of bands) {
			if (b.t < 1) {
				b.t = Math.min(1, b.t + dt / SWAP_TIME);
				b.y = b.from + (b.to - b.from) * smooth(b.t);
			}
			const held = picked === b;
			const lit = held ? 1 : !b.locked && (hover === b || cursor === b.slot) ? 0.45 : 0;
			b.lift += ((held ? 0.3 : 0) - b.lift) * Math.min(1, dt * 12);
			// Two bands passing each other: one goes in front
			const arc = b.t < 1 ? Math.sin(Math.PI * b.t) * (b.to < b.from ? 0.35 : 0.15) : 0;
			b.g.position.set(0, b.y, 0.06 + b.lift + arc);
			b.glow.material.opacity += (lit - b.glow.material.opacity) * Math.min(1, dt * 14);
			b.g.scale.setScalar(1 + b.lift * 0.08);
		}
		for (const pair of beads) for (const bead of pair) bead.scale.setScalar(1 + 0.12 * Math.sin(clock * 4));

		painted.forEach((v, i) => {
			if (v > 0 && v < 1) {
				painted[i] = Math.min(1, v + dt / 1.4);
				for (const m of stages[i]) setPaint(m, painted[i]);
			}
		});

		if (mode === "finale") {
			finale += dt;
			// The gaps close and the bands become one cloth
			const k = smooth(Math.min(1, finale / 0.8));
			for (const b of bands) b.mesh.scale.y = (BAND_H - GAP * (1 - k)) / BAND_H;
			if (finale > 3.2) {
				stop(true);
				onWin({ moves, best });
			}
		}
	}

	// From in front, a little to the side: the statue on the left, the loom on the right.
	// An upright phone keeps only the loom in view.
	function cameraTarget(pos, look) {
		const upright = camera.aspect < 1;
		const across = upright ? LOOM_A : LOOM_A * 0.5;
		const half = upright ? W / 2 + 0.6 : W / 2 + LOOM_A * 0.5 + 1.2;
		look.copy(at(across, LOOM_B, BOTTOM + H * 0.48));
		const halfWide = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
		const dist = Math.max(8.5, half / Math.tan(halfWide) + 1.5);
		pos.copy(at(across - 0.6, LOOM_B + dist, BOTTOM + H * 0.48 + 0.9 + dist * 0.12));
	}

	// Dev shortcut: every band jumps to its place, the finale and the story still play
	function skip() {
		if (mode !== "play") return;
		for (const b of bands) {
			b.from = b.y;
			b.slot = b.k;
			b.to = slotY(b.k);
			b.t = 0;
			lock(b);
		}
		picked = null;
		drawStats();
		finish();
	}

	return {
		start,
		update,
		cameraTarget,
		skip,
		peek: () => ({ mode, moves, best, placed: placed(), order: [...bands].sort((a, b) => a.slot - b.slot).map((b) => b.k), picked: picked?.k ?? null }),
		// Debug: swap the bands sitting in two slots
		swapSlots: (i, j) => swap(bandAt(i), bandAt(j)),
		get active() {
			return mode !== "off";
		},
	};
}
