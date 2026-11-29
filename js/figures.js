// Carved figurines for the Louga board, and the same shapes in stone for the statues.
// Each builder takes mat(part) so the caller decides: plain toon colours, or stone that can be painted.
// Shapes follow the painted portraits: gowns turned on a lathe, jointed limbs, draped cloth and jewels.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { windyMesh, swayAlong } from "./wind.js";

export const HORSE = { coat: "#8a4a22", dark: "#5e3216", mane: "#1b1410", blaze: "#f4efe4", blanket: "#c8322a", trim: "#e9b730", leather: "#4a2c1c", hoof: "#2a2320", eye: "#15110d" };
export const KING = { robe: "#2f3f8f", trim: "#e9b730", skin: "#4a2c1c", hat: "#b8282a", sash: "#f1e6cc", beard: "#15110d", leather: "#6b3d22", lips: "#3a1a12", white: "#f4efe4", eye: "#15110d" };
export const QUEEN = { robe: "#2d3a8c", trim: "#e9b730", skin: "#5a3624", wrap: "#2f4fa8", dots: "#f4efe4", gold: "#e9b730", amber: "#d9701e", lips: "#4a2018", brow: "#15110d", white: "#f4efe4", pipe: "#6b3d22", bowl: "#8a5a2e", eye: "#15110d" };
export const POET = { robe: "#f0e4c8", band: "#2e5aa8", skin: "#5a3624", turban: "#fbf7ee", beard: "#d9d3c8", lips: "#3a1a12", white: "#f4efe4", board: "#8a5a2e", ink: "#1d1712", pen: "#c9a36a", beads: "#6b3d22", eye: "#15110d" };
export const SENGHOR = { suit: "#2b3140", shirt: "#f4efe4", tie: "#8a1f2a", shoes: "#15110d", skin: "#4a2c1c", hair: "#d6d0c6", glasses: "#15110d", book: "#7a2a22", pages: "#f6f1e4", lips: "#3a1a12", white: "#f4efe4", eye: "#15110d" };
export const SOLDIER = { coat: "#4a5a7a", belt: "#2a2320", skin: "#c99a76", kepi: "#a8322a", top: "#2a2320", eye: "#15110d" };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);

export function builder(group, mat) {
	const add = (geo, part, x, y, z, rx = 0, ry = 0, rz = 0, parent = group) => {
		const m = new THREE.Mesh(geo, mat(part));
		m.position.set(x, y, z);
		m.rotation.set(rx, ry, rz);
		m.castShadow = true;
		parent.add(m);
		return m;
	};
	// A limb or a strap from a to b, thicker at a (ra) than at b (rb)
	add.seg = (part, a, b, ra, rb = ra, sides = 10) => {
		const d = b.clone().sub(a);
		const m = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, d.length(), sides), mat(part));
		m.position.copy(a).addScaledVector(d, 0.5);
		m.quaternion.setFromUnitVectors(UP, d.normalize());
		m.castShadow = true;
		group.add(m);
		return m;
	};
	// A round joint, so two segments meet without a gap
	add.ball = (part, p, r, sx = 1, sy = 1, sz = 1) => {
		const m = add(new THREE.SphereGeometry(r, 12, 8), part, p.x, p.y, p.z);
		m.scale.set(sx, sy, sz);
		return m;
	};
	// A gown or a cap turned on a lathe: [radius, height] pairs from the bottom up
	add.lathe = (part, profile, y = 0, sides = 20) => add(new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), sides), part, 0, y, 0);
	// A rolled cloth or a tail along a smooth curve
	add.tube = (part, points, r, segs = 16) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segs, r, 6), part, 0, 0, 0);
	// A ring lying around an axis (default: the vertical)
	add.ring = (part, p, radius, tube, axis = UP) => {
		const m = add(new THREE.TorusGeometry(radius, tube, 6, 20), part, p.x, p.y, p.z);
		m.quaternion.setFromUnitVectors(V(0, 0, 1), axis.clone().normalize());
		return m;
	};
	// A wide sleeve hanging from the shoulder like a bell
	add.sleeve = (part, a, b, ra, rb) => {
		const d = b.clone().sub(a);
		const m = new THREE.Mesh(new THREE.CylinderGeometry(ra, rb, d.length(), 12, 1, true), mat(part));
		m.material.side = THREE.DoubleSide;
		m.position.copy(a).addScaledVector(d, 0.5);
		m.quaternion.setFromUnitVectors(V(0, -1, 0), d.normalize());
		m.castShadow = true;
		group.add(m);
		return m;
	};
	// Weights for the wind on a piece already placed in the figure: growing from `from` along `dir`
	add.sway = (mesh, from, dir, len, amp, pow = 1.4) => {
		mesh.updateMatrix();
		const inv = mesh.matrix.clone().invert();
		const a = from.clone().applyMatrix4(inv);
		const d = dir.clone().transformDirection(inv);
		// Lengths in the piece's own space (it may be scaled)
		const k = from.clone().add(dir.clone().normalize()).applyMatrix4(inv).distanceTo(a);
		swayAlong(mesh.geometry, a, d, len * k, amp, pow);
		return mesh;
	};
	// A face on an egg-shaped head (radius R, stretched by sc): almond eyes with whites and pupils, arched brows,
	// a nose with its bridge, tip and wings, two lips and ears. No round cheeks: the ink outline would ring them.
	// Returns the eyes, which can close by squashing them (scale.y).
	add.face = (head, R, sc, { brow = "brow", lips = "lips", frown = 0, full = 1, lipsOut = 0, lids = 0, noseW = 1 } = {}) => {
		const k = R / 0.19;
		const dir = (yaw, pitch) => V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
		const at = (yaw, pitch, out = 0) => {
			const d = dir(yaw, pitch);
			const p = head.clone().add(V(d.x * sc.x, d.y * sc.y, d.z * sc.z).multiplyScalar(R));
			return p.addScaledVector(p.clone().sub(head).normalize(), out);
		};
		const eyes = [];
		for (const s of [-1, 1]) {
			// Eyes, set a little into their sockets
			const c = at(0.36 * s, 0.1, -0.012 * k);
			const eye = new THREE.Group();
			eye.position.copy(c);
			group.add(eye);
			eye.lookAt(c.clone().add(c.clone().sub(head)));
			const white = add(new THREE.SphereGeometry(0.034 * k, 10, 6), "white", 0, 0, 0, 0, 0, 0, eye);
			white.scale.set(1.3, 0.72, 0.45);
			const pupil = add(new THREE.SphereGeometry(0.017 * k, 8, 6), "eye", 0, 0, 0.012 * k, 0, 0, 0, eye);
			pupil.scale.set(1, 1.1, 0.5);
			add(new THREE.BoxGeometry(0.09 * k, 0.008 * k, 0.012 * k), brow, 0, 0.022 * k, 0.006 * k, 0, 0, 0, eye);
			// Heavy upper lids, for a man who has seen battles: they cover the top of the eye
			if (lids) {
				const lid = add(new THREE.SphereGeometry(0.036 * k, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), "skin", 0, 0.03 * k * (0.5 - lids), 0.003 * k, 0, 0, 0, eye);
				lid.scale.set(1.36, 0.75, 0.55);
			}
			eyes.push(eye);
			// Brows: an arch, lower toward the nose when he frowns
			add.tube(brow, [at(0.17 * s, 0.3 - frown * 0.07, 0.006 * k), at(0.34 * s, 0.35 - frown * 0.02, 0.006 * k), at(0.52 * s, 0.29, 0.004 * k)], 0.011 * k, 8);
			add.ball("skin", at(1.5 * s, 0.02, -0.012 * k), 0.042 * k, 0.5, 1, 0.8);
		}
		// Nose: bridge, round tip and the two wings
		const tip = at(0, -0.13, 0.03 * k);
		add.seg("skin", at(0, 0.2, -0.004 * k), tip, 0.012 * k, 0.018 * k, 8);
		add.ball("skin", tip, 0.024 * k, 1.1, 0.9, 1);
		for (const s of [-1, 1]) add.ball("skin", tip.clone().add(V(0.024 * s * k * noseW, -0.01 * k, -0.014 * k)), 0.017 * k * noseW);
		// Lips, the lower one fuller
		const upper = add(new THREE.CapsuleGeometry(0.016 * k * full, 0.05 * k, 4, 10), lips, 0, 0, 0, 0, 0, Math.PI / 2);
		upper.position.copy(at(0, -0.31, 0.012 * k + lipsOut));
		upper.scale.z = 0.6;
		const lower = add(new THREE.CapsuleGeometry(0.019 * k * full, 0.042 * k, 4, 10), lips, 0, 0, 0, 0, 0, Math.PI / 2);
		lower.position.copy(at(0, -0.39, 0.01 * k + lipsOut));
		lower.scale.z = 0.6;
		return eyes;
	};
	return add;
}
const cyl = (t, b, h, s = 10) => new THREE.CylinderGeometry(t, b, h, s);
// A figure made of many small pieces costs one draw per piece (twice with the ink outline, again for its shadow).
// This bakes its pieces into one mesh per material, in the root's own space, so it moves and turns as before.
// Kept apart: what is in `keep` (and its children), sprites, and meshes painted with several materials.
export function mergeByMaterial(root, keep = []) {
	root.updateMatrixWorld(true);
	const skip = new Set();
	for (const k of keep) if (k) k.traverse((o) => skip.add(o));
	const toLocal = root.matrixWorld.clone().invert();
	const byMat = new Map();
	const merged = [];
	root.traverse((o) => {
		if (!o.isMesh || skip.has(o) || Array.isArray(o.material) || o.isSkinnedMesh) return;
		let geo = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(toLocal, o.matrixWorld));
		if (geo.index) geo = geo.toNonIndexed();
		// Every piece must carry the same attributes to be merged
		for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv", "sway"].includes(name)) geo.deleteAttribute(name);
		if (!geo.attributes.uv) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
		// What moves in the wind keeps its weights, the rest stands still
		if (!geo.attributes.sway) geo.setAttribute("sway", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
		if (!byMat.has(o.material)) byMat.set(o.material, { list: [], shadow: false });
		const entry = byMat.get(o.material);
		entry.list.push(geo);
		entry.shadow ||= o.castShadow;
		merged.push(o);
	});
	for (const o of merged) o.removeFromParent();
	for (const [mat, { list, shadow }] of byMat) {
		const m = new THREE.Mesh(mergeGeometries(list), mat);
		if (mat.userData.windy) windyMesh(m, mat.userData.windAmount);
		m.castShadow = shadow;
		m.receiveShadow = true;
		root.add(m);
	}
	return root;
}


// The saddle top, where Lat Dior sits on Malaw
export const SADDLE = 1.3;

// Malaw, a chestnut with a white blaze, facing +z: about 2.1 long nose to tail and 1.75 high at the ears
export function buildHorse(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	// Barrel, chest and hindquarters
	add(new THREE.CapsuleGeometry(0.3, 0.6, 6, 16), "coat", 0, 0.97, 0, Math.PI / 2);
	add.ball("coat", V(0, 1.0, 0.4), 0.31, 0.92, 1, 0.9);
	add.ball("coat", V(0, 1.02, -0.42), 0.32, 1.02, 1, 0.92);
	// Legs: forearm and cannon in front, gaskin and hock behind, each ending in a fetlock and a hoof
	for (const s of [-1, 1]) {
		const fx = 0.15 * s;
		add.seg("coat", V(fx, 0.9, 0.42), V(fx, 0.5, 0.45), 0.085, 0.06);
		add.ball("coat", V(fx, 0.5, 0.45), 0.062);
		add.seg("dark", V(fx, 0.5, 0.45), V(fx, 0.13, 0.46), 0.048, 0.042);
		add.ball("dark", V(fx, 0.12, 0.47), 0.055);
		add(cyl(0.06, 0.075, 0.09, 10), "hoof", fx, 0.045, 0.48);
		const bx = 0.16 * s;
		add.seg("coat", V(bx, 0.98, -0.42), V(bx, 0.55, -0.52), 0.11, 0.07);
		add.ball("coat", V(bx, 0.55, -0.52), 0.065);
		add.seg("dark", V(bx, 0.55, -0.52), V(bx, 0.13, -0.45), 0.05, 0.042);
		add.ball("dark", V(bx, 0.12, -0.45), 0.055);
		add(cyl(0.06, 0.075, 0.09, 10), "hoof", bx, 0.045, -0.44);
	}
	// Neck and head, the muzzle a little darker, the blaze down the front of the face
	add.seg("coat", V(0, 1.1, 0.52), V(0, 1.56, 0.84), 0.17, 0.11, 14);
	add.ball("coat", V(0, 1.6, 0.88), 0.12, 0.9, 1, 1.05);
	const brow = V(0, 1.64, 0.92);
	const nose = V(0, 1.4, 1.2);
	add.seg("coat", brow, nose, 0.1, 0.075, 14);
	add.ball("dark", nose, 0.085, 0.95, 0.9, 1.1);
	const along = nose.clone().sub(brow).normalize();
	const front = V(0, along.z, -along.y);
	add.seg("blaze", brow.clone().addScaledVector(front, 0.088).addScaledVector(along, 0.03), nose.clone().addScaledVector(front, 0.07).addScaledVector(along, -0.05), 0.03, 0.022, 6);
	for (const s of [-1, 1]) {
		add(new THREE.ConeGeometry(0.035, 0.13, 6), "coat", 0.055 * s, 1.75, 0.86, -0.25, 0, -0.15 * s);
		add.ball("eye", V(0.083 * s, 1.6, 0.98), 0.022);
		add.ball("mane", V(0.05 * s, 1.37, 1.27), 0.014);
	}
	// Mane along the crest and a forelock between the ears
	const crest = [];
	for (let i = 0; i <= 6; i++) {
		const k = i / 6;
		crest.push(V(0, 1.28 + k * 0.42, 0.43 + k * 0.4).add(V(0, 0.09 - k * 0.02, -0.07)));
	}
	add.tube("mane", crest, 0.045, 20);
	for (let i = 0; i < 6; i++) {
		const p = crest[i].clone().lerp(crest[i + 1], 0.5);
		const strand = add.seg("mane", p, p.clone().add(V(i % 2 ? 0.07 : -0.07, -0.12, -0.05)), 0.035, 0.012, 6);
		add.sway(strand, p, V(0, -1, 0), 0.12, 0.05);
	}
	add.seg("mane", V(0, 1.72, 0.9), V(0, 1.64, 1.0), 0.04, 0.015, 6);
	// Tail, swept back and down
	const tail = add.tube("mane", [V(0, 1.12, -0.72), V(0, 1.02, -0.92), V(0, 0.75, -1.0), V(0, 0.5, -0.98)], 0.055);
	add.sway(tail, V(0, 1.12, -0.72), V(0, -1, -0.3), 0.65, 0.1);
	add.sway(add.seg("mane", V(0, 0.55, -0.98), V(0, 0.35, -0.95), 0.05, 0.01, 6), V(0, 1.12, -0.72), V(0, -1, -0.3), 0.8, 0.12);
	// Bridle: noseband and cheek straps with gold studs, reins resting on the neck
	add.ring("leather", nose.clone().addScaledVector(along, -0.06), 0.09, 0.014, along);
	for (const s of [-1, 1]) {
		const cheek = V(0.085 * s, 1.5, 1.04);
		add.seg("leather", V(0.07 * s, 1.72, 0.88), cheek, 0.012, 0.012, 5);
		add.ball("trim", cheek, 0.022);
		add.ball("trim", V(0.08 * s, 1.68, 0.9), 0.018);
		add.seg("leather", V(0.07 * s, 1.38, 1.13), V(0.12 * s, 1.38, 0.45), 0.01, 0.01, 5);
	}
	// Red saddle cloth over the barrel, gold borders and tassels, the seat on top
	const cloth = add(new THREE.CylinderGeometry(0.325, 0.325, 0.62, 24, 1, true, Math.PI - 2.0, 4.0), "blanket", 0, 0.97, -0.02, Math.PI / 2);
	cloth.material.side = THREE.DoubleSide;
	for (const z of [-0.33, 0.29]) add(new THREE.CylinderGeometry(0.335, 0.335, 0.05, 24, 1, true, Math.PI - 2.0, 4.0), "trim", 0, 0.97, z, Math.PI / 2).material.side = THREE.DoubleSide;
	for (const s of [-1, 1]) {
		add(new THREE.BoxGeometry(0.03, 0.04, 0.62), "trim", 0.297 * s, 0.84, -0.02);
		for (const z of [-0.24, -0.02, 0.2]) add.sway(add(new THREE.ConeGeometry(0.03, 0.1, 6), "trim", 0.3 * s, 0.77, z, Math.PI), V(0, 0.82, 0), V(0, -1, 0), 0.1, 0.03);
	}
	add(new THREE.CylinderGeometry(0.2, 0.22, 0.06, 16), "leather", 0, SADDLE - 0.03, -0.02);
	return g;
}

// Lat Dior: indigo boubou with gold borders, white shawl over the shoulder, tall red cap, beard and a leather amulet.
// Standing he is about 2 high; seated, his hips rest at SADDLE on Malaw's back.
export function buildKing(mat, seated = false) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const hip = seated ? SADDLE : 0.95;
	if (!seated) {
		// The long boubou down to the ground, with a gold hem
		add.lathe("robe", [[0, 0.02], [0.5, 0.02], [0.49, 0.2], [0.42, 0.6], [0.35, 0.95], [0.31, 1.2]]);
		add.ring("trim", V(0, 0.1, 0), 0.49, 0.025);
	} else {
		// Legs down the flanks, the robe falling over them, feet in gold stirrups
		for (const s of [-1, 1]) {
			const knee = V(0.34 * s, hip - 0.2, 0.16);
			const foot = V(0.36 * s, hip - 0.62, 0.08);
			add.seg("robe", V(0.14 * s, hip + 0.02, 0.02), knee, 0.12, 0.095);
			add.ball("robe", knee, 0.095);
			add.seg("robe", knee, foot, 0.09, 0.07);
			add(new THREE.BoxGeometry(0.1, 0.07, 0.2), "leather", foot.x, foot.y - 0.03, foot.z + 0.05);
			add.ring("trim", V(foot.x, foot.y - 0.06, foot.z + 0.04), 0.06, 0.012, V(1, 0, 0));
			add.sway(add.sleeve("robe", V(0.2 * s, hip + 0.1, 0), V(0.38 * s, hip - 0.35, 0.02), 0.18, 0.28), V(0, hip + 0.1, 0), V(0, -1, 0), 0.45, 0.05);
		}
	}
	// Chest and shoulders under the boubou
	add.lathe("robe", [[0.27, 0], [0.3, 0.18], [0.31, 0.42], [0.27, 0.58], [0.16, 0.67], [0.08, 0.71], [0, 0.71]], hip);
	const neckY = hip + 0.7;
	add.ring("trim", V(0, neckY - 0.02, 0.01), 0.1, 0.022);
	// Gold borders down the front of the boubou
	for (const s of [-1, 1]) add.seg("trim", V(0.06 * s, hip + 0.04, 0.3), V(0.06 * s, neckY - 0.06, 0.12), 0.018, 0.018, 6);
	// Arms: wide sleeves, hands forward on the reins when he rides, down by his sides when he stands
	for (const s of [-1, 1]) {
		const shoulder = V(0.25 * s, neckY - 0.08, 0);
		const elbow = seated ? V(0.32 * s, hip + 0.33, 0.2) : V(0.36 * s, hip + 0.25, 0.08);
		const hand = seated ? V(0.12 * s, hip + 0.08, 0.45) : V(0.36 * s, hip - 0.12, 0.16);
		add.sway(add.sleeve("robe", shoulder, elbow.clone().add(V(0.04 * s, -0.08, 0)), 0.1, 0.24), shoulder, V(0, -1, 0), 0.4, 0.045);
		add.seg("robe", shoulder, elbow, 0.075, 0.065);
		add.seg("skin", elbow, hand, 0.05, 0.042);
		add.ball("skin", hand, 0.055);
	}
	// The white shawl over his left shoulder, across the chest to the right hip
	add.tube("sash", [V(0.2, neckY - 0.02, -0.2), V(0.22, neckY + 0.02, 0.02), V(0.1, neckY - 0.22, 0.29), V(-0.14, hip + 0.22, 0.29), V(-0.3, hip + 0.06, 0.12)], 0.07);
	// Its loose end falls from the hip and lifts in the wind
	const end = add.tube("sash", [V(-0.3, hip + 0.06, 0.12), V(-0.37, hip - 0.12, 0.04), V(-0.41, hip - 0.32, -0.05), V(-0.43, hip - 0.5, -0.13)], 0.058);
	add.sway(end, V(-0.3, hip + 0.06, 0.12), V(0, -1, -0.2), 0.58, 0.11);
	add.sway(add.ball("sash", V(-0.43, hip - 0.5, -0.13), 0.058), V(-0.3, hip + 0.06, 0.12), V(0, -1, -0.2), 0.58, 0.11);
	// Leather amulet on a cord
	add.ring("leather", V(0, neckY - 0.08, 0.1), 0.13, 0.008, V(0, 0.85, 0.5));
	add(new THREE.BoxGeometry(0.09, 0.11, 0.035), "leather", 0, neckY - 0.25, 0.3);
	// Head: neck, face, beard, ears, eyes
	add.seg("skin", V(0, neckY - 0.04, 0), V(0, neckY + 0.1, 0.01), 0.07, 0.07);
	const head = V(0, neckY + 0.24, 0.02);
	const R = 0.17;
	const sc = V(0.95, 1.08, 1);
	add.ball("skin", head, R, sc.x, sc.y, sc.z);
	add.face(head, R, sc, { brow: "beard", frown: 1, lipsOut: 0.004, lids: 0.42, noseW: 1.12 });
	// Short hair at the temples and over the nape, under the cap
	const hair = (phiStart, phiLength, t0, t1) => {
		const m = add(new THREE.SphereGeometry(R * 1.035, 22, 8, phiStart, phiLength, t0, t1 - t0), "beard", head.x, head.y, head.z);
		m.scale.copy(sc);
		m.material.side = THREE.DoubleSide;
	};
	hair(Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0.95, 1.3);
	hair((3 * Math.PI) / 2 - 1.15, 2.3, 1.3, 1.95);
	// Sideburns from the hair down into the beard
	const onHead = (yaw, pitch, out) => head.clone().add(V(Math.sin(yaw) * Math.cos(pitch) * sc.x, Math.sin(pitch) * sc.y, Math.cos(yaw) * Math.cos(pitch) * sc.z).multiplyScalar(R + out));
	for (const s of [-1, 1]) add.tube("beard", [onHead(1.22 * s, 0.24, 0.004), onHead(1.16 * s, 0.0, 0.006), onHead(1.08 * s, -0.3, 0.007)], 0.016, 6);
	// A short beard along the jaw and over the chin, open at the mouth, and a moustache
	const beard = add(new THREE.SphereGeometry(R * 1.035, 28, 12, Math.PI / 2 - 1.32, 2.64, 1.9, Math.PI - 1.9), "beard", head.x, head.y, head.z);
	beard.scale.copy(sc);
	beard.material.side = THREE.DoubleSide;
	const lip = (yaw, pitch) => head.clone().add(V(Math.sin(yaw) * Math.cos(pitch) * sc.x, Math.sin(pitch) * sc.y, Math.cos(yaw) * Math.cos(pitch) * sc.z).multiplyScalar(R * 1.045));
	add.tube("beard", [lip(-0.42, -0.36), lip(-0.2, -0.22), lip(0, -0.2), lip(0.2, -0.22), lip(0.42, -0.36)], 0.016, 12);
	// The soft red cap of his portrait: pulled down over the skull to just above the brows, tipped back a little,
	// narrowing to a rounded top with a fold of cloth, and its studded gold band low on the forehead
	const cap = new THREE.Group();
	cap.position.copy(head).add(V(0, 0.045, -0.012));
	cap.rotation.set(-0.16, 0, 0.05);
	cap.scale.set(0.97, 0.9, 0.97);
	g.add(cap);
	const prof = [[0.168, 0], [0.171, 0.05], [0.166, 0.13], [0.156, 0.22], [0.14, 0.3], [0.118, 0.36], [0.085, 0.395], [0.04, 0.41], [0, 0.412]];
	add(new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 22), "hat", 0, 0, 0, 0, 0, 0, cap).scale.set(0.97, 1, 1.04);
	add(new THREE.SphereGeometry(0.075, 12, 8), "hat", 0, 0.385, -0.04, 0, 0, 0, cap).scale.set(1.3, 0.5, 1.1);
	add(new THREE.TorusGeometry(0.17, 0.026, 6, 26), "trim", 0, 0.04, 0, Math.PI / 2, 0, 0, cap).scale.set(0.97, 1.04, 1);
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2;
		add(new THREE.SphereGeometry(0.018, 8, 6), "trim", Math.sin(a) * 0.19 * 0.97, 0.04, Math.cos(a) * 0.19 * 1.04, 0, 0, 0, cap);
	}
	return g;
}

// Ndaté Yalla Mbodj standing, about 2.85 high: indigo boubou embroidered in gold, tall tie-dyed head wrap,
// gold earrings, a gold collar and amber beads, her pipe raised in the right hand.
// g.userData.eyes are her eyes, so the statue can open them when she wakes.
export function buildQueen(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	// The gown, flaring to the ground, and its gold hem
	const gown = [[0, 0.02], [0.66, 0.02], [0.64, 0.12], [0.56, 0.5], [0.47, 0.95], [0.4, 1.3], [0.37, 1.55], [0.36, 1.72], [0.31, 1.86], [0.2, 1.95], [0.11, 2.0], [0, 2.0]];
	add.lathe("robe", gown);
	const radiusAt = (y) => {
		for (let i = 1; i < gown.length; i++) {
			const [r1, h1] = gown[i - 1], [r2, h2] = gown[i];
			if (y <= h2) return r1 + ((r2 - r1) * (y - h1)) / (h2 - h1 || 1);
		}
		return 0;
	};
	add.ring("trim", V(0, 0.09, 0), radiusAt(0.09) + 0.01, 0.028);
	add.ring("trim", V(0, 0.26, 0), radiusAt(0.26) + 0.01, 0.016);
	// Embroidered borders down the front, following the gown
	for (const s of [-1, 1]) {
		const pts = [];
		for (let y = 0.14; y <= 1.86; y += 0.12) pts.push(V(0.09 * s * (1 - y / 2.4), y, radiusAt(y) + 0.005));
		add.tube("trim", pts, 0.02, 30);
	}
	add.ring("trim", V(0, 1.97, 0.01), 0.13, 0.022);
	// Left arm down along the gown, right arm raised with the pipe; both in wide sleeves
	const shoulderL = V(0.3, 1.84, 0), shoulderR = V(-0.3, 1.84, 0);
	const elbowL = V(0.44, 1.42, 0.06), handL = V(0.4, 1.08, 0.2);
	const elbowR = V(-0.44, 1.5, 0.12), handR = V(-0.34, 1.86, 0.3);
	add.sway(add.sleeve("robe", shoulderL, V(0.48, 1.22, 0.04), 0.12, 0.25), shoulderL, V(0, -1, 0), 0.62, 0.05);
	add.sway(add.sleeve("robe", shoulderR, V(-0.5, 1.32, 0.06), 0.12, 0.25), shoulderR, V(0, -1, 0), 0.52, 0.05);
	for (const [sh, el, ha] of [[shoulderL, elbowL, handL], [shoulderR, elbowR, handR]]) {
		add.seg("robe", sh, el, 0.08, 0.07);
		add.ball("robe", el, 0.07);
		add.seg("skin", el, ha, 0.05, 0.042);
		add.ball("skin", ha, 0.058);
	}
	// Gold bangles on the raised wrist
	const fore = handR.clone().sub(elbowR).normalize();
	for (let i = 0; i < 3; i++) add.ring("gold", elbowR.clone().lerp(handR, 0.62 + i * 0.09), 0.058, 0.014, fore);
	// The pipe: stem out from the hand, bowl at the end
	const bowl = V(-0.62, 1.97, 0.72);
	add.seg("pipe", handR.clone().add(V(-0.02, 0.02, 0.04)), bowl, 0.016, 0.014, 6);
	add(cyl(0.05, 0.035, 0.09, 10), "bowl", bowl.x, bowl.y + 0.03, bowl.z);
	// Neck, gold collar, amber beads and the round gold pendant
	add.seg("skin", V(0, 1.94, 0), V(0, 2.13, 0.01), 0.085, 0.08);
	for (let i = 0; i < 3; i++) add.ring("gold", V(0, 1.99 + i * 0.035, 0.005), 0.1 - i * 0.004, 0.016);
	for (let i = 0; i < 18; i++) {
		const a = (i / 18) * Math.PI * 2;
		const front = (Math.cos(a) + 1) / 2;
		const y = 1.95 - front * 0.16;
		const r = radiusAt(y) + 0.012;
		add.ball("amber", V(Math.sin(a) * r, y, Math.cos(a) * r), 0.032, 1, 0.9, 1);
	}
	const pendant = add(cyl(0.065, 0.065, 0.025, 16), "gold", 0, 1.74, radiusAt(1.74) + 0.035, Math.PI / 2 - 0.15);
	add.ball("amber", V(0, 1.74, pendant.position.z + 0.015), 0.022);
	// Head: face, lips, nose, brows and eyes (closed until she wakes)
	const head = V(0, 2.28, 0.02);
	const sc = V(0.92, 1.08, 0.98);
	add.ball("skin", head, 0.19, sc.x, sc.y, sc.z);
	const eyes = add.face(head, 0.19, sc, { full: 1.25 });
	for (const s of [-1, 1]) {
		// Large gold earrings: a ring with a disc inside
		const ear = head.clone().add(V(0.185 * s, -0.09, 0));
		add.ring("gold", ear, 0.055, 0.014, V(1, 0, 0));
		add(cyl(0.035, 0.035, 0.012, 12), "gold", ear.x, ear.y, ear.z, 0, 0, Math.PI / 2);
	}
	// The tall head wrap, wound up and back, dotted white like tie-dye, a gold medallion at the front
	const turns = [[0.2, 0.075, 2.38, 0.0, -0.22], [0.18, 0.08, 2.5, -0.04, -0.3], [0.15, 0.08, 2.62, -0.08, -0.38]];
	for (const [R, r, y, z, tilt] of turns) {
		const wrap = add(new THREE.TorusGeometry(R, r, 8, 20), "wrap", 0, y, z, Math.PI / 2 + tilt);
		for (let i = 0; i < 9; i++) {
			const a = (i / 9) * Math.PI * 2 + y * 3;
			const dot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 5), mat("dots"));
			dot.position.set(Math.cos(a) * (R + r * 0.92), Math.sin(a) * (R + r * 0.92), (i % 3 - 1) * r * 0.45);
			dot.scale.set(1, 1, 0.5);
			wrap.add(dot);
		}
	}
	add.ball("wrap", V(0, 2.72, -0.12), 0.17, 1.05, 0.82, 1.15);
	for (let i = 0; i < 6; i++) {
		const a = (i / 6) * Math.PI * 2;
		add.ball("dots", V(Math.sin(a) * 0.16, 2.76, -0.12 + Math.cos(a) * 0.18), 0.022);
	}
	add(cyl(0.06, 0.06, 0.02, 16), "gold", 0, 2.43, 0.25, Math.PI / 2 - 0.25);
	add.ball("gold", V(0, 2.37, 0.25), 0.02);
	g.userData.eyes = eyes;
	return g;
}

// The wolofal poet of the Baol, about 3 high: a white grand boubou embroidered in blue, a wound white turban,
// a grey beard, the wooden writing tablet held against his chest, a reed pen in the right hand
// and prayer beads hanging from the left wrist.
export function buildPoet(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const gown = [[0, 0.02], [0.7, 0.02], [0.68, 0.12], [0.6, 0.5], [0.5, 0.95], [0.43, 1.3], [0.4, 1.55], [0.39, 1.72], [0.33, 1.86], [0.21, 1.95], [0.11, 2.0], [0, 2.0]];
	add.lathe("robe", gown);
	const radiusAt = (y) => {
		for (let i = 1; i < gown.length; i++) {
			const [r1, h1] = gown[i - 1], [r2, h2] = gown[i];
			if (y <= h2) return r1 + ((r2 - r1) * (y - h1)) / (h2 - h1 || 1);
		}
		return 0;
	};
	// Blue embroidery: the hem, a band above it, the collar and the front placket
	add.ring("band", V(0, 0.09, 0), radiusAt(0.09) + 0.01, 0.03);
	add.ring("band", V(0, 0.3, 0), radiusAt(0.3) + 0.01, 0.016);
	add.ring("band", V(0, 1.97, 0.01), 0.13, 0.024);
	for (const s of [-1, 1]) {
		const pts = [];
		for (let y = 1.0; y <= 1.9; y += 0.1) pts.push(V(0.1 * s * (1 - (y - 1) / 1.4), y, radiusAt(y) + 0.005));
		add.tube("band", pts, 0.018, 20);
	}
	add.tube("band", [V(-0.1, 1.0, radiusAt(1.0) + 0.005), V(0, 0.9, radiusAt(0.9) + 0.005), V(0.1, 1.0, radiusAt(1.0) + 0.005)], 0.018, 10);
	// Arms in wide sleeves: the left one holds the tablet up, the right one brings the pen to it
	const shoulderL = V(0.32, 1.84, 0), shoulderR = V(-0.32, 1.84, 0);
	const elbowL = V(0.46, 1.38, 0.14), handL = V(0.25, 1.22, 0.47);
	const elbowR = V(-0.46, 1.4, 0.16), handR = V(-0.22, 1.36, 0.55);
	add.sway(add.sleeve("robe", shoulderL, V(0.54, 1.2, 0.1), 0.13, 0.3), shoulderL, V(0, -1, 0), 0.65, 0.06);
	add.sway(add.sleeve("robe", shoulderR, V(-0.54, 1.22, 0.12), 0.13, 0.3), shoulderR, V(0, -1, 0), 0.62, 0.06);
	for (const [sh, el, ha] of [[shoulderL, elbowL, handL], [shoulderR, elbowR, handR]]) {
		add.seg("robe", sh, el, 0.085, 0.075);
		add.ball("robe", el, 0.075);
		add.seg("skin", el, ha, 0.05, 0.043);
		add.ball("skin", ha, 0.058);
	}
	// The tablet: a board with a rounded top and a handle, leaning back against his chest, lines of ink on it
	const tablet = new THREE.Group();
	tablet.position.set(0.04, 1.2, 0.56);
	tablet.rotation.x = -0.22;
	g.add(tablet);
	const tab = (geo, part, x, y, z, rx = 0, ry = 0, rz = 0) => add(geo, part, x, y, z, rx, ry, rz, tablet);
	tab(new THREE.BoxGeometry(0.44, 0.5, 0.05), "board", 0, 0, 0);
	// The rounded top: a disc whose lower half hides behind the board
	tab(cyl(0.22, 0.22, 0.05, 20), "board", 0, 0.25, -0.002, Math.PI / 2);
	tab(cyl(0.04, 0.05, 0.1, 10), "board", 0, 0.51, 0);
	tab(new THREE.SphereGeometry(0.055, 10, 8), "board", 0, 0.58, 0);
	for (let i = 0; i < 5; i++) tab(new THREE.BoxGeometry(0.32 - (i % 2) * 0.08, 0.022, 0.012), "ink", (i % 2) * 0.03, 0.3 - i * 0.09, 0.03);
	// The reed pen in his right hand, its tip at the tablet
	add.seg("pen", handR.clone().add(V(-0.04, 0.14, -0.03)), V(-0.06, 1.24, 0.6), 0.012, 0.007, 6);
	// Prayer beads hanging from the left wrist, with a tassel
	const wrist = elbowL.clone().lerp(handL, 0.8);
	for (let i = 0; i < 16; i++) {
		const a = (i / 16) * Math.PI * 2;
		add.ball("beads", wrist.clone().add(V(Math.cos(a) * 0.055, -0.26 - Math.sin(a) * 0.13, Math.sin(a) * 0.02)), 0.017);
	}
	add.sway(add.seg("beads", wrist.clone().add(V(0, -0.4, 0)), wrist.clone().add(V(0, -0.5, 0)), 0.022, 0.005, 6), wrist.clone().add(V(0, -0.38, 0)), V(0, -1, 0), 0.12, 0.03);
	// Head: an elder face with a grey beard and moustache
	add.seg("skin", V(0, 1.94, 0), V(0, 2.12, 0.01), 0.085, 0.08);
	const head = V(0, 2.28, 0.02);
	const R = 0.19;
	const sc = V(0.92, 1.06, 0.98);
	add.ball("skin", head, R, sc.x, sc.y, sc.z);
	add.face(head, R, sc, { brow: "beard", lipsOut: 0.014 });
	const beard = add(new THREE.SphereGeometry(R * 1.04, 28, 14, Math.PI / 2 - 1.2, 2.4, 1.98, Math.PI - 1.98), "beard", head.x, head.y, head.z);
	beard.scale.copy(sc);
	beard.material.side = THREE.DoubleSide;
	// The beard ends in a short point below the chin
	add.ball("beard", head.clone().add(V(0, -0.2, 0.09)), 0.065, 1, 1.15, 0.7);
	const lip = (yaw, pitch) => head.clone().add(V(Math.sin(yaw) * Math.cos(pitch) * sc.x, Math.sin(pitch) * sc.y, Math.cos(yaw) * Math.cos(pitch) * sc.z).multiplyScalar(R * 1.045));
	add.tube("beard", [lip(-0.42, -0.36), lip(-0.2, -0.22), lip(0, -0.2), lip(0.2, -0.22), lip(0.42, -0.36)], 0.017, 12);
	// The turban: wound round, wide and low, a fold at the front and a tail of cloth down his back
	// Sitting high on the head and tipped back, so his forehead shows
	const turns = [[0.19, 0.07, 2.44, -0.02, -0.32], [0.2, 0.075, 2.52, -0.04, -0.2], [0.17, 0.075, 2.6, -0.06, -0.08]];
	for (const [Rt, rt, y, z, tilt] of turns) add(new THREE.TorusGeometry(Rt, rt, 8, 20), "turban", 0, y, z, Math.PI / 2 + tilt);
	add.ball("turban", V(0, 2.65, -0.05), 0.18, 1.05, 0.6, 1.05);
	add.tube("turban", [V(-0.15, 2.53, 0.13), V(0, 2.48, 0.19), V(0.15, 2.55, 0.12)], 0.032, 10);
	add.sway(add.tube("turban", [V(0.06, 2.5, -0.22), V(0.1, 2.18, -0.3), V(0.12, 1.78, -0.36)], 0.05, 14), V(0.06, 2.5, -0.22), V(0, -1, -0.2), 0.72, 0.1);
	return g;
}

// Léopold Sédar Senghor standing, about 2.1 high: a dark three-piece suit, white shirt and tie,
// round glasses, short grey hair, an open book of poems held up in his left hand
export function buildSenghor(mat) {
	const g = new THREE.Group();
	const add = builder(g, mat);
	const hip = 0.95;
	// Trousers and shoes
	for (const s of [-1, 1]) {
		const ankle = V(0.12 * s, 0.1, 0.01);
		add.seg("suit", V(0.11 * s, hip, 0), ankle, 0.105, 0.085);
		add(new THREE.BoxGeometry(0.13, 0.08, 0.27), "shoes", ankle.x, 0.04, ankle.z + 0.05);
	}
	// The jacket, closed, from below the hips up to the shoulders
	const base = hip - 0.22;
	add.lathe("suit", [[0, 0], [0.29, 0], [0.3, 0.2], [0.31, 0.5], [0.33, 0.74], [0.31, 0.86], [0.2, 0.95], [0.09, 0.98], [0, 0.98]], base);
	const neckY = base + 0.97;
	// White shirt in the V of the lapels, the tie down the middle, lapels as two rolls of cloth
	const v = add(new THREE.BoxGeometry(0.17, 0.3, 0.02), "shirt", 0, neckY - 0.17, 0.27);
	v.rotation.x = -0.32;
	add.seg("tie", V(0, neckY - 0.06, 0.25), V(0, neckY - 0.36, 0.33), 0.03, 0.04, 6);
	for (const s of [-1, 1]) add.tube("suit", [V(0.06 * s, neckY - 0.02, 0.22), V(0.11 * s, neckY - 0.18, 0.3), V(0.04 * s, neckY - 0.4, 0.34)], 0.025, 10);
	for (let i = 0; i < 2; i++) add.ball("shoes", V(0, neckY - 0.48 - i * 0.14, 0.33), 0.018);
	// Arms: the right one down by his side, the left one holding the book up in front of him
	const arms = [
		[V(-0.29, neckY - 0.08, 0), V(-0.36, hip + 0.22, 0.04), V(-0.33, hip - 0.12, 0.1)],
		[V(0.29, neckY - 0.08, 0), V(0.37, hip + 0.22, 0.14), V(0.14, hip + 0.4, 0.42)],
	];
	for (const [sh, el, ha] of arms) {
		add.ball("suit", sh, 0.1);
		add.seg("suit", sh, el, 0.085, 0.075);
		add.ball("suit", el, 0.075);
		add.seg("suit", el, ha, 0.07, 0.06);
		add.ball("shirt", ha.clone().lerp(el, 0.12), 0.055, 1, 0.5, 1);
		add.ball("skin", ha, 0.055);
	}
	// The open book: two covers in a shallow V, a block of pages on each
	const book = new THREE.Group();
	book.position.set(0.02, hip + 0.48, 0.46);
	book.rotation.x = -0.55;
	g.add(book);
	for (const s of [-1, 1]) {
		add(new THREE.BoxGeometry(0.22, 0.3, 0.02), "book", 0.11 * s, 0, 0, 0, -0.22 * s, 0, book);
		add(new THREE.BoxGeometry(0.2, 0.28, 0.03), "pages", 0.105 * s, 0, 0.022, 0, -0.22 * s, 0, book);
	}
	// Head: a calm face, short grey hair, round glasses
	add.seg("skin", V(0, neckY - 0.04, 0), V(0, neckY + 0.1, 0.01), 0.07, 0.07);
	const head = V(0, neckY + 0.25, 0.02);
	const R = 0.17;
	const sc = V(0.92, 1.08, 1);
	add.ball("skin", head, R, sc.x, sc.y, sc.z);
	add.face(head, R, sc, { brow: "hair", lipsOut: 0.012 });
	const hair = add(new THREE.SphereGeometry(R * 1.05, 28, 14, 0, Math.PI * 2, 0, 1.05), "hair", head.x, head.y, head.z - 0.01);
	hair.scale.copy(sc);
	hair.rotation.x = -0.45;
	const on = (yaw, pitch, out) => {
		const d = V(Math.sin(yaw) * Math.cos(pitch) * sc.x, Math.sin(pitch) * sc.y, Math.cos(yaw) * Math.cos(pitch) * sc.z);
		return head.clone().addScaledVector(d, R + out);
	};
	const lens = [-1, 1].map((s) => on(0.36 * s, 0.1, 0.035));
	for (const p of lens) add.ring("glasses", p, 0.05, 0.008, V(p.x * 0.3, 0, 1));
	add.seg("glasses", lens[0].clone().add(V(0.05, 0, 0)), lens[1].clone().add(V(-0.05, 0, 0)), 0.007, 0.007, 6);
	for (const s of [-1, 1]) add.seg("glasses", lens[s < 0 ? 0 : 1].clone().add(V(0.05 * s, 0, -0.01)), on(1.45 * s, 0.1, 0.01), 0.006, 0.006, 6);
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
