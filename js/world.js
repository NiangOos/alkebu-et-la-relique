// The relic: 14 carved islands floating over a golden light, in an evening sky.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { REGIONS, CHALLENGES, ORDER, project } from "./regions.js";
import { toon, paintable, setPaint, noOutline, rng, hash, streakTexture } from "./toon.js";
import { buildHorse, buildKing, buildQueen, buildPoet, buildSenghor, HORSE, KING, QUEEN, POET, SENGHOR, SADDLE, mergeByMaterial } from "./figures.js";
import { HEROES } from "./heroes.js";
import { windy, windyMesh, swayUp, stillIfUnset } from "./wind.js";

const DEPTH = 2.2;
const BEVEL = 0.35;
// Half of the gap between two pieces
const GAP = 0.6;
const PLATE_Y = -3.15;
// Dakar sits a little apart, like the peninsula on the wall map
const DAKAR_SHIFT = -1.6;
// The Atlantic around Dakar: under the island's top, and just under the water of the pirogue's run (-0.55)
const SEA_Y = -0.62;
const SEA_R = 24;
const WOOD = "#5b3a25";
const GOLD = new THREE.Color("#ffc94d");

// ---------- 2D polygon helpers, on the x / z plane ----------

const signedArea = (pts) => pts.reduce((s, p, i) => {
	const q = pts[(i + 1) % pts.length];
	return s + p.x * q.z - q.x * p.z;
}, 0) / 2;

function pointIn(pts, x, z) {
	let inside = false;
	for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
		const a = pts[i];
		const b = pts[j];
		if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
	}
	return inside;
}

function edgeDist(pts, x, z) {
	let best = Infinity;
	for (let i = 0; i < pts.length; i++) {
		const a = pts[i];
		const b = pts[(i + 1) % pts.length];
		const dx = b.x - a.x;
		const dz = b.z - a.z;
		const l = dx * dx + dz * dz;
		const t = l ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l)) : 0;
		best = Math.min(best, Math.hypot(a.x + dx * t - x, a.z + dz * t - z));
	}
	return best;
}

// Moves every edge inward by d, so neighbouring pieces leave a gap between them
function inset(pts, d) {
	const s = Math.sign(signedArea(pts));
	const n = pts.length;
	const normal = (a, b) => {
		const dx = b.x - a.x;
		const dz = b.z - a.z;
		const l = Math.hypot(dx, dz) || 1;
		return { x: (-dz / l) * s, z: (dx / l) * s };
	};
	return pts.map((p, i) => {
		const n1 = normal(pts[(i - 1 + n) % n], p);
		const n2 = normal(p, pts[(i + 1) % n]);
		let mx = n1.x + n2.x;
		let mz = n1.z + n2.z;
		const ml = Math.hypot(mx, mz) || 1;
		mx /= ml;
		mz /= ml;
		const len = d / Math.max(0.35, mx * n1.x + mz * n1.z);
		return { x: p.x + mx * len, z: p.z + mz * len };
	});
}

// The point furthest from every edge: a good place for a label or a spot
function pole(pts) {
	let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
	for (const p of pts) {
		minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
		minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
	}
	let best = { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, d: -1 };
	const N = 40;
	for (let i = 0; i <= N; i++) {
		for (let j = 0; j <= N; j++) {
			const x = minX + ((maxX - minX) * i) / N;
			const z = minZ + ((maxZ - minZ) * j) / N;
			if (!pointIn(pts, x, z)) continue;
			const d = edgeDist(pts, x, z);
			if (d > best.d) best = { x, z, d };
		}
	}
	return best;
}

// ---------- Textures ----------

function speckle() {
	const c = document.createElement("canvas");
	c.width = c.height = 256;
	const g = c.getContext("2d");
	g.fillStyle = "#fff";
	g.fillRect(0, 0, 256, 256);
	const r = rng(7);
	for (let i = 0; i < 700; i++) {
		const v = (205 + r() * 40) | 0;
		g.fillStyle = `rgb(${v},${v},${v})`;
		g.beginPath();
		g.arc(r() * 256, r() * 256, 1 + r() * 3, 0, Math.PI * 2);
		g.fill();
	}
	const tex = new THREE.CanvasTexture(c);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(1 / 9, 1 / 9);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

function radial(stops, size = 256) {
	const c = document.createElement("canvas");
	c.width = c.height = size;
	const g = c.getContext("2d");
	const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
	for (const [at, col] of stops) grad.addColorStop(at, col);
	g.fillStyle = grad;
	g.fillRect(0, 0, size, size);
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

function beamTexture() {
	const c = document.createElement("canvas");
	c.width = 4;
	c.height = 128;
	const g = c.getContext("2d");
	const grad = g.createLinearGradient(0, 0, 0, 128);
	grad.addColorStop(0, "rgba(255,170,50,0)");
	grad.addColorStop(0.75, "rgba(255,170,50,0.16)");
	grad.addColorStop(1, "rgba(255,200,90,0.45)");
	g.fillStyle = grad;
	g.fillRect(0, 0, 4, 128);
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

// ---------- Decor, built from simple shapes and merged per colour ----------

const place = (g, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
	g.applyMatrix4(new THREE.Matrix4().compose(
		new THREE.Vector3(x, y, z),
		new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
		new THREE.Vector3(sx, sy, sz),
	));
	return g;
};
const cyl = (top, bottom, h, seg = 7) => new THREE.CylinderGeometry(top, bottom, h, seg);
const cone = (r, h, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const blob = (r) => new THREE.IcosahedronGeometry(r, 0);

const HOUSE_COLORS = ["#efe0c0", "#f2a36b", "#79b9cf", "#e8d06a", "#f0c9a8"];
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
// A tapering limb from a to b: a branch, a twig, a piece of trunk
function limb(a, b, ra, rb, seg = 6) {
	const d = b.clone().sub(a);
	const g = new THREE.CylinderGeometry(rb, ra, d.length(), seg);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()));
	g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
	return g;
}
// The islands of the journey get the detailed trees; the others, seen mostly from the map, lighter ones
const RICH = new Set(ORDER);
let light = false;

// A lumpy clump of leaves, flattened like the crowns of the Sahel
const leaves = (r, size, flat = 0.62, detail = light ? 0 : 1) => {
	const g = new THREE.IcosahedronGeometry(size, detail);
	const pos = g.attributes.position;
	for (let i = 0; i < pos.count; i++) {
		const k = 0.82 + r() * 0.3;
		pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k * flat, pos.getZ(i) * k);
	}
	g.computeVertexNormals();
	return g;
};
// A palm frond: an arched spine with leaflets on both sides, drooping toward its tip.
// Both faces are drawn, and its tip moves most in the wind.
function frond(top, yaw, rise, len, N = 9) {
	const pos = [];
	const sway = [];
	const out = V3(Math.sin(yaw), 0, Math.cos(yaw));
	const side = V3(Math.cos(yaw), 0, -Math.sin(yaw));
	const spine = (u) => top.clone().addScaledVector(out, u * len).add(V3(0, Math.sin(rise) * u * len - 0.55 * u * u * len, 0));
	const tri = (a, b, c, wa, wb, wc) => {
		pos.push(...a.toArray(), ...b.toArray(), ...c.toArray(), ...a.toArray(), ...c.toArray(), ...b.toArray());
		sway.push(wa, wb, wc, wa, wc, wb);
	};
	for (let k = 0; k < N; k++) {
		const u0 = k / N, u1 = (k + 1) / N;
		const a = spine(u0), b = spine(u1);
		const w = 0.42 * Math.sin(Math.PI * Math.min(0.92, u0 + 0.1)) + 0.06;
		const wa = 0.2 * u0 ** 1.5, wb = 0.2 * u1 ** 1.5;
		for (const s of [-1, 1]) {
			const tip = a.clone().lerp(b, 0.5).addScaledVector(side, s * w).add(V3(0, -0.18 - u0 * 0.12, 0)).addScaledVector(out, 0.12);
			tri(a, b, tip, wa, wb, (wa + wb) / 2 + 0.03);
		}
		// The spine itself, a thin ribbon
		const up = V3(0, 0.025, 0);
		tri(a.clone().add(up), b.clone().add(up), b.clone().sub(up), wa, wb, wb);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
	g.setAttribute("sway", new THREE.Float32BufferAttribute(sway, 1));
	g.computeVertexNormals();
	return g;
}

const KINDS = {
	// The baobab: a bottle-shaped trunk on flared roots, a few thick arms forking once, sparse tufts at their tips
	baobab(r) {
		const BARK = "#8b6248";
		const prof = [[0.98, 0], [0.9, 0.18], [0.82, 0.6], [0.86, 1.25], [0.78, 1.95], [0.56, 2.55], [0.42, 2.82], [0, 2.9]];
		const fat = 0.92 + r() * 0.16;
		const parts = [[new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x * fat, y)), light ? 7 : 11), BARK]];
		const roots = light ? 3 : 5;
		for (let i = 0; i < roots; i++) {
			const a = (i / roots) * Math.PI * 2 + r() * 0.7;
			parts.push([limb(V3(Math.cos(a) * 0.6, 0.55, Math.sin(a) * 0.6), V3(Math.cos(a) * 1.2, 0.02, Math.sin(a) * 1.2), 0.3, 0.12, 5), BARK]);
		}
		const arms = light ? 4 : 5 + ((r() * 2) | 0);
		for (let i = 0; i < arms; i++) {
			const a = (i / arms) * Math.PI * 2 + r() * 0.5;
			const tilt = 0.55 + r() * 0.4;
			const dir = V3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
			const base = V3(Math.cos(a) * 0.28, 2.55, Math.sin(a) * 0.28);
			const tip = base.clone().addScaledVector(dir, 1.1 + r() * 0.5);
			parts.push([limb(base, tip, 0.24, 0.11), BARK]);
			for (const s of light ? [1] : [-1, 1]) {
				const twigDir = dir.clone().applyAxisAngle(V3(0, 1, 0), s * (0.45 + r() * 0.3)).add(V3(0, 0.35, 0)).normalize();
				const end = tip.clone().addScaledVector(twigDir, 0.55 + r() * 0.3);
				parts.push([swayUp(limb(tip, end, 0.1, 0.045, 5), 2.6, 2.2, 0.03), BARK]);
				const tuftOf = place(leaves(r, 0.42 + r() * 0.2), end.x, end.y + 0.12, end.z, 0, r() * 3, 0);
				parts.push([swayUp(tuftOf, 2.4, 2.6, 0.09, 1.2), s > 0 ? "#6c9a3c" : "#7ea94a"]);
			}
		}
		return parts;
	},
	// A round case at Alkebu's scale: the mud wall a little taller than her, a door she can walk through,
	// and a thatched roof whose eaves pass over her head
	hut(r) {
		return [
			[place(cyl(1.95, 2.0, 2.4, 16), 0, 1.2, 0), "#c7895a"],
			[place(cyl(2.03, 2.06, 0.22, 16), 0, 0.11, 0), "#a8704a"],
			[place(cone(2.75, 2.3, 16), 0, 3.55, 0), "#e2b65c"],
			[place(cyl(2.76, 2.8, 0.14, 16), 0, 2.43, 0), "#c99a45"],
			// A second ring of straw higher up, the way the thatch is laid in layers
			[place(cyl(1.72, 2.02, 0.1, 16), 0, 3.22, 0), "#c99a45"],
			[place(new THREE.BoxGeometry(0.85, 2.2, 0.14), 0, 1.1, 1.97), "#4a2c1c"],
			[place(cyl(0.07, 0.14, 0.6, 6), 0, 4.95, 0), "#9c6b42"],
		];
	},
	// A palm leaning a little: a curved trunk ringed with old leaf scars, a crown of drooping fronds and coconuts
	palm(r) {
		const parts = [];
		const lean = 0.6 + r() * 0.7;
		const H = 3.5 + r() * 0.7;
		const at = (t) => V3(lean * t * t, t * H, 0);
		const N = 7;
		for (let i = 0; i < N; i++) {
			const a = at(i / N), b = at((i + 1) / N);
			parts.push([limb(a, b, 0.17 - i * 0.008, 0.16 - (i + 1) * 0.008, 7), "#9c6b42"]);
			if (light || i % 2) continue;
			// A ring at every other joint
			const ring = new THREE.TorusGeometry(0.165 - i * 0.008, 0.03, 3, 8);
			ring.rotateX(Math.PI / 2);
			ring.translate(b.x, b.y, b.z);
			parts.push([ring, "#7d5230"]);
		}
		const top = at(1);
		const fronds = light ? 7 : 9 + ((r() * 3) | 0);
		for (let i = 0; i < fronds; i++) {
			const yaw = (i / fronds) * Math.PI * 2 + r() * 0.4;
			// Soft: a frond bends out of her way, only the camera keeps clear of it
			parts.push([frond(top, yaw, 0.55 - (i % 3) * 0.35 + r() * 0.2, 1.8 + r() * 0.5, light ? 6 : 9), i % 2 ? "#3e8e43" : "#4f9d48", "soft"]);
		}
		for (let i = 0; i < 4; i++) {
			const a = (i / 4) * Math.PI * 2 + 0.3;
			parts.push([place(new THREE.SphereGeometry(0.13, 7, 5), top.x + Math.cos(a) * 0.17, top.y - 0.16, top.z + Math.sin(a) * 0.17), "#6b4a2a"]);
		}
		return parts;
	},
	dune(r, ground) {
		const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
		return [[place(g, 0, -0.05, 0, 0, 0, 0, 3.2, 0.9 + r() * 0.5, 2.2), ground]];
	},
	// The acacia of the Sahel: a forked trunk holding up a wide, flat umbrella of leaves
	acacia(r) {
		const BARK = "#7a5236";
		const fork = V3(0.1, 1.35, 0);
		const parts = [[limb(V3(0, 0, 0), fork, 0.16, 0.11), BARK]];
		for (let i = 0; i < 3; i++) {
			const a = (i / 3) * Math.PI * 2 + r() * 0.6;
			const reach = 0.8 + r() * 0.4;
			const end = V3(fork.x + Math.cos(a) * reach, 2.15 + r() * 0.25, Math.sin(a) * reach);
			parts.push([limb(fork, end, 0.1, 0.05, 5), BARK]);
			const crown = place(leaves(r, 1.05 + r() * 0.3, 0.3), end.x, end.y + 0.18, end.z, 0, r() * 3, 0);
			parts.push([swayUp(crown, 1.9, 1.2, 0.07, 1), i % 2 ? "#87a33f" : "#9ab34a"]);
		}
		parts.push([swayUp(place(leaves(r, 1.2, 0.28), fork.x, 2.45, 0), 1.9, 1.2, 0.07, 1), "#87a33f"]);
		return parts;
	},
	hill(r) {
		return [
			[place(cone(3.4, 2.4 + r() * 1.2, 7), 0, 1.1, 0), "#4f8a3e"],
			[place(new THREE.DodecahedronGeometry(0.7), 1.6, 0.3, 1.2, 0, 0, 0, 1.2, 0.7, 1), "#8f8070"],
		];
	},
	rock(r) {
		return [
			[place(new THREE.DodecahedronGeometry(0.75), 0, 0.3, 0, r(), r(), 0, 1.3, 0.7, 1), "#8f8070"],
			[place(new THREE.DodecahedronGeometry(0.4), 0.9, 0.15, 0.4), "#a09080"],
		];
	},
	// Reeds of the river delta: tall blades and a few brown seed heads, swaying; she walks through them
	reeds(r) {
		const parts = [];
		const n = 9 + ((r() * 5) | 0);
		for (let i = 0; i < n; i++) {
			const a = r() * Math.PI * 2, d = r() * 0.7;
			const h = 1.0 + r() * 0.8;
			const x = Math.cos(a) * d, z = Math.sin(a) * d;
			const g = new THREE.ConeGeometry(0.035, h, 3);
			g.translate(0, h / 2, 0);
			g.rotateZ((r() - 0.5) * 0.35);
			g.rotateX((r() - 0.5) * 0.35);
			g.translate(x, 0, z);
			parts.push([swayUp(g, 0, h, 0.16, 1.5), i % 3 ? "#8fa34a" : "#a6b25a"]);
			if (i % 3 === 0) parts.push([swayUp(place(cyl(0.05, 0.05, 0.22, 5), x, h + 0.02, z), 0, h, 0.16, 1.5), "#7a5236"]);
		}
		return parts;
	},
	// A groundnut field of the Baol: ridges of red earth, a low bush every step along them
	field(r) {
		const parts = [];
		const rows = 4;
		for (let j = 0; j < rows; j++) {
			const z = (j - (rows - 1) / 2) * 0.8;
			parts.push([place(new THREE.BoxGeometry(3.6, 0.12, 0.42), 0, 0.06, z), "#b9824a"]);
			for (let i = 0; i < 7; i++) {
				const x = (i - 3) * 0.5 + (r() - 0.5) * 0.08;
				parts.push([swayUp(place(leaves(r, 0.2 + r() * 0.05, 0.7, 0), x, 0.2, z), 0.1, 0.3, 0.025, 1), j % 2 ? "#6f9a3a" : "#7ea94a"]);
			}
		}
		return parts;
	},
	salt(r) {
		return [
			[place(cyl(1.7, 1.7, 0.06, 14), 0, 0.03, 0), "#e8a2b8"],
			[place(cone(0.65, 0.8, 8), 0.5, 0.4, -0.3), "#f6f2ea"],
			[place(cone(0.45, 0.55, 8), -0.6, 0.27, 0.4), "#f6f2ea"],
		];
	},
	stones(r) {
		const parts = [];
		for (let i = 0; i < 10; i++) {
			const a = (i / 10) * Math.PI * 2;
			const h = 1.0 + r() * 0.5;
			parts.push([place(cyl(0.26, 0.32, h, 6), Math.cos(a) * 2.2, h / 2, Math.sin(a) * 2.2), "#a85a3c"]);
		}
		return parts;
	},
	house(r) {
		const col = HOUSE_COLORS[(r() * HOUSE_COLORS.length) | 0];
		const h = 1.3 + r() * 0.9;
		return [
			[place(new THREE.BoxGeometry(1.8, h, 1.8), 0, h / 2, 0), col],
			[place(new THREE.BoxGeometry(1.95, 0.16, 1.95), 0, h + 0.08, 0), "#fbf3e4"],
			[place(new THREE.BoxGeometry(0.42, 0.42, 0.06), 0.45, h * 0.6, 0.92), "#2f56c9"],
		];
	},
};

const flat = (g) => (g.index ? g.toNonIndexed() : g);

// A tuft of grass: a few thin blades leaning out, their tips in the wind
function tuft(r) {
	const parts = [];
	const n = 6 + ((r() * 4) | 0);
	const color = GRASS_COLORS[(r() * GRASS_COLORS.length) | 0];
	for (let i = 0; i < n; i++) {
		const h = 0.26 + r() * 0.34;
		const g = new THREE.ConeGeometry(0.045, h, 3, 1, true);
		g.scale(1, 1, 0.35);
		g.translate(0, h / 2, 0);
		g.rotateZ(0.25 + r() * 0.35);
		g.rotateY(r() * Math.PI * 2);
		parts.push([swayUp(g, 0, h, 0.05, 1.5), color]);
	}
	return parts;
}
// Grass has no ink line (it would be thicker than the blades) and casts no shadow
const GRASS_COLORS = ["#a3b04f", "#c2b25e", "#8fa848"];
const HUTS_FIRST = { saintlouis: 3 };
// The first islands are smaller now that they follow the old kingdoms: they get more decor for their size
const DENSITY = { saintlouis: 2, louga: 1.6, diourbel: 1.7, thies: 2.4 };
// The islands whose ground grows grass between the decor, and how thick
const GRASS = { saintlouis: 1, louga: 0.8, diourbel: 1, thies: 0.6 };

// Alkebu bumps into whatever stands between her ankles and the top of her braids
const ANKLE = 0.25;
const HEAD = 2.15;
// Her own radius on the ground, skirt included
const BODY = 0.45;

// The ground circles a shape covers, in the coordinates of its geometry: its cut between `low` and her head.
// A compact part gets one circle around it; a long one (a dune) a row of circles along its length.
function footprint(geo, out, low = ANKLE) {
	geo.computeBoundingBox();
	if (geo.boundingBox.max.y <= low || geo.boundingBox.min.y >= HEAD) return;
	const pos = geo.attributes.position;
	const pts = [];
	const keep = (i) => {
		const y = pos.getY(i);
		if (y >= low && y <= HEAD) pts.push([pos.getX(i), pos.getZ(i)]);
	};
	// Where an edge crosses the bottom or the top of the band
	const cross = (i, j) => {
		const yi = pos.getY(i), yj = pos.getY(j);
		for (const h of [low, HEAD]) {
			if ((yi - h) * (yj - h) >= 0) continue;
			const t = (h - yi) / (yj - yi);
			pts.push([pos.getX(i) + (pos.getX(j) - pos.getX(i)) * t, pos.getZ(i) + (pos.getZ(j) - pos.getZ(i)) * t]);
		}
	};
	const idx = geo.index;
	const corner = (k) => (idx ? idx.getX(k) : k);
	const n = idx ? idx.count : pos.count;
	for (let k = 0; k + 2 < n; k += 3) {
		const a = corner(k), b = corner(k + 1), c = corner(k + 2);
		keep(a);
		cross(a, b);
		cross(b, c);
		cross(c, a);
	}
	if (!pts.length) return;
	let mx = 0, mz = 0;
	for (const [x, z] of pts) {
		mx += x;
		mz += z;
	}
	mx /= pts.length;
	mz /= pts.length;
	// Main direction of the shape on the ground
	let xx = 0, zz = 0, xz = 0;
	for (const [x, z] of pts) {
		xx += (x - mx) ** 2;
		zz += (z - mz) ** 2;
		xz += (x - mx) * (z - mz);
	}
	const a = 0.5 * Math.atan2(2 * xz, xx - zz);
	const ux = Math.cos(a), uz = Math.sin(a);
	let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
	for (const [x, z] of pts) {
		const u = (x - mx) * ux + (z - mz) * uz;
		const v = -(x - mx) * uz + (z - mz) * ux;
		u0 = Math.min(u0, u); u1 = Math.max(u1, u);
		v0 = Math.min(v0, v); v1 = Math.max(v1, v);
	}
	// A flat or very thin part still gets circles of a sensible size, and not too many of them
	const half = Math.max(0.15, (v1 - v0) / 2);
	const vc = (v0 + v1) / 2;
	const at = (u) => ({ x: mx + u * ux - vc * uz, z: mz + u * uz + vc * ux });
	if (u1 - u0 <= 2.6 * half) {
		const c = at((u0 + u1) / 2);
		let r = 0;
		for (const [x, z] of pts) r = Math.max(r, Math.hypot(x - c.x, z - c.z));
		out.push({ ...c, r });
		return;
	}
	const count = Math.min(40, Math.ceil((u1 - u0 - 2 * half) / half) + 1);
	for (let i = 0; i < count; i++) out.push({ ...at(u0 + half + ((u1 - u0 - 2 * half) * i) / (count - 1)), r: half });
}

// The box a part fills, for the camera: a circle on the ground and the heights it spans
function volume(geo, out) {
	geo.computeBoundingBox();
	const box = geo.boundingBox;
	const x = (box.min.x + box.max.x) / 2;
	const z = (box.min.z + box.max.z) / 2;
	const pos = geo.attributes.position;
	let r = 0;
	for (let i = 0; i < pos.count; i++) r = Math.max(r, Math.hypot(pos.getX(i) - x, pos.getZ(i) - z));
	out.push({ x, z, r, y0: box.min.y, y1: box.max.y });
}

// How much ground each kind needs around its centre when the decor is laid out
// Every kind measured against Alkebu (2.2 tall, a girl of about ten): a case's door clears her head
// and its roof stands twice her height, a house is a storey high, palms and baobabs tower over her
const SIZE = { hut: 1.22, house: 1.6, palm: 1.25, baobab: 1.2, acacia: 1.15, reeds: 1.15 };
const size = (kind) => SIZE[kind] || 1;
const ROOM = { baobab: 1.6, hut: 3.05, palm: 1.4, dune: 1.7, acacia: 1.9, hill: 1.7, rock: 1.4, salt: 1.5, stones: 1.7, house: 1.5, reeds: 1.1, field: 2.3 };


// Dunes are soft: she may tread on their low rim, only their body stops her
// Reeds and fields she walks through: nothing of them stands in her way, or in the camera's
const LOW = { dune: 0.55, reeds: Infinity, field: Infinity };

// The open ground a challenge needs around its statue: a circle, or the Cayor's board as a rectangle
// (its 8 by 5 squares and the frame, with room in front for Alkebu's start). margin widens or narrows it.
// hut: how much further a case keeps away, its eaves being wide (the Waalo is small: its village comes closer)
// low: how much closer what lies low (a groundnut field, grass) may come: it hides nothing. The poet's scene turns
// to face Alkebu wherever she arrives from, under a camera high above: the Baol keeps a wide circle clear of trees
const CLEAR = { louga: { hw: 10.6, hd: 8.6 }, saintlouis: { r: 8.5, hut: 0.6 }, diourbel: { r: 8, low: -1 }, thies: { r: 6, crown: true } };
const LOW_KINDS = new Set(["field"]);
// How far a tree's crown reaches past its trunk: the fronds of a palm, the arms of a baobab must not hang over a scene
const CROWN = { palm: 2, baobab: 1.4, acacia: 1.6 };
// The game opens 9 m east of Ndaté Yalla (main.js, the last frame of the intro film): her way to the statue stays open
const OPENING = { saintlouis: [{ x: 5.5, z: 0, hw: 7, hd: 3.4, hut: 1.5 }] };
// The poet's scene faces one way, chosen once: the way the island leaves the longest open run from the statue.
// Its camera sits 16 m out and high: that run stays clear of trees, 12 m wide.
// The Diander's loom stands to the right of Senghor, its camera in front of it: the run is shifted that way (side),
// and no crown may hang over it
const SCENE_RUN = { diourbel: { length: 19, half: 6 }, thies: { length: 15, half: 5.5, side: 2.4, crown: true } };
function sceneDir(inner, spot, run) {
	let best = null;
	for (let k = 0; k < 32; k++) {
		const a = (k / 32) * Math.PI * 2;
		const ux = Math.sin(a), uz = Math.cos(a);
		let reach = 0;
		for (let t = 0; t <= 30; t += 0.5) {
			// Across the run: the scene's right is (uz, -ux), as in the challenges
			const ok = [-run.half, 0, run.half].every((o) => pointIn(inner, spot.x + ux * t + uz * (o + (run.side || 0)), spot.z + uz * t - ux * (o + (run.side || 0))));
			if (!ok) break;
			reach = t;
		}
		if (!best || reach > best.reach + 1e-6) best = { reach, ux, uz };
	}
	return new THREE.Vector3(best.ux, 0, best.uz);
}
function inClear(a, x, z, margin = 0) {
	if (a.hl) {
		const dx = x - a.x, dz = z - a.z;
		return Math.abs(dx * a.ux + dz * a.uz) < a.hl + margin && Math.abs(-dx * a.uz + dz * a.ux) < a.hw + margin;
	}
	if (a.hw) return Math.abs(x - a.x) < a.hw + margin && Math.abs(z - a.z) < a.hd + margin;
	return Math.hypot(a.x - x, a.z - z) < a.r + margin;
}

function buildDecor(region, inner, ground, avoid) {
	const r = rng(hash(region.id));
	light = !RICH.has(region.id);
	let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
	for (const p of inner) {
		minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
		minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z);
	}
	const area = Math.abs(signedArea(inner));
	const count = Math.max(6, Math.min(80, Math.round((area / 22) * (DENSITY[region.id] || 1))));
	// Each kind is chosen with its spot, so a big case keeps room around it: a path wider than Alkebu
	// between two walls, other things kept out from under its eaves
	const spots = [];
	// On a small island the cases go down first, or the palms and reeds would leave them no room
	const huts = HUTS_FIRST[region.id] || 0;
	for (let tries = 0; spots.length < count && tries < count * 120; tries++) {
		const x = minX + r() * (maxX - minX);
		const z = minZ + r() * (maxZ - minZ);
		const kind = spots.length < huts && tries < count * 60 ? "hut" : region.decor[(r() * region.decor.length) | 0];
		const edge = (kind === "hut" ? 3.2 : 2) * size(kind);
		if (!pointIn(inner, x, z) || edgeDist(inner, x, z) < edge) continue;
		// A bigger case keeps the same room under its eaves, grown with it (crowns grow through CROWN)
		const grown = kind === "hut" ? (size(kind) - 1) * 2.8 : 0;
		if (avoid.some((a) => inClear(a, x, z, grown + (kind === "hut" ? a.hut ?? 2 : LOW_KINDS.has(kind) ? a.low ?? 0 : a.crown ? (CROWN[kind] || 0) * (1 + (size(kind) - 1) * 0.4) : 0)))) continue;
		// Spacing grows with the trunks and walls, not with the crowns: those may overlap as in a real grove
		const base = (k) => ROOM[k] * (k === "hut" || k === "house" ? size(k) : 1 + (size(k) - 1) * 0.4);
		if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < Math.max(2.8, base(s.kind) + base(kind) - 0.6))) continue;
		spots.push({ x, z, kind });
	}
	const byColor = new Map();
	const colliders = [];
	const volumes = [];
	for (const s of spots) {
		const kind = s.kind;
		// Cases vary less: they must stay taller than her
		const k = (kind === "hut" ? 0.95 + r() * 0.13 : 0.8 + r() * 0.5) * size(kind);
		const m = new THREE.Matrix4().compose(
			new THREE.Vector3(s.x, 0, s.z),
			new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * Math.PI * 2, 0)),
			new THREE.Vector3(k, k, k),
		);
		for (const [geo, color, soft] of KINDS[kind](r, ground)) {
			const g = stillIfUnset(flat(geo));
			g.applyMatrix4(m);
			if (LOW[kind] !== Infinity) {
				if (!soft) footprint(g, colliders, LOW[kind]);
				volume(g, volumes);
			}
			if (!byColor.has(color)) byColor.set(color, []);
			byColor.get(color).push(g);
		}
	}
	// Grass between everything, kept off the open ground around the statue and out of the cases
	const thick = GRASS[region.id] || 0;
	const tufts = Math.round(Math.min(380, area / 3) * thick);
	for (let i = 0, tries = 0; i < tufts && tries < tufts * 12; tries++) {
		const x = minX + r() * (maxX - minX);
		const z = minZ + r() * (maxZ - minZ);
		if (!pointIn(inner, x, z) || edgeDist(inner, x, z) < 0.8) continue;
		if (avoid.some((a) => inClear(a, x, z, a.low ?? -1.2))) continue;
		if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < (s.kind === "hut" ? 2.3 : s.kind === "field" ? 2.2 : 0.9))) continue;
		const m = new THREE.Matrix4().compose(V3(x, 0, z), new THREE.Quaternion(), V3(1, 0.8 + r() * 0.5, 1));
		for (const [geo, color] of tuft(r)) {
			const g = stillIfUnset(flat(geo));
			g.applyMatrix4(m);
			if (!byColor.has(color)) byColor.set(color, []);
			byColor.get(color).push(g);
		}
		i++;
	}
	const meshes = [];
	for (const [color, list] of byColor) {
		const grass = GRASS_COLORS.includes(color);
		const mat = windy(paintable(color));
		if (grass) noOutline(mat);
		const mesh = windyMesh(new THREE.Mesh(mergeGeometries(list), mat));
		mesh.castShadow = !grass;
		mesh.receiveShadow = true;
		meshes.push(mesh);
	}
	return { meshes, colliders, volumes, placed: spots.map((p) => p.kind), wanted: count, area };
}

// Today's main town of each region, written under the old kingdom's name on the map
const TOWN = {
	saintlouis: "Saint-Louis", louga: "Louga", matam: "Matam", tamba: "Tambacounda", kedougou: "Kédougou", kolda: "Kolda",
	sedhiou: "Sédhiou", ziguinchor: "Ziguinchor", fatick: "Fatick", kaolack: "Kaolack", kaffrine: "Kaffrine",
	diourbel: "Diourbel", thies: "Thiès", dakar: "Dakar",
};

// On the map: a pin where Alkebu stands and the car rapide's road to the next statue, a dotted arc over the islands
function buildRoute() {
	const group = new THREE.Group();
	group.visible = false;
	// A row of gold beads arching from her to the next statue: GL lines are 1px, beads read at any zoom
	const N = 36;
	const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 10, 8), new THREE.MeshBasicMaterial({ color: "#ffd86b", depthTest: false, transparent: true }), N);
	beads.renderOrder = 10;
	beads.frustumCulled = false;
	group.add(beads);
	const dot = new THREE.Object3D();
	const pinEl = document.createElement("div");
	pinEl.className = "map-pin";
	pinEl.innerHTML = "<b>Tu es ici</b>";
	const pin = new CSS2DObject(pinEl);
	group.add(pin);
	const a = new THREE.Vector3(), b = new THREE.Vector3(), m = new THREE.Vector3();
	return {
		group,
		set(from, to) {
			a.copy(from).setY(1.5);
			pin.position.copy(a).setY(3);
			beads.visible = !!to && from.distanceTo(to) > 6;
			if (!to) return;
			b.copy(to).setY(1.5);
			m.copy(a).lerp(b, 0.5).setY(4 + a.distanceTo(b) * 0.12);
			for (let i = 0; i < N; i++) {
				const t = (i + 1) / (N + 1), k = 1 - t;
				dot.position.set(k * k * a.x + 2 * k * t * m.x + t * t * b.x, k * k * a.y + 2 * k * t * m.y + t * t * b.y, k * k * a.z + 2 * k * t * m.z + t * t * b.z);
				dot.updateMatrix();
				beads.setMatrixAt(i, dot.matrix);
			}
			beads.instanceMatrix.needsUpdate = true;
		},
	};
}

// The figure waiting at the spot. Saint-Louis has its queen in stone, the others a carved stele.
function buildStatue(id) {
	const stone = toon("#a59d92");
	const dark = toon("#7d766d");
	const g = new THREE.Group();
	// Its cloth moves in the wind once it wakes: still as stone while grey
	const wind = { value: 0 };
	g.userData.wind = wind;
	const add = (geo, mat, x, y, z) => {
		const m = new THREE.Mesh(geo, mat);
		m.position.set(x, y, z);
		m.castShadow = true;
		m.receiveShadow = true;
		g.add(m);
		return m;
	};
	// Stone that knows the colour it will take back when the figure wakes, one material per part
	const cache = new Map();
	const tinted = (colors, stone = "#a59d92") => (part) => {
		const key = `${part}/${colors[part]}/${stone}`;
		if (!cache.has(key)) {
			const m = windy(toon(stone), wind);
			m.userData.locked = new THREE.Color(stone);
			m.userData.open = new THREE.Color(colors[part]);
			cache.set(key, m);
		}
		return cache.get(key);
	};
	const shade = (o) => o.traverse((m) => {
		if (m.isMesh) m.receiveShadow = true;
	});
	if (id === "louga") {
		// Lat Dior on Malaw, in stone until the board is won
		add(cyl(1.35, 1.55, 0.5, 12), dark, 0, 0.25, 0);
		add(cyl(1.25, 1.35, 0.12, 12), stone, 0, 0.56, 0);
		const figure = new THREE.Group();
		figure.add(buildHorse(tinted(HORSE)));
		// A little smaller than life next to Malaw, his hips still on the saddle
		const king = buildKing(tinted(KING), true);
		king.scale.setScalar(0.85);
		king.position.set(0, SADDLE * 0.15, -0.04);
		figure.add(king);
		figure.scale.setScalar(1.3);
		figure.position.y = 0.62;
		shade(figure);
		g.add(figure);
		g.userData.stages = [[...cache.values()]];
		g.userData.eyes = [];
		return g;
	}
	if (id === "saintlouis") {
		// Ndaté Yalla on a two-step plinth. Her colours come back in four steps with the sabar:
		// the plinth, the gown, her face and head wrap, then her jewels and her pipe.
		const plinth = tinted({ plinth: "#e9b730" }, "#7d766d")("plinth");
		add(cyl(1.15, 1.35, 0.5, 12), plinth, 0, 0.25, 0);
		add(cyl(1.0, 1.08, 0.12, 12), plinth, 0, 0.56, 0);
		const eye = toon("#15110d");
		const queen = buildQueen((part) => (part === "eye" ? eye : tinted(QUEEN, part === "brow" || part === "pipe" ? "#7d766d" : "#a59d92")(part)));
		queen.scale.setScalar(1.05);
		queen.position.y = 0.62;
		shade(queen);
		g.add(queen);
		const stage = (...parts) => parts.map((p) => tinted(QUEEN, p === "brow" || p === "pipe" ? "#7d766d" : "#a59d92")(p));
		g.userData.stages = [[plinth], stage("robe", "trim"), stage("skin", "wrap", "dots", "lips", "brow", "white"), stage("gold", "amber", "pipe", "bowl")];
		g.userData.eyes = queen.userData.eyes;
		for (const e of g.userData.eyes) e.scale.y = 0.15;
		return g;
	}
	if (id === "dakar") {
		// The Lebu fisherman looking out to sea, his paddle in hand
		const tint = (from, to) => {
			const m = toon(from);
			m.userData.locked = new THREE.Color(from);
			m.userData.open = new THREE.Color(to);
			return m;
		};
		const S = "#a59d92";
		const D = "#7d766d";
		const base = tint(D, "#2f86c9");
		const paddle = tint(D, "#8a5a2e");
		const coat = tint(S, "#f0b62a");
		const trousers = tint(S, "#2c4f8f");
		const skin = tint(S, "#5a3624");
		const cap = tint(S, "#2e3f9a");
		const pompom = tint(S, "#f6f1e4");
		add(cyl(1.0, 1.2, 0.5, 12), base, 0, 0.25, 0);
		for (const s of [-1, 1]) add(cyl(0.16, 0.19, 1.0, 8), trousers, 0.2 * s, 1.0, 0);
		add(cyl(0.42, 0.55, 1.2, 10), coat, 0, 2.0, 0);
		add(new THREE.SphereGeometry(0.42, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), coat, 0, 2.58, 0).scale.y = 0.6;
		add(cyl(0.15, 0.18, 0.18, 8), skin, 0, 2.78, 0);
		add(new THREE.SphereGeometry(0.29, 14, 10), skin, 0, 3.08, 0);
		add(cyl(0.29, 0.31, 0.26, 14), cap, 0, 3.3, 0);
		add(new THREE.SphereGeometry(0.12, 10, 8), pompom, 0, 3.5, 0);
		// One arm along the paddle planted at his side
		const arm = add(cyl(0.11, 0.12, 0.85, 8), coat, 0.52, 2.1, 0.15);
		arm.rotation.z = 0.35;
		const shaft = add(cyl(0.05, 0.05, 3.0, 6), paddle, 0.72, 1.85, 0.25);
		shaft.rotation.z = -0.08;
		add(new THREE.BoxGeometry(0.34, 0.75, 0.06), paddle, 0.6, 0.65, 0.25);
		g.userData.stages = [[base, paddle], [coat, trousers], [skin, cap, pompom]];
		g.userData.eyes = [];
		return g;
	}
	if (id === "diourbel") {
		// The wolofal poet with his writing tablet, a little more colour for each right answer:
		// the plinth and the tablet, then his boubou, then his face and turban
		const plinth = tinted({ plinth: "#e9b730" }, "#7d766d")("plinth");
		add(cyl(1.15, 1.35, 0.5, 12), plinth, 0, 0.25, 0);
		add(cyl(1.0, 1.08, 0.12, 12), plinth, 0, 0.56, 0);
		const wood = new Set(["board", "pen", "beads"]);
		const part = (p) => tinted(POET, wood.has(p) ? "#7d766d" : "#a59d92")(p);
		const eye = toon("#15110d");
		const poet = buildPoet((p) => (p === "eye" ? eye : part(p)));
		poet.scale.setScalar(1.05);
		poet.position.y = 0.62;
		shade(poet);
		g.add(poet);
		g.userData.stages = [[plinth, ...["board", "ink", "pen", "beads"].map(part)], ["robe", "band"].map(part), ["skin", "turban", "beard", "lips", "white"].map(part)];
		g.userData.eyes = [];
		return g;
	}
	if (id === "thies") {
		// Senghor with his book of poems: the plinth and the book first, then the suit, then his face
		const plinth = tinted({ plinth: "#e9b730" }, "#7d766d")("plinth");
		add(cyl(1.15, 1.35, 0.5, 12), plinth, 0, 0.25, 0);
		add(cyl(1.0, 1.08, 0.12, 12), plinth, 0, 0.56, 0);
		const darkParts = new Set(["suit", "shoes", "tie", "glasses", "book"]);
		const part = (p) => tinted(SENGHOR, darkParts.has(p) ? "#7d766d" : "#a59d92")(p);
		const eye = toon("#15110d");
		const man = buildSenghor((p) => (p === "eye" ? eye : part(p)));
		// As tall as the other figures on their plinths (life size next to Alkebu), not wider
		man.scale.set(1.22, 1.4, 1.22);
		man.position.y = 0.62;
		shade(man);
		g.add(man);
		g.userData.stages = [[plinth, ...["book", "pages"].map(part)], ["suit", "shirt", "tie", "shoes"].map(part), ["skin", "hair", "glasses", "lips", "white"].map(part)];
		g.userData.eyes = [];
		return g;
	}
	const hero = HEROES[id];
	if (hero) {
		// The hero of the kingdom's trial: the plinth and what they hold first, then their clothes, then the face
		const plinth = tinted({ plinth: "#e9b730" }, "#7d766d")("plinth");
		add(cyl(1.15, 1.35, 0.5, 12), plinth, 0, 0.25, 0);
		add(cyl(1.0, 1.08, 0.12, 12), plinth, 0, 0.56, 0);
		const dark = new Set(hero.dark);
		const part = (p) => tinted(hero.colors, dark.has(p) ? "#7d766d" : "#a59d92")(p);
		const eye = toon("#15110d");
		const figure = hero.build((p) => (p === "eye" ? eye : part(p)));
		figure.scale.setScalar(1.05);
		figure.position.y = 0.62;
		shade(figure);
		g.add(figure);
		// A part left out of the stages wakes with the face
		const staged = new Set(hero.stages.flat());
		const rest = Object.keys(hero.colors).filter((p) => p !== "eye" && !staged.has(p));
		const used = (p) => cache.has(`${p}/${hero.colors[p]}/${dark.has(p) ? "#7d766d" : "#a59d92"}`);
		const stages = hero.stages.map((parts, i) => [...(i === 0 ? [plinth] : []), ...parts.filter(used).map(part)]);
		stages.at(-1).push(...rest.filter(used).map(part));
		g.userData.stages = stages;
		g.userData.eyes = [];
		return g;
	}
	// The kingdoms without a figure of their own: a stele that takes its colours back as it wakes,
	// stage by stage like the figures (its base, its stone, its golden crown). No wind on stone.
	const still = (locked, open) => {
		const m = toon(locked);
		m.userData.locked = new THREE.Color(locked);
		m.userData.open = new THREE.Color(open);
		return m;
	};
	const base = still("#7d766d", "#6e4b34");
	const body = still("#a59d92", "#c0683f");
	const crown = still("#a59d92", "#e9b730");
	add(cyl(1.15, 1.35, 0.5, 12), base, 0, 0.25, 0);
	const stele = add(new THREE.BoxGeometry(1.0, 2.4, 0.4), body, 0, 1.7, 0);
	stele.rotation.y = 0.2;
	add(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), crown, 0, 2.9, 0).scale.set(1, 0.5, 0.4);
	g.userData.stages = [[base], [body], [crown]];
	g.userData.eyes = [];
	return g;
}

function buildClouds() {
	const group = new THREE.Group();
	const mat = toon("#fff1e6", { emissive: new THREE.Color("#3b2440") });
	const r = rng(42);
	const cluster = () => {
		const list = [];
		const n = 4 + ((r() * 4) | 0);
		for (let i = 0; i < n; i++) {
			const g = new THREE.IcosahedronGeometry(1, 1);
			const s = 0.6 + r() * 0.7;
			place(g, (i - n / 2) * 0.9 + r() * 0.4, r() * 0.4, r() * 0.8 - 0.4, 0, 0, 0, s, s * 0.75, s);
			list.push(g);
		}
		return mergeGeometries(list);
	};
	for (let i = 0; i < 34; i++) {
		const far = i >= 20;
		const a = r() * Math.PI * 2;
		const d = far ? 260 + r() * 140 : 40 + r() * 200;
		const mesh = new THREE.Mesh(cluster(), mat);
		const s = far ? 14 + r() * 14 : 5 + r() * 9;
		mesh.scale.setScalar(s);
		mesh.position.set(Math.cos(a) * d, far ? -10 + r() * 25 : -16 - r() * 26, Math.sin(a) * d);
		mesh.rotation.y = r() * 3;
		group.add(mesh);
	}
	return group;
}

function buildSky() {
	const mat = noOutline(new THREE.ShaderMaterial({
		side: THREE.BackSide,
		depthWrite: false,
		fog: false,
		uniforms: {
			top: { value: new THREE.Color("#221a52") },
			mid: { value: new THREE.Color("#c8657e") },
			hor: { value: new THREE.Color("#ffb35c") },
			bot: { value: new THREE.Color("#3a2350") },
		},
		vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
		fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 hor; uniform vec3 bot; varying vec3 vP;
			void main(){
				float h = vP.y;
				vec3 c = h >= 0.0 ? mix(hor, mid, smoothstep(0.0, 0.2, h)) : mix(hor, bot, smoothstep(0.0, 0.3, -h));
				if (h > 0.2) c = mix(mid, top, smoothstep(0.2, 0.75, h));
				gl_FragColor = vec4(c, 1.0);
				#include <colorspace_fragment>
			}`,
	}));
	const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), mat);
	sky.renderOrder = -10;
	const sun = new THREE.Sprite(new THREE.SpriteMaterial({
		map: radial([[0, "rgba(255,246,214,1)"], [0.18, "rgba(255,214,130,0.95)"], [0.45, "rgba(255,160,80,0.35)"], [1, "rgba(255,140,60,0)"]]),
		fog: false,
		depthWrite: false,
		transparent: true,
	}));
	sun.scale.setScalar(260);
	return { sky, sun };
}

// The backlight: every piece drawn in gold, blurred, so the gaps glow like the wall map
function buildPlate(all, box) {
	const pad = 16;
	const w = box.maxX - box.minX + pad * 2;
	const h = box.maxZ - box.minZ + pad * 2;
	const c = document.createElement("canvas");
	c.width = 2048;
	c.height = Math.round((2048 * h) / w);
	const px = c.width / w;
	const g = c.getContext("2d");
	const tx = (x) => (x - box.minX + pad) * px;
	const tz = (z) => (z - box.minZ + pad) * px;
	g.lineJoin = "round";
	for (const [blur, alpha, line] of [[60, 0.55, 5], [18, 1, 2.5]]) {
		g.shadowColor = `rgba(255,180,60,${alpha})`;
		g.shadowBlur = blur;
		g.fillStyle = `rgba(255,214,110,${alpha})`;
		g.strokeStyle = g.fillStyle;
		g.lineWidth = line * px;
		for (const pts of all) {
			g.beginPath();
			pts.forEach((p, i) => (i ? g.lineTo(tx(p.x), tz(p.z)) : g.moveTo(tx(p.x), tz(p.z))));
			g.closePath();
			g.fill();
			g.stroke();
		}
	}
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	const plate = new THREE.Mesh(
		new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2),
		noOutline(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false })),
	);
	plate.position.set((box.minX + box.maxX) / 2, PLATE_Y, (box.minZ + box.maxZ) / 2);
	return plate;
}

// The sea around the Lebu country, so the peninsula stands in the Atlantic and not over the void.
// A disc a little to the west, opaque around the island and fading out toward the open sky;
// it greys and colours with the island, and a ring of foam breaks at the foot of its cliffs.
function buildSea(region) {
	const group = new THREE.Group();
	const fade = (() => {
		const c = document.createElement("canvas");
		c.width = c.height = 256;
		const g = c.getContext("2d");
		const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
		grad.addColorStop(0, "#fff");
		grad.addColorStop(0.5, "#fff");
		grad.addColorStop(0.8, "#777");
		grad.addColorStop(1, "#000");
		g.fillStyle = grad;
		g.fillRect(0, 0, 256, 256);
		return new THREE.CanvasTexture(c);
	})();
	const curls = streakTexture("#d8d8d8", 26, 0.45);
	curls.repeat.set((SEA_R * 2) / 9, (SEA_R * 2) / 9);
	const mat = noOutline(paintable("#3797e0", { map: curls, alphaMap: fade, transparent: true, alphaTest: 0.03 }));
	const water = new THREE.Mesh(new THREE.CircleGeometry(SEA_R, 96).rotateX(-Math.PI / 2), mat);
	water.position.set(region.center.x - 4, SEA_Y, region.center.z);
	water.receiveShadow = true;
	// After the golden plate underneath, before the foam. It writes its depth, so the ink lines
	// of the clouds far below do not show through it
	water.renderOrder = 1;
	group.add(water);

	const shape = new THREE.Shape(inset(region.inner, -0.6).map((p) => new THREE.Vector2(p.x, -p.z)));
	shape.holes.push(new THREE.Path(inset(region.inner, 0.05).map((p) => new THREE.Vector2(p.x, -p.z))));
	const foamTex = streakTexture(null, 60, 0.8);
	foamTex.repeat.set(0.35, 0.35);
	const foam = new THREE.Mesh(
		new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2),
		noOutline(new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.7, depthWrite: false })),
	);
	foam.position.y = SEA_Y + 0.02;
	foam.renderOrder = 2;
	group.add(foam);

	return {
		group,
		mats: [mat],
		update(t) {
			// The swell drifts slowly, the foam breaks and draws back
			curls.offset.set(t * 0.008, t * 0.005);
			foamTex.offset.set(0, t * 0.03);
			foam.material.opacity = 0.55 + 0.2 * Math.sin(t * 1.4);
		},
	};
}

function buildMarker() {
	const group = new THREE.Group();
	const ring = new THREE.Mesh(
		new THREE.RingGeometry(2.0, 2.6, 48).rotateX(-Math.PI / 2),
		noOutline(new THREE.MeshBasicMaterial({ color: "#ffd36a", transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })),
	);
	ring.position.y = 0.06;
	const beam = new THREE.Mesh(
		new THREE.CylinderGeometry(1.7, 1.7, 46, 28, 1, true),
		noOutline(new THREE.MeshBasicMaterial({ map: beamTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })),
	);
	beam.position.y = 23;
	group.add(ring, beam);
	return { group, ring, beam };
}

export function buildWorld(scene) {
	const ground = speckle();
	const regions = new Map();
	const pickables = [];
	const outlines = [];
	const box = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };

	for (const def of REGIONS) {
		const shift = def.id === "dakar" ? DAKAR_SHIFT : 0;
		const pts = def.border.map((ll) => {
			const p = project(ll);
			return { x: p.x + shift, z: p.z };
		});
		for (const p of pts) {
			box.minX = Math.min(box.minX, p.x); box.maxX = Math.max(box.maxX, p.x);
			box.minZ = Math.min(box.minZ, p.z); box.maxZ = Math.max(box.maxZ, p.z);
		}
		outlines.push(pts);
		const inner = inset(pts, GAP);
		const top = inset(inner, BEVEL);

		const group = new THREE.Group();
		const shape = new THREE.Shape(inner.map((p) => new THREE.Vector2(p.x, -p.z)));
		const geo = new THREE.ExtrudeGeometry(shape, {
			depth: DEPTH, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelOffset: -BEVEL, bevelSegments: 2, curveSegments: 1,
		});
		geo.rotateX(-Math.PI / 2);
		geo.computeBoundingBox();
		geo.translate(0, -geo.boundingBox.max.y, 0);
		const topMat = paintable(def.ground, { map: ground });
		const sideMat = toon(WOOD, { emissive: new THREE.Color(0, 0, 0) });
		const island = new THREE.Mesh(geo, [topMat, sideMat]);
		island.receiveShadow = true;
		island.userData.id = def.id;
		group.add(island);
		pickables.push(island);

		const center = pole(top);
		let spot;
		if (def.spot) {
			const p = project(def.spot);
			spot = { x: p.x + shift, z: p.z };
		} else spot = { x: center.x, z: center.z };

		const statue = buildStatue(def.id);
		statue.position.set(spot.x, 0, spot.z);
		group.add(statue);

		const groundTone = "#" + new THREE.Color(def.ground).offsetHSL(0.01, 0.04, -0.07).getHexString();
		const run = SCENE_RUN[def.id];
		const dir = run ? sceneDir(inner, spot, run) : null;
		const { meshes: decor, colliders, volumes, placed, wanted, area } = buildDecor(def, inner, groundTone, [{ x: spot.x, z: spot.z, ...(CLEAR[def.id] || { r: 12 }) }, ...(run ? [{ x: spot.x + dir.x * run.length / 2 + dir.z * (run.side || 0), z: spot.z + dir.z * run.length / 2 - dir.x * (run.side || 0), ux: dir.x, uz: dir.z, hl: run.length / 2, hw: run.half, low: -2, crown: run.crown }] : []), ...(OPENING[def.id] || []).map((o) => ({ ...o, x: spot.x + o.x, z: spot.z + o.z }))]);
		// The statue's own shape: its base, and for Lat Dior the horse
		statue.updateMatrixWorld(true);
		statue.traverse((o) => {
			if (!o.isMesh) return;
			const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
			footprint(g, colliders);
			volume(g, volumes);
		});
		// Once its shape has given the colliders, one mesh per material; the eyes stay apart so they can open
		mergeByMaterial(statue, statue.userData.eyes);
		for (const m of decor) group.add(m);

		const el = document.createElement("div");
		el.className = "label locked";
		// The old kingdom's name, and under it today's town, so the map reads against a real map of Senegal
		el.innerHTML = `<i>${CHALLENGES[def.challenge].icon}</i><span><b>${def.name}</b>${TOWN[def.id] ? `<small>${TOWN[def.id]}</small>` : ""}</span>`;
		const label = new CSS2DObject(el);
		// A small island can push its name off to the side, so it does not cover its neighbour's
		const [ldx, ldz] = def.labelShift || [0, 0];
		label.position.set(center.x + ldx, 4, center.z + ldz);
		group.add(label);

		scene.add(group);
		regions.set(def.id, {
			def, group, island, top, inner, sideMat, el,
			mats: [topMat, ...decor.map((m) => m.material)],
			// What the camera must not go through
			// Every mesh of the statue, however deep in its groups
			blockers: [...decor, ...(() => {
				const list = [];
				statue.traverse((o) => o.isMesh && list.push(o));
				return list;
			})()],
			decor,
			statue,
			colliders,
			// Where the camera must not sit, high parts included
			volumes,
			spot: new THREE.Vector3(spot.x, 0, spot.z),
			center: new THREE.Vector3(center.x, 0, center.z),
			open: false, paint: 0, lift: 0, liftTarget: 0,
			// What the decor layout managed to place, for checks from the console
			layout: { placed, wanted, area },
			// The way a challenge scene faces, when the island fixes it
			sceneDir: dir,
		});
	}

	scene.add(buildPlate(outlines, box));
	const dakar = regions.get("dakar");
	const sea = buildSea(dakar);
	dakar.mats.push(...sea.mats);
	scene.add(sea.group);
	const { sky, sun } = buildSky();
	scene.add(sky, sun);
	const clouds = buildClouds();
	const mapCenter = new THREE.Vector3((box.minX + box.maxX) / 2, 0, (box.minZ + box.maxZ) / 2);
	clouds.position.copy(mapCenter);
	scene.add(clouds);
	const marker = buildMarker();
	const route = buildRoute();
	scene.add(route.group);
	let active = null;

	const world = {
		regions,
		clouds,
		// Raised paintings stand across island borders: every camera and every landing keeps clear of them
		landmarks: { blockers: [], volumes: [] },
		pickables,
		center: mapCenter,
		size: { w: box.maxX - box.minX, h: box.maxZ - box.minZ },

		regionAt(x, z) {
			for (const r of regions.values()) if (pointIn(r.top, x, z)) return r;
			return null;
		},
		// Where Alkebu may stand: on an open piece, away from its edge
		walkable(x, z, margin = 0.5) {
			for (const r of regions.values()) {
				if (!r.open || !pointIn(r.top, x, z) || edgeDist(r.top, x, z) < margin) continue;
				if (r.colliders.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + BODY) ** 2)) return null;
				return r;
			}
			return null;
		},
		// The nearest place to (x, z) that is clear of the colliders of its piece, for anyone set down inside one
		pushOut(x, z, body = BODY + 0.05) {
			const r = this.regionAt(x, z);
			const p = { x, z };
			if (!r) return p;
			for (let pass = 0; pass < 8; pass++) {
				let moved = false;
				for (const c of r.colliders) {
					const dx = p.x - c.x, dz = p.z - c.z;
					const d = Math.hypot(dx, dz);
					const room = c.r + body;
					if (d >= room) continue;
					const ux = d > 1e-4 ? dx / d : 0, uz = d > 1e-4 ? dz / d : 1;
					p.x = c.x + ux * room;
					p.z = c.z + uz * room;
					moved = true;
				}
				if (!moved) break;
			}
			return p;
		},
		// Room for something as wide as `radius` (the car rapide): on an open piece, clear of its edge and its decor
		roomFor(x, z, radius) {
			for (const r of regions.values()) {
				if (!r.open || !pointIn(r.top, x, z) || edgeDist(r.top, x, z) < radius * 0.75) continue;
				if (r.colliders.some((c) => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + radius) ** 2)) return null;
				return r;
			}
			return null;
		},
		setOpen(id, instant = false) {
			const r = regions.get(id);
			r.open = true;
			r.el.classList.remove("locked");
			if (instant) {
				r.paint = 1;
				for (const m of r.mats) setPaint(m, 1);
			}
		},
		// The map's pin and road: shown with the map, from where she is to the statue waiting for her
		showRoute(from, to) {
			route.group.visible = !!from;
			if (from) route.set(from, to);
		},
		setActive(id) {
			active = id ? regions.get(id) : null;
			for (const r of regions.values()) r.sideMat.emissive.setRGB(0, 0, 0);
			if (!active) {
				marker.group.removeFromParent();
				return;
			}
			marker.group.position.copy(active.spot);
			active.group.add(marker.group);
		},
		get active() {
			return active;
		},
		update(dt, t, camera) {
			sky.position.copy(camera.position);
			sun.position.copy(camera.position).add(new THREE.Vector3(-420, 70, -620));
			clouds.rotation.y += dt * 0.004;
			sea.update(t);
			for (const r of regions.values()) {
				const target = r.open ? 1 : 0;
				if (r.paint !== target) {
					r.paint = Math.min(1, Math.max(0, r.paint + Math.sign(target - r.paint) * dt * 0.6));
					for (const m of r.mats) setPaint(m, r.paint);
				}
				if (r.statue.userData.wind) r.statue.userData.wind.value = r.paint;
				r.lift += (r.liftTarget - r.lift) * Math.min(1, dt * 8);
				r.group.position.y = r.lift;
			}
			if (active) {
				const p = 0.5 + 0.5 * Math.sin(t * 2.4);
				active.sideMat.emissive.copy(GOLD).multiplyScalar(0.12 + 0.18 * p);
				marker.ring.scale.setScalar(1 + 0.08 * p);
				marker.ring.material.opacity = 0.55 + 0.35 * p;
				marker.beam.material.opacity = 0.55 + 0.45 * p;
			}
		},
	};
	return world;
}
