// Alkebu, built from simple shapes until the rigged model arrives.
// Colours come from the reference outfit: yellow tunic, gold, red neck, blue fringe.
import * as THREE from "three";
import { toon, noOutline } from "./toon.js";

const COLORS = {
	skin: "#5a3624",
	tunic: "#d2d62a",
	gold: "#e9b730",
	red: "#c8322a",
	blue: "#2f56c9",
	hair: "#1b1410",
	ink: "#15110d",
};

export function createAlkebu() {
	const M = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, toon(v)]));
	const group = new THREE.Group();
	const body = new THREE.Group();
	group.add(body);

	const add = (geo, mat, x = 0, y = 0, z = 0, parent = body) => {
		const m = new THREE.Mesh(geo, typeof mat === "string" ? M[mat] : mat);
		m.position.set(x, y, z);
		m.castShadow = true;
		parent.add(m);
		return m;
	};
	const cyl = (top, bottom, h, seg = 12) => new THREE.CylinderGeometry(top, bottom, h, seg);
	const pivot = (x, y, z) => {
		const p = new THREE.Group();
		p.position.set(x, y, z);
		body.add(p);
		return p;
	};

	// Legs and gold boots
	const legs = [-1, 1].map((s) => {
		const p = pivot(0.12 * s, 0.82, 0);
		add(cyl(0.065, 0.055, 0.62, 8), "skin", 0, -0.31, 0, p);
		add(cyl(0.085, 0.1, 0.24, 10), "gold", 0, -0.7, 0.01, p);
		add(new THREE.BoxGeometry(0.15, 0.08, 0.24), "gold", 0, -0.78, 0.06, p);
		return p;
	});

	// Layered skirt with a red band and a blue fringe
	add(cyl(0.2, 0.38, 0.32, 16), "tunic", 0, 0.86, 0);
	add(cyl(0.385, 0.395, 0.05, 16), "red", 0, 0.74, 0);
	add(cyl(0.36, 0.46, 0.2, 16), "tunic", 0, 0.64, 0);
	add(cyl(0.46, 0.48, 0.06, 16), "blue", 0, 0.52, 0);

	// Torso, belt and the red triangle at the neck
	add(cyl(0.16, 0.2, 0.42), "tunic", 0, 1.2, 0);
	add(cyl(0.205, 0.205, 0.06), "blue", 0, 1.0, 0);
	const neck = add(new THREE.ConeGeometry(0.1, 0.2, 3), "red", 0, 1.3, 0.16);
	neck.rotation.set(0, 0, Math.PI);
	neck.scale.z = 0.3;

	// The light collar
	add(cyl(0.34, 0.3, 0.05, 24), "tunic", 0, 1.42, 0);
	const rim = add(new THREE.TorusGeometry(0.33, 0.025, 6, 28), "gold", 0, 1.44, 0);
	rim.rotation.x = Math.PI / 2;
	for (let i = 0; i < 6; i++) {
		const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
		add(new THREE.SphereGeometry(0.03, 8, 6), "gold", Math.sin(a) * 0.24, 1.455, Math.cos(a) * 0.24);
	}

	// Cape, hanging from the shoulders
	const cape = pivot(0, 1.4, -0.16);
	const capeMat = noOutline(toon(COLORS.red, { side: THREE.DoubleSide }));
	add(new THREE.PlaneGeometry(0.5, 0.78).translate(0, -0.39, 0), capeMat, 0, 0, 0, cape);

	// Arms with gold bracelets
	const arms = [-1, 1].map((s) => {
		const p = pivot(0.25 * s, 1.36, 0);
		p.rotation.z = 0.12 * s;
		add(cyl(0.055, 0.05, 0.5, 8), "skin", 0, -0.25, 0, p);
		add(cyl(0.066, 0.066, 0.05, 10), "gold", 0, -0.42, 0, p);
		add(new THREE.SphereGeometry(0.06, 10, 8), "skin", 0, -0.53, 0, p);
		return p;
	});

	// Head, eyes and ears
	add(cyl(0.06, 0.07, 0.1, 8), "skin", 0, 1.49, 0);
	const head = pivot(0, 1.66, 0);
	add(new THREE.SphereGeometry(0.2, 18, 14), "skin", 0, 0, 0, head);
	for (const s of [-1, 1]) {
		add(new THREE.SphereGeometry(0.03, 8, 6), "ink", 0.07 * s, 0.02, 0.18, head);
		add(new THREE.SphereGeometry(0.045, 8, 6), "skin", 0.195 * s, -0.01, 0, head);
	}

	// Hair: a cap and a crown of five braids, each ending in a gold sun
	const cap = add(new THREE.SphereGeometry(0.215, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), "hair", 0, 0.02, -0.015, head);
	cap.rotation.x = -0.25;
	for (const a of [-1.05, -0.52, 0, 0.52, 1.05]) {
		const braid = new THREE.Group();
		braid.rotation.z = -a;
		braid.rotation.x = -0.15;
		head.add(braid);
		add(cyl(0.032, 0.05, 0.26, 6), "hair", 0, 0.31, 0, braid);
		const sun = add(cyl(0.065, 0.065, 0.025, 14), "gold", 0, 0.47, 0, braid);
		sun.rotation.x = Math.PI / 2;
	}

	// The sabar she plays in the challenges, held in front of her and tilted toward her
	const drum = new THREE.Group();
	drum.position.set(0, 0.6, 0.42);
	drum.rotation.x = -0.35;
	drum.visible = false;
	group.add(drum);
	const drumAdd = (geo, mat, y) => add(geo, mat, 0, y, 0, drum);
	drumAdd(cyl(0.17, 0.11, 0.78, 14), toon("#8a4f2a"), 0);
	drumAdd(cyl(0.172, 0.165, 0.05, 14), "red", 0.25);
	drumAdd(cyl(0.14, 0.13, 0.04, 14), "gold", -0.2);
	drumAdd(cyl(0.178, 0.178, 0.025, 16), toon("#f1dfb8"), 0.4);
	for (let i = 0; i < 8; i++) {
		const a = (i / 8) * Math.PI * 2;
		const peg = add(new THREE.ConeGeometry(0.025, 0.12, 5), toon("#4a2c1c"), Math.cos(a) * 0.17, 0.2, Math.sin(a) * 0.17, drum);
		peg.rotation.z = Math.PI;
	}

	let drumming = false;
	let sitting = false;
	function setSit(on) {
		sitting = on;
	}
	const strike = [0, 0];
	function setDrum(on) {
		drumming = on;
		drum.visible = on;
	}
	// hand: 0 left, 1 right
	function hit(hand) {
		strike[hand] = 1;
	}

	let phase = 0;
	let time = 0;
	// move: 0 standing, 1 walking, about 1.6 running
	function update(dt, move) {
		time += dt;
		phase += dt * (7 + move * 3) * Math.min(1, move * 4);
		const amount = Math.min(move, 1.4);
		const swing = Math.sin(phase) * 0.65 * amount;
		legs[0].rotation.x = swing;
		legs[1].rotation.x = -swing;
		arms[0].rotation.x = -swing * 0.9;
		arms[1].rotation.x = swing * 0.9;
		if (drumming) {
			// Hands raised over the skin, dropping onto it on each stroke
			for (let i = 0; i < 2; i++) {
				strike[i] = Math.max(0, strike[i] - dt * 7);
				arms[i].rotation.x = -1.15 + strike[i] * 0.55 + Math.sin(time * 9 + i * 3) * 0.03;
			}
		}
		const breathe = Math.sin(time * 2.2) * 0.008 * (1 - Math.min(1, move));
		body.position.y = Math.abs(Math.cos(phase)) * 0.055 * amount + breathe;
		body.rotation.x = amount * 0.07;
		head.rotation.y = Math.sin(time * 0.7) * 0.12 * (1 - Math.min(1, move));
		if (sitting) {
			// Knees forward on the bench, hands on the knees
			legs[0].rotation.x = legs[1].rotation.x = -1.45;
			arms[0].rotation.x = arms[1].rotation.x = -0.55;
			body.position.y = -0.35;
			body.rotation.x = 0;
		}
		cape.rotation.x = 0.12 + amount * 0.45 + Math.sin(phase * 2) * 0.05 * amount + Math.sin(time * 1.8) * 0.03;
	}

	return { group, update, setDrum, hit, setSit };
}
