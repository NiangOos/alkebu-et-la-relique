// The library of the relic, in place of the old wall of sous-verres: a small room, out of the way of the
// islands, where Alkebu walks among shelves of books and the sous-verres she has won. Every kingdom woken
// hangs its sous-verre on the wall with a learning page to read; the ones still asleep stay grey.
// Progress lives in main.js (the `done` set): the library only reads it, and remembers which works have
// not been read yet.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { toon, noOutline, rng } from "./toon.js";
import { getEngine, chime, kora } from "./audio.js";
import { WORKS } from "./library-works.js";

// Far from the islands, so neither ever shows in the other's view
const ORIGIN = new THREE.Vector3(0, 0, -1600);
const HALF_W = 8;
const HALF_D = 5;
const WALL_H = 4.4;
// Where she may walk, inside the shelves and the walls
const BOUNDS = { x: 7.1, z0: -3.95, z1: 4.55 };
// The works hang side by side on the back wall, in the order of the journey, facing the camera
const HANG = Object.fromEntries(["saintlouis", "louga", "diourbel", "thies", "dakar"].map((id, i) => [id, { x: (i - 2) * 3.1, z: -HALF_D + 0.06, ry: 0 }]));
const PIC_W = 2.4;
const PIC_H = PIC_W * (576 / 1344);
const PIC_Y = 2.35;
const READ = 1.75;
const ENTRANCE = new THREE.Vector3(0, 0, 3.7);
const EXIT_Z = 4.0;
const smooth = (t) => t * t * (3 - 2 * t);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Painted textures ----------

function canvasTex(w, h, draw, repeat = null) {
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	draw(c.getContext("2d"), w, h);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	if (repeat) {
		t.wrapS = t.wrapT = THREE.RepeatWrapping;
		t.repeat.set(...repeat);
	}
	return t;
}

// Floor boards in warm wood
const planks = () =>
	canvasTex(256, 256, (g) => {
		const r = rng(11);
		const tones = ["#9a6232", "#a86d38", "#8f5a2d", "#b07440"];
		for (let y = 0; y < 256; y += 32) {
			let x = -Math.floor(r() * 120);
			while (x < 256) {
				const w = 90 + r() * 90;
				g.fillStyle = tones[Math.floor(r() * tones.length)];
				g.fillRect(x, y, w, 32);
				g.fillStyle = "rgba(60,30,10,0.55)";
				g.fillRect(x, y, 2, 32);
				x += w;
			}
			g.fillStyle = "rgba(60,30,10,0.6)";
			g.fillRect(0, y, 256, 2);
		}
	}, [5, 3.4]);

// The sous-verre's painted border: red diamonds on cream, a dot of blue at each corner
const frieze = () =>
	canvasTex(64, 64, (g) => {
		g.fillStyle = "#f3e4c2";
		g.fillRect(0, 0, 64, 64);
		g.fillStyle = "#c8322a";
		g.beginPath();
		g.moveTo(32, 8); g.lineTo(56, 32); g.lineTo(32, 56); g.lineTo(8, 32);
		g.fill();
		g.fillStyle = "#15110d";
		g.beginPath();
		g.moveTo(32, 22); g.lineTo(42, 32); g.lineTo(32, 42); g.lineTo(22, 32);
		g.fill();
		g.fillStyle = "#2f56c9";
		for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]]) {
			g.beginPath();
			g.arc(x, y, 8, 0, Math.PI * 2);
			g.fill();
		}
	}, [1, 1]);

// A band of triangles along the top of the walls, in the colours of the tapestry
const band = () =>
	canvasTex(256, 32, (g) => {
		g.fillStyle = "#2a3f8f";
		g.fillRect(0, 0, 256, 32);
		const cols = ["#e9b730", "#c8322a"];
		for (let i = 0; i < 16; i++) {
			g.fillStyle = cols[i % 2];
			g.beginPath();
			g.moveTo(i * 16, 28); g.lineTo(i * 16 + 8, 4); g.lineTo(i * 16 + 16, 28);
			g.fill();
		}
	}, [12, 1]);

// A round rug with rings and a zigzag, under the middle of the room
const rug = () =>
	canvasTex(512, 512, (g) => {
		const rings = [["#7a2418", 256], ["#e0a73a", 240], ["#2a3f8f", 214], ["#f1e2bd", 190], ["#c8322a", 150], ["#e0a73a", 118], ["#2a3f8f", 70], ["#f1e2bd", 34]];
		for (const [c, r] of rings) {
			g.fillStyle = c;
			g.beginPath();
			g.arc(256, 256, r, 0, Math.PI * 2);
			g.fill();
		}
		g.strokeStyle = "#15110d";
		g.lineWidth = 6;
		g.beginPath();
		for (let i = 0; i <= 48; i++) {
			const a = (i / 48) * Math.PI * 2;
			const r = i % 2 ? 176 : 202;
			g.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r);
		}
		g.stroke();
	});

// Light falling on a work from above: brightest at the top, fading down and to the sides
const wash = () =>
	canvasTex(128, 128, (g) => {
		const grad = g.createRadialGradient(64, 0, 4, 64, 0, 128);
		grad.addColorStop(0, "rgba(255,224,150,0.9)");
		grad.addColorStop(0.6, "rgba(255,200,110,0.25)");
		grad.addColorStop(1, "rgba(255,200,110,0)");
		g.fillStyle = grad;
		g.fillRect(0, 0, 128, 128);
	});

const FONT = "Lilita One";
function lettering(w, h, draw) {
	const t = canvasTex(w, h, () => {});
	const paint = () => {
		const g = t.image.getContext("2d");
		g.clearRect(0, 0, w, h);
		draw(g, w, h);
		t.needsUpdate = true;
	};
	paint();
	// The game's lettering arrives with the page fonts: paint again once it is there
	document.fonts?.ready.then(paint);
	return t;
}

// The same picture in grey, for a work still asleep
function greyOf(img) {
	const c = document.createElement("canvas");
	c.width = 336;
	c.height = 144;
	const g = c.getContext("2d");
	g.drawImage(img, 0, 0, c.width, c.height);
	const d = g.getImageData(0, 0, c.width, c.height);
	for (let i = 0; i < d.data.length; i += 4) {
		const l = d.data[i] * 0.3 + d.data[i + 1] * 0.59 + d.data[i + 2] * 0.11;
		// Toward a pale slate, a little washed out like frosted glass
		d.data[i] = l * 0.55 + 120;
		d.data[i + 1] = l * 0.55 + 118;
		d.data[i + 2] = l * 0.55 + 126;
	}
	g.putImageData(d, 0, 0);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	return t;
}

// ---------- Furniture ----------

const woodMat = toon("#6b3f22");
const woodDark = toon("#4a2a17");
const woodLight = toon("#a8703c");
const goldMat = toon("#e9b730", { emissive: new THREE.Color("#5a3c00") });

function box(w, h, d, mat, x, y, z) {
	const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
	m.position.set(x, y, z);
	m.castShadow = true;
	m.receiveShadow = true;
	return m;
}

// A row of book spines, one merged mesh with a colour per book
const BOOKS = ["#8c2a1f", "#2a3f8f", "#e0a73a", "#3d6b3a", "#c8622a", "#5b3a7a", "#f1e2bd", "#1f5f6b", "#b8322a"];
const bookMat = toon("#ffffff", { vertexColors: true });
function books(width, seed) {
	const r = rng(seed);
	const list = [];
	let x = -width / 2 + 0.03;
	while (x < width / 2 - 0.08) {
		const w = 0.05 + r() * 0.07;
		const h = 0.22 + r() * 0.14;
		const lean = r() < 0.08 ? 0.25 : 0;
		const g = new THREE.BoxGeometry(w, h, 0.26);
		if (lean) g.rotateZ(-lean);
		g.translate(x + w / 2, h / 2, 0);
		const c = new THREE.Color(BOOKS[Math.floor(r() * BOOKS.length)]);
		const col = new Float32Array(g.attributes.position.count * 3);
		for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
		g.setAttribute("color", new THREE.BufferAttribute(col, 3));
		list.push(g);
		x += w + (r() < 0.12 ? 0.12 : 0.006);
	}
	const m = new THREE.Mesh(mergeGeometries(list), bookMat);
	m.castShadow = true;
	return m;
}

// A bookcase standing against a wall, its back to it, `rows` shelves high
function bookcase(w, h, rows, seed) {
	const g = new THREE.Group();
	const d = 0.42;
	g.add(box(w, h, 0.04, woodDark, 0, h / 2, -d / 2 + 0.02));
	for (const s of [-1, 1]) g.add(box(0.07, h, d, woodMat, (s * (w - 0.07)) / 2, h / 2, 0));
	const step = (h - 0.08) / rows;
	for (let i = 0; i <= rows; i++) g.add(box(w, 0.06, d, woodMat, 0, 0.03 + i * step, 0));
	for (let i = 0; i < rows; i++) {
		const b = books(w - 0.16, seed + i * 7);
		b.position.set(0, 0.06 + i * step, 0.01);
		g.add(b);
	}
	return g;
}

// ---------- The library ----------

export function createLibrary({ scene, camera, order, regions, isDone, sleeping, showPrompt, toast, onEnter, onLeave, seen: alreadySeen = [], onRead }) {
	const ids = order.filter((id) => WORKS[id]);
	// The pages already read (kept by the saved game), so a work only glows as new until it is read
	const seen = new Set(alreadySeen);
	let open = false;
	let reading = null;
	let busy = false;
	let clock = 0;
	let near = null;
	let atExit = false;
	// The Échap that closed a page must not also take her out of the room
	let closedAt = -1;

	const room = new THREE.Group();
	room.position.copy(ORIGIN);
	room.visible = false;
	scene.add(room);

	// Floor, a thick wooden slab like the islands
	const floorTop = toon("#ffffff", { map: planks() });
	const slab = new THREE.Mesh(new THREE.BoxGeometry(HALF_W * 2 + 0.6, 0.8, HALF_D * 2 + 0.6), [woodDark, woodDark, floorTop, woodDark, woodDark, woodDark]);
	slab.position.set(0, -0.4, 0);
	slab.receiveShadow = true;
	room.add(slab);

	// Three walls, the front left open to the camera: plaster above, dark wood below, a painted band on top
	const plaster = toon("#e3b36f");
	const wainscot = toon("#5e3720");
	const bandMat = noOutline(new THREE.MeshBasicMaterial({ map: band() }));
	const walls = [
		{ w: HALF_W * 2 + 0.6, x: 0, z: -HALF_D - 0.15, ry: 0 },
		{ w: HALF_D * 2 + 0.3, x: -HALF_W - 0.15, z: -0.15, ry: Math.PI / 2 },
		{ w: HALF_D * 2 + 0.3, x: HALF_W + 0.15, z: -0.15, ry: -Math.PI / 2 },
	];
	for (const wl of walls) {
		const g = new THREE.Group();
		g.position.set(wl.x, 0, wl.z);
		g.rotation.y = wl.ry;
		const upper = box(wl.w, WALL_H, 0.3, plaster, 0, WALL_H / 2, 0);
		upper.castShadow = false;
		const lower = box(wl.w, 1.0, 0.34, wainscot, 0, 0.5, 0.02);
		lower.castShadow = false;
		const strip = new THREE.Mesh(new THREE.PlaneGeometry(wl.w, 0.32), bandMat);
		strip.position.set(0, WALL_H - 0.35, 0.16);
		const cap = box(wl.w + 0.1, 0.14, 0.42, woodMat, 0, WALL_H + 0.07, 0);
		cap.castShadow = false;
		g.add(upper, lower, strip, cap);
		room.add(g);
	}

	// The rug in the middle and the mat at the way out
	const rugMesh = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48).rotateX(-Math.PI / 2), toon("#ffffff", { map: rug() }));
	rugMesh.position.set(0, 0.012, 0.3);
	rugMesh.receiveShadow = true;
	room.add(rugMesh);
	const mat = new THREE.Mesh(
		new THREE.PlaneGeometry(2.2, 1.0).rotateX(-Math.PI / 2),
		toon("#ffffff", {
			map: lettering(512, 232, (g, w, h) => {
				g.fillStyle = "#7a2418";
				g.fillRect(0, 0, w, h);
				g.strokeStyle = "#e9b730";
				g.lineWidth = 10;
				g.strokeRect(14, 14, w - 28, h - 28);
				g.fillStyle = "#f3e4c2";
				g.font = `88px "${FONT}", sans-serif`;
				g.textAlign = "center";
				g.textBaseline = "middle";
				g.fillText("Sortie", w / 2, h / 2 + 4);
			}),
		}),
	);
	mat.position.set(0, 0.014, 4.45);
	mat.receiveShadow = true;
	room.add(mat);

	// The sign over the works
	const sign = new THREE.Mesh(
		new THREE.PlaneGeometry(4.6, 0.62),
		noOutline(new THREE.MeshBasicMaterial({
			transparent: true,
			map: lettering(1024, 138, (g, w, h) => {
				g.fillStyle = "#3b2416";
				g.beginPath();
				g.roundRect(4, 4, w - 8, h - 8, 26);
				g.fill();
				g.strokeStyle = "#e9b730";
				g.lineWidth = 6;
				g.stroke();
				g.fillStyle = "#ffd86b";
				g.font = `76px "${FONT}", sans-serif`;
				g.textAlign = "center";
				g.textBaseline = "middle";
				g.fillText("Bibliothèque de la relique", w / 2, h / 2 + 4);
			}),
		})),
	);
	sign.position.set(0, WALL_H - 0.82, -HALF_D + 0.02);
	room.add(sign);

	// Tall bookcases all along the side walls, a low one under every work
	const colliders = [];
	const place = (o, x, z, ry) => {
		o.position.set(x, 0, z);
		o.rotation.y = ry;
		room.add(o);
	};
	for (const [i, z] of [-3.3, -0.5, 2.3].entries()) {
		place(bookcase(2.6, 3.3, 5, 3 + i * 5), -HALF_W + 0.25, z, Math.PI / 2);
		place(bookcase(2.6, 3.3, 5, 31 + i * 5), HALF_W - 0.25, z, -Math.PI / 2);
	}
	for (const [i, id] of ids.entries()) {
		const h = HANG[id];
		place(bookcase(2.4, 0.95, 2, 50 + i * 13), h.x, h.z + 0.16, 0);
	}
	// A reading table with its books, two cushions, and a potted palm
	const table = new THREE.Group();
	table.add(box(1.9, 0.08, 1.1, woodLight, 0, 0.74, 0));
	for (const sx of [-1, 1]) for (const sz of [-1, 1]) table.add(box(0.08, 0.72, 0.08, woodMat, sx * 0.85, 0.36, sz * 0.47));
	const stack = books(0.5, 77);
	stack.rotation.y = Math.PI / 2;
	stack.position.set(-0.55, 0.78, 0.05);
	table.add(stack);
	const pages = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.42), toon("#f6ecd4"));
	pages.position.set(0.25, 0.795, 0.05);
	pages.rotation.y = 0.2;
	table.add(pages);
	place(table, -4.6, 2.5, 0.08);
	colliders.push({ x: -4.6, z: 2.5, r: 1.3 });
	const cushionMat = toon("#c8622a");
	for (const [x, z] of [[-4.6, 1.5], [-4.6, 3.5]]) {
		const c = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.32, 16), cushionMat);
		c.position.set(x, 0.16, z);
		c.castShadow = true;
		room.add(c);
		colliders.push({ x, z, r: 0.5 });
	}
	const palm = new THREE.Group();
	const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.7, 14), toon("#b4532b"));
	pot.position.y = 0.35;
	pot.castShadow = true;
	const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 1.5, 8), toon("#7a5634"));
	trunk.position.y = 1.4;
	palm.add(pot, trunk);
	const leaf = toon("#3f7a3a");
	for (let i = 0; i < 7; i++) {
		const l = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.03, 1.2), leaf);
		l.geometry.translate(0, 0, 0.6);
		l.position.y = 2.1;
		// Fronds that arch out and droop, not a flat star
		l.rotation.set(-0.35 - (i % 2) * 0.25, (i / 7) * Math.PI * 2, 0, "YXZ");
		l.castShadow = true;
		palm.add(l);
	}
	place(palm, 5.4, 3.0, 0);
	colliders.push({ x: 5.4, z: 3.0, r: 0.7 });

	// ---------- The works ----------

	const fr = frieze();
	const washTex = wash();
	const ringMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd36a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
	const loader = new THREE.TextureLoader();
	const works = ids.map((id) => {
		const h = HANG[id];
		const def = regions.get(id).def;
		const g = new THREE.Group();
		g.position.set(h.x, 0, h.z);
		g.rotation.y = h.ry;
		room.add(g);
		// Dark frame, the painted border, then the glass picture itself
		g.add(box(PIC_W + 0.5, PIC_H + 0.5, 0.08, woodDark, 0, PIC_Y, 0.02));
		const border = new THREE.Mesh(new THREE.PlaneGeometry(PIC_W + 0.34, PIC_H + 0.34), noOutline(new THREE.MeshBasicMaterial({ map: fr.clone() })));
		border.material.map.repeat.set((PIC_W + 0.34) / 0.17, (PIC_H + 0.34) / 0.17);
		border.material.map.wrapS = border.material.map.wrapT = THREE.RepeatWrapping;
		border.material.map.needsUpdate = true;
		border.position.set(0, PIC_Y, 0.065);
		g.add(border);
		const picMat = noOutline(new THREE.MeshBasicMaterial({ color: "#8a8790" }));
		const pic = new THREE.Mesh(new THREE.PlaneGeometry(PIC_W, PIC_H), picMat);
		pic.position.set(0, PIC_Y, 0.07);
		pic.userData.work = id;
		g.add(pic);
		const w = { id, def, g, pic, picMat, color: null, grey: null, done: null };
		const src = WORKS[id].images[0].src;
		loader.load(src, (t) => {
			t.colorSpace = THREE.SRGBColorSpace;
			t.anisotropy = 4;
			w.color = t;
			w.grey = greyOf(t.image);
			w.done = null;
			draw();
		});
		// The little plaque under it: the kingdom's name, or what to wake
		w.plaqueTex = lettering(512, 120, () => {});
		const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), noOutline(new THREE.MeshBasicMaterial({ map: w.plaqueTex, transparent: true })));
		plaque.position.set(0, PIC_Y - PIC_H / 2 - 0.5, 0.08);
		g.add(plaque);
		// A soft light from above once the work is won, and a ring on the floor where to stand and read
		const lamp = new THREE.Mesh(new THREE.PlaneGeometry(PIC_W + 0.9, 2.6), noOutline(new THREE.MeshBasicMaterial({ map: washTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })));
		lamp.position.set(0, WALL_H - 1.3, 0.09);
		g.add(lamp);
		const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 40).rotateX(-Math.PI / 2), ringMat.clone());
		ring.position.set(0, 0.03, READ);
		g.add(ring);
		w.lamp = lamp;
		w.ring = ring;
		w.spot = new THREE.Vector3(h.x + Math.sin(h.ry) * READ, 0, h.z + Math.cos(h.ry) * READ).add(ORIGIN);
		return w;
	});

	function drawPlaque(w) {
		const t = w.plaqueTex;
		const g = t.image.getContext("2d");
		const W = t.image.width;
		const H = t.image.height;
		g.clearRect(0, 0, W, H);
		g.fillStyle = w.done ? "#f3e4c2" : "#b9b6bd";
		g.beginPath();
		g.roundRect(4, 4, W - 8, H - 8, 18);
		g.fill();
		g.strokeStyle = w.done ? "#6b4326" : "#6c6872";
		g.lineWidth = 6;
		g.stroke();
		g.textAlign = "center";
		g.textBaseline = "middle";
		g.fillStyle = w.done ? "#2a1a11" : "#4a4650";
		g.font = `50px "${FONT}", sans-serif`;
		g.fillText(w.done ? cap(w.def.the) : "?", W / 2, H / 2 - (w.done ? 10 : 0));
		if (w.done) {
			g.font = `600 24px "DM Sans", sans-serif`;
			g.fillStyle = "#6a4a22";
			g.fillText(WORKS[w.id].place.split(",")[0], W / 2, H / 2 + 30);
		}
		t.needsUpdate = true;
	}

	// Colour or grey, light or not, as each kingdom stands now
	function draw() {
		for (const w of works) {
			const done = isDone(w.id);
			if (w.done === done && w.picMat.map) continue;
			w.done = done;
			const map = done ? w.color : w.grey;
			if (map) {
				w.picMat.map = map;
				w.picMat.color.set("#ffffff");
				w.picMat.needsUpdate = true;
			}
			drawPlaque(w);
		}
	}
	document.fonts?.ready.then(() => works.forEach(drawPlaque));

	// ---------- The button, the fade and the page ----------

	const button = document.createElement("button");
	button.type = "button";
	button.className = "gallery-btn";
	button.innerHTML = `<i class="mini" aria-hidden="true"></i><span>Bibliothèque</span><b></b><kbd>V</kbd>`;
	document.body.append(button);

	const exitBtn = document.createElement("button");
	exitBtn.type = "button";
	exitBtn.className = "lib-exit";
	exitBtn.innerHTML = `<span aria-hidden="true">‹</span> Sortir<kbd>Échap</kbd>`;
	document.body.append(exitBtn);

	const banner = document.createElement("div");
	banner.className = "lib-banner";
	document.body.append(banner);

	const fade = document.createElement("div");
	fade.className = "lib-fade";
	document.body.append(fade);

	const page = document.createElement("section");
	page.className = "lib-page";
	page.setAttribute("role", "dialog");
	page.setAttribute("aria-modal", "true");
	page.innerHTML = `
		<article class="lib-sheet" tabindex="-1">
			<button class="lib-close" type="button" aria-label="Fermer la page">×</button>
			<header><small class="lib-kingdom"></small><h2></h2><p class="lib-place"></p></header>
			<div class="lib-images"></div>
			<section class="lib-story"><h3>L'histoire en bref</h3><div></div></section>
			<section class="lib-dates"><h3>À retenir</h3><ul></ul></section>
			<div class="lib-cards">
				<aside class="lib-word"><h3>Un mot à apprendre</h3><p></p></aside>
				<aside class="lib-know"><h3>Le savais-tu ?</h3><p></p></aside>
			</div>
			<p class="lib-challenge"><b>Ton épreuve</b><span></span></p>
			<nav class="lib-nav">
				<button class="lib-prev" type="button">‹ <span>Précédente</span></button>
				<span class="lib-count"></span>
				<button class="lib-next" type="button"><span>Suivante</span> ›</button>
			</nav>
		</article>`;
	document.body.append(page);
	const $ = (s) => page.querySelector(s);

	const count = () => ids.filter(isDone).length;
	const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

	function refresh() {
		const n = count();
		button.querySelector("b").textContent = `${n}/${ids.length}`;
		button.classList.toggle("fresh", ids.some((id) => isDone(id) && !seen.has(id)));
		button.setAttribute("aria-label", `Bibliothèque : ${n} œuvres sur ${ids.length}`);
		const left = sleeping();
		banner.innerHTML = `<b>${n} / ${ids.length}</b> œuvres découvertes${n < ids.length ? "" : " : toute la démo !"}${left ? `<small>${left} autres royaumes dorment encore, leurs œuvres restent à peindre.</small>` : ""}`;
		if (open) draw();
	}

	function openPage(id) {
		const w = WORKS[id];
		const def = regions.get(id).def;
		reading = id;
		const first = !seen.has(id);
		seen.add(id);
		if (first) onRead?.(id);
		refresh();
		page.setAttribute("aria-label", w.title);
		$(".lib-kingdom").textContent = cap(def.the);
		$("h2").textContent = w.title;
		$(".lib-place").textContent = w.place;
		$(".lib-images").innerHTML = w.images
			.map((im, i) => `<figure class="${i === 0 ? "glass" : im.portrait ? "portrait" : "square"}"><span class="frieze"><img src="${im.src}" alt=""></span><figcaption>${esc(im.caption)}</figcaption></figure>`)
			.join("");
		$(".lib-story div").innerHTML = w.story.map((p) => `<p>${esc(p)}</p>`).join("");
		$(".lib-dates ul").innerHTML = w.dates.map(([d, t]) => `<li><b>${esc(d)}</b><span>${esc(t)}</span></li>`).join("");
		$(".lib-word p").innerHTML = `<b>${esc(w.word[0])}</b> : ${esc(w.word[1])}`;
		$(".lib-know p").textContent = w.know;
		$(".lib-challenge span").textContent = w.challenge;
		const won = ids.filter(isDone);
		const i = won.indexOf(id);
		$(".lib-count").textContent = `${i + 1} / ${won.length}`;
		$(".lib-prev").disabled = won.length < 2;
		$(".lib-next").disabled = won.length < 2;
		page.classList.add("on");
		$(".lib-sheet").scrollTop = 0;
		$(".lib-close").focus({ preventScroll: true });
		showPrompt(null);
		const e = getEngine();
		chime(e, e.ctx.currentTime, 0.5);
	}
	function closePage() {
		if (!reading) return false;
		reading = null;
		closedAt = performance.now();
		page.classList.remove("on");
		return true;
	}
	function turnPage(step) {
		const won = ids.filter(isDone);
		if (!reading || won.length < 2) return;
		const i = won.indexOf(reading);
		openPage(won[(i + step + won.length) % won.length]);
	}
	$(".lib-close").addEventListener("click", closePage);
	$(".lib-prev").addEventListener("click", () => turnPage(-1));
	$(".lib-next").addEventListener("click", () => turnPage(1));
	page.addEventListener("click", (e) => {
		if (e.target === page) closePage();
	});
	addEventListener("keydown", (e) => {
		if (!reading) return;
		if (e.code === "Escape") {
			e.preventDefault();
			e.stopPropagation();
			closePage();
		} else if (e.code === "ArrowLeft") turnPage(-1);
		else if (e.code === "ArrowRight") turnPage(1);
	}, true);
	exitBtn.addEventListener("click", () => leave());

	// In and out under a short fade, so the trip between the islands and the room is never seen
	function through(then) {
		busy = true;
		fade.classList.add("on");
		setTimeout(() => {
			then();
			requestAnimationFrame(() => {
				fade.classList.remove("on");
				busy = false;
			});
		}, reduced() ? 0 : 260);
	}

	function enter() {
		if (open || busy) return;
		through(() => {
			open = true;
			room.visible = true;
			draw();
			refresh();
			document.body.classList.add("in-library");
			onEnter(ENTRANCE.clone().add(ORIGIN), Math.PI);
			const e = getEngine();
			chime(e, e.ctx.currentTime, 0.6);
		});
	}
	function leave() {
		if (!open || busy) return;
		closePage();
		through(() => {
			open = false;
			room.visible = false;
			near = null;
			showPrompt(null);
			document.body.classList.remove("in-library");
			onLeave();
		});
	}

	// ---------- Walking, reading, the camera ----------

	function walkable(x, z) {
		const lx = x - ORIGIN.x;
		const lz = z - ORIGIN.z;
		if (Math.abs(lx) > BOUNDS.x || lz < BOUNDS.z0 || lz > BOUNDS.z1) return false;
		return !colliders.some((c) => (c.x - lx) ** 2 + (c.z - lz) ** 2 < (c.r + 0.3) ** 2);
	}

	const ray = new THREE.Raycaster();
	const ndc = new THREE.Vector2();
	function workUnder(x, y) {
		ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
		ray.setFromCamera(ndc, camera);
		const hit = ray.intersectObjects(works.map((w) => w.pic), false)[0];
		return hit ? hit.object.userData.work : null;
	}

	function asleep(id) {
		const def = regions.get(id).def;
		toast("Œuvre à découvrir", `Réveille ${def.the} pour la voir en couleurs`);
		const e = getEngine();
		kora(e, 196, e.ctx.currentTime, 0.3);
	}

	function update(dt, inp, pos) {
		if (!open) return;
		clock += dt;
		for (const w of works) {
			const done = isDone(w.id);
			const fresh = done && !seen.has(w.id);
			w.lamp.material.opacity += ((done ? 0.55 : 0) - w.lamp.material.opacity) * Math.min(1, dt * 4);
			const glow = !done ? 0.12 : fresh ? 0.55 + 0.35 * Math.sin(clock * 4) : near === w.id ? 0.75 : 0.35;
			w.ring.material.opacity += (glow - w.ring.material.opacity) * Math.min(1, dt * 8);
			w.ring.scale.setScalar(1 + (fresh ? 0.06 * Math.sin(clock * 4) : 0));
		}
		if (reading || busy) return;
		if (inp.pressed.has("Escape") && performance.now() - closedAt > 250) return leave();

		// The work she stands in front of, or the mat at the way out
		near = null;
		let best = 1.6;
		for (const w of works) {
			const d = Math.hypot(w.spot.x - pos.x, w.spot.z - pos.z);
			if (d < best) {
				best = d;
				near = w.id;
			}
		}
		atExit = !near && pos.z - ORIGIN.z > EXIT_Z && Math.abs(pos.x - ORIGIN.x) < 1.4;
		if (near) showPrompt(isDone(near) ? "Lire la page de l'œuvre" : "Œuvre encore endormie");
		else showPrompt(atExit ? "Sortir de la bibliothèque" : null);
		const act = inp.pressed.has("KeyE") || inp.pressed.has("Enter");
		if (act && near) isDone(near) ? openPage(near) : asleep(near);
		else if (act && atExit) leave();
		if (inp.click) {
			const id = workUnder(inp.click.x, inp.click.y);
			if (id) isDone(id) ? openPage(id) : asleep(id);
		}
	}

	// From the open side of the room, a little above: it follows her across and keeps the walls in view
	function cameraTarget(pos, look, at) {
		const upright = camera.aspect < 1;
		const lx = THREE.MathUtils.clamp(at.x - ORIGIN.x, -BOUNDS.x, BOUNDS.x);
		const lz = THREE.MathUtils.clamp(at.z - ORIGIN.z, BOUNDS.z0, BOUNDS.z1);
		// An upright phone sees less across: closer, and following her further to each side
		look.set(lx * (upright ? 0.9 : 0.6), 1.5, -1.2 + lz * 0.45).add(ORIGIN);
		const back = upright ? 10.5 : 9.2;
		pos.set(look.x + lx * (upright ? 0 : 0.08), look.y + (upright ? 5.4 : 4.9), look.z + back);
	}

	// A work won: a small copy of it flies from the middle of the screen into the button
	function unlock(id) {
		refresh();
		const e = getEngine();
		chime(e, e.ctx.currentTime + 0.5, 1);
		const w = WORKS[id];
		if (!w || reduced()) return;
		const img = new Image();
		img.src = w.images[0].src;
		img.className = "gallery-fly";
		img.alt = "";
		document.body.append(img);
		const to = button.getBoundingClientRect();
		const width = Math.min(360, innerWidth * 0.7);
		const dx = to.left + to.width / 2 - innerWidth / 2;
		const dy = to.top + to.height / 2 - innerHeight * 0.45;
		img.style.width = `${width}px`;
		const anim = img.animate(
			[
				{ transform: "translate(-50%, -50%) scale(0.6) rotate(-4deg)", opacity: 0 },
				{ transform: "translate(-50%, -50%) scale(1) rotate(2deg)", opacity: 1, offset: 0.25 },
				{ transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.6 },
				{ transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.08)`, opacity: 0.4 },
			],
			{ duration: 2200, delay: 500, easing: "cubic-bezier(.55,0,.3,1)", fill: "backwards" },
		);
		anim.onfinish = () => {
			chime(e, e.ctx.currentTime, 0.45);
			img.remove();
			button.classList.remove("bump");
			void button.offsetWidth;
			button.classList.add("bump");
		};
	}

	refresh();
	return {
		button,
		enter,
		leave,
		toggle: () => (open ? leave() : enter()),
		get isOpen() {
			return open;
		},
		// A page is open: she stands still and the keys belong to the page
		get reading() {
			return !!reading;
		},
		get busy() {
			return busy;
		},
		refresh,
		unlock,
		get seen() {
			return [...seen];
		},
		update,
		cameraTarget,
		walkable,
		// For checks from the console
		peek: () => ({ open, reading, near, atExit, seen: [...seen], done: ids.filter(isDone) }),
		read: (id) => isDone(id) && openPage(id),
		spotOf: (id) => works.find((w) => w.id === id)?.spot.clone(),
	};
}
