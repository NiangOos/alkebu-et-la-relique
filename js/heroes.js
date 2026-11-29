// The nine heroes of the kingdoms that have a trial, carved in the same style as the figures of figures.js.
// Each one stands on its plinth facing +z, about 2.7 high, and holds what its trial is about.
// HEROES[id] = { build(mat), colors, stages, dark }: stages lists the parts that take their colours back
// together (props first, then the clothes, then the face), dark the parts carved in the darker stone.
import * as THREE from "three";
import { builder } from "./figures.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const cyl = (t, b, h, s = 10) => new THREE.CylinderGeometry(t, b, h, s);
const FACE = { lips: "#3a1a12", white: "#f4efe4", eye: "#15110d", brow: "#15110d" };

// The radius of a lathe profile at height y, to lay trims and beads on it
function radiusOf(profile, y0 = 0) {
	return (y) => {
		y -= y0;
		for (let i = 1; i < profile.length; i++) {
			const [r1, h1] = profile[i - 1], [r2, h2] = profile[i];
			if (y <= h2) return r1 + ((r2 - r1) * (y - h1)) / (h2 - h1 || 1);
		}
		return 0;
	};
}

// Upper arm in cloth (or bare), forearm and hand in skin
function arm(add, cloth, sh, el, ha, thick = 1) {
	add.ball(cloth, sh, 0.09 * thick);
	add.seg(cloth, sh, el, 0.085 * thick, 0.075 * thick);
	add.ball(cloth, el, 0.075 * thick);
	add.seg("skin", el, ha, 0.055 * thick, 0.045 * thick);
	add.ball("skin", ha, 0.058 * thick);
}

// Neck and head with its face. Returns the head's centre and a function giving points on its surface.
function head(add, neckY, { R = 0.18, sc = V(0.92, 1.07, 0.98), neck = 0.075, ...face } = {}) {
	add.seg("skin", V(0, neckY - 0.04, 0), V(0, neckY + 0.12, 0.01), neck, neck * 0.95);
	const c = V(0, neckY + 0.28, 0.02);
	add.ball("skin", c, R, sc.x, sc.y, sc.z);
	add.face(c, R, sc, face);
	const on = (yaw, pitch, out = 0) => c.clone().add(V(Math.sin(yaw) * Math.cos(pitch) * sc.x, Math.sin(pitch) * sc.y, Math.cos(yaw) * Math.cos(pitch) * sc.z).multiplyScalar(R + out));
	return { c, R, sc, on };
}

// Hair or a cap hugging the skull: a slice of sphere over the head
function cap(add, part, h, t1 = 1.05, tilt = -0.45, out = 1.05) {
	const m = add(new THREE.SphereGeometry(h.R * out, 26, 12, 0, Math.PI * 2, 0, t1), part, h.c.x, h.c.y, h.c.z - 0.01);
	m.scale.copy(h.sc);
	m.rotation.x = tilt;
	return m;
}

// A head wrap wound in turns, sitting high and tipped back
function wrap(add, part, top, turns, knot = true) {
	turns.forEach(([R, r, dy, dz, tilt]) => add(new THREE.TorusGeometry(R, r, 8, 20), part, 0, top + dy, dz, Math.PI / 2 + tilt));
	const [R, , dy, dz] = turns.at(-1);
	add.ball(part, V(0, top + dy + 0.05, dz - 0.02), R, 1.05, 0.6, 1.05);
	if (knot) add.ball(part, V(0, top + turns[0][2] + 0.02, turns[0][0] + turns[0][3] + 0.02), 0.06, 1.3, 0.8, 0.8);
}

// A necklace of beads lying on the chest below the neck
function beads(add, part, y, r, drop, n = 18, size = 0.026, z = 0.005) {
	for (let i = 0; i < n; i++) {
		const a = (i / n) * Math.PI * 2;
		const front = (Math.cos(a) + 1) / 2;
		add.ball(part, V(Math.sin(a) * r, y - front * drop, z + Math.cos(a) * r), size);
	}
}

// Legs from the hips down to the feet
function legs(add, part, foot, hip, spread = 0.12, r = 0.1, knee = null) {
	for (const s of [-1, 1]) {
		const ankle = V((spread + 0.01) * s, 0.1, 0.01);
		if (knee) {
			const k = V(knee[0] * s, knee[1], knee[2]);
			add.seg(part, V(spread * s, hip, 0), k, r, r * 0.88);
			add.ball(part, k, r * 0.88);
			add.seg(part, k, ankle, r * 0.85, r * 0.7);
		} else add.seg(part, V(spread * s, hip, 0), ankle, r, r * 0.8);
		add(new THREE.BoxGeometry(0.13, 0.08, 0.27), foot, ankle.x, 0.04, ankle.z + 0.05);
	}
}

// ---------- Fatick: the Serer champion of laamb ----------
// Bare chested in his ngemb, gris-gris on his arms and round his waist, both fists raised after the throw.
const WRESTLER = { ...FACE, skin: "#3b2316", ngemb: "#f4efe4", band: "#2e4fa8", grisgris: "#6b3d22", cowrie: "#f6f1e4", horn: "#d9c9a8", brow: "#15110d" };
function buildWrestler(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const hip = 1.02;
	// Legs planted wide, knees a little out
	legs(add, "skin", "skin", hip, 0.17, 0.12, [0.3, 0.56, 0.08]);
	// The ngemb: a cloth wound round the hips, its tail tucked between the legs, a blue band at the waist
	const ngemb = [[0, 0], [0.36, 0], [0.38, 0.1], [0.36, 0.24], [0.32, 0.36], [0, 0.36]];
	add.lathe("ngemb", ngemb, hip - 0.24);
	add.ring("band", V(0, hip + 0.1, 0), 0.33, 0.03);
	add.sway(add(new THREE.BoxGeometry(0.2, 0.42, 0.04), "ngemb", 0, hip - 0.38, 0.3, 0.12), V(0, hip - 0.18, 0.3), V(0, -1, 0), 0.42, 0.05);
	add.sway(add(new THREE.BoxGeometry(0.22, 0.4, 0.04), "ngemb", 0, hip - 0.36, -0.3, -0.12), V(0, hip - 0.18, -0.3), V(0, -1, 0), 0.4, 0.05);
	// Gris-gris pouches all round the waist, a few cowries between them, and a ram's horn on the hip
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2;
		const p = V(Math.sin(a) * 0.37, hip + 0.04, Math.cos(a) * 0.37);
		add(new THREE.BoxGeometry(0.08, 0.1, 0.04), "grisgris", p.x, p.y, p.z, 0, a, 0);
		add.ball("cowrie", V(Math.sin(a + 0.3) * 0.38, hip + 0.12, Math.cos(a + 0.3) * 0.38), 0.022, 1, 0.7, 1);
	}
	add.tube("horn", [V(0.36, hip + 0.06, 0.1), V(0.46, hip - 0.12, 0.16), V(0.42, hip - 0.3, 0.24)], 0.035, 8);
	// A broad bare torso: wide chest, narrow waist, rounded shoulders
	const torso = [[0.3, 0], [0.32, 0.14], [0.38, 0.4], [0.44, 0.6], [0.4, 0.72], [0.22, 0.8], [0.1, 0.83], [0, 0.83]];
	add.lathe("skin", torso, hip + 0.08);
	const neckY = hip + 0.9;
	for (const s of [-1, 1]) add.ball("skin", V(0.15 * s, neckY - 0.28, 0.27), 0.14, 1.1, 0.75, 0.5);
	// Arms up in the champion's salute: elbows out, fists by the head
	for (const s of [-1, 1]) {
		const sh = V(0.44 * s, neckY - 0.14, 0);
		const el = V(0.78 * s, neckY - 0.04, 0.06);
		const ha = V(0.7 * s, neckY + 0.44, 0.1);
		arm(add, "skin", sh, el, ha, 1.45);
		add.ball("skin", sh.clone().lerp(el, 0.45).add(V(0, 0.05, 0)), 0.1, 1.2, 0.85, 0.95);
		// Leather gris-gris tied round the upper arm
		const dir = el.clone().sub(sh);
		add.ring("grisgris", sh.clone().lerp(el, 0.62), 0.12, 0.018, dir);
		const pouch = sh.clone().lerp(el, 0.62).add(V(0, -0.12, 0.05));
		add(new THREE.BoxGeometry(0.1, 0.07, 0.05), "grisgris", pouch.x, pouch.y, pouch.z);
	}
	// A cord of gris-gris across the chest
	add.tube("grisgris", [V(0.3, neckY - 0.06, -0.12), V(0.18, neckY - 0.1, 0.24), V(-0.08, neckY - 0.42, 0.37), V(-0.36, hip + 0.4, 0.2)], 0.016, 14);
	add(new THREE.BoxGeometry(0.1, 0.12, 0.05), "grisgris", -0.02, neckY - 0.36, 0.4, -0.2, 0, 0.4);
	// Shaved head on a thick neck, a hard look
	const h = head(add, neckY - 0.04, { neck: 0.11, R: 0.19, sc: V(0.95, 1.05, 1), frown: 1, lids: 0.3, noseW: 1.15 });
	add.ring("cowrie", V(0, h.c.y + 0.09, 0.01), h.R * 0.94, 0.015);
	return g;
}

// ---------- Kaolack: the salt harvester of the Saloum ----------
// A basin heaped with salt on her head, steadied with one hand, her shovel planted at her side.
const SALT = { ...FACE, lips: "#4a2018", pagne: "#c8322a", top: "#e98a2a", wrap: "#f0b62a", skin: "#5a3624", salt: "#fbfaf5", basin: "#b9c2c9", shovel: "#8a5a2e", blade: "#7d8a90", beads: "#2fa39a" };
function buildSalt(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	// Bare calves under the pagne, wet from the pans
	legs(add, "skin", "skin", 0.5, 0.12, 0.075);
	const pagne = [[0, 0.32], [0.42, 0.32], [0.41, 0.42], [0.37, 0.7], [0.33, 0.95], [0.31, 1.12], [0, 1.12]];
	add.lathe("pagne", pagne);
	const rp = radiusOf(pagne);
	add.ring("wrap", V(0, 0.38, 0), rp(0.38) + 0.01, 0.022);
	// The knot of the pagne at the hip
	add.ball("pagne", V(0.24, 1.0, 0.22), 0.07, 1, 1.3, 0.8);
	const top = [[0.31, 0], [0.32, 0.28], [0.34, 0.56], [0.3, 0.72], [0.17, 0.82], [0.08, 0.85], [0, 0.85]];
	add.lathe("top", top, 1.06);
	const neckY = 1.9;
	beads(add, "beads", neckY - 0.03, 0.1, 0.12, 16, 0.022);
	// Right arm up to the basin, left arm down along the shovel's handle
	const shR = V(-0.31, neckY - 0.1, 0), shL = V(0.31, neckY - 0.1, 0);
	add.sleeve("top", shR, V(-0.44, neckY - 0.05, 0.02), 0.1, 0.13);
	add.sleeve("top", shL, V(0.38, neckY - 0.38, 0.04), 0.1, 0.13);
	arm(add, "top", shR, V(-0.56, neckY + 0.26, 0.04), V(-0.38, neckY + 0.66, 0.02));
	const handL = V(0.46, 1.18, 0.26);
	arm(add, "top", shL, V(0.44, 1.46, 0.08), handL);
	// The long shovel of the salt pans, its blade down in the salt
	add.seg("shovel", V(0.5, 0.14, 0.32), V(0.43, 2.05, 0.22), 0.026, 0.024, 6);
	add(new THREE.BoxGeometry(0.26, 0.3, 0.03), "blade", 0.5, 0.12, 0.34, -0.15);
	// Head: a small wrap as a cushion under the basin
	const h = head(add, neckY, { R: 0.175, full: 1.2 });
	cap(add, "wrap", h, 1.2, -0.3, 1.07);
	const crown = h.c.y + 0.2;
	add.ring("wrap", V(0, crown, 0), 0.13, 0.05);
	// The aluminium basin and its heap of salt, a few crystals catching the light
	const basin = [[0, 0], [0.2, 0], [0.33, 0.1], [0.41, 0.2], [0.42, 0.22], [0.39, 0.22], [0.3, 0.12], [0, 0.04]];
	add.lathe("basin", basin, crown + 0.04);
	add(new THREE.SphereGeometry(0.39, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), "salt", 0, crown + 0.2, 0).scale.y = 0.55;
	for (let i = 0; i < 7; i++) {
		const a = i * 2.3;
		add(new THREE.BoxGeometry(0.06, 0.05, 0.06), "salt", Math.cos(a) * 0.2, crown + 0.36 - (i % 3) * 0.03, Math.sin(a) * 0.2, a, a * 0.7, 0);
	}
	// A heap of salt drying at her feet
	add(new THREE.ConeGeometry(0.32, 0.36, 12), "salt", -0.62, 0.18, 0.35);
	return g;
}

// ---------- Kaffrine: the keeper of the stone circles ----------
// An elder in indigo with her staff, her hand on the lyre stone of the Senegambian circles.
const KEEPER = { ...FACE, robe: "#34458a", trim: "#e9b730", wrap: "#d9701e", skin: "#4a2c1c", staff: "#6b3d22", laterite: "#b5562f", beads: "#e9b730", brow: "#d6d0c6", hair: "#d6d0c6" };
function buildKeeper(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const gown = [[0, 0.02], [0.62, 0.02], [0.6, 0.12], [0.53, 0.5], [0.45, 0.95], [0.39, 1.3], [0.36, 1.55], [0.35, 1.72], [0.3, 1.86], [0.19, 1.95], [0.1, 2.0], [0, 2.0]];
	add.lathe("robe", gown);
	const r = radiusOf(gown);
	add.ring("trim", V(0, 0.09, 0), r(0.09) + 0.01, 0.024);
	add.ring("trim", V(0, 1.97, 0.01), 0.12, 0.02);
	beads(add, "beads", 1.95, 0.13, 0.14, 18, 0.025);
	// Right hand high on the staff, left hand on the lyre stone
	const shR = V(-0.3, 1.84, 0), shL = V(0.3, 1.84, 0);
	add.sway(add.sleeve("robe", shR, V(-0.5, 1.3, 0.12), 0.12, 0.26), shR, V(0, -1, 0), 0.55, 0.05);
	add.sway(add.sleeve("robe", shL, V(0.52, 1.3, 0.14), 0.12, 0.26), shL, V(0, -1, 0), 0.55, 0.05);
	arm(add, "robe", shR, V(-0.48, 1.42, 0.14), V(-0.44, 1.66, 0.36));
	arm(add, "robe", shL, V(0.5, 1.4, 0.16), V(0.68, 1.16, 0.4));
	add.seg("staff", V(-0.46, 0.04, 0.4), V(-0.43, 2.5, 0.35), 0.03, 0.026, 6);
	add.ball("staff", V(-0.43, 2.52, 0.35), 0.05);
	// The lyre stone: two prongs rising from one foot, as at Wassu and Sine Ngayène
	const foot = V(0.8, 0, 0.42);
	add(new THREE.BoxGeometry(0.34, 0.28, 0.22), "laterite", foot.x, 0.14, foot.z);
	for (const s of [-1, 1]) {
		add.seg("laterite", V(foot.x + 0.06 * s, 0.26, foot.z), V(foot.x + 0.15 * s, 1.08, foot.z), 0.09, 0.075, 8);
		add.ball("laterite", V(foot.x + 0.15 * s, 1.08, foot.z), 0.075);
	}
	// Two more stones of the circle behind her, round topped
	for (const [x, z, hgt] of [[-0.72, -0.5, 0.9], [0.62, -0.62, 0.7]]) {
		add(cyl(0.12, 0.14, hgt, 10), "laterite", x, hgt / 2, z);
		add.ball("laterite", V(x, hgt, z), 0.12);
	}
	// An old face with grey brows, a head scarf tied at the front
	const h = head(add, 1.94, { R: 0.175, lids: 0.25 });
	cap(add, "wrap", h, 1.35, -0.38, 1.07);
	add.ball("wrap", V(0, h.c.y + 0.15, h.c.z + 0.17), 0.06, 1.6, 0.8, 0.8);
	add.sway(add.tube("wrap", [V(0.05, h.c.y + 0.04, -0.17), V(0.07, h.c.y - 0.2, -0.24), V(0.08, h.c.y - 0.44, -0.28)], 0.045, 10), V(0.05, h.c.y + 0.04, -0.17), V(0, -1, -0.2), 0.5, 0.08);
	return g;
}

// ---------- Ziguinchor: Aline Sitoé Diatta ----------
// The queen of Kabrousse with her kajandu, the long Diola rice spade, and a sheaf of rice in her arm.
const ALINE = { ...FACE, lips: "#4a2018", pagne: "#2c4f8f", band: "#e9b730", wrap: "#c8322a", skin: "#3b2316", beads: "#f4efe4", red: "#c8322a", rice: "#e2c15a", stalk: "#a89a4a", tool: "#8a5a2e", blade: "#7d8a90" };
function buildAline(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	legs(add, "skin", "skin", 0.45, 0.12, 0.075);
	// The pagne tied above the chest, falling to the calves, a gold border at the hem and the top
	const pagne = [[0, 0.3], [0.4, 0.3], [0.39, 0.42], [0.35, 0.7], [0.31, 1.05], [0.3, 1.3], [0.33, 1.52], [0.31, 1.7], [0, 1.7]];
	add.lathe("pagne", pagne);
	const r = radiusOf(pagne);
	add.ring("band", V(0, 0.36, 0), r(0.36) + 0.01, 0.02);
	add.ring("band", V(0, 1.68, 0), r(1.68) + 0.005, 0.02);
	// Bare shoulders above it
	add.lathe("skin", [[0.3, 0], [0.29, 0.1], [0.18, 0.18], [0.08, 0.21], [0, 0.21]], 1.68);
	const neckY = 1.9;
	// Strings of white and red beads, worn in tiers
	beads(add, "beads", neckY - 0.02, 0.1, 0.1, 16, 0.02);
	beads(add, "red", neckY - 0.06, 0.13, 0.16, 20, 0.022);
	beads(add, "beads", neckY - 0.1, 0.16, 0.2, 22, 0.02);
	// Right hand on the kajandu, left arm holding the sheaf against her
	const shR = V(-0.3, neckY - 0.08, 0), shL = V(0.3, neckY - 0.08, 0);
	const handR = V(-0.44, 1.42, 0.32);
	arm(add, "skin", shR, V(-0.48, 1.5, 0.08), handR);
	arm(add, "skin", shL, V(0.46, 1.42, 0.16), V(0.16, 1.5, 0.42));
	for (const t of [0.7, 0.8]) add.ring("beads", V(-0.47, 1.5, 0.08).lerp(handR, t), 0.05, 0.012, handR.clone().sub(V(-0.48, 1.5, 0.08)));
	// The kajandu: a long handle, its flat blade at the bottom bent forward
	add.seg("tool", V(-0.46, 0.34, 0.36), V(-0.42, 2.45, 0.3), 0.028, 0.024, 6);
	add(new THREE.BoxGeometry(0.16, 0.42, 0.035), "blade", -0.47, 0.16, 0.42, -0.5);
	// The sheaf of rice: a bundle of stalks tied in the middle, the heads bowing over
	const base = V(0.32, 1.05, 0.46), tip = V(0.02, 2.05, 0.5);
	for (let i = 0; i < 9; i++) {
		const o = V(((i % 3) - 1) * 0.035, 0, (Math.floor(i / 3) - 1) * 0.03);
		const a = base.clone().add(o), b = tip.clone().add(o.clone().multiplyScalar(2.6));
		add.seg("stalk", a, b, 0.012, 0.01, 5);
		add.tube("rice", [b, b.clone().add(V(-0.06, 0.06, 0.02)), b.clone().add(V(-0.14, -0.04, 0.04))], 0.022, 6);
	}
	add.ring("band", base.clone().lerp(tip, 0.38), 0.07, 0.015, tip.clone().sub(base));
	// Her face, a red scarf tied round the head
	const h = head(add, neckY, { R: 0.175, full: 1.2 });
	cap(add, "wrap", h, 1.25, -0.4, 1.07);
	add.ring("wrap", V(0, h.c.y + 0.09, h.c.z - 0.01), h.R * 1.02, 0.04);
	add.ball("wrap", V(0.04, h.c.y + 0.14, h.c.z - 0.2), 0.07, 1.2, 0.9, 0.8);
	return g;
}

// ---------- Sédhiou: the jali of the Kaabu ----------
// A griot in a green grand boubou playing his kora: the calabash against his belly, the neck above his head.
const JALI = { ...FACE, robe: "#2f8a5a", trim: "#e9b730", cap: "#c8322a", skin: "#4a2c1c", gourd: "#c98a3a", hide: "#e8d7b0", neck: "#6b3d22", strings: "#f4efe4", beard: "#15110d" };
function buildJali(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const gown = [[0, 0.02], [0.7, 0.02], [0.68, 0.12], [0.6, 0.5], [0.5, 0.95], [0.43, 1.3], [0.4, 1.55], [0.39, 1.72], [0.33, 1.86], [0.21, 1.95], [0.11, 2.0], [0, 2.0]];
	add.lathe("robe", gown);
	const r = radiusOf(gown);
	add.ring("trim", V(0, 0.09, 0), r(0.09) + 0.01, 0.028);
	add.ring("trim", V(0, 1.97, 0.01), 0.13, 0.022);
	for (const s of [-1, 1]) {
		const pts = [];
		for (let y = 1.0; y <= 1.9; y += 0.1) pts.push(V(0.1 * s * (1 - (y - 1) / 1.4), y, r(y) + 0.005));
		add.tube("trim", pts, 0.018, 20);
	}
	// The kora: a big half calabash covered with hide, the long neck rising above his head
	const gourd = V(0, 1.12, 0.6);
	const shell = add(new THREE.SphereGeometry(0.34, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), "gourd", gourd.x, gourd.y, gourd.z, -Math.PI / 2);
	shell.scale.set(1, 0.8, 1);
	add(cyl(0.34, 0.34, 0.02, 20), "hide", gourd.x, gourd.y, gourd.z + 0.01, Math.PI / 2);
	// Tacks round the hide
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		add.ball("trim", V(gourd.x + Math.cos(a) * 0.3, gourd.y + Math.sin(a) * 0.3, gourd.z + 0.03), 0.014);
	}
	// The neck leans a little to one side, past his cheek, so his face shows
	const foot = V(0.06, gourd.y - 0.36, gourd.z - 0.05), top = V(-0.34, 2.74, 0.6);
	const along = (t) => foot.clone().lerp(top, t);
	add.seg("neck", foot, top, 0.036, 0.03, 8);
	// The two handles he holds, either side of the neck
	for (const s of [-1, 1]) add.seg("neck", V(0.05 * s, gourd.y + 0.05, gourd.z + 0.04), V(0.13 * s - 0.04, gourd.y + 0.6, gourd.z + 0.04), 0.017, 0.015, 6);
	// The bridge standing on the hide, the strings fanning up to the leather rings on the neck
	add(new THREE.BoxGeometry(0.1, 0.16, 0.03), "neck", 0, gourd.y + 0.04, gourd.z + 0.05);
	for (let i = 0; i < 7; i++) {
		const t = (i - 3) / 3;
		const ring = along(0.6 + i * 0.05);
		add.seg("strings", V(t * 0.04, gourd.y + 0.1, gourd.z + 0.06), ring.clone().add(V(0, 0, 0.02)), 0.004, 0.004, 4);
		add.ring("trim", ring, 0.042, 0.01, top.clone().sub(foot));
	}
	// Arms in wide sleeves, both hands on the handles, thumbs on the strings
	const shL = V(0.32, 1.84, 0), shR = V(-0.32, 1.84, 0);
	for (const [sh, s] of [[shL, 1], [shR, -1]]) {
		add.sway(add.sleeve("robe", sh, V(0.54 * s, 1.24, 0.14), 0.13, 0.3), sh, V(0, -1, 0), 0.6, 0.06);
		arm(add, "robe", sh, V(0.48 * s, 1.42, 0.2), V(0.15 * s, 1.58, 0.66));
	}
	// Face with a short beard, the red cap of the griots
	const h = head(add, 1.95, { R: 0.18, brow: "beard", lipsOut: 0.012 });
	const beard = add(new THREE.SphereGeometry(h.R * 1.04, 26, 12, Math.PI / 2 - 1.2, 2.4, 2.0, Math.PI - 2.0), "beard", h.c.x, h.c.y, h.c.z);
	beard.scale.copy(h.sc);
	beard.material.side = THREE.DoubleSide;
	const kufi = add(cyl(h.R * 0.98, h.R * 1.02, 0.17, 18), "cap", 0, h.c.y + 0.15, h.c.z - 0.02, -0.15);
	kufi.scale.z = 1.04;
	add.ring("trim", V(0, h.c.y + 0.08, h.c.z - 0.01), h.R * 1.0, 0.014);
	return g;
}

// ---------- Kolda: Moussa Molo Baldé ----------
// The king of the Fouladou in an indigo boubou and the tall Fula hat, a spear upright, his hand on his sword.
const MOLO = { ...FACE, robe: "#24305e", trim: "#f4efe4", hat: "#d8b56a", leather: "#6b3d22", skin: "#4a2c1c", spear: "#8a5a2e", blade: "#c9ced2", beard: "#15110d", sash: "#c8322a", turban: "#fbf7ee" };
function buildMolo(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const gown = [[0, 0.02], [0.66, 0.02], [0.64, 0.12], [0.56, 0.5], [0.48, 0.95], [0.42, 1.3], [0.4, 1.55], [0.4, 1.72], [0.34, 1.86], [0.21, 1.95], [0.11, 2.0], [0, 2.0]];
	add.lathe("robe", gown);
	const r = radiusOf(gown);
	add.ring("trim", V(0, 0.09, 0), r(0.09) + 0.01, 0.022);
	// White embroidery: a pocket on the chest and the collar
	add.tube("trim", [V(-0.12, 1.5, r(1.5) + 0.01), V(0, 1.36, r(1.36) + 0.02), V(0.12, 1.5, r(1.5) + 0.01)], 0.02, 10);
	add.ring("trim", V(0, 1.97, 0.01), 0.13, 0.022);
	// The red sash across the chest
	add.tube("sash", [V(0.22, 1.9, -0.16), V(0.25, 1.9, 0.12), V(0.08, 1.62, 0.37), V(-0.2, 1.24, 0.42), V(-0.4, 0.98, 0.32)], 0.045, 16);
	// Right arm up on the spear, left hand on the sword hilt
	const shR = V(-0.32, 1.84, 0), shL = V(0.32, 1.84, 0);
	add.sway(add.sleeve("robe", shR, V(-0.62, 1.42, 0.12), 0.13, 0.3), shR, V(0, -1, 0), 0.5, 0.06);
	add.sway(add.sleeve("robe", shL, V(0.56, 1.22, 0.12), 0.13, 0.3), shL, V(0, -1, 0), 0.6, 0.06);
	arm(add, "robe", shR, V(-0.6, 1.62, 0.14), V(-0.62, 2.0, 0.3));
	arm(add, "robe", shL, V(0.5, 1.4, 0.12), V(0.42, 1.18, 0.32));
	add.seg("spear", V(-0.64, 0.04, 0.32), V(-0.61, 2.9, 0.3), 0.026, 0.022, 6);
	add(new THREE.ConeGeometry(0.06, 0.34, 6), "blade", -0.61, 3.06, 0.3).scale.z = 0.4;
	add.ring("leather", V(-0.61, 2.9, 0.3), 0.03, 0.012);
	// The sword in its leather sheath hanging at his left hip, the hilt under his hand
	add.seg("leather", V(0.42, 1.12, 0.34), V(0.6, 0.36, 0.42), 0.035, 0.03, 6);
	add.seg("blade", V(0.41, 1.14, 0.34), V(0.38, 1.3, 0.32), 0.022, 0.022, 6);
	add(new THREE.BoxGeometry(0.18, 0.03, 0.04), "blade", 0.41, 1.14, 0.34, 0, 0, 0.2);
	// Face with a full beard, a white turban under the hat
	const h = head(add, 1.95, { R: 0.18, brow: "beard", frown: 0.6, lipsOut: 0.008, lids: 0.3 });
	const beard = add(new THREE.SphereGeometry(h.R * 1.04, 26, 12, Math.PI / 2 - 1.3, 2.6, 1.9, Math.PI - 1.9), "beard", h.c.x, h.c.y, h.c.z);
	beard.scale.copy(h.sc);
	beard.material.side = THREE.DoubleSide;
	add.ball("beard", h.c.clone().add(V(0, -0.21, 0.08)), 0.07, 1.1, 1.2, 0.7);
	add.ring("turban", V(0, h.c.y + 0.1, h.c.z - 0.01), h.R * 0.98, 0.05);
	// The Fula hat: a wide cone of plaited straw with its leather crown and its cord under the chin
	const hat = [[0, 0], [0.52, 0], [0.5, 0.04], [0.26, 0.16], [0.12, 0.3], [0.05, 0.42], [0, 0.45]];
	const y = h.c.y + 0.12;
	add.lathe("hat", hat, y);
	add.lathe("leather", [[0.13, 0], [0.12, 0.1], [0.06, 0.24], [0.02, 0.34], [0, 0.35]], y + 0.26);
	add.ring("leather", V(0, y + 0.04, 0), 0.46, 0.014);
	for (const s of [-1, 1]) add.seg("leather", V(0.17 * s, y + 0.02, 0.02), V(0.1 * s, h.c.y - 0.2, 0.08), 0.006, 0.006, 4);
	return g;
}

// ---------- Kédougou: the elder of the Bédik village ----------
// Porcupine quills through her nose, rows of beads, the calabash of a gold panner held out in both hands.
const BEDIK = { ...FACE, lips: "#4a2018", pagne: "#2f6a4a", top: "#2e3f9a", band: "#c8322a", beads: "#f4efe4", red: "#c8322a", skin: "#3b2316", quill: "#f4efe4", tip: "#15110d", gourd: "#b9772e", gold: "#f2c230", brow: "#d6d0c6" };
function buildBedik(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	legs(add, "skin", "skin", 0.45, 0.12, 0.075);
	const pagne = [[0, 0.3], [0.41, 0.3], [0.4, 0.42], [0.36, 0.7], [0.32, 0.95], [0.31, 1.1], [0, 1.1]];
	add.lathe("pagne", pagne);
	add.ring("band", V(0, 0.36, 0), radiusOf(pagne)(0.36) + 0.01, 0.022);
	add.lathe("top", [[0.31, 0], [0.32, 0.28], [0.33, 0.56], [0.29, 0.72], [0.17, 0.82], [0.08, 0.85], [0, 0.85]], 1.05);
	const neckY = 1.9;
	// Many strings of white beads, a red one between them
	for (let i = 0; i < 4; i++) beads(add, i === 2 ? "red" : "beads", neckY - 0.02 - i * 0.04, 0.1 + i * 0.035, 0.1 + i * 0.05, 16 + i * 3, 0.021, 0.01 + i * 0.01);
	// Both hands forward under the calabash
	const shR = V(-0.31, neckY - 0.1, 0), shL = V(0.31, neckY - 0.1, 0);
	add.sleeve("top", shR, V(-0.4, neckY - 0.38, 0.06), 0.1, 0.13);
	add.sleeve("top", shL, V(0.4, neckY - 0.38, 0.06), 0.1, 0.13);
	arm(add, "top", shR, V(-0.42, 1.38, 0.18), V(-0.3, 1.26, 0.5));
	arm(add, "top", shL, V(0.42, 1.38, 0.18), V(0.3, 1.26, 0.5));
	// The panning calabash, wide and shallow, gold shining in the bottom
	const pan = V(0, 1.3, 0.56);
	add.lathe("gourd", [[0, 0], [0.16, 0.01], [0.3, 0.06], [0.38, 0.14], [0.4, 0.17], [0.37, 0.16], [0.28, 0.09], [0, 0.04]], 0).position.copy(pan);
	for (let i = 0; i < 6; i++) add.ball("gold", pan.clone().add(V(Math.cos(i * 1.9) * 0.1, 0.07, Math.sin(i * 1.9) * 0.1)), 0.025, 1, 0.5, 1);
	// Her old face, quills through the sides of her nose
	const h = head(add, neckY, { R: 0.175, full: 1.1, lids: 0.2 });
	const tip = h.on(0, -0.13, 0.03);
	for (const s of [-1, 1]) {
		const a = tip.clone().add(V(0.02 * s, -0.012, -0.012));
		const b = a.clone().add(V(0.1 * s, -0.11, 0.01));
		add.seg("quill", a, b, 0.006, 0.004, 4);
		add.seg("tip", b, b.clone().add(V(0.02 * s, -0.025, 0.002)), 0.004, 0.002, 4);
	}
	// A band of beads round the head over a blue wrap
	cap(add, "top", h, 1.15, -0.35, 1.06);
	add.ring("band", V(0, h.c.y + 0.1, h.c.z - 0.01), h.R * 1.02, 0.025);
	for (let i = 0; i < 14; i++) {
		const a = (i / 14) * Math.PI * 2;
		add.ball("beads", V(Math.sin(a) * h.R * 1.06, h.c.y + 0.1, h.c.z - 0.01 + Math.cos(a) * h.R * 1.08), 0.018);
	}
	return g;
}

// ---------- Tambacounda: the ranger of the Niokolo-Koba ----------
// Khaki uniform and a wide hat, binoculars on his chest, a camera in one hand, the other pointing at the savannah.
const RANGER = { ...FACE, shirt: "#a89a5e", pants: "#6e6a3c", boots: "#3a2a1c", hat: "#8a7a4a", band: "#3a2a1c", skin: "#4a2c1c", strap: "#3a2a1c", gear: "#2a2a2e", lens: "#5fa8d3", badge: "#e9b730" };
function buildRanger(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const hip = 0.98;
	for (const s of [-1, 1]) {
		const ankle = V(0.13 * s, 0.24, 0.01);
		add.seg("pants", V(0.12 * s, hip, 0), ankle, 0.11, 0.09);
		// High boots
		add(cyl(0.085, 0.09, 0.26, 10), "boots", ankle.x, 0.15, ankle.z);
		add(new THREE.BoxGeometry(0.14, 0.09, 0.28), "boots", ankle.x, 0.045, ankle.z + 0.06);
	}
	const base = hip - 0.1;
	const shirt = [[0, 0], [0.29, 0], [0.31, 0.2], [0.33, 0.5], [0.34, 0.74], [0.31, 0.86], [0.2, 0.95], [0.09, 0.98], [0, 0.98]];
	add.lathe("shirt", shirt, base);
	const r = radiusOf(shirt, base);
	add.ring("band", V(0, base + 0.06, 0), 0.3, 0.028);
	add(new THREE.BoxGeometry(0.07, 0.05, 0.03), "badge", 0, base + 0.06, 0.32);
	const neckY = base + 0.97;
	// Breast pockets and the park badge on the sleeve
	for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.14, 0.14, 0.03), "shirt", 0.14 * s, neckY - 0.34, r(neckY - 0.34) + 0.005);
	add.ring("shirt", V(0, neckY - 0.03, 0.02), 0.1, 0.03);
	// Left arm pointing out at the bush, right arm down with the camera
	const shL = V(0.3, neckY - 0.08, 0), shR = V(-0.3, neckY - 0.08, 0);
	arm(add, "shirt", shL, V(0.52, neckY - 0.22, 0.26), V(0.66, neckY - 0.1, 0.62));
	add.seg("skin", V(0.66, neckY - 0.1, 0.62), V(0.71, neckY - 0.08, 0.76), 0.018, 0.014, 6);
	const handR = V(-0.36, hip - 0.04, 0.14);
	arm(add, "shirt", shR, V(-0.38, hip + 0.3, 0.02), handR);
	add(new THREE.BoxGeometry(0.2, 0.13, 0.1), "gear", handR.x - 0.02, handR.y - 0.03, handR.z + 0.08);
	add(cyl(0.045, 0.05, 0.1, 12), "gear", handR.x - 0.02, handR.y - 0.03, handR.z + 0.17, Math.PI / 2);
	add(cyl(0.035, 0.035, 0.02, 12), "lens", handR.x - 0.02, handR.y - 0.03, handR.z + 0.22, Math.PI / 2);
	// Binoculars hanging on his chest from their strap
	add.ring("strap", V(0, neckY - 0.12, 0.08), 0.16, 0.01, V(0, 0.7, 0.6));
	for (const s of [-1, 1]) {
		add(cyl(0.045, 0.05, 0.16, 10), "gear", 0.05 * s, neckY - 0.42, r(neckY - 0.42) + 0.07, Math.PI / 2 - 0.2);
		add(cyl(0.035, 0.035, 0.01, 10), "lens", 0.05 * s, neckY - 0.43, r(neckY - 0.42) + 0.15, Math.PI / 2 - 0.2);
	}
	// Face and the wide ranger's hat
	const h = head(add, neckY, { R: 0.17, sc: V(0.94, 1.07, 1) });
	cap(add, "band", h, 0.9, -0.5, 1.04);
	const y = h.c.y + 0.1;
	add(cyl(0.38, 0.4, 0.025, 22), "hat", 0, y, h.c.z, -0.08);
	add.lathe("hat", [[0.18, 0], [0.18, 0.1], [0.16, 0.16], [0.1, 0.19], [0, 0.2]], y);
	add.ring("band", V(0, y + 0.03, h.c.z * 0.5), 0.18, 0.016);
	return g;
}

// ---------- Matam: Thierno Souleymane Baal ----------
// The scholar of the Fouta in an indigo grand boubou and a tall white turban, his book held to his chest, his staff.
const BAAL = { ...FACE, robe: "#1f2a5c", band: "#f4efe4", turban: "#fbf7ee", skin: "#3b2316", beard: "#d9d3c8", book: "#2f6a3a", pages: "#f6f1e4", staff: "#6b3d22", beads: "#c9a36a" };
function buildBaal(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const gown = [[0, 0.02], [0.7, 0.02], [0.68, 0.12], [0.6, 0.5], [0.5, 0.95], [0.43, 1.3], [0.4, 1.55], [0.39, 1.72], [0.33, 1.86], [0.21, 1.95], [0.11, 2.0], [0, 2.0]];
	add.lathe("robe", gown);
	const r = radiusOf(gown);
	add.ring("band", V(0, 0.09, 0), r(0.09) + 0.01, 0.026);
	add.ring("band", V(0, 1.97, 0.01), 0.13, 0.022);
	// White embroidery: a wide medallion on the chest
	add.ring("band", V(0, 1.58, r(1.58) + 0.01), 0.12, 0.016, V(0, 0.15, 1));
	add.ring("band", V(0, 1.58, r(1.58) + 0.012), 0.06, 0.012, V(0, 0.15, 1));
	// Left arm holding the book to his chest, right hand on the staff
	const shL = V(0.32, 1.84, 0), shR = V(-0.32, 1.84, 0);
	add.sway(add.sleeve("robe", shL, V(0.54, 1.22, 0.12), 0.13, 0.3), shL, V(0, -1, 0), 0.62, 0.06);
	add.sway(add.sleeve("robe", shR, V(-0.56, 1.22, 0.14), 0.13, 0.3), shR, V(0, -1, 0), 0.62, 0.06);
	arm(add, "robe", shL, V(0.46, 1.4, 0.16), V(0.12, 1.5, 0.48));
	arm(add, "robe", shR, V(-0.5, 1.46, 0.14), V(-0.52, 1.5, 0.42));
	const book = add(new THREE.BoxGeometry(0.34, 0.44, 0.08), "book", 0.18, 1.44, 0.46, -0.15, 0.3, 0.12);
	add(new THREE.BoxGeometry(0.3, 0.42, 0.06), "pages", book.position.x - 0.025, book.position.y, book.position.z - 0.005, -0.15, 0.3, 0.12);
	add.seg("staff", V(-0.54, 0.04, 0.46), V(-0.5, 2.6, 0.4), 0.032, 0.026, 6);
	add.ring("beads", V(-0.5, 2.3, 0.41), 0.034, 0.012);
	// Prayer beads hanging from the right hand
	for (let i = 0; i < 14; i++) {
		const a = (i / 14) * Math.PI * 2;
		add.ball("beads", V(-0.52 + Math.cos(a) * 0.05, 1.28 - Math.sin(a) * 0.12, 0.44), 0.017);
	}
	// An elder's face with a white beard
	const h = head(add, 1.95, { R: 0.18, brow: "beard", lipsOut: 0.014 });
	const beard = add(new THREE.SphereGeometry(h.R * 1.04, 28, 14, Math.PI / 2 - 1.2, 2.4, 1.98, Math.PI - 1.98), "beard", h.c.x, h.c.y, h.c.z);
	beard.scale.copy(h.sc);
	beard.material.side = THREE.DoubleSide;
	add.ball("beard", h.c.clone().add(V(0, -0.24, 0.08)), 0.08, 1, 1.4, 0.7);
	// The tall turban of the almamy, wound high, a fold of it over the shoulder
	const turns = [[0.2, 0.07, 0.16, -0.01, -0.28], [0.2, 0.075, 0.25, -0.03, -0.2], [0.19, 0.075, 0.34, -0.05, -0.14], [0.16, 0.07, 0.43, -0.06, -0.08]];
	wrap(add, "turban", h.c.y, turns);
	add.sway(add.tube("turban", [V(-0.14, h.c.y + 0.12, -0.12), V(-0.22, h.c.y - 0.12, -0.12), V(-0.3, h.c.y - 0.46, -0.06), V(-0.34, h.c.y - 0.7, 0.0)], 0.055, 14), V(-0.14, h.c.y + 0.12, -0.12), V(0, -1, 0), 0.82, 0.09);
	return g;
}

// stages: what wakes first (props), then the clothes, then the person
export const HEROES = {
	fatick: { build: buildWrestler, colors: WRESTLER, dark: ["grisgris", "horn"], stages: [["grisgris", "cowrie", "horn"], ["ngemb", "band"], ["skin", "lips", "white", "brow"]] },
	kaolack: { build: buildSalt, colors: SALT, dark: ["shovel", "blade", "basin"], stages: [["salt", "basin", "shovel", "blade"], ["pagne", "top", "wrap", "beads"], ["skin", "lips", "white", "brow"]] },
	kaffrine: { build: buildKeeper, colors: KEEPER, dark: ["laterite", "staff"], stages: [["laterite", "staff"], ["robe", "trim", "wrap", "beads"], ["skin", "lips", "white", "brow", "hair"]] },
	ziguinchor: { build: buildAline, colors: ALINE, dark: ["tool", "blade"], stages: [["rice", "stalk", "tool", "blade"], ["pagne", "band", "wrap", "beads", "red"], ["skin", "lips", "white", "brow"]] },
	sedhiou: { build: buildJali, colors: JALI, dark: ["neck", "gourd"], stages: [["gourd", "hide", "neck", "strings"], ["robe", "trim", "cap"], ["skin", "beard", "lips", "white"]] },
	kolda: { build: buildMolo, colors: MOLO, dark: ["leather", "spear"], stages: [["spear", "blade", "leather", "hat"], ["robe", "trim", "sash", "turban"], ["skin", "beard", "lips", "white"]] },
	kedougou: { build: buildBedik, colors: BEDIK, dark: ["gourd"], stages: [["gourd", "gold"], ["pagne", "top", "band", "beads", "red", "quill", "tip"], ["skin", "lips", "white", "brow"]] },
	tamba: { build: buildRanger, colors: RANGER, dark: ["gear", "boots", "strap"], stages: [["gear", "lens", "strap", "badge"], ["shirt", "pants", "boots", "hat", "band"], ["skin", "lips", "white", "brow"]] },
	matam: { build: buildBaal, colors: BAAL, dark: ["book", "staff"], stages: [["book", "pages", "staff", "beads"], ["robe", "band", "turban"], ["skin", "beard", "lips", "white"]] },
};
