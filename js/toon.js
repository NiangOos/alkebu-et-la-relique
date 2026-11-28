// Shared toon materials: three flat light steps, and colours that can go from grey to painted.
import * as THREE from "three";

export const gradientMap = (() => {
	const tex = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat);
	tex.minFilter = THREE.NearestFilter;
	tex.magFilter = THREE.NearestFilter;
	tex.generateMipmaps = false;
	tex.needsUpdate = true;
	return tex;
})();

export function toon(color, extra = {}) {
	return new THREE.MeshToonMaterial({ color, gradientMap, ...extra });
}

const SLATE = new THREE.Color("#6a6f86");

// A material that knows its painted colour and its locked grey
export function paintable(color, extra = {}) {
	const mat = toon(color, extra);
	const open = new THREE.Color(color);
	const l = open.r * 0.3 + open.g * 0.59 + open.b * 0.11;
	const locked = new THREE.Color(l, l, l).lerp(SLATE, 0.4).multiplyScalar(0.85);
	mat.userData.open = open;
	mat.userData.locked = locked;
	mat.color.copy(locked);
	return mat;
}

export function setPaint(mat, t) {
	mat.color.copy(mat.userData.locked).lerp(mat.userData.open, t);
}

// Glows, sky and light beams have no ink line
export function noOutline(mat) {
	mat.userData.outlineParameters = { visible: false };
	return mat;
}

// Seeded random numbers, so the decor is the same on every load
export function rng(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
