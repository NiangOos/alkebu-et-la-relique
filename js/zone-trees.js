// The trees of the test zone, built by code: ez-tree (js/vendor/ez-tree, MIT) grows the branching trees
// (acacia, baobab, bushes) from a few settings each; the rônier palm, which ez-tree cannot grow, is built here.
// Each species comes back as plain geometry, sized in metres, ready to be instanced:
//   trunk  : bark, with `sway` (how far each vertex moves in the wind)
//   leaves : textured leaf cards, with `sway` and `clump` (the centre each card shrinks to while the land is grey)
// The materials are the zone's own (grey until the relic is freed), so nothing here draws by itself.
import * as THREE from "three";
import { Tree } from "./vendor/ez-tree/tree.js";
import TreeOptions from "./vendor/ez-tree/options.js";

// ---------- From ez-tree's tree to plain geometry ----------

// Scales the tree to `height` metres (its foot at 0) and adds the wind and the leaf-card centres
function finish(trunk, leaves, height, { swayFrom = 0.35, swayMax = 0.25, cards = 4, squash = null, curve = false } = {}) {
	trunk.computeBoundingBox();
	let box = trunk.boundingBox;
	// An umbrella crown: above `squash.from` of the height, everything is pressed down by `squash.k`
	if (squash) {
		const y0 = box.min.y + (box.max.y - box.min.y) * squash.from;
		for (const g of [trunk, leaves]) {
			const p = g.attributes.position;
			for (let i = 0; i < p.count; i++) if (p.getY(i) > y0) p.setY(i, y0 + (p.getY(i) - y0) * squash.k);
		}
		trunk.computeBoundingBox();
		box = trunk.boundingBox;
	}
	const k = height / Math.max(0.001, box.max.y - box.min.y);
	for (const g of [trunk, leaves]) {
		g.translate(0, -box.min.y, 0);
		g.scale(k, k, k);
	}
	// Sway grows with height above a fraction of the tree: the trunk stands, the crown moves.
	// `curve`: it grows with the square of the height instead, the base stiff and the tips supple (bushes)
	const sway = (g) => {
		const p = g.attributes.position;
		const s = new Float32Array(p.count);
		for (let i = 0; i < p.count; i++) {
			const t = Math.max(0, p.getY(i) / height - swayFrom) / (1 - swayFrom);
			s[i] = (curve ? t * t : t * (1 - swayFrom)) * swayMax;
		}
		g.setAttribute("sway", new THREE.BufferAttribute(s, 1));
	};
	sway(trunk);
	sway(leaves);
	// Each leaf card (4 corners; a "double" card is two of them crossed) shrinks to its own centre while grey
	const p = leaves.attributes.position;
	const c = new Float32Array(p.count * 3);
	for (let i = 0; i < p.count; i += cards) {
		let x = 0, y = 0, z = 0;
		for (let j = 0; j < cards; j++) {
			x += p.getX(i + j);
			y += p.getY(i + j);
			z += p.getZ(i + j);
		}
		for (let j = 0; j < cards; j++) c.set([x / cards, y / cards, z / cards], (i + j) * 3);
	}
	leaves.setAttribute("clump", new THREE.BufferAttribute(c, 3));
	trunk.computeBoundingSphere();
	leaves.computeBoundingSphere();
	return { trunk, leaves };
}

function grow(settings, seed, height, shape) {
	const o = new TreeOptions();
	o.copy(settings);
	o.seed = seed;
	// Alkebu builds its own materials: the generator's textures are not loaded
	o.bark.textured = false;
	const tree = new Tree(o);
	tree.generate();
	const trunk = tree.branchesMesh.geometry;
	const leaves = tree.leavesMesh.geometry;
	tree.branchesMesh.material.dispose();
	tree.leavesMesh.material.dispose();
	return finish(trunk, leaves, height, shape);
}

// ---------- The species ----------

// Umbrella thorn acacia: a bare trunk forking low, long limbs reaching up and out, a flat crown of small leaflets
const ACACIA = {
	type: "deciduous",
	bark: { type: "oak", tint: 0xffffff, flatShading: false, textured: false, textureScale: { x: 0.5, y: 4 } },
	branch: {
		levels: 3,
		angle: { 1: 32, 2: 50, 3: 55 },
		children: { 0: 4, 1: 4, 2: 5 },
		force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.004 },
		gnarliness: { 0: 0.18, 1: 0.24, 2: 0.3, 3: 0.12 },
		length: { 0: 10, 1: 10, 2: 6, 3: 2.6 },
		radius: { 0: 0.75, 1: 0.6, 2: 0.55, 3: 0.55 },
		sections: { 0: 6, 1: 4, 2: 3, 3: 2 },
		segments: { 0: 6, 1: 4, 2: 3, 3: 3 },
		start: { 1: 0.62, 2: 0.45, 3: 0.3 },
		taper: { 0: 0.55, 1: 0.6, 2: 0.7, 3: 0.7 },
		twist: { 0: 0.08, 1: 0.12, 2: 0, 3: 0 },
	},
	leaves: { type: "ash", billboard: "double", angle: 75, count: 4, start: 0.35, size: 2.9, sizeVariance: 0.5, tint: 0xffffff, alphaTest: 0.5 },
};

// Baobab: a huge, short trunk narrowing fast, a few thick branches, few leaves
const BAOBAB = {
	type: "deciduous",
	bark: { type: "willow", tint: 0xffffff, flatShading: false, textured: false, textureScale: { x: 2, y: 2 } },
	branch: {
		levels: 2,
		angle: { 1: 68, 2: 45 },
		children: { 0: 8, 1: 4 },
		force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.015 },
		gnarliness: { 0: 0.04, 1: 0.32, 2: 0.3 },
		length: { 0: 13, 1: 7, 2: 3.2 },
		radius: { 0: 4.4, 1: 0.32, 2: 0.45 },
		sections: { 0: 6, 1: 5, 2: 3 },
		segments: { 0: 12, 1: 6, 2: 4 },
		start: { 1: 0.82, 2: 0.35 },
		taper: { 0: 0.55, 1: 0.65, 2: 0.7 },
		twist: { 0: 0, 1: 0.05, 2: 0 },
	},
	leaves: { type: "aspen", billboard: "double", angle: 40, count: 5, start: 0.3, size: 2.4, sizeVariance: 0.5, tint: 0xffffff, alphaTest: 0.5 },
};

// A dry-land bush: many twigs from the ground, small leaves
const BUSH = {
	type: "deciduous",
	bark: { type: "oak", tint: 0xffffff, flatShading: false, textured: false, textureScale: { x: 1, y: 1 } },
	branch: {
		levels: 2,
		angle: { 1: 50, 2: 40 },
		children: { 0: 6, 1: 3 },
		force: { direction: { x: 0, y: 1, z: 0 }, strength: 0.01 },
		gnarliness: { 0: 0.1, 1: 0.3, 2: 0.3 },
		length: { 0: 2, 1: 3, 2: 1.5 },
		radius: { 0: 0.25, 1: 0.6, 2: 0.6 },
		sections: { 0: 3, 1: 3, 2: 2 },
		segments: { 0: 4, 1: 3, 2: 3 },
		start: { 1: 0.05, 2: 0.3 },
		taper: { 0: 0.7, 1: 0.7, 2: 0.7 },
		twist: { 0: 0, 1: 0, 2: 0 },
	},
	leaves: { type: "ash", billboard: "double", angle: 50, count: 5, start: 0.2, size: 1.6, sizeVariance: 0.4, tint: 0xffffff, alphaTest: 0.5 },
};

// ---------- The rônier palm, by hand ----------

// A fan leaf drawn on a canvas: green ribs spreading from the stalk, split at the edge, see-through around
let fanTexture = null;
export function palmLeafTexture() {
	if (fanTexture) return fanTexture;
	const c = document.createElement("canvas");
	c.width = 256;
	c.height = 256;
	const g = c.getContext("2d");
	const ox = 128, oy = 240;
	// Pleats: thin wedges from the stalk, light and dark in turn, their tips split and frayed
	const n = 30;
	for (let i = 0; i < n; i++) {
		const a0 = Math.PI * (0.05 + (i / n) * 0.9);
		const a1 = Math.PI * (0.05 + ((i + 1) / n) * 0.9);
		const am = (a0 + a1) / 2;
		const len = 200 + Math.sin(i * 2.3) * 16 + (i % 3) * 5;
		const split = len * (0.72 + ((i * 7) % 5) * 0.03);
		const shade = i % 2 ? [92, 124, 52] : [114, 146, 62];
		const k = 0.9 + ((i * 13) % 7) * 0.03;
		g.fillStyle = `rgb(${shade.map((v) => Math.round(v * k)).join(",")})`;
		g.beginPath();
		g.moveTo(ox, oy);
		g.lineTo(ox - Math.cos(a0) * split, oy - Math.sin(a0) * split);
		// The free tip of the pleat, narrower and longer
		g.lineTo(ox - Math.cos(am - 0.012) * len, oy - Math.sin(am - 0.012) * len);
		g.lineTo(ox - Math.cos(am + 0.012) * len, oy - Math.sin(am + 0.012) * len);
		g.lineTo(ox - Math.cos(a1) * split, oy - Math.sin(a1) * split);
		g.closePath();
		g.fill();
		// The fold of the pleat, a darker rib
		g.strokeStyle = "rgba(52, 70, 28, 0.7)";
		g.lineWidth = 1.5;
		g.beginPath();
		g.moveTo(ox, oy);
		g.lineTo(ox - Math.cos(a0) * split, oy - Math.sin(a0) * split);
		g.stroke();
	}
	// The stalk's end where the pleats meet
	g.fillStyle = "#5b6a32";
	g.beginPath();
	g.arc(ox, oy, 16, Math.PI, 0);
	g.fill();
	fanTexture = new THREE.CanvasTexture(c);
	fanTexture.colorSpace = THREE.SRGBColorSpace;
	return fanTexture;
}

function palm(seed, height) {
	const rand = (() => {
		let s = seed * 9301 + 49297;
		return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
	})();
	// The trunk: straight, swelling a little two thirds up (the rônier's belly)
	const profile = [[0, 0], [0.5, 0], [0.4, 0.2], [0.36, 0.45], [0.46, 0.68], [0.34, 0.92], [0.3, 1], [0, 1.001]].map(([r, y]) => new THREE.Vector2(r, y * height));
	const trunk = new THREE.LatheGeometry(profile, 9);
	trunk.scale(1, 1, 1);
	// The crown: big fan leaves on stalks all around the top, from raised to drooping.
	// Each leaf is two crossed cards (a flat one and an upright one) so it has body from every side.
	const cards = [];
	const top = height;
	const n = 22;
	for (let i = 0; i < n; i++) {
		const a = (i / n) * Math.PI * 2 + rand() * 0.25;
		const rise = -0.55 + ((i * 7) % n) / n * 1.75 + (rand() - 0.5) * 0.2;
		const size = 3.2 + rand() * 1.1;
		const reach = 0.9 + rand() * 0.6;
		for (const upright of [false, true]) {
			const card = new THREE.PlaneGeometry(size, size);
			// The leaf grows from its stalk, at the bottom edge of the picture
			card.translate(0, size / 2 - 0.25, 0);
			if (upright) card.rotateY(Math.PI / 2);
			// Lay it out along +z, raised by `rise` above the horizontal, then turn it round the trunk
			card.rotateX(Math.PI / 2 - rise);
			card.translate(0, 0, reach);
			card.rotateY(a);
			card.translate(0, top - 0.3, 0);
			cards.push(card);
		}
	}
	const leaves = mergeCards(cards);
	const out = finish(trunk, leaves, height, { swayFrom: 0.6, swayMax: 0.6 });
	// finish() scaled by the trunk alone: the crown stands above it, as it should
	return out;
}
function mergeCards(cards) {
	const pos = [], nor = [], uv = [], idx = [];
	for (const c of cards) {
		const base = pos.length / 3;
		const g = c.index ? c : c;
		pos.push(...g.attributes.position.array);
		nor.push(...g.attributes.normal.array);
		uv.push(...g.attributes.uv.array);
		for (const i of g.index.array) idx.push(base + i);
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
	g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
	g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
	g.setIndex(idx);
	return g;
}

// ---------- What the zone asks for ----------

// Each species: a few variants (one seed each), heights in metres, the textures its materials use
export const SPECIES = {
	acacia: { variants: (n) => Array.from({ length: n }, (_, i) => grow(ACACIA, 11 + i * 7, 7 + i * 0.8, { squash: { from: 0.6, k: 0.45 } })), bark: "oak", leaves: "ash", barkTint: "#8a7a6a", leafTint: "#e4e89c" },
	baobab: { variants: (n) => Array.from({ length: n }, (_, i) => grow(BAOBAB, 5 + i * 13, 15 + i * 2)), bark: "willow", leaves: "aspen", barkTint: "#c9b8a8", leafTint: "#c4d08a" },
	palm: { variants: (n) => Array.from({ length: n }, (_, i) => palm(3 + i, 12 + i * 1.5)), bark: "willow", leaves: "palm", barkTint: "#a89a88", leafTint: "#ffffff" },
	bush: { variants: (n) => Array.from({ length: n }, (_, i) => grow(BUSH, 21 + i * 5, 0.95 + i * 0.2, { swayFrom: 0.05, swayMax: 0.07, curve: true })), bark: "oak", leaves: "ash", barkTint: "#6f5f50", leafTint: "#b9c98a" },
};

export const triangles = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
