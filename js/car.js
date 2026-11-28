// The flying car rapide: the Dakar minibus in yellow and blue, open at the front, with folding wings,
// wheels that turn flat to hover, and two thrusters at the back. The apprenti drives.
import * as THREE from "three";
import { toon, noOutline } from "./toon.js";

const C = {
	yellow: "#f2c230",
	blue: "#2f56c9",
	white: "#f4efe4",
	red: "#c8322a",
	green: "#2f9e55",
	dark: "#2a2320",
	chrome: "#c9c4bb",
	seat: "#7a4a2c",
	skin: "#4a2c1c",
	shirt: "#3a8fd6",
};

// The painted side panel: stripes, a row of diamonds and the theme of the jam
function sideTexture() {
	const c = document.createElement("canvas");
	c.width = 1024;
	c.height = 176;
	const g = c.getContext("2d");
	g.fillStyle = C.yellow;
	g.fillRect(0, 0, 1024, 176);
	g.fillStyle = C.red;
	g.fillRect(0, 14, 1024, 10);
	g.fillStyle = C.green;
	g.fillRect(0, 30, 1024, 10);
	g.font = "86px 'Lilita One', sans-serif";
	g.textAlign = "center";
	g.textBaseline = "middle";
	g.lineWidth = 10;
	g.strokeStyle = C.dark;
	g.strokeText("SUNU COSAAN", 560, 96);
	g.fillStyle = C.blue;
	g.fillText("SUNU COSAAN", 560, 96);
	// A sun on the front end of the panel
	g.fillStyle = C.red;
	g.beginPath();
	g.arc(96, 96, 34, 0, Math.PI * 2);
	g.fill();
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		g.fillRect(96 + Math.cos(a) * 44 - 5, 96 + Math.sin(a) * 44 - 5, 10, 10);
	}
	const cols = [C.red, C.green, C.blue];
	for (let x = 20, i = 0; x < 1024; x += 38, i++) {
		g.fillStyle = cols[i % 3];
		g.beginPath();
		g.moveTo(x, 150);
		g.lineTo(x + 11, 139);
		g.lineTo(x + 22, 150);
		g.lineTo(x + 11, 161);
		g.closePath();
		g.fill();
	}
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = 4;
	return tex;
}

function flagTexture() {
	const c = document.createElement("canvas");
	c.width = 96;
	c.height = 64;
	const g = c.getContext("2d");
	[C.green, "#f4d03a", C.red].forEach((col, i) => {
		g.fillStyle = col;
		g.fillRect(i * 32, 0, 32, 64);
	});
	g.fillStyle = C.green;
	g.beginPath();
	for (let i = 0; i < 10; i++) {
		const r = i % 2 ? 6 : 14;
		const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
		g.lineTo(48 + Math.cos(a) * r, 32 + Math.sin(a) * r);
	}
	g.fill();
	const tex = new THREE.CanvasTexture(c);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

function wingGeometry(side) {
	const s = side;
	const shape = new THREE.Shape([
		new THREE.Vector2(0, -0.55),
		new THREE.Vector2(1.75 * s, 0.15),
		new THREE.Vector2(1.75 * s, 0.6),
		new THREE.Vector2(0, 0.55),
	]);
	const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false });
	geo.rotateX(-Math.PI / 2);
	return geo;
}

export function createCarRapide() {
	const M = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, toon(v)]));
	const group = new THREE.Group();
	const body = new THREE.Group();
	group.add(body);

	const add = (geo, mat, x, y, z, parent = body) => {
		const m = new THREE.Mesh(geo, typeof mat === "string" ? M[mat] : mat);
		m.position.set(x, y, z);
		m.castShadow = true;
		parent.add(m);
		return m;
	};
	const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
	const cyl = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);

	// Body, the blue skirt and the front bonnet
	box(1.8, 0.85, 3.7, "yellow", 0, 0.78, -0.35);
	box(1.84, 0.22, 3.74, "blue", 0, 0.47, -0.35);
	box(1.66, 0.55, 0.75, "blue", 0, 0.7, 1.85);
	box(0.32, 0.02, 0.76, "yellow", 0, 0.985, 1.85);
	box(0.9, 0.3, 0.04, "chrome", 0, 0.66, 2.24);
	box(1.8, 0.12, 0.14, "chrome", 0, 0.42, 2.27);
	box(1.8, 0.12, 0.14, "chrome", 0, 0.42, -2.25);
	const lamp = noOutline(toon("#fff6d8", { emissive: new THREE.Color("#ffe9a8"), emissiveIntensity: 0.6 }));
	for (const s of [-1, 1]) {
		const l = add(cyl(0.13, 0.13, 0.06, 14), lamp, 0.6 * s, 0.74, 2.24);
		l.rotation.x = Math.PI / 2;
	}

	// Painted side panels
	const panel = new THREE.MeshToonMaterial({ map: sideTexture(), gradientMap: M.yellow.gradientMap });
	noOutline(panel);
	for (const s of [-1, 1]) {
		const p = add(new THREE.PlaneGeometry(3.6, 0.62), panel, 0.905 * s, 0.9, -0.35);
		p.rotation.y = (Math.PI / 2) * s;
		p.castShadow = false;
	}

	// Windshield of the open front
	const glass = noOutline(new THREE.MeshBasicMaterial({ color: "#bfe3ff", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
	const shield = add(new THREE.PlaneGeometry(1.6, 0.6), glass, 0, 1.5, 1.42);
	shield.rotation.x = -0.35;
	shield.castShadow = false;
	for (const s of [-1, 1]) {
		const post = add(cyl(0.035, 0.035, 0.68, 6), "white", 0.82 * s, 1.5, 1.42);
		post.rotation.x = -0.35;
	}
	const bar = add(cyl(0.035, 0.035, 1.68, 6), "white", 0, 1.81, 1.31);
	bar.rotation.z = Math.PI / 2;

	// Benches
	box(1.5, 0.12, 0.5, "seat", 0, 0.72, 0.8);
	box(1.5, 0.5, 0.1, "seat", 0, 1.0, 0.52);
	box(1.5, 0.12, 1.3, "seat", 0, 0.72, -1.3);

	// Open top: a white roll bar where the roof used to be, and the travellers' bags tied on the back bench
	const arch = add(new THREE.TorusGeometry(0.88, 0.05, 6, 20, Math.PI), "white", 0, 1.2, 0.35);
	arch.scale.y = 0.75;
	box(1.86, 0.06, 0.06, "white", 0, 1.23, -2.18);
	box(0.6, 0.38, 0.5, "red", -0.35, 0.97, -1.0);
	box(0.5, 0.34, 0.6, "green", 0.35, 0.95, -1.55);
	box(0.42, 0.3, 0.42, "blue", -0.25, 0.93, -1.75);
	box(0.12, 0.4, 1.2, "dark", 0, 0.98, -1.3);

	// The short ladder at the back, a nod to the real car rapide
	for (const s of [-1, 1]) box(0.05, 0.9, 0.05, "chrome", 0.55 + 0.18 * s, 1.05, -2.25);
	for (let i = 0; i < 3; i++) box(0.36, 0.04, 0.05, "chrome", 0.55, 0.75 + i * 0.3, -2.25);

	// Senegal flag on the bonnet
	add(cyl(0.015, 0.015, 0.7, 5), "chrome", -0.72, 1.3, 2.05);
	const flagMat = noOutline(new THREE.MeshToonMaterial({ map: flagTexture(), side: THREE.DoubleSide, gradientMap: M.yellow.gradientMap }));
	const flag = add(new THREE.PlaneGeometry(0.42, 0.28).translate(0.21, 0, 0), flagMat, -0.72, 1.5, 2.05);
	flag.rotation.y = Math.PI / 2;

	// Folding wings
	const wings = [-1, 1].map((s) => {
		const pivot = new THREE.Group();
		pivot.position.set(0.9 * s, 0.95, -0.25);
		body.add(pivot);
		add(wingGeometry(s), "blue", 0, 0, 0, pivot);
		box(0.12, 0.08, 0.5, "yellow", 1.7 * s, 0.04, -0.38, pivot);
		box(0.1, 0.08, 0.6, "red", 0.9 * s, 0.04, -0.1, pivot).rotation.y = 0.38 * s;
		box(0.1, 0.08, 0.6, "green", 1.15 * s, 0.04, -0.2, pivot).rotation.y = 0.38 * s;
		return pivot;
	});

	// Thrusters and their flames
	const flameMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
	const flames = [-1, 1].map((s) => {
		const t = add(cyl(0.24, 0.2, 0.9, 14), "chrome", 0.55 * s, 0.85, -2.55);
		t.rotation.x = Math.PI / 2;
		const ring = add(new THREE.TorusGeometry(0.21, 0.04, 6, 18), "blue", 0.55 * s, 0.85, -3.0);
		ring.castShadow = false;
		const flame = new THREE.Mesh(new THREE.ConeGeometry(0.19, 1.3, 14).rotateX(-Math.PI / 2).translate(0, 0, -0.65), flameMat);
		flame.position.set(0.55 * s, 0.85, -3.0);
		body.add(flame);
		return flame;
	});

	// Wheels that turn flat under the car when it flies, with a glow under each
	const glowMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd36a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
	const wheels = [];
	for (const [x, z] of [[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.5], [0.86, -1.5]]) {
		const pivot = new THREE.Group();
		pivot.position.set(x, 0.35, z);
		body.add(pivot);
		add(cyl(0.35, 0.35, 0.22, 18).rotateZ(Math.PI / 2), "dark", 0, 0, 0, pivot);
		add(cyl(0.16, 0.16, 0.24, 10).rotateZ(Math.PI / 2), "chrome", 0, 0, 0, pivot);
		const glow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2), glowMat);
		glow.position.set(x, 0.12, z);
		body.add(glow);
		wheels.push({ pivot, side: Math.sign(x) });
	}

	// The apprenti at the wheel: blue shirt, red cap
	const apprenti = new THREE.Group();
	apprenti.position.set(0.42, 0.78, 0.8);
	body.add(apprenti);
	add(cyl(0.17, 0.2, 0.55), "shirt", 0, 0.3, 0, apprenti);
	add(new THREE.SphereGeometry(0.17, 14, 10), "skin", 0, 0.75, 0, apprenti);
	add(cyl(0.17, 0.17, 0.1, 14), "red", 0, 0.88, 0, apprenti);
	box(0.2, 0.03, 0.18, "red", 0, 0.84, 0.17, apprenti);
	for (const s of [-1, 1]) {
		const eye = add(new THREE.SphereGeometry(0.022, 6, 5), "dark", 0.06 * s, 0.78, 0.15, apprenti);
		eye.castShadow = false;
		const arm = add(cyl(0.045, 0.04, 0.42, 6), "shirt", 0.16 * s, 0.38, 0.2, apprenti);
		arm.rotation.x = -1.2;
	}
	const wheel = add(new THREE.TorusGeometry(0.17, 0.025, 6, 18), "dark", 0.42, 1.2, 1.25);
	wheel.rotation.x = -0.6;

	// Where Alkebu sits, in car space
	const seat = new THREE.Vector3(-0.42, 0.37, 0.82);

	let time = 0;
	// fly: 0 on the ground, 1 in the air. thrust: 0 to 1.
	function update(dt, fly, thrust) {
		time += dt;
		for (const w of wings) w.scale.x = 0.25 + 0.75 * fly;
		for (const w of wheels) w.pivot.rotation.z = (Math.PI / 2) * fly * w.side;
		glowMat.opacity = 0.7 * fly;
		const flick = 0.85 + Math.sin(time * 60) * 0.1 + Math.sin(time * 37) * 0.05;
		for (const f of flames) {
			f.scale.set(1, 1, Math.max(0.01, thrust * flick * 1.4));
			f.visible = thrust > 0.02;
		}
		body.position.y = fly * Math.sin(time * 2.2) * 0.08;
		flag.rotation.y = Math.PI / 2 + Math.sin(time * (6 + thrust * 10)) * (0.15 + thrust * 0.3);
		apprenti.rotation.y = Math.sin(time * 0.9) * 0.15;
	}

	return { group, body, update, seat, apprenti };
}
