// Carved figurines for the Louga board, and the same shapes in stone for the statue.
// Each builder takes mat(part) so the caller decides: plain toon colours, or stone that can be painted.
import * as THREE from "three";

export const HORSE = { coat: "#7a4322", mane: "#1b1410", blanket: "#c8322a", trim: "#e9b730", hoof: "#2a2320", eye: "#15110d" };
export const KING = { robe: "#2f3f8f", trim: "#e9b730", skin: "#4a2c1c", hat: "#c8322a", sash: "#f4efe4", eye: "#15110d" };
export const SOLDIER = { coat: "#4a5a7a", belt: "#2a2320", skin: "#c99a76", kepi: "#a8322a", top: "#2a2320", eye: "#15110d" };

function builder(group, mat) {
	return (geo, part, x, y, z, rx = 0, ry = 0, rz = 0) => {
		const m = new THREE.Mesh(geo, mat(part));
		m.position.set(x, y, z);
		m.rotation.set(rx, ry, rz);
		m.castShadow = true;
		group.add(m);
		return m;
	};
}
const cyl = (t, b, h, s = 10) => new THREE.CylinderGeometry(t, b, h, s);

// Malaw, facing +z, about 1.5 long and 1.45 high at the head
export function buildHorse(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	add(new THREE.CapsuleGeometry(0.3, 0.62, 4, 10), "coat", 0, 0.85, 0, Math.PI / 2);
	for (const [x, z] of [[-0.16, 0.36], [0.16, 0.36], [-0.16, -0.36], [0.16, -0.36]]) {
		add(cyl(0.075, 0.065, 0.62, 7), "coat", x, 0.36, z);
		add(cyl(0.08, 0.085, 0.09, 8), "hoof", x, 0.045, z);
	}
	add(cyl(0.13, 0.19, 0.6, 9), "coat", 0, 1.17, 0.42, 0.55);
	add(new THREE.BoxGeometry(0.21, 0.22, 0.48), "coat", 0, 1.43, 0.7, 0.45);
	add(new THREE.BoxGeometry(0.06, 0.12, 0.5), "mane", 0, 1.32, 0.33, 0.55);
	for (const s of [-1, 1]) {
		add(new THREE.ConeGeometry(0.04, 0.12, 5), "coat", 0.07 * s, 1.6, 0.58);
		add(new THREE.SphereGeometry(0.025, 6, 5), "eye", 0.105 * s, 1.47, 0.72);
	}
	add(cyl(0.03, 0.08, 0.6, 6), "mane", 0, 0.82, -0.62, -0.5);
	add(new THREE.BoxGeometry(0.66, 0.05, 0.58), "trim", 0, 1.14, -0.02);
	add(new THREE.BoxGeometry(0.62, 0.07, 0.52), "blanket", 0, 1.16, -0.02);
	return g;
}

// Lat Dior standing: wide indigo robe, gold trim, red hat, white sash
export function buildKing(mat, seated = false) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const base = seated ? 0.95 : 0;
	if (!seated) add(cyl(0.22, 0.55, 1.15, 12), "robe", 0, 0.58, 0);
	// Seated: legs hang along the horse's flanks once the figure is lowered 0.6 onto the saddle
	else for (const s of [-1, 1]) add(cyl(0.08, 0.11, 0.6, 7), "robe", 0.34 * s, 1.55, 0.08, 0.2, 0, -0.12 * s);
	add(cyl(0.2, 0.26, 0.55, 12), "robe", 0, base + 1.4 - (seated ? 0.3 : 0), 0);
	add(cyl(0.56, 0.56, 0.05, 12), "trim", 0, seated ? 0 : 0.05, 0).visible = !seated;
	add(new THREE.BoxGeometry(0.1, 0.62, 0.48), "sash", 0, base + 1.4 - (seated ? 0.3 : 0), 0.02, 0, 0, 0.5);
	const top = base + (seated ? 1.38 : 1.68);
	add(new THREE.SphereGeometry(0.17, 14, 10), "skin", 0, top + 0.18, 0);
	add(cyl(0.15, 0.16, 0.2, 12), "hat", 0, top + 0.35, 0);
	add(cyl(0.19, 0.19, 0.03, 12), "trim", 0, top + 0.26, 0);
	for (const s of [-1, 1]) {
		add(new THREE.SphereGeometry(0.022, 6, 5), "eye", 0.06 * s, top + 0.2, 0.15);
		add(cyl(0.055, 0.05, 0.5, 7), "robe", 0.25 * s, top - 0.32, 0.05, -0.2, 0, 0.18 * s);
	}
	return g;
}

// A colonial soldier as a plain board piece: blue coat, red kepi, no weapon
export function buildSoldier(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	add(cyl(0.18, 0.24, 0.75, 10), "coat", 0, 0.38, 0);
	add(cyl(0.2, 0.2, 0.06, 10), "belt", 0, 0.5, 0);
	add(new THREE.SphereGeometry(0.15, 12, 9), "skin", 0, 0.9, 0);
	add(cyl(0.12, 0.14, 0.18, 10), "kepi", 0, 1.06, 0);
	add(cyl(0.125, 0.125, 0.03, 10), "top", 0, 1.16, 0);
	add(new THREE.BoxGeometry(0.2, 0.025, 0.1), "top", 0, 0.98, 0.15);
	for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.02, 6, 5), "eye", 0.05 * s, 0.92, 0.135);
	return g;
}

// The little steam train of the Dakar to Saint-Louis line, engine facing +z
export function buildEngine(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	add(new THREE.BoxGeometry(1.0, 0.25, 1.7), "frame", 0, 0.28, 0);
	add(cyl(0.34, 0.34, 1.0, 14), "body", 0, 0.72, 0.3, Math.PI / 2);
	add(new THREE.BoxGeometry(0.9, 0.8, 0.6), "body", 0, 0.8, -0.5);
	add(new THREE.BoxGeometry(1.0, 0.08, 0.7), "frame", 0, 1.24, -0.5);
	add(cyl(0.1, 0.14, 0.35, 8), "frame", 0, 1.2, 0.6);
	add(cyl(0.36, 0.36, 0.06, 14), "trim", 0, 0.72, 0.81, Math.PI / 2);
	for (const z of [-0.5, 0.15, 0.6]) for (const s of [-1, 1]) add(cyl(0.2, 0.2, 0.08, 12), "wheel", 0.48 * s, 0.2, z, 0, 0, Math.PI / 2);
	return g;
}

export function buildWagon(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	add(new THREE.BoxGeometry(1.0, 0.2, 1.6), "frame", 0, 0.28, 0);
	add(new THREE.BoxGeometry(0.95, 0.7, 1.5), "wagon", 0, 0.73, 0);
	add(new THREE.BoxGeometry(1.0, 0.08, 1.56), "frame", 0, 1.12, 0);
	for (const z of [-0.5, 0.5]) for (const s of [-1, 1]) add(cyl(0.18, 0.18, 0.08, 12), "wheel", 0.48 * s, 0.18, z, 0, 0, Math.PI / 2);
	return g;
}
export const TRAIN = { frame: "#2a2320", body: "#3b3b46", trim: "#e9b730", wheel: "#c8322a", wagon: "#8a5a3a" };
