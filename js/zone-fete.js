// The Waalo's first episode, played in the village itself: the great sabar for the new Brak.
// The Oubli has frozen the feast in mid-dance: drummers, singers, dancers and the whole crowd stand grey, like statues.
// Alkebu takes the lead drum (the nder) and plays. Strokes fall onto four lanes at the bottom of the screen; every good
// stroke pushes the colour further out around her, and whoever the colour reaches comes back to life and joins in:
// the drummers first, then the singers, then the dancers who leap into the circle, and at last the Brak rides in.
// The band is built by them: each group that wakes adds its own part to the music. Missed strokes let the grey creep
// back, people freeze again and the band thins out; if the grey takes everything, the feast freezes and starts over.
//
// createFeast(...) builds the frozen feast once, where it stays for the whole game (alive again once the episode is won).
// createFete(...) is the challenge itself, played on that feast.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sabar, subEngine, shaker, lambe, bass, kora, voice, tama, hooves, chime, latency } from "./audio.js";
import { noOutline } from "./toon.js";
import { buildKing, buildHorse, KING, HORSE, SADDLE, mergeByMaterial } from "./figures.js";

// ---------------------------------------------------------------------------------------------------------------
// The feast: the people of the village, frozen until the colour reaches them
// ---------------------------------------------------------------------------------------------------------------

// Everything is laid out in the feast's own frame: the circle's middle at 0, the drummers on its far side (-z),
// facing the circle and the way the Brak comes in (+z). Alkebu stands among the drummers, at the lead drum.
const ALKEBU = { x: 0, z: -4.2 };
const DRUMMERS = [[-3.3, -3.3], [-1.75, -4.5], [1.75, -4.5], [3.3, -3.3]];
const SINGERS = [-0.62, -0.31, 0, 0.31, 0.62].map((a) => [6.8 * Math.sin(a), -6.8 * Math.cos(a)]);
// The dancers wait at the edge of the crowd, then leap into the circle when their rhythm comes
// (to the sides, out of the camera's way); they leap in as soon as their section comes, if the colour is warm enough
const DANCERS = [
	{ home: [-7.1, -0.7], stage: [-1.9, -0.4] },
	{ home: [7.1, -1], stage: [1.9, -0.7] },
	{ home: [-6.4, 1.9], stage: [0, -1.3] },
];
const DANCER_REACH = 5.2;
// The Brak waits on his horse beyond the crowd, then rides into the circle and stops before the drums
const BRAK_HOME = [0, 13];
const BRAK_STAGE = [0, 3.2];
// The crowd stands in two rows around the circle, leaving the way in open (and room for the camera)
const GAP = 0.8;
// When the colour has to have reached each group, by section of the song (1 drummers, 2 singers, 3 dancers, 4 the Brak)
export const FINAL = 30;

const SKINS = ["#4a2c1c", "#5a3624", "#3b2416", "#6b4228", "#43281a"];
const CLOTH = ["#2c4f8f", "#c8322a", "#e9b730", "#2f9e55", "#7a3b8f", "#f1e6cc", "#d9701e", "#1f6f78", "#b0306a", "#f4efe4"];

function coloured(geo, color) {
	const c = new THREE.Color(color);
	const n = geo.attributes.position.count;
	const a = new Float32Array(n * 3);
	for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
	geo.setAttribute("color", new THREE.BufferAttribute(a, 3));
	return geo;
}

// A villager of the feast, facing +z with the feet at 0: one mesh for the body, one for each arm (and leg, for a dancer).
// Every part carries its colour in its vertices, so the whole crowd shares one material
function villager(mat, rand, { woman, dancer = false, drum = false }) {
	const pick = (list) => list[Math.floor(rand() * list.length)];
	const skin = pick(SKINS), robe = pick(CLOTH), wrap = pick(CLOTH.filter((c) => c !== robe));
	const parts = [];
	const add = (geo, color) => parts.push(coloured(geo, color));
	if (dancer) {
		add(new THREE.CylinderGeometry(0.19, 0.27, 0.55, 10).translate(0, 1.07, 0), robe);
		add(new THREE.CylinderGeometry(0.25, 0.42, 0.52, 12).translate(0, 0.62, 0), wrap);
	} else add(new THREE.CylinderGeometry(0.2, 0.45, 1.27, 12).translate(0, 0.66, 0), robe);
	add(new THREE.SphereGeometry(0.27, 10, 8).scale(1, 0.5, 0.72).translate(0, 1.3, 0), robe);
	add(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 6).translate(0, 1.42, 0), skin);
	add(new THREE.SphereGeometry(0.17, 12, 10).scale(0.95, 1.08, 1).translate(0, 1.6, 0), skin);
	if (woman) {
		// The head wrap, tall and knotted at the back
		add(new THREE.CylinderGeometry(0.21, 0.17, 0.26, 10).rotateX(-0.3).translate(0, 1.79, -0.04), wrap);
		add(new THREE.SphereGeometry(0.1, 8, 6).translate(0, 1.9, -0.14), wrap);
	} else add(new THREE.CylinderGeometry(0.15, 0.17, 0.12, 10).translate(0, 1.75, 0), rand() < 0.5 ? wrap : "#f4efe4");
	if (drum) {
		// A sabar strapped at the waist, tilted toward the circle
		const wood = new THREE.CylinderGeometry(0.19, 0.11, 1, 12).translate(0, -0.15, 0);
		const skinTop = new THREE.CylinderGeometry(0.195, 0.195, 0.04, 12).translate(0, 0.36, 0);
		const band = new THREE.CylinderGeometry(0.196, 0.19, 0.07, 12).translate(0, 0.24, 0);
		for (const [g, c] of [[wood, "#8a4f2a"], [skinTop, "#f1dfb8"], [band, "#c8322a"]]) add(g.rotateX(0.38).translate(0, 0.8, 0.42), c);
	}
	const g = new THREE.Group();
	const inner = new THREE.Group();
	g.add(inner);
	const mesh = (geos) => {
		const m = new THREE.Mesh(mergeGeometries(geos), mat);
		m.castShadow = true;
		return m;
	};
	inner.add(mesh(parts));
	const limb = (pivot, geos) => {
		const p = new THREE.Group();
		p.position.set(...pivot);
		p.add(mesh(geos));
		inner.add(p);
		return p;
	};
	const arms = [-1, 1].map((s) =>
		limb([s * 0.31, 1.33, 0], [coloured(new THREE.CapsuleGeometry(0.075, 0.42, 3, 8).translate(0, -0.27, 0), robe), coloured(new THREE.SphereGeometry(0.075, 8, 6).translate(0, -0.6, 0), skin)]),
	);
	const legs = dancer
		? [-1, 1].map((s) =>
			limb([s * 0.12, 0.82, 0], [coloured(new THREE.CapsuleGeometry(0.075, 0.6, 3, 8).translate(0, -0.42, 0), skin), coloured(new THREE.BoxGeometry(0.12, 0.07, 0.24).translate(0, -0.8, 0.06), skin)]),
		)
		: null;
	for (const p of parts) p.dispose();
	return { g, inner, arms, legs };
}

export function createFeast({ scene, mat, height, center, dir, count = 22, avoid = [], block = () => {} }) {
	const cos = Math.cos(dir), sin = Math.sin(dir);
	// From the feast's frame to the world, standing on the ground
	const W = (lx, lz, out = new THREE.Vector3()) => {
		const x = center.x + lx * cos + lz * sin, z = center.z - lx * sin + lz * cos;
		return out.set(x, height(x, z), z);
	};
	const yaw = (fx, fz, tx, tz) => dir + Math.atan2(tx - fx, tz - fz);
	const rand = (() => {
		let s = 7;
		return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296;
	})();
	const crowdMat = mat("#ffffff", { vertexColors: true });
	const figures = [];
	const alkebuAt = W(ALKEBU.x, ALKEBU.z);

	function place(f, lx, lz, look = [0, 0.5]) {
		f.lx = lx;
		f.lz = lz;
		W(lx, lz, f.g.position);
		f.g.rotation.y = yaw(lx, lz, ...look);
		f.d = Math.hypot(lx - ALKEBU.x, lz - ALKEBU.z);
	}
	function add(role, section, lx, lz, opts, look) {
		const f = { role, section, alive: false, pop: 0, ph: rand() * 10, frozen: rand() * 4, leap: 0, ...villager(crowdMat, rand, opts) };
		place(f, lx, lz, look);
		scene.add(f.g);
		figures.push(f);
		return f;
	}
	for (const [x, z] of DRUMMERS) {
		add("drum", 1, x, z, { woman: false, drum: true }, [0, 0.5]);
		block(...xz(x, z), 0.5);
	}
	for (const [x, z] of SINGERS) {
		add("sing", 2, x, z, { woman: true }, [0, 0]);
		block(...xz(x, z), 0.45);
	}
	const dancers = DANCERS.map(({ home, stage }) => {
		const f = add("dance", 3, ...home, { woman: true, dancer: true }, [0, 0]);
		f.home = home;
		f.stage = stage;
		return f;
	});
	// The crowd: front row and back row, on both sides of the way in; never on a hut nor on a dancer's waiting spot
	const spots = [];
	for (let i = 0; spots.length < count && i < count * 6; i++) {
		const side = i % 2 ? 1 : -1;
		const row = Math.floor(i / 2) % 2;
		const k = Math.floor(i / 4);
		const a = GAP + ((k * 0.61 + row * 0.3) % 1) * (2.2 - GAP);
		const r = row ? 9.4 : 7.9;
		const x = side * r * Math.sin(a), z = r * Math.cos(a);
		const [wx, wz] = xz(x, z);
		if (avoid.some((h) => Math.hypot(h.x - wx, h.z - wz) < (h.r || 2.8))) continue;
		if (DANCERS.some((d) => Math.hypot(d.home[0] - x, d.home[1] - z) < 1.3)) continue;
		if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 1.1)) continue;
		spots.push([x, z]);
	}
	for (const [x, z] of spots) {
		const d = Math.hypot(x - ALKEBU.x, z - ALKEBU.z);
		add(rand() < 0.65 ? "clap" : "cheer", d <= 9.6 ? 3 : 4, x, z, { woman: rand() < 0.55 }, [0, 0]);
		block(...xz(x, z), 0.45);
	}
	function xz(lx, lz) {
		return [center.x + lx * cos + lz * sin, center.z - lx * sin + lz * cos];
	}

	// The Brak on his horse: the game's carved king, seated, on a horse dressed for the feast
	const brakMats = new Map();
	const brakMat = (colours) => (part) => {
		const key = colours[part] || "#8a6a4a";
		if (!brakMats.has(key)) brakMats.set(key, mat(key));
		return brakMats.get(key);
	};
	const horse = buildHorse(brakMat({ ...HORSE, coat: "#f1ead8", dark: "#c9bfae", mane: "#2a2320", blanket: "#2c4f8f", trim: "#e9b730" }));
	const king = buildKing(brakMat({ ...KING, robe: "#f4efe4", trim: "#e9b730", hat: "#2c4f8f", sash: "#c8322a" }), true);
	mergeByMaterial(horse);
	mergeByMaterial(king);
	// Rearing turns the horse on its hind legs: the pivot sits there
	const brak = new THREE.Group();
	const rear = new THREE.Group();
	rear.position.z = -0.75;
	const body = new THREE.Group();
	body.position.z = 0.75;
	body.add(horse, king);
	rear.add(body);
	brak.add(rear);
	brak.scale.setScalar(0.9);
	scene.add(brak);
	const rider = { lx: BRAK_HOME[0], lz: BRAK_HOME[1], alive: false, pop: 0, rear: 0, here: false, d: 0 };
	function placeBrak() {
		W(rider.lx, rider.lz, brak.position);
		brak.rotation.y = rider.here ? yaw(rider.lx, rider.lz, ALKEBU.x, ALKEBU.z) : yaw(rider.lx, rider.lz, ...BRAK_STAGE);
		rider.d = Math.hypot(rider.lx - ALKEBU.x, rider.lz - ALKEBU.z);
	}
	placeBrak();

	// ---------- How each of them moves to the music ----------
	// t: the song in beats. A frozen figure keeps the pose it had when the Oubli took it, in mid-gesture.
	function pose(f, t, energy) {
		const [L, R] = f.arms;
		const beat = t % 1;
		const hit = Math.exp(-beat * 7);
		let y = 0;
		if (f.role === "drum") {
			// Hand and stick by turns, on the eighths
			const half = (t * 2) % 2;
			const left = Math.exp(-(half % 1) * 6) * (half < 1 ? 1 : 0.15);
			const right = Math.exp(-(half % 1) * 6) * (half >= 1 ? 1 : 0.15);
			L.rotation.set(-1.05 + left * 0.6, 0, -0.25);
			R.rotation.set(-1.05 + right * 0.6, 0, 0.25);
			y = 0.03 * hit;
			f.inner.rotation.x = 0.08 + 0.04 * hit;
		} else if (f.role === "sing") {
			// Clapping on the beat, swaying from side to side
			L.rotation.set(-1.15, 0, -0.32 + 0.3 * hit);
			R.rotation.set(-1.15, 0, 0.32 - 0.3 * hit);
			f.inner.rotation.z = Math.sin((t + f.ph) * Math.PI * 0.5) * 0.09;
			y = 0.02 * hit;
		} else if (f.role === "clap") {
			const k = 0.5 + energy * 0.5;
			L.rotation.set(-1.0 - 0.3 * k, 0, -0.3 + 0.28 * hit);
			R.rotation.set(-1.0 - 0.3 * k, 0, 0.3 - 0.28 * hit);
			y = 0.05 * hit * k + (energy > 0.85 ? Math.abs(Math.sin(t * Math.PI)) * 0.18 : 0);
		} else if (f.role === "cheer") {
			// Arms up, waving
			const w = Math.sin((t + f.ph) * Math.PI);
			L.rotation.set(-0.3, 0, -2.5 - 0.35 * w);
			R.rotation.set(-0.3, 0, 2.5 - 0.35 * w);
			y = 0.06 * hit + (energy > 0.85 ? Math.abs(Math.sin(t * Math.PI)) * 0.22 : 0);
		} else if (f.role === "dance") {
			// The sabar dance: the knees kick up on the eighths, the arms fly, the body leans back
			const e8 = (t * 2) % 2;
			const kick = Math.sin(Math.min(1, (e8 % 1) * 1.6) * Math.PI);
			f.legs[0].rotation.x = e8 < 1 ? -1.45 * kick : 0.1;
			f.legs[1].rotation.x = e8 >= 1 ? -1.45 * kick : 0.1;
			const s = Math.sin(t * Math.PI + f.ph);
			L.rotation.set(-1.9 + 0.9 * s, 0, -0.9 - 0.4 * s);
			R.rotation.set(-1.9 - 0.9 * s, 0, 0.9 - 0.4 * s);
			f.inner.rotation.x = -0.12 - 0.08 * kick;
			y = 0.14 * kick;
		}
		f.inner.position.y = y + f.leap * 0.75 * Math.sin(Math.min(1, 1 - f.leap) * Math.PI + 0.001);
	}

	// Freezes everyone where they stand
	function freeze() {
		for (const f of figures) {
			f.alive = false;
			pose(f, f.frozen, 0);
		}
		rider.alive = false;
	}
	function reset() {
		for (const f of dancers) place(f, ...f.home);
		rider.lx = BRAK_HOME[0];
		rider.lz = BRAK_HOME[1];
		rider.here = false;
		rider.rear = 0;
		rear.rotation.x = 0;
		placeBrak();
		freeze();
	}
	// As it stays once the episode is won: the dancers in the circle, the Brak before the drums
	function settle() {
		for (const f of dancers) place(f, ...f.stage);
		rider.lx = BRAK_STAGE[0];
		rider.lz = BRAK_STAGE[1];
		rider.here = true;
		placeBrak();
		block(brak.position.x, brak.position.z, 1.2);
	}
	reset();

	// t: the song in beats; radius: how far the colour reaches from Alkebu; section: how far the song has gone;
	// energy: 0 to 1, how hot the circle is; onWake(figure position): someone comes back to life
	const _v = new THREE.Vector3();
	function update(dt, { t, radius, section, energy = 0.5, onWake = null }) {
		for (const f of figures) {
			const d = f.role === "dance" ? DANCER_REACH : f.d;
		const reached = section >= f.section && d < radius - 0.2;
			if (reached && !f.alive) {
				f.alive = true;
				f.pop = 1;
				onWake?.(f.g.position);
			} else if (!reached && f.alive && d > radius + 0.3) {
				// The grey takes it back, in the pose it had
				f.alive = false;
				f.frozen = t;
			}
			if (f.alive && f.role === "dance") {
				// Into the circle, then dancing round her own spot
				const [sx, sz] = f.stage;
				const dx = sx - f.lx, dz = sz - f.lz, d = Math.hypot(dx, dz);
				if (d > 0.05) {
					const step = Math.min(d, dt * 3.2);
					place(f, f.lx + (dx / d) * step, f.lz + (dz / d) * step, f.stage.map((v, i) => v + (i ? dz : dx)));
				} else f.g.rotation.y += dt * 2.2;
			}
			f.pop = Math.max(0, f.pop - dt * 2.5);
			f.leap = Math.max(0, f.leap - dt * 1.6);
			f.inner.scale.setScalar(1 + Math.sin(f.pop * Math.PI) * 0.16);
			pose(f, f.alive ? t + f.ph * 0.02 : f.frozen, energy);
		}
		// The Brak
		const reached = section >= 4 && rider.d < radius - 0.5;
		if (reached && !rider.alive) {
			rider.alive = true;
			rider.pop = 1;
			onWake?.(brak.position);
		} else if (!reached && rider.alive && rider.d > radius + 0.5) rider.alive = false;
		if (rider.alive && !rider.here) {
			const [sx, sz] = BRAK_STAGE;
			const dx = sx - rider.lx, dz = sz - rider.lz, d = Math.hypot(dx, dz);
			const step = Math.min(d, dt * 1.25);
			rider.lx += (dx / d) * step;
			rider.lz += (dz / d) * step;
			if (d - step < 0.02) rider.here = true;
			placeBrak();
		}
		const walking = rider.alive && !rider.here;
		body.position.y = walking ? Math.abs(Math.sin(t * Math.PI)) * 0.08 : 0;
		rider.pop = Math.max(0, rider.pop - dt * 2.5);
		rider.rear = Math.max(0, rider.rear - dt * 0.55);
		rear.rotation.x = -Math.sin(Math.min(1, rider.rear) * Math.PI) * 0.62;
		brak.scale.setScalar(0.9 * (1 + Math.sin(rider.pop * Math.PI) * 0.08));
		return _v;
	}

	return {
		figures,
		brak,
		rider,
		alkebuAt,
		// Alkebu faces the circle from the lead drum
		facing: dir,
		W,
		update,
		freeze,
		reset,
		settle,
		// The dancers leap on a golden stroke; the horse rears at the end
		leap: () => dancers.forEach((f, i) => f.alive && (f.leap = 1 - i * 0.08)),
		rearUp: () => (rider.rear = 1),
		awake: (role) => {
			const of = figures.filter((f) => f.role === role || (role === "crowd" && (f.role === "clap" || f.role === "cheer")));
			return of.length ? of.filter((f) => f.alive).length / of.length : 0;
		},
	};
}

// ---------------------------------------------------------------------------------------------------------------
// The challenge: the song, the lanes, the colour
// ---------------------------------------------------------------------------------------------------------------

const BPM = 116;
const EIGHTH = 60 / BPM / 2;
const BAR = EIGHTH * 8;
const START = 0.5;
const at = (bar, pos) => START + (bar * 8 + pos) * EIGHTH;
const LANES = [
	{ code: "KeyD", label: "D", name: "grave", color: "#3fbf6a", stroke: "main", pitch: 0.82, hand: 0 },
	{ code: "KeyF", label: "F", name: "aigu", color: "#f2c230", stroke: "main", pitch: 1.2, hand: 1 },
	{ code: "KeyJ", label: "J", name: "baguette", color: "#e0453a", stroke: "baguette", pitch: 1, hand: 1 },
	{ code: "KeyK", label: "K", name: "claqué", color: "#4a74e8", stroke: "claque", pitch: 1, hand: 0 },
];
// Seconds around a stroke that count, and how late it may still be hit
const PERFECT = 0.065;
const GOOD = 0.14;
const LATE = 0.16;
// The feast's warmth: where it starts, what a stroke gives, what a missed one takes
const GAUGE_START = 0.38;
const GAIN = { perfect: 0.045, good: 0.028 };
const MISS = 0.065;
const WRONG = 0.025;
// How hot the circle is once she strings this many strokes
const FIRE = 16;
// The song, one string per bar, one character per eighth. "." rest, "0" to "3" a lane, "A" to "D" a golden stroke
// on that lane (the dancers leap), "w" lanes 0 and 2 together, "y" lanes 1 and 3, "Z" the last stroke, both hands.
// Bar 0 is the count-in. Each section wakes one more part of the feast.
const SECTIONS = [
	{ from: 1, title: "Les tambours se réveillent", cap: 4.6 },
	{ from: 7, title: "Les chanteuses reprennent", cap: 6.4 },
	{ from: 13, title: "Les danseuses entrent dans le cercle", cap: 10 },
	{ from: 19, title: "Le Brak arrive !", cap: 24 },
];
const CHART = [
	// The low hand alone, then the high one answers
	"0...0...", "0...1...", "0...1.1.", "0.0.1...", "0.1.0.1.", "0.1.0.A.",
	// The stick comes in
	"0.1.2...", "0.1.2.2.", "2.0.2.1.", "0.1.2.1.", "0.2.1.2.", "0.1.2.B.",
	// Slaps on the off-beats: the dancers leap on each golden one
	"D..0.1..", "D..0.12.", "D.0..1.2", "0.1.D.D.", "D..0.12.", "D.D.D.D.",
	// Everything at once while the Brak rides in
	"01.01.2.", "01.01.2D", "w...y...", "23.23.01", "0123.D..", "w.y.w.yD",
	"Z.......",
];
const LAST = CHART.length;
const CODES = { A: [0], B: [1], C: [2], D: [3], w: [0, 2], y: [1, 3], Z: [0, 1] };

function buildChart() {
	const notes = [];
	CHART.forEach((row, i) =>
		[...row].forEach((c, pos) => {
			if (c === ".") return;
			const lanes = /[0-3]/.test(c) ? [Number(c)] : CODES[c];
			for (const lane of lanes) notes.push({ t: at(i + 1, pos), lane, accent: /[A-DZ]/.test(c), last: c === "Z", done: null });
		}),
	);
	return notes.sort((a, b) => a.t - b.t);
}

// The band, part by part, each on its own volume so it only sounds once its players are awake
const N = { A1: 55, C2: 65.41, D2: 73.42, A2: 110, C3: 130.81, D3: 146.83, E3: 164.81, G3: 196, A3: 220, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C5: 523.25, D5: 587.33 };
const CHORDS = [
	{ root: N.D2, tones: [N.D3, N.A3, N.D4, N.F4] },
	{ root: N.D2, tones: [N.D3, N.A3, N.D4, N.F4] },
	{ root: N.C2, tones: [N.C3, N.G3, N.C4, N.E4] },
	{ root: N.A1, tones: [N.A2, N.E3, N.A3, N.C4] },
];
const ARP = [0, 1, 2, 1, 3, 1, 2, 1];
const PHRASES = [
	[[0, N.A4, 2], [2, N.A4, 1], [3, N.C5, 1], [4, N.A4, 2], [6, N.G4, 2], [8, N.F4, 2], [10, N.G4, 1], [11, N.A4, 1], [12, N.D4, 4]],
	[[0, N.D5, 2], [2, N.C5, 1], [3, N.A4, 1], [4, N.C5, 2], [6, N.A4, 2], [8, N.G4, 1], [9, N.A4, 1], [10, N.G4, 1], [11, N.F4, 1], [12, N.D4, 4]],
];
// The women's ululation, the youyou of the feasts
function youyou(e, when, length = 12) {
	for (let k = 0; k < length; k++) voice(e, k % 2 ? 1046 : 880, when + k * 0.06, 0.05);
}
const clap = (e, when, v = 1) => sabar(e, "claque", when, 0.32 * v, 1.75);

function buildBacking() {
	const ev = [];
	const add = (t, layer, play) => ev.push({ t, layer, play });
	for (let b = 0; b < 4; b++) add(at(0, b * 2), "base", (e, w) => shaker(e, w, true));
	const end = LAST + 2;
	for (let bar = 1; bar < end; bar++) {
		const chord = CHORDS[(bar - 1) % 4];
		const s = SECTIONS.findLastIndex((x) => bar >= x.from) + 1;
		for (let p = 0; p < 8; p++) add(at(bar, p), "base", (e, w) => shaker(e, w, p % 2 === 0));
		for (const p of [0, 3, 4]) add(at(bar, p), "base", (e, w) => lambe(e, w, p === 0 ? 1 : 0.7));
		// The other drums of the circle
		for (const [p, stroke, pitch, v] of [[0, "main", 0.8, 0.7], [2, "claque", 1, 0.5], [3, "main", 1.2, 0.55], [4, "baguette", 1, 0.5], [5, "main", 1.2, 0.45], [6, "claque", 1, 0.55], [7, "baguette", 1.1, 0.35]]) {
			add(at(bar, p), "drum", (e, w) => sabar(e, stroke, w, v, pitch));
		}
		// Bass and kora under the singers
		add(at(bar, 0), "harm", (e, w) => bass(e, chord.root, w, 0.9));
		add(at(bar, 4), "harm", (e, w) => bass(e, chord.root, w, 0.5));
		add(at(bar, 7), "harm", (e, w) => bass(e, chord.root * 2, w, 0.25));
		ARP.forEach((k, p) => add(at(bar, p), "harm", (e, w) => kora(e, chord.tones[k], w, p % 2 ? 0.6 : 0.9)));
		if (bar % 2 === 1) for (const [p, f, len] of PHRASES[((bar - 1) / 2) % 2]) add(at(bar, p), "voice", (e, w) => voice(e, f, w, len * EIGHTH * 0.92));
		// The talking drum calls the dancers
		add(at(bar, 6), "dance", (e, w) => tama(e, 300, w, 0.7));
		add(at(bar, 7), "dance", (e, w) => tama(e, 380, w, 0.8));
		if (s >= 3 && bar % 4 === 1) add(at(bar, 0), "dance", (e, w) => youyou(e, w));
		// The crowd claps on two and four, and doubles it once the Brak is there
		for (const p of s >= 4 ? [2, 3, 6, 7] : [2, 6]) add(at(bar, p), "crowd", (e, w) => clap(e, w));
		if (s >= 4 && bar < LAST) for (let p = 0; p < 8; p += 2) add(at(bar, p), "horse", (e, w) => hooves(e, w));
	}
	// The end: everyone lands on D together
	add(at(end, 0), "all", (e, w) => {
		lambe(e, w, 1.2);
		bass(e, N.D2, w, 2.4);
		CHORDS[0].tones.forEach((f, i) => kora(e, f, w + i * 0.035, 1));
		voice(e, N.D4, w, 1.8);
		youyou(e, w + 0.2, 24);
	});
	return ev.sort((a, b) => a.t - b.t);
}

export function createFete({ feast, spot, alkebu, engine, hud, bonus = false, again = false, onWin, onLose }) {
	const canvas = hud.querySelector("canvas");
	const g = canvas.getContext("2d");
	const sectionEl = hud.querySelector(".zf-section");
	const gaugeEl = hud.querySelector(".zf-gauge i");
	const scoreEl = hud.querySelector(".zf-score");
	const bannerEl = hud.querySelector(".zf-banner");
	const touch = matchMedia("(pointer: coarse)").matches;

	const chart = buildChart();
	const backing = buildBacking();
	let state = "intro";
	let introT = 0;
	const INTRO = again ? 1.6 : 4.2;
	let clock = 0;
	let startCtx = 0;
	let evNext = 0;
	let gauge = GAUGE_START;
	let radius = 0;
	let section = 0;
	let combo = 0;
	let fired = false;
	let endT = 0;
	let glow = 0;
	let energy = 0.4;
	const stats = { perfect: 0, good: 0, miss: 0, maxCombo: 0, score: 0, total: chart.length };
	const flash = [0, 0, 0, 0];
	let judge = { text: "", color: "#fff", age: 9 };
	const from = feast.alkebuAt;

	// Each part of the band on its own volume
	const buses = engine ? Object.fromEntries(["base", "drum", "harm", "voice", "dance", "crowd", "horse", "all"].map((k) => [k, subEngine(engine, 0)])) : null;
	const setBus = (k, v, tc = 0.15) => buses && buses[k].gain.gain.setTargetAtTime(v, engine.ctx.currentTime, tc);

	// ---------- In the world: rings of colour from her drum, sparks where someone wakes, cloth thrown up at the end ----------
	const fx = new THREE.Group();
	feast.brak.parent.add(fx);
	const ringGeo = new THREE.RingGeometry(0.86, 1, 56).rotateX(-Math.PI / 2);
	const rings = Array.from({ length: 10 }, () => {
		const m = new THREE.Mesh(ringGeo, noOutline(new THREE.MeshBasicMaterial({ color: "#ffd36a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
		m.visible = false;
		fx.add(m);
		return { m, age: 9, life: 1, size: 1 };
	});
	let ringNext = 0;
	function ring(at, size, color, life = 0.7) {
		const r = rings[ringNext++ % rings.length];
		r.m.position.set(at.x, at.y + 0.08, at.z);
		r.m.material.color.set(color);
		r.m.visible = true;
		Object.assign(r, { age: 0, life, size });
	}
	const CONFETTI = 180;
	const confGeo = new THREE.BufferGeometry();
	const confPos = new Float32Array(CONFETTI * 3);
	const confCol = new Float32Array(CONFETTI * 3);
	const confVel = [];
	for (let i = 0; i < CONFETTI; i++) {
		const c = new THREE.Color(CLOTH[i % CLOTH.length]);
		confCol.set([c.r, c.g, c.b], i * 3);
		confVel.push(new THREE.Vector3());
	}
	confGeo.setAttribute("position", new THREE.BufferAttribute(confPos, 3));
	confGeo.setAttribute("color", new THREE.BufferAttribute(confCol, 3));
	const confetti = new THREE.Points(confGeo, new THREE.PointsMaterial({ size: 0.32, vertexColors: true, transparent: true, depthWrite: false }));
	confetti.visible = false;
	confetti.frustumCulled = false;
	fx.add(confetti);
	let confT = 0;
	function throwConfetti() {
		const c = feast.W(0, 0);
		for (let i = 0; i < CONFETTI; i++) {
			const a = Math.random() * Math.PI * 2, r = Math.random() * 9;
			confPos.set([c.x + Math.cos(a) * r, c.y + 1.5, c.z + Math.sin(a) * r], i * 3);
			confVel[i].set((Math.random() - 0.5) * 3, 7 + Math.random() * 6, (Math.random() - 0.5) * 3);
		}
		confetti.visible = true;
		confT = 0;
	}

	// ---------- The camera: a few shots, one per section, gliding from one to the next ----------
	const SHOTS = [
		{ pos: [2.9, 4.3, 6.9], look: [0, 0.5, -2.6] },
		{ pos: [-3.3, 4.7, 7.1], look: [0, 0.6, -2.8] },
		{ pos: [3.6, 3.6, 7.2], look: [0, 0.8, -1.8] },
		{ pos: [9.6, 6.8, 4.2], look: [0, 0.6, 1.4] },
	];
	const FAR = { pos: [9, 23, 27], look: [0, 0, -1] };
	const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
	const want = new THREE.Vector3(), wantLook = new THREE.Vector3();
	const local = (p, out) => {
		feast.W(p[0], p[2], out);
		out.y = feast.alkebuAt.y + p[1];
		return out;
	};
	local(FAR.pos, camPos);
	local(FAR.look, camLook);
	let shot = SHOTS[0];

	// ---------- The lanes at the bottom of the screen ----------
	let W = 0, H = 0, dpr = 1;
	function resize() {
		dpr = Math.min(devicePixelRatio, 2);
		W = Math.min(460, innerWidth * 0.94);
		H = Math.min(innerHeight * 0.4, 330);
		canvas.style.width = `${W}px`;
		canvas.style.height = `${H}px`;
		canvas.width = W * dpr;
		canvas.height = H * dpr;
	}
	resize();
	addEventListener("resize", resize);

	function draw() {
		g.setTransform(dpr, 0, 0, dpr, 0, 0);
		g.clearRect(0, 0, W, H);
		// The lanes give way to the feast at the end
		if (state === "intro" || state === "end") return;
		const lw = W / 4;
		const hitY = H - 52;
		const speed = (hitY + 20) / 1.25;
		const R = Math.min(lw * 0.3, 25);
		// A dark veil that fades out upward, so the notes read over the feast
		const veil = g.createLinearGradient(0, 0, 0, H);
		veil.addColorStop(0, "rgba(20,12,8,0)");
		veil.addColorStop(0.55, "rgba(20,12,8,0.28)");
		veil.addColorStop(1, "rgba(20,12,8,0.6)");
		g.fillStyle = veil;
		g.fillRect(0, 0, W, H);
		for (let i = 0; i < 4; i++) {
			const cx = (i + 0.5) * lw;
			g.strokeStyle = "rgba(255,255,255,0.12)";
			g.lineWidth = 1;
			g.beginPath();
			g.moveTo(cx, 0);
			g.lineTo(cx, hitY);
			g.stroke();
			// The pad: lights up when struck
			const f = flash[i];
			g.beginPath();
			g.arc(cx, hitY, R, 0, Math.PI * 2);
			g.fillStyle = f > 0 ? `rgba(255,255,255,${0.25 + f * 0.5})` : "rgba(20,12,8,0.55)";
			g.fill();
			g.lineWidth = 3;
			g.strokeStyle = LANES[i].color;
			g.stroke();
			g.fillStyle = "#fff";
			g.textAlign = "center";
			g.textBaseline = "middle";
			if (!touch) {
				g.font = `700 ${Math.round(R * 0.7)}px "DM Sans", sans-serif`;
				g.fillText(LANES[i].label, cx, hitY + 1);
			}
			g.font = `600 11px "DM Sans", sans-serif`;
			g.fillStyle = "rgba(255,255,255,0.85)";
			g.fillText(LANES[i].name, cx, hitY + R + 13);
		}
		// The strokes coming down
		for (const n of chart) {
			const y = hitY - (n.t - clock) * speed;
			if (y < -30) break;
			if (n.done === "hit" || n.done === "skip") continue;
			if (y > H + 30) continue;
			const cx = (n.lane + 0.5) * lw;
			const r = n.accent ? R * 0.95 : R * 0.72;
			g.globalAlpha = n.done === "miss" ? 0.3 : 1;
			if (n.accent) {
				g.beginPath();
				g.arc(cx, y, r + 6, 0, Math.PI * 2);
				g.fillStyle = "rgba(255,214,90,0.35)";
				g.fill();
			}
			g.beginPath();
			g.arc(cx, y, r, 0, Math.PI * 2);
			g.fillStyle = LANES[n.lane].color;
			g.fill();
			g.lineWidth = n.accent ? 4 : 2.5;
			g.strokeStyle = n.accent ? "#ffe08a" : "rgba(255,255,255,0.9)";
			g.stroke();
			g.globalAlpha = 1;
		}
		// What the last stroke was worth, and the run of good strokes
		if (judge.age < 0.7) {
			const k = judge.age / 0.7;
			g.globalAlpha = 1 - k;
			g.font = `400 ${Math.round(26 + 8 * (1 - k))}px "Lilita One", sans-serif`;
			g.fillStyle = judge.color;
			g.strokeStyle = "rgba(30,15,5,0.8)";
			g.lineWidth = 4;
			g.strokeText(judge.text, W / 2, hitY - 70 - k * 14);
			g.fillText(judge.text, W / 2, hitY - 70 - k * 14);
			g.globalAlpha = 1;
		}
		if (combo >= 4) {
			g.font = `400 20px "Lilita One", sans-serif`;
			g.fillStyle = combo >= FIRE ? "#ffb21f" : "#fff";
			g.strokeStyle = "rgba(30,15,5,0.8)";
			g.lineWidth = 4;
			g.strokeText(`${combo} d'affilée`, W / 2, hitY - 104);
			g.fillText(`${combo} d'affilée`, W / 2, hitY - 104);
		}
	}

	function banner(title, small = "", time = 2.2) {
		bannerEl.innerHTML = `${title}${small ? `<small>${small}</small>` : ""}`;
		bannerEl.classList.add("on");
		clearTimeout(banner.timer);
		banner.timer = setTimeout(() => bannerEl.classList.remove("on"), time * 1000);
	}
	function drawTop() {
		sectionEl.textContent = state === "intro" ? "Le grand sabar du Brak" : section ? `${section} sur 4 · ${SECTIONS[section - 1].title}` : "Écoute le compte…";
		gaugeEl.style.setProperty("--g", `${(Math.max(0, gauge) * 100).toFixed(1)}%`);
		hud.classList.toggle("fire", combo >= FIRE);
		scoreEl.textContent = stats.score.toLocaleString("fr-FR");
	}

	// ---------- Playing ----------
	const songTime = () => (engine ? engine.ctx.currentTime - startCtx - latency(engine) : clock);
	function begin() {
		state = "play";
		clock = 0;
		if (engine) {
			startCtx = engine.ctx.currentTime + 0.05;
			setBus("base", 0.6, 0.05);
			setBus("all", 0.9, 0.05);
		}
		banner("Joue !", touch ? "Touche les ronds quand les notes y arrivent" : "D, F, J, K quand les notes touchent les ronds", 1.6);
	}
	function press(lane) {
		flash[lane] = 1;
		if (engine) sabar(engine, LANES[lane].stroke, engine.ctx.currentTime, 1, LANES[lane].pitch);
		alkebu.hit(LANES[lane].hand);
		if (state !== "play") return;
		const now = songTime();
		let best = null;
		for (const n of chart) {
			if (n.t - now > GOOD) break;
			if (n.done || n.lane !== lane || Math.abs(n.t - now) > GOOD) continue;
			if (!best || Math.abs(n.t - now) < Math.abs(best.t - now)) best = n;
		}
		if (best) return hit(best, now - best.t);
		// A stroke on the wrong drum while one was due breaks the run; a free stroke between them costs nothing
		if (chart.some((n) => !n.done && Math.abs(n.t - now) < GOOD)) {
			combo = 0;
			gauge -= WRONG * (bonus ? 0.5 : 1);
			show("Pas ce tambour", "#c9c4b8");
		}
	}
	function show(text, color) {
		judge = { text, color, age: 0 };
	}
	function hit(n, err) {
		const perfect = Math.abs(err) <= PERFECT;
		n.done = "hit";
		combo++;
		stats.maxCombo = Math.max(stats.maxCombo, combo);
		stats[perfect ? "perfect" : "good"]++;
		gauge = Math.min(1, gauge + GAIN[perfect ? "perfect" : "good"] * (n.accent ? 1.6 : 1));
		stats.score += Math.round((perfect ? 300 : 150) * (n.accent ? 2 : 1) * (1 + Math.min(3, Math.floor(combo / 10)) * 0.5));
		show(perfect ? "Parfait" : "Bien", perfect ? "#ffd36a" : "#ffffff");
		ring(from, Math.max(2.5, radius), n.accent ? "#ffb21f" : perfect ? "#ffd36a" : "#fff2d0", n.accent ? 0.9 : 0.6);
		if (n.accent) {
			feast.leap();
			if (engine) chime(engine, engine.ctx.currentTime, 0.35);
		}
		if (combo === FIRE && !fired) {
			fired = true;
			banner("Le cercle s'enflamme !", "", 1.4);
		}
	}
	function miss(n) {
		n.done = "miss";
		combo = 0;
		stats.miss++;
		gauge -= MISS * (bonus ? 0.5 : 1);
		show("Raté", "#a9acb2");
	}
	function onKey(e) {
		if (e.repeat) return;
		const lane = LANES.findIndex((l) => l.code === e.code);
		if (lane < 0) return;
		e.preventDefault();
		press(lane);
	}
	addEventListener("keydown", onKey);
	function onPointer(e) {
		const r = canvas.getBoundingClientRect();
		const lane = Math.max(0, Math.min(3, Math.floor(((e.clientX - r.left) / r.width) * 4)));
		e.preventDefault();
		press(lane);
	}
	canvas.addEventListener("pointerdown", onPointer);

	alkebu.setDrum(true);
	alkebu.lookAt(feast.W(0, 1).setY(feast.alkebuAt.y + 1.4));
	hud.hidden = false;
	if (!again) banner("Le grand sabar du Brak", "L'Oubli a figé la fête. Rends-lui son rythme.", 3.4);

	const rank = () => {
		const share = (stats.perfect + stats.good * 0.6) / stats.total;
		return share >= 0.85 ? "Maître du nder" : share >= 0.6 ? "Grand tambour" : "Tambour du village";
	};

	function update(dt) {
		for (let i = 0; i < 4; i++) flash[i] = Math.max(0, flash[i] - dt * 5);
		judge.age += dt;
		if (state === "intro") {
			introT += dt;
			if (introT >= INTRO) begin();
		} else if (state === "play" || state === "end") {
			clock = engine ? songTime() : clock + dt;
			// Only what is about to sound is scheduled, so losing stops the band within a beat
			if (engine) {
				const ahead = engine.ctx.currentTime - startCtx + 0.15;
				while (evNext < backing.length && backing[evNext].t < ahead) {
					const ev = backing[evNext++];
					ev.play(buses[ev.layer], startCtx + ev.t);
				}
			}
			if (state === "play") {
				if (update.auto) for (const n of chart) if (!n.done && n.t <= clock) press(n.lane);
				for (const n of chart) {
					if (n.t > clock) break;
					if (!n.done && n.t + LATE < clock) miss(n);
				}
				const bar = Math.floor((clock - START) / BAR);
				const s = SECTIONS.findLastIndex((x) => bar >= x.from) + 1;
				if (s !== section) {
					section = s;
					shot = SHOTS[s - 1];
					if (s > 1) banner(SECTIONS[s - 1].title, "", 2);
					if (s === 4 && engine) chime(engine, engine.ctx.currentTime, 0.6);
				}
				if (gauge <= 0) {
					// The grey has taken everything back: the feast freezes
					state = "lost";
					endT = 0;
					for (const k in buses || {}) setBus(k, 0, 0.12);
					banner("La fête s'est figée", "", 2);
				} else if (chart.every((n) => n.done)) {
					// The last stroke: the colour bursts over the whole village
					state = "end";
					endT = 0;
					shot = FAR;
					feast.rearUp();
					throwConfetti();
					if (engine) chime(engine, engine.ctx.currentTime, 1);
					banner("Le Waalo danse pour son Brak !", `${rank()} · ${stats.perfect} parfaits, ${stats.good} biens, ${stats.miss} ratés`, 4.6);
				}
			}
		}
		if (state === "lost") {
			endT += dt;
			gauge = 0;
			if (endT > 1.8) {
				finish();
				return onLose();
			}
		}
		if (state === "end") {
			endT += dt;
			if (endT > 5) {
				finish();
				return onWin({ ...stats, rank: rank() });
			}
		}

		// The colour: as far as the section allows, more or less of it with how well she plays
		const cap = section ? SECTIONS[section - 1].cap : 2.2;
		const target = state === "end" ? FINAL + 2 : state === "lost" ? 0 : state === "intro" ? 0 : cap * (0.4 + 0.6 * Math.max(0, gauge));
		radius += (target - radius) * (1 - Math.exp(-dt * (state === "end" ? 1.2 : 3.5)));
		glow += ((state === "end" ? 1 : section ? 0.6 : 0) - glow) * (1 - Math.exp(-dt * 2));
		spot.value.set(from.x, from.z, radius, glow);
		energy += ((state === "end" ? 1 : combo >= FIRE ? 1 : 0.45 + section * 0.08) - energy) * (1 - Math.exp(-dt * 3));
		const beats = Math.max(0, (clock - START) / (EIGHTH * 2));
		feast.update(dt, { t: beats, radius, section: state === "end" ? 5 : section, energy, onWake: (p) => ring(p, 1.6, "#ffd36a", 0.8) });
		// Each part of the band plays as loud as its players are awake
		if (buses && state === "play") {
			setBus("drum", 0.75 * feast.awake("drum"));
			setBus("harm", 0.7 * feast.awake("sing"));
			setBus("voice", 0.75 * feast.awake("sing"));
			setBus("dance", 0.8 * feast.awake("dance"));
			setBus("crowd", 0.9 * feast.awake("crowd"));
			setBus("horse", feast.rider.alive && !feast.rider.here ? 0.6 : 0);
		}
		if (buses && state === "end") for (const k of ["drum", "harm", "voice", "dance", "crowd"]) setBus(k, 0.8, 0.3);
		for (const r of rings) {
			if (r.age > r.life) {
				r.m.visible = false;
				continue;
			}
			r.age += dt;
			const k = r.age / r.life;
			r.m.scale.setScalar(0.3 + r.size * (1 - (1 - k) ** 2));
			r.m.material.opacity = 0.75 * (1 - k);
		}
		if (confetti.visible) {
			confT += dt;
			for (let i = 0; i < CONFETTI; i++) {
				const v = confVel[i];
				v.y -= 9 * dt;
				v.multiplyScalar(1 - dt * 0.6);
				confPos[i * 3] += v.x * dt;
				confPos[i * 3 + 1] = Math.max(from.y + 0.05, confPos[i * 3 + 1] + v.y * dt);
				confPos[i * 3 + 2] += v.z * dt;
			}
			confGeo.attributes.position.needsUpdate = true;
			if (confT > 6) confetti.visible = false;
		}
		draw();
		drawTop();
	}

	// The camera: the intro comes down from high over the frozen feast, then each section has its shot
	function view(dt) {
		const intro = state === "intro";
		const k = intro ? Math.min(1, introT / INTRO) : 1;
		local(shot.pos, want);
		local(shot.look, wantLook);
		if (intro) {
			const e = k * k * (3 - 2 * k);
			want.lerp(local(FAR.pos, _a), 1 - e);
			wantLook.lerp(local(FAR.look, _b), 1 - e);
		}
		const sway = Math.sin(performance.now() / 3200) * 0.35;
		want.x += sway;
		const s = intro ? 1 : 1 - Math.exp(-dt * (state === "end" ? 0.9 : 2.2));
		camPos.lerp(want, s);
		camLook.lerp(wantLook, s);
		return { pos: camPos, look: camLook };
	}
	const _a = new THREE.Vector3(), _b = new THREE.Vector3();

	let finished = false;
	function finish() {
		if (finished) return;
		finished = true;
		removeEventListener("keydown", onKey);
		removeEventListener("resize", resize);
		canvas.removeEventListener("pointerdown", onPointer);
		for (const k in buses || {}) setBus(k, 0, 0.4);
		hud.hidden = true;
		bannerEl.classList.remove("on");
		alkebu.setDrum(false);
		alkebu.lookAt(null);
	}

	return {
		get state() {
			return state;
		},
		get glow() {
			return glow;
		},
		update,
		view,
		stop() {
			finish();
			fx.removeFromParent();
		},
		// For the test scripts: as if she had played the whole song perfectly
		win() {
			for (const n of chart) n.done = n.done || "hit";
			stats.perfect = chart.length;
			finish();
			radius = FINAL + 2;
			spot.value.set(from.x, from.z, radius, 0);
			onWin({ ...stats, rank: rank() });
		},
		// For the test scripts: plays every stroke perfectly by itself
		set auto(on) {
			update.auto = on;
		},
		// For the test scripts: jumps to a section of the song (1 to 4), the strokes before it skipped
		skip(to) {
			if (state === "intro") begin();
			const t = at(SECTIONS[to - 1].from, 0) - 0.3;
			for (const n of chart) if (n.t < t + 0.3 && !n.done) n.done = "skip";
			if (engine) startCtx = engine.ctx.currentTime - t - latency(engine);
			clock = t;
			evNext = backing.findIndex((ev) => ev.t >= t);
			if (evNext < 0) evNext = backing.length;
			gauge = Math.max(gauge, 0.8);
		},
		peek: () => ({ state, clock: +clock.toFixed(2), section, gauge: +gauge.toFixed(3), radius: +radius.toFixed(2), combo, stats: { ...stats }, awake: { drum: feast.awake("drum"), sing: feast.awake("sing"), dance: feast.awake("dance"), crowd: feast.awake("crowd"), brak: feast.rider.alive } }),
	};
}
