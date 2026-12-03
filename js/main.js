// Alkebu et la relique: walking on the relic, the map overview, the first encounter.
import * as THREE from "three";
import { OutlineEffect } from "three/addons/effects/OutlineEffect.js";
import { CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { computeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";
import { windTime } from "./wind.js";
import { buildWorld } from "./world.js";
import { createAlkebu } from "./alkebu.js";
import { createInput } from "./input.js";
import { createSabarChallenge } from "./music.js";
import { createFlight } from "./flight.js";
import { createStrategy } from "./strategy.js";
import { createPoetChallenge } from "./poet.js";
import { createPirogueChallenge } from "./pirogue.js";
import { createTapestryChallenge } from "./tapestry.js";
import { INTRO as POET_INTRO, WIN as POET_WIN, LOSE as POET_LOSE } from "./riddles.js";
import { createBackdrops } from "./backdrop.js";
import { getEngine } from "./audio.js";
import { setPaint } from "./toon.js";
import { speak, hush, prefetch } from "./speech.js";
import { startSharing } from "./share.js";
import { createLibrary } from "./library.js";
import { loadSave, writeSave, clearSave, progressCode, readCode } from "./save.js";
import { createSoundtrack } from "./score.js";
import { REGIONS, CHALLENGES, ORDER } from "./regions.js";

const $ = (id) => document.getElementById(id);
// "le Waalo" -> "Le Waalo" at the start of a sentence
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// The developers' version of the game lives at /dev: the shortcuts to test faster (skip a challenge, jump to any
// region, the #debug, #map, #unlock=all options) exist only there. The usual address is the game alone.
const DEV_SITE = /\/dev\/?$/.test(location.pathname);
const flags = new URLSearchParams(DEV_SITE ? location.hash.slice(1) : "");
document.body.classList.toggle("dev-site", DEV_SITE);
if (DEV_SITE) document.title += " (dev)";

// ---------- Renderers ----------

const app = $("app");
// Phones and tablets: touch controls, and a lighter picture to keep the frame rate up
const touch = matchMedia("(pointer: coarse)").matches;
document.body.classList.toggle("touchscreen", touch);
const renderer = new THREE.WebGLRenderer({ antialias: true });
// A phone draws every pixel twice (the ink outline): a little fewer of them keeps it smooth
renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.25 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = touch ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const labels = new CSS2DRenderer();
labels.setSize(innerWidth, innerHeight);
labels.domElement.className = "labels";
app.appendChild(labels.domElement);

const effect = new OutlineEffect(renderer, { defaultThickness: 0.0032, defaultColor: [0.08, 0.05, 0.04] });

const scene = new THREE.Scene();
scene.fog = new THREE.Fog("#f3a565", 260, 720);
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 1600);
// A phone held upright keeps about the side view of a square screen, so the scene is not cropped to a slit
function fitCamera() {
	camera.aspect = innerWidth / innerHeight;
	const half = Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) / Math.min(1, camera.aspect));
	camera.fov = Math.min(72, THREE.MathUtils.radToDeg(half * 2));
	camera.updateProjectionMatrix();
}
fitCamera();

scene.add(new THREE.HemisphereLight("#fff0d8", "#5a4a7a", 1.7));
const sun = new THREE.DirectionalLight("#ffe2b0", 2.6);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 140 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const SUN_DIR = new THREE.Vector3(-0.55, 1, -0.35).normalize();

const world = buildWorld(scene);

// The camera casts two rays a frame against the decor, merged into a few big meshes per island:
// a tree of boxes over their triangles makes each ray test a handful of them instead of thousands
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;
const withBounds = (m) => {
	if (!m.geometry.boundsTree) m.geometry.computeBoundsTree();
	return m;
};
for (const r of world.regions.values()) r.blockers.forEach(withBounds);
// The loading screen counts her model in: it is by far the heaviest file
const loadingText = document.querySelector("#loading b");
const alkebu = createAlkebu({
	onProgress: (share) => (loadingText.textContent = `La relique s'ouvre… ${Math.min(99, Math.round(share * 100))} %`),
});
scene.add(alkebu.group);
const input = createInput(renderer.domElement);
input.onMouseLock = () => drawHints();
input.attachStick($("stick"));
// Every on-screen button sends the key it stands for
for (const el of document.querySelectorAll("[data-key]")) {
	el.addEventListener("click", (e) => {
		e.stopPropagation();
		input.press(el.dataset.key);
	});
}
// Tapping the dialog box or the title card moves on, like Enter
$("dialog").addEventListener("click", () => input.press("Enter"));
$("title-screen").addEventListener("click", (e) => !e.target.closest(".join") && input.press("Enter"));
// iOS only lets sound start inside a tap or a key press, so wake the audio on the first one
const wakeAudio = () => {
	if (getEngine().ctx.state !== "running") return;
	for (const ev of ["pointerdown", "touchend", "keydown"]) removeEventListener(ev, wakeAudio, true);
};
for (const ev of ["pointerdown", "touchend", "keydown"]) addEventListener(ev, wakeAudio, true);
if (touch) {
	$("title-screen").querySelector(".start").textContent = "Touche l'écran pour entrer dans la relique";
	$("dialog").querySelector(".next").textContent = "Touche pour continuer";
}
const backdrops = createBackdrops(world);
// Each painting takes its colours with the statue's last stage
for (const id of ORDER) {
	const mat = backdrops.paintable(id);
	if (mat) world.regions.get(id).statue.userData.stages.at(-1).push(mat);
}

// ---------- Progress ----------

const done = new Set();
// The saved game: the kingdoms woken and the pages read on an earlier visit (restored once the world is built)
const saved = loadSave();
// Developer option, on /dev only: from the map, jump straight to any region whose challenge is built.
// On by default there; a switch on the map turns it off, and the browser remembers it for the next visit.
let DEV = DEV_SITE;
if (DEV_SITE)
	try {
		const saved = localStorage.getItem("alkebu-dev-jump");
		if (saved) DEV = saved === "1";
	} catch {}
const devJump = $("dev-jump");
function drawDevJump() {
	devJump.classList.toggle("on", DEV);
	devJump.setAttribute("aria-pressed", String(DEV));
	devJump.querySelector("b").textContent = DEV ? "oui" : "non";
}
drawDevJump();
devJump.addEventListener("click", () => {
	DEV = !DEV;
	try {
		localStorage.setItem("alkebu-dev-jump", DEV ? "1" : "0");
	} catch {}
	drawDevJump();
	toast("Accès direct aux défis", DEV ? "Clique une région de la carte pour faire son défi" : "Les royaumes se réveillent dans l'ordre");
});
for (const id of flags.get("unlock") === "all" ? REGIONS.map((r) => r.id) : [ORDER[0]]) world.setOpen(id, true);
const nextActive = () => ORDER.find((id) => !done.has(id) && world.regions.get(id).open) || null;
world.setActive(nextActive());

// The library: a small room where she walks among the sous-verres won, one per region woken, each with
// its learning page. It opens from play or the map; on the way out she is back where she was.
let libraryFrom = null;
const library = createLibrary({
	scene,
	camera,
	order: ORDER,
	regions: world.regions,
	isDone: (id) => done.has(id),
	sleeping: () => REGIONS.length - ORDER.length,
	showPrompt: (text) => showPrompt(text),
	toast: (title, text) => toast(title, text),
	seen: saved.seen,
	onRead: () => persist(),
	onEnter(at, facing) {
		libraryFrom = { mode, pos: player.pos.clone(), facing: player.facing, region: player.region, yaw: orbit.yaw, pitch: orbit.pitch, dist: orbit.dist };
		setHover(null);
		showPrompt(null);
		player.pos.copy(at);
		player.facing = facing;
		player.move = 0;
		alkebu.group.position.copy(at);
		alkebu.group.rotation.set(0, facing, 0);
		setMode("library");
		library.cameraTarget(desiredPos, desiredLook, player.pos);
		camPos.copy(desiredPos);
		camLook.copy(desiredLook);
	},
	onLeave() {
		const f = libraryFrom;
		player.pos.copy(f.pos);
		player.facing = f.facing;
		player.region = f.region;
		player.move = 0;
		Object.assign(orbit, { yaw: f.yaw, pitch: f.pitch, dist: f.dist });
		alkebu.group.position.copy(player.pos);
		alkebu.group.rotation.set(0, player.facing, 0);
		setMode(f.mode);
		snapCamera();
	},
});
library.button.addEventListener("click", (e) => {
	e.stopPropagation();
	input.press("KeyV");
});

const pips = $("pips");
// In the order of the journey, so the ones woken fill up from the left; the kingdoms outside the demo after them
const PIP_ORDER = [...ORDER.map((id) => REGIONS.find((r) => r.id === id)), ...REGIONS.filter((r) => !ORDER.includes(r.id))];
pips.innerHTML = PIP_ORDER.map((r) => `<span class="pip" data-id="${r.id}" title="${r.name}"></span>`).join("");
function drawPips() {
	for (const el of pips.children) {
		const r = world.regions.get(el.dataset.id);
		el.className = "pip" + (r.open ? " open" : "") + (done.has(r.def.id) ? " done" : "") + (world.active === r ? " active" : "");
	}
	library.refresh();
}
drawPips();

// ---------- Player and camera ----------

const player = { pos: new THREE.Vector3(), facing: Math.PI, move: 0, region: null };
const orbit = { yaw: 0, pitch: 0.32, dist: 8.5 };
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let mode = "play";

// The car rapide's footprint on the ground, as a circle: 2.7 wide and 6.9 long once scaled to Alkebu
// (its wings fold before it touches down and only open again above the roofs)
const CAR_ROOM = 3.5;

// Where Alkebu can really walk to from the statue: a flood fill over the island from the places
// where she can talk to it, done once per island (and again when a raised painting changes its colliders,
// or when the island opens: asked while it was still asleep, nothing on it was walkable and that empty
// answer stayed, so the landing fell back on the statue itself and she stepped out of the car inside it)
const reachCache = new Map();
function reachOf(region) {
	const key = `${region.colliders.length}/${region.open}`;
	const hit = reachCache.get(region);
	if (hit && hit.key === key) return hit.test;
	const S = 0.5;
	const xs = region.top.map((p) => p.x), zs = region.top.map((p) => p.z);
	const x0 = Math.min(...xs), z0 = Math.min(...zs);
	const nx = Math.ceil((Math.max(...xs) - x0) / S) + 1, nz = Math.ceil((Math.max(...zs) - z0) / S) + 1;
	const ok = new Uint8Array(nx * nz);
	const seen = new Uint8Array(nx * nz);
	const queue = [];
	for (let i = 0; i < nx; i++) {
		for (let j = 0; j < nz; j++) {
			const x = x0 + i * S, z = z0 + j * S;
			if (world.walkable(x, z) !== region) continue;
			ok[i * nz + j] = 1;
			if (Math.hypot(x - region.spot.x, z - region.spot.z) < 4.2) {
				seen[i * nz + j] = 1;
				queue.push(i * nz + j);
			}
		}
	}
	while (queue.length) {
		const c = queue.pop();
		const i = (c / nz) | 0, j = c % nz;
		for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
			const a = i + di, b = j + dj;
			if (a < 0 || b < 0 || a >= nx || b >= nz) continue;
			const k = a * nz + b;
			if (ok[k] && !seen[k]) {
				seen[k] = 1;
				queue.push(k);
			}
		}
	}
	const test = (x, z) => {
		const i = Math.round((x - x0) / S), j = Math.round((z - z0) / S);
		return i >= 0 && j >= 0 && i < nx && j < nz && seen[i * nz + j] === 1;
	};
	reachCache.set(region, { key, test });
	return test;
}

// A clear place for the car beside her: to her side first, then a little ahead or further out, never on
// the statue and never behind her, where the camera stands (it would take off through the picture)
function carSpot(region, x, z, ux, uz) {
	const sx = -uz, sz = ux;
	for (const [a, b] of [[1, 0], [-1, 0], [1, -0.45], [-1, -0.45], [1.4, 0], [-1.4, 0], [1.4, -0.5], [-1.4, -0.5], [1.5, 0.45], [-1.5, 0.45]]) {
		const cx = x + (sx * a + ux * b) * 4.2, cz = z + (sz * a + uz * b) * 4.2;
		if (Math.hypot(cx - region.spot.x, cz - region.spot.z) < 5.5) continue;
		if (world.roomFor(cx, cz, CAR_ROOM) === region) return { x: cx, z: cz };
	}
	return null;
}

// Beside an island too small to land on: a point just off its edge, in the air, away from any other island
function hoverSpot(region, x, z, ux, uz) {
	const sx = -uz, sz = ux;
	for (const d of [4.4, 5.4, 6.4]) {
		for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [0, -1]]) {
			const len = Math.hypot(a, b);
			const cx = x + ((sx * a + ux * b) / len) * d, cz = z + ((sz * a + uz * b) / len) * d;
			if (!world.regionAt(cx, cz) && !world.walkable(cx, cz, 0)) return { x: cx, z: cz, hover: true };
		}
	}
	return null;
}

// Where she lands, facing the statue: of the open spots she can walk from to the statue, and that leave
// room for the car beside her, the one whose view behind her (where the camera will be) is the clearest
function arrival(region) {
	const s = region.spot;
	const back = orbit.dist * Math.cos(0.32);
	const reach = reachOf(region);
	let best = null;
	let fallback = null;
	// The small pieces (the Lebu peninsula) only have room close to their figure
	for (const d of [9, 7, 5, 3.6]) {
		if (best && d < 5) break;
		for (let k = 0; k < 16; k++) {
			const a = (k / 16) * Math.PI * 2;
			const ux = Math.sin(a), uz = Math.cos(a);
			const x = s.x + ux * d, z = s.z + uz * d;
			if (!world.walkable(x, z, d < 5 ? 0.5 : 1) || !reach(x, z)) continue;
			const car = carSpot(region, x, z, ux, uz);
			fallback ||= { x, z, facing: Math.atan2(-ux, -uz), score: -Infinity };
			if (!car) continue;
			const cx = x + ux * back, cz = z + uz * back;
			let room = 4;
			for (const v of [...region.volumes, ...world.landmarks.volumes]) if (v.y1 > 1) room = Math.min(room, Math.hypot(v.x - cx, v.z - cz) - v.r);
			// A raised painting filling the first view is worse than a tree beside the camera
			let clutter = 0;
			for (const v of world.landmarks.volumes) {
				const vx = v.x - cx, vz = v.z - cz;
				const dist = Math.hypot(vx, vz);
				const ahead = (-vx * ux - vz * uz) / (dist || 1);
				if (ahead > 0.6 && dist < 18) clutter += (1 - dist / 18) * 1.5;
			}
			const score = room - clutter + (d === 9 ? 0.2 : 0);
			if (!best || score > best.score + 1e-6) best = { x, z, facing: Math.atan2(-ux, -uz), score, car };
		}
	}
	if (best) return best;
	// A piece too small for the car (the Lebu peninsula): she lands where she can reach the statue,
	// as far from it as the ground allows, and the car hovers beside the island instead of landing on it
	let spot = fallback;
	if (!spot) {
		const xs = region.top.map((p) => p.x), zs = region.top.map((p) => p.z);
		let far = -1;
		for (let x = Math.min(...xs); x <= Math.max(...xs); x += 0.25) {
			for (let z = Math.min(...zs); z <= Math.max(...zs); z += 0.25) {
				if (world.walkable(x, z) !== region || !reach(x, z)) continue;
				const d = Math.min(4, Math.hypot(x - s.x, z - s.z));
				if (d > far + 1e-6) {
					far = d;
					spot = { x, z, facing: Math.atan2(s.x - x, s.z - z) };
				}
			}
		}
	}
	if (!spot) {
		// Nothing walkable found at all: beside the statue's base rather than on it
		const p = world.pushOut(region.spot.x, region.spot.z + 3.2);
		return { x: p.x, z: p.z, facing: Math.atan2(region.spot.x - p.x, region.spot.z - p.z) };
	}
	const ux = -Math.sin(spot.facing), uz = -Math.cos(spot.facing);
	return { ...spot, car: hoverSpot(region, spot.x, spot.z, ux, uz) };
}

// at: a fixed offset from the statue instead of the clearest spot, for a view that must match a picture
function placePlayer(region, turn = 0, at = null) {
	const a = at ? { x: region.spot.x + at[0], z: region.spot.z + at[1], facing: Math.atan2(-at[0], -at[1]) } : arrival(region);
	player.pos.set(a.x, 0, a.z);
	player.facing = a.facing;
	orbit.yaw = a.facing + Math.PI + turn;
	player.region = region;
	alkebu.group.position.copy(player.pos);
	alkebu.group.rotation.set(0, player.facing, 0);
}

const right = new THREE.Vector3();
function playCamera(target, look) {
	right.set(Math.cos(orbit.yaw), 0, -Math.sin(orbit.yaw));
	look.copy(player.pos).add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(right, 0.6);
	const c = Math.cos(orbit.pitch);
	target.set(Math.sin(orbit.yaw) * c, Math.sin(orbit.pitch), Math.cos(orbit.yaw) * c).multiplyScalar(orbit.dist).add(look);
	avoidDecor(target, look, player.region, camHead.copy(player.pos).setY(1.3));
}

// Leaving a talk or a challenge: the play camera starts from where the camera already is (its side,
// its height), then eases in and swings behind her as she walks, so control comes back without a jump
let settle = 0;
const camClear = new THREE.Vector3();
function takeOverCamera() {
	const look = player.pos.clone().setY(1.45);
	const dx = camPos.x - look.x, dz = camPos.z - look.z;
	orbit.yaw = Math.atan2(dx, dz);
	orbit.pitch = THREE.MathUtils.clamp(Math.atan2(camPos.y - look.y, Math.hypot(dx, dz)), 0.12, 0.7);
	clearYaw();
	settle = 1;
}

// After a talk the camera comes back behind her: if something stands right there (the beached pirogue and its flag
// at Yoff), it takes the nearest side where it keeps most of its distance rather than sit on her shoulder
const _yawPos = new THREE.Vector3();
const _yawLook = new THREE.Vector3();
function clearYaw() {
	const yaw0 = orbit.yaw;
	let best = yaw0;
	let bestScore = -Infinity;
	for (let i = 0; i < 16; i++) {
		orbit.yaw = yaw0 + (i / 16) * Math.PI * 2;
		playCamera(_yawPos, _yawLook);
		const turn = Math.abs(Math.atan2(Math.sin(orbit.yaw - yaw0), Math.cos(orbit.yaw - yaw0)));
		const score = Math.min(_yawPos.distanceTo(_yawLook), orbit.dist) - turn * 0.6;
		if (score > bestScore) {
			bestScore = score;
			best = orbit.yaw;
		}
	}
	orbit.yaw = best;
}

// Pull the camera in front of a tree or a hut standing between it and Alkebu
const camRay = new THREE.Raycaster();
camRay.firstHitOnly = true;
const camDir = new THREE.Vector3();
const camHead = new THREE.Vector3();
function pullIn(target, from, r) {
	camDir.copy(target).sub(from);
	const len = camDir.length();
	camDir.divideScalar(len);
	camRay.set(from, camDir);
	camRay.far = len;
	const list = world.landmarks.blockers.length ? [...r.blockers, ...world.landmarks.blockers] : r.blockers;
	// Panels, boards and looms raised later get their tree the first time a ray meets them
	list.forEach(withBounds);
	const hit = camRay.intersectObjects(list, false)[0];
	if (hit) target.copy(from).addScaledVector(camDir, Math.max(1.2, hit.distance - 0.4));
}
// The camera of a challenge or a talk can stand over the edge of the island, where a neighbour's decor
// (a rock, a hut, grey while it sleeps) would fill a corner of the screen: it comes in front of it too
const NEIGHBOUR_MODES = new Set(["music", "strategy", "puzzle", "weave", "dialog"]);
const _box = new Map();
function boxOf(r) {
	if (!_box.has(r)) {
		const xs = r.top.map((p) => p.x);
		const zs = r.top.map((p) => p.z);
		_box.set(r, { x0: Math.min(...xs) - 3, x1: Math.max(...xs) + 3, z0: Math.min(...zs) - 3, z1: Math.max(...zs) + 3 });
	}
	return _box.get(r);
}
// Not only on the line of sight: the bottom and the sides of the picture too, where a rock right under
// the camera fills a corner. A neighbour's piece seen there within NEAR of the camera is put away for as
// long as the scene lasts: moving the camera in instead would crop Alkebu off the bottom of the picture.
const NEAR = 6;
const EDGE = [[-0.85, -0.85], [-0.4, -0.9], [0, -0.9], [0.4, -0.9], [0.85, -0.85], [-0.9, 0], [0.9, 0]];
const _fw = new THREE.Vector3();
const _rt = new THREE.Vector3();
const _up = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _edgeRay = new THREE.Raycaster();
_edgeRay.firstHitOnly = true;
// The pieces of `list` seen near the camera along the edges of the picture it would take from target to look
// Across the whole picture, for a camera that can still choose where to stand
const GRID = [-0.85, -0.45, 0, 0.45, 0.85].flatMap((x) => [-0.85, -0.4, 0.15].map((y) => [x, y]));
function edgeHits(target, look, list, near = NEAR, points = EDGE) {
	_fw.copy(look).sub(target).normalize();
	_rt.crossVectors(_fw, camera.up).normalize();
	_up.crossVectors(_rt, _fw);
	const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
	const th = tv * camera.aspect;
	_edgeRay.far = near;
	const hits = new Set();
	for (const [sx, sy] of points) {
		_dir.copy(_fw).addScaledVector(_rt, sx * th).addScaledVector(_up, sy * tv).normalize();
		_edgeRay.set(target, _dir);
		const h = _edgeRay.intersectObjects(list, false)[0];
		if (h) hits.add(h.object);
	}
	return hits;
}
// Put away while a scene lasts, shown again when it ends
const putAway = new Set();
function bringBack() {
	for (const m of putAway) m.visible = true;
	putAway.clear();
}
// Regions whose box comes near the line from target to look
function regionsNear(target, look, pad) {
	const x0 = Math.min(target.x, look.x) - pad, x1 = Math.max(target.x, look.x) + pad;
	const z0 = Math.min(target.z, look.z) - pad, z1 = Math.max(target.z, look.z) + pad;
	return [...world.regions.values()].filter((r) => {
		const b = boxOf(r);
		return !(b.x1 < x0 || b.x0 > x1 || b.z1 < z0 || b.z0 > z1);
	});
}
// For the car rapide's ground shot: how many points of the picture meet decor (its own island's included)
// close to the camera, 0 for a clear view
function roomyView(target, look) {
	const list = [];
	for (const r of regionsNear(target, look, 6)) {
		r.blockers.forEach(withBounds);
		list.push(...r.blockers);
	}
	if (!list.length) return 0;
	_fw.copy(look).sub(target).normalize();
	_rt.crossVectors(_fw, camera.up).normalize();
	_up.crossVectors(_rt, _fw);
	const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
	const th = tv * camera.aspect;
	_edgeRay.far = 6;
	let n = 0;
	for (const [sx, sy] of GRID) {
		_dir.copy(_fw).addScaledVector(_rt, sx * th).addScaledVector(_up, sy * tv).normalize();
		_edgeRay.set(target, _dir);
		if (_edgeRay.intersectObjects(list, false).length) n++;
	}
	return n;
}
function clearOfNeighbours(target, look) {
	const own = world.regionAt(look.x, look.z);
	const list = [];
	for (const r of regionsNear(target, look, NEAR)) {
		if (r === own) continue;
		pullIn(target, look, r);
		r.blockers.forEach(withBounds);
		list.push(...r.blockers);
	}
	if (!list.length) return;
	for (const m of edgeHits(target, look, list, NEAR, GRID)) {
		if (!m.visible) continue;
		m.visible = false;
		putAway.add(m);
	}
}
// The point the camera aims at sits beside her shoulder, so her head gets its own line of sight
function avoidDecor(target, look, r, head = null) {
	if (!r) return;
	pullIn(target, look, r);
	if (head) pullIn(target, head, r);
	clearOfDecor(target, look, r);
}

// The camera never sits inside a palm crown, a roof or a trunk next to it: it slides in toward Alkebu until clear
const CAM_ROOM = 0.45;
const camStep = new THREE.Vector3();
function inDecor(p, near, lift) {
	for (const v of near) {
		if (p.y - lift < v.y0 - CAM_ROOM || p.y - lift > v.y1 + CAM_ROOM) continue;
		if ((p.x - v.x) ** 2 + (p.z - v.z) ** 2 < (v.r + CAM_ROOM) ** 2) return true;
	}
	return false;
}
function clearOfDecor(target, look, r) {
	const lift = r.group.position.y;
	const len = target.distanceTo(look);
	const near = [...r.volumes, ...world.landmarks.volumes].filter((v) => Math.hypot(v.x - look.x, v.z - look.z) < len + v.r + 1);
	if (!inDecor(target, near, lift)) return;
	// A trunk (a palm, a baobab) is stepped around rather than pulled in front of: out of it to the side
	for (const v of near) {
		if (v.r > 1.2 || target.y - lift < v.y0 - CAM_ROOM || target.y - lift > v.y1 + CAM_ROOM) continue;
		const dx = target.x - v.x, dz = target.z - v.z;
		const d = Math.hypot(dx, dz);
		const room = v.r + CAM_ROOM;
		if (d >= room) continue;
		const ux = d > 1e-3 ? dx / d : 1, uz = d > 1e-3 ? dz / d : 0;
		target.x = v.x + ux * room;
		target.z = v.z + uz * room;
	}
	if (!inDecor(target, near, lift)) return;
	camStep.copy(target).sub(look);
	for (let t = 0.95; t > 0; t -= 0.05) {
		if (len * t < 1.2) break;
		target.copy(look).addScaledVector(camStep, t);
		if (!inDecor(target, near, lift)) return;
	}
}

// Talking: a three-quarter side view with Alkebu and the figure facing each other.
// The side is picked once, the one the camera is already on, so it does not swing across.
const talkMid = new THREE.Vector3();
const talkDir = new THREE.Vector3();
const talkSide = new THREE.Vector3();
function talkCamera(target, look) {
	const r = dialog.region;
	talkMid.copy(player.pos).lerp(r.spot, 0.5);
	talkDir.copy(r.spot).sub(player.pos).setY(0);
	const len = Math.max(0.1, talkDir.length());
	talkDir.divideScalar(len);
	talkSide.set(-talkDir.z, 0, talkDir.x);
	if (!dialog.side) dialog.side = talkSide.dot(camPos.clone().sub(talkMid)) >= 0 ? 1 : -1;
	talkSide.multiplyScalar(dialog.side);
	const dist = Math.max(6.5, len * 1.5);
	look.copy(talkMid).setY(1.7);
	// A little behind Alkebu, so she shows three quarters and the figure almost from the front
	target.copy(talkMid).addScaledVector(talkSide, dist).addScaledVector(talkDir, -dist * 0.35).setY(3);
	avoidDecor(target, look, r);
}

// The map can be zoomed (wheel, pinch, + and − buttons) and moved around (drag) once zoomed in.
// zoom 1 shows the whole relic; the pan can never take the view past its edges.
const mapView = { zoom: 1, pan: new THREE.Vector3() };
const MAP_ZOOM = { min: 1, max: 5 };
const MAP_LOOK = new THREE.Vector3(0, 0, 6);
// How far back the map camera sits (in units of its offset) for the whole relic to fit the screen.
// The width uses the real horizontal field of view, which a phone held upright makes much narrower.
function mapFit() {
	const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
	// A little extra on the sides: the names stick out past the islands at both ends
	const across = ((world.size.w / 2) / tanH) * 1.14;
	const down = world.size.h * 1.05 * 0.95 * 1.185;
	return Math.max(across, down) / 1.185;
}
function clampMap() {
	mapView.zoom = Math.min(MAP_ZOOM.max, Math.max(MAP_ZOOM.min, mapView.zoom));
	const room = 1 - 1 / mapView.zoom;
	const w = (world.size.w / 2) * room;
	const h = (world.size.h / 2) * room;
	mapView.pan.x = Math.min(w, Math.max(-w, mapView.pan.x));
	mapView.pan.z = Math.min(h, Math.max(-h, mapView.pan.z));
}
function zoomMap(factor) {
	mapView.zoom *= factor;
	clampMap();
}
// Opening the map: the whole relic on a computer, the island she stands on a little closer on a phone
function resetMap() {
	mapView.zoom = touch ? 1.5 : 1;
	mapView.pan.set(0, 0, 0);
	if (player.region && touch) mapView.pan.copy(player.region.center).sub(world.center).sub(MAP_LOOK).setY(0);
	clampMap();
}
function mapCamera(target, look) {
	look.copy(world.center).add(MAP_LOOK).add(mapView.pan);
	const fit = mapFit();
	target.copy(look).add(new THREE.Vector3(0, fit * 1.05, fit * 0.55).divideScalar(mapView.zoom));
}

const desiredPos = new THREE.Vector3();
const desiredLook = new THREE.Vector3();
function snapCamera() {
	(mode === "map" ? mapCamera : playCamera)(desiredPos, desiredLook);
	camPos.copy(desiredPos);
	camLook.copy(desiredLook);
}

// ---------- HUD ----------

const HINTS = {
	// The look hint follows the mouse: Alt to get the cursor while it is locked, a click to lock it again
	play: [["ZQSD", "marcher"], ["Maj", "courir"], null, ["M", "carte"], ["V", "bibliothèque"]],
	map: [["Survol", "découvrir"], ["Clic", "voyager"], ["Molette", "zoom"], ["Glisser", "déplacer"], ["M", "revenir"], ["V", "bibliothèque"]],
	library: [["ZQSD", "marcher"], ["E", "lire une œuvre"], ["Clic", "lire"], ["Échap", "sortir"]],
	dialog: [["Entrée", "continuer"]],
	title: [],
	intro: [],
	music: [["D F J K", "frapper"], ["Clic", "frapper aussi"], ["Échap", "quitter"]],
	fly: [],
	// Waiting a turn on Malaw's board is a developers' shortcut, kept on /dev only
	strategy: [["ZQSD", "avancer"], ["Clic", "case voisine"], ...(DEV_SITE ? [["Espace", "attendre"]] : []), ["R", "recommencer"], ["Échap", "quitter"]],
	puzzle: [["ZQSD", "marcher"], ["1 2 3", "répondre"], ["Entrée", "continuer"], ["Échap", "quitter"]],
	skill: [["← →", "changer de voie"], ["↑", "sauter"], ["Échap", "quitter"]],
	weave: [["Clic", "glisser un carré"], ["ZQSD", "pousser vers le vide"], ["Échap", "quitter"]],
};
// Modes where the mouse turns the camera; the others need the cursor
const LOOK = new Set(["play", "dialog", "fly"]);
function drawHints() {
	const list = HINTS[mode];
	if (!list) return;
	const look = input.mouseLocked ? ["Alt", "curseur"] : ["Clic", "regarder"];
	$("hint").innerHTML = list.map((h) => h || look).map(([k, v]) => `<span><kbd>${k}</kbd>${v}</span>`).join("");
}
const soundtrack = createSoundtrack();
function setMode(next) {
	mode = next;
	document.body.dataset.mode = next;
	soundtrack.mode(next);
	if (!touch) input.mouseLook(LOOK.has(next));
	drawHints();
}

let toastTimer = 0;
function toast(text, sub = "") {
	const el = $("toast");
	el.innerHTML = `<b>${text}</b>${sub ? `<small>${sub}</small>` : ""}`;
	el.classList.remove("on");
	void el.offsetWidth;
	el.classList.add("on");
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => el.classList.remove("on"), 2600);
}

const promptEl = $("prompt");
function showPrompt(text) {
	if (text) promptEl.querySelector("span").textContent = text;
	promptEl.classList.toggle("on", !!text);
}

// ---------- Dialogs ----------

const POET_FIGURE = "Le poète du wolofal";
const LINES = {
	saintlouis: [
		["Alkebu", "Une statue... On dirait qu'elle me regarde."],
		["Le griot de la relique", "Elle dort depuis longtemps. C'est Ndaté Yalla Mbodj, la dernière grande reine du Waalo."],
		["Le griot de la relique", "Elle a tenu tête aux troupes venues prendre son royaume. Son histoire s'est endormie avec elle."],
		["Le griot de la relique", "Joue le sabar. Tant que tu gardes le rythme, la musique vit et la pierre se réchauffe."],
		["Alkebu", "Je suis prête."],
	],
	louga: [
		["Alkebu", "Un cavalier de pierre... et son cheval."],
		["Le griot de la relique", "C'est Lat Dior, damel du Cayor, sur Malaw, son cheval. Ils ne se quittaient jamais."],
		["Le griot de la relique", "Lat Dior s'est opposé au chemin de fer qui devait traverser son royaume."],
		["Le griot de la relique", "Aide Malaw à rejoindre son cavalier. Les soldats regardent droit devant eux : passe sur leurs côtés ou derrière eux."],
		["Le griot de la relique", "Et méfie-toi du train. Il faut choisir le bon moment."],
	],
	diourbel: [
		["Alkebu", "Un homme de pierre, une tablette contre lui... et un grand tableau vide derrière."],
		["Le griot de la relique", "C'est un poète du Baol. Ses mots dorment dans la pierre, et ses lettres se sont effacées."],
		["Le griot de la relique", "Marche jusqu'à la tablette de la bonne réponse."],
		["Le griot de la relique", "Chaque bonne réponse lui rend une lettre."],
		// Unnamed until his letters come back: the name is the reward
		...POET_INTRO.map(([, line]) => [POET_FIGURE, line]),
	],
	thies: [
		["Alkebu", "Un homme de pierre avec un livre... et un grand métier à tisser à côté de lui."],
		["Le griot de la relique", "Nous sommes à Thiès, au cœur du Diander. Cet homme, c'est Léopold Sédar Senghor, poète et premier président du Sénégal."],
		["La lissière de Thiès", "Bienvenue à la manufacture, petite. Ici, on tisse des tapisseries d'après les tableaux de nos peintres."],
		["La lissière de Thiès", "Mais regarde : la tapisserie a été découpée en neuf carrés, tout mélangés, et le dernier a disparu."],
		["La lissière de Thiès", "Suis le carton du peintre. Fais glisser les carrés dans la case vide, jusqu'à ce que chacun retrouve sa place."],
		["Alkebu", "Carré après carré. J'y vais."],
	],
	dakar: [
		["Alkebu", "La mer ! Et ce pêcheur de pierre qui regarde le large..."],
		["Le griot de la relique", "C'est un pêcheur lébou. Les Lébous vivent sur cette presqu'île depuis des siècles, de Yoff à Rufisque."],
		["Le griot de la relique", "Sa pirogue est restée au large. Pour la ramener, il faut passer la barre : là où les vagues se brisent avant la plage."],
		["Le griot de la relique", "Change de voie pour éviter les rochers, attrape les poissons, et saute par-dessus les vagues de la barre."],
		["Alkebu", "Je vais la ramener."],
	],
};
const STORY_DAKAR = [
	["Le pêcheur lébou", "Ma pirogue ! Tu as passé la barre comme une vraie fille de Yoff."],
	["Le pêcheur lébou", "Nous, les Lébous, sommes les premiers habitants de cette presqu'île. Nos villages s'appellent Yoff, Ngor, Ouakam, Hann..."],
	["Le pêcheur lébou", "À la fin du dix-huitième siècle, nos anciens se sont libérés du Cayor et ont gouverné eux-mêmes leur pays, avec Dial Diop."],
	["Le pêcheur lébou", "Chaque pirogue est peinte à la main, avec ses couleurs, son nom et ses porte-bonheur. Chacune raconte une famille."],
	["Le pêcheur lébou", "Aujourd'hui encore, la pêche nourrit le Sénégal. Prends soin de la mer, Alkebu : elle nous fait vivre."],
	["Alkebu", "Merci. Je n'oublierai pas la barre de Yoff."],
];
const STORY_THIES = [
	["Léopold Sédar Senghor", "Merci, Alkebu. La tapisserie est entière, et je retrouve mes couleurs."],
	["Léopold Sédar Senghor", "Je suis Léopold Sédar Senghor, né à Joal en 1906. Poète, j'ai chanté la négritude, puis j'ai été le premier président du Sénégal, de 1960 à 1980."],
	["Léopold Sédar Senghor", "Je voulais que nos artistes aient toute leur place. C'est pour cela qu'est née ici, à Thiès, une manufacture de tapisserie."],
	["La lissière de Thiès", "C'était en 1966. Les premiers lissiers étaient de jeunes peintres de Dakar, partis apprendre le métier aux Gobelins, à Paris."],
	["La lissière de Thiès", "On tisse à la main, fil après fil, en suivant le carton d'un artiste. Une seule tapisserie peut demander des mois de travail."],
	["La lissière de Thiès", "La manufacture fête ses soixante ans, et on y apprend toujours le métier. Nos tapisseries voyagent dans le monde entier."],
	["Alkebu", "Fil après fil... Merci. J'entends la mer, maintenant."],
];
const DONE_LINES = {
	saintlouis: [["Ndaté Yalla Mbodj", "Le rythme est en toi maintenant. Le Cayor t'attend."]],
	louga: [["Lat Dior", "Malaw et moi veillons sur le Cayor. Merci, Alkebu."]],
	diourbel: [[POET_WIN[0][0], "Mes lettres brillent de nouveau. Va, et écris ta propre histoire."]],
	thies: [["La lissière de Thiès", "Le métier attend la prochaine tapisserie. Reviens nous voir, petite."]],
	dakar: [["Le pêcheur lébou", "La mer est calme aujourd'hui. Merci encore, Alkebu."]],
};
let poetTried = false;
// Coming back after quitting a challenge: only the griot's instructions again, not the whole story
const tried = new Set();
const RETRY = { saintlouis: [3], louga: [3, 4], thies: [4], dakar: [3] };
function quitChallenge() {
	const id = nextActive();
	if (id) tried.add(id);
	world.setActive(id);
	setMode("play");
	takeOverCamera();
}
const STORY_LOUGA = [
	["Lat Dior", "Malaw ! Mon fidèle compagnon. Merci, petite."],
	["Lat Dior", "Je suis Lat Dior Ngoné Latyr Diop, damel du Cayor. Au dix-neuvième siècle, j'ai défendu mon royaume."],
	["Lat Dior", "Quand le chemin de fer a voulu traverser nos terres sans notre accord, je m'y suis opposé jusqu'au bout."],
	["Lat Dior", "Je suis tombé à Dékheulé, ici, au cœur du Cayor, en 1886. Malaw est resté dans toutes les mémoires."],
	["Lat Dior", "Aujourd'hui, des écoles, des rues et un stade portent mon nom. Choisir son chemin, c'est aussi ça, être libre."],
	["Alkebu", "Je comprends pourquoi la relique m'a amenée ici."],
];
// Her story once the sabar has woken her, and what it says about today
const STORY = [
	["Ndaté Yalla Mbodj", "Merci, petite. Ton sabar m'a rendu ma voix."],
	["Ndaté Yalla Mbodj", "Je suis Ndaté Yalla Mbodj, linguère du Waalo. Au dix-neuvième siècle, j'ai gouverné ce royaume au bord du fleuve."],
	["Ndaté Yalla Mbodj", "Quand les troupes coloniales sont venues prendre nos terres, j'ai refusé de céder. Je n'ai pas baissé la tête."],
	["Ndaté Yalla Mbodj", "Aujourd'hui, à Saint-Louis et partout au Sénégal, des femmes dirigent, créent et décident. Elles portent la même force."],
	["Ndaté Yalla Mbodj", "Garde ce rythme, Alkebu. Il t'ouvrira la route du Cayor."],
	["Alkebu", "Le Cayor... Je crois que la relique m'appelle là-bas."],
];
const linesFor = (r) =>
	done.has(r.def.id) ? DONE_LINES[r.def.id] || [["Le griot de la relique", "Cette histoire est réveillée."]] :
	r.def.id === "diourbel" && poetTried ? [[POET_FIGURE, "Te revoilà, petite. Écoute bien."]] :
	tried.has(r.def.id) && RETRY[r.def.id] ? RETRY[r.def.id].map((i) => LINES[r.def.id][i]) :
	LINES[r.def.id] || [
		["Le griot de la relique", `${r.def.figure}. ${r.def.teaser}`],
		["Le griot de la relique", "Cette histoire s'ouvrira plus tard dans la relique."],
	];

const dialogEl = $("dialog");
let dialog = null;
// Where a statue's face is: a little under the top of the figure (the hat, the turban), above its spot
const faces = new Map();
function faceOf(region) {
	if (!faces.has(region)) {
		const box = new THREE.Box3().setFromObject(region.statue);
		faces.set(region, new THREE.Vector3(region.spot.x, box.max.y - 0.35, region.spot.z));
	}
	return faces.get(region);
}
// Her grandfather's welcome in Wolof, while it plays: talking to a statue cuts it short,
// or the two voices and the two captions would mix
let stopWelcome = null;
function openDialog(region, lines = linesFor(region), onEnd = null, stage = false) {
	stopWelcome?.();
	dialog = { region, lines, i: 0, onEnd, stage, side: 0 };
	// The statue may have risen or changed since the last talk
	faces.delete(region);
	// Alkebu turns to the figure she talks to
	if (!stage) {
		player.facing = Math.atan2(region.spot.x - player.pos.x, region.spot.z - player.pos.z);
		alkebu.group.position.copy(player.pos);
		alkebu.group.rotation.set(0, player.facing, 0);
	}
	showPrompt(null);
	setMode("dialog");
	showLine();
	dialogEl.classList.add("on");
}
// Painted portraits for the speakers, the apprentice has his own in the flight bubble
const FACES = {
	"Alkebu": "assets/portrait-alkebu.webp",
	"Ndaté Yalla Mbodj": "assets/portrait-ndate.webp",
	"Lat Dior": "assets/portrait-latdior.webp",
	"Le griot de la relique": "assets/portrait-griot.webp",
	"Le pêcheur lébou": "assets/portrait-pecheur.webp",
	"La lissière de Thiès": "assets/portrait-lissiere.webp",
};
for (const src of Object.values(FACES)) new Image().src = src;

// A line stays at least this long: mashing a key (or the taps left over from a challenge) cannot skip the story
let lineAt = 0;
function showLine() {
	lineAt = performance.now();
	const [who, text] = dialog.lines[dialog.i];
	speak(text);
	// The next line's clip is fetched while this one plays
	const next = dialog.lines[dialog.i + 1];
	if (next) prefetch(next[1]);
	const face = dialogEl.querySelector(".face");
	const src = FACES[who];
	dialogEl.classList.toggle("has-face", !!src);
	if (src && !face.src.endsWith(src)) {
		face.src = src;
		face.classList.remove("pop");
		void face.offsetWidth;
		face.classList.add("pop");
	}
	dialogEl.querySelector(".speaker").textContent = who;
	dialogEl.querySelector(".line").textContent = text;
	dialogEl.classList.toggle("alkebu", who === "Alkebu");
}
function advance() {
	if (performance.now() - lineAt < 450) return;
	dialog.i++;
	if (dialog.i < dialog.lines.length) return showLine();
	hush();
	dialogEl.classList.remove("on");
	const { region, onEnd } = dialog;
	dialog = null;
	setMode("play");
	takeOverCamera();
	if (onEnd) return onEnd();
	if (region.def.id === "saintlouis" && !done.has("saintlouis")) startSabar(region);
	if (region.def.id === "louga" && !done.has("louga")) startStrategy(region);
	if (region.def.id === "diourbel" && !done.has("diourbel")) startPoet(region);
	if (region.def.id === "thies" && !done.has("thies")) startTapestry(region);
	if (region.def.id === "dakar" && !done.has("dakar")) startPirogue(region);
}

// ---------- The Saint-Louis sabar ----------

const challenge = createSabarChallenge({
	alkebu,
	onWin(stats) {
		orbit.yaw = player.facing + Math.PI;
		orbit.pitch = 0.22;
		openDialog(world.regions.get("saintlouis"), STORY, () => {
			completeActive(world.regions.get("saintlouis"));
			toast("Le Waalo est réveillé", `${stats.perfect} parfaits sur ${stats.total} frappes`);
			// The relic sends the car rapide to take her on to Louga
			setTimeout(() => mode === "play" && travel(world.regions.get("louga")), 2200);
		}, challenge.cameraTarget);
	},
	onQuit: quitChallenge,
});

// ---------- The Louga board ----------

const strategy = createStrategy({
	canWait: DEV_SITE,
	alkebu,
	camera,
	onWin() {
		const louga = world.regions.get("louga");
		// She steps off the edge of the board to stand near Lat Dior for his story
		const near = player.pos.clone().sub(louga.spot).setY(0).normalize().multiplyScalar(3.2).add(louga.spot);
		if (world.walkable(near.x, near.z)) player.pos.copy(near);
		openDialog(louga, STORY_LOUGA, () => {
			completeActive(louga);
			toast("Le Cayor est réveillé", "Le Baol s'ouvre");
			// The car rapide comes back for the road to Diourbel
			setTimeout(() => mode === "play" && travel(world.regions.get("diourbel")), 2200);
		});
	},
	onQuit: quitChallenge,
});

// ---------- The Diourbel riddles ----------

// The way the challenge is laid out: from the statue towards the clearest landing spot
const poetDir = new THREE.Vector3();
const poet = createPoetChallenge({
	alkebu,
	camera,
	onWin(stats) {
		const r = world.regions.get("diourbel");
		// She walks up to the poet for his story
		const near = r.spot.clone().addScaledVector(poetDir, 3.4);
		if (world.walkable(near.x, near.z)) player.pos.copy(near);
		openDialog(r, POET_WIN, () => {
			completeActive(r);
			toast("Le Baol est réveillé", stats.wrong ? `Trois lettres, ${stats.wrong} erreur${stats.wrong > 1 ? "s" : ""}` : "Sans une seule erreur");
			// The car rapide takes her on to Thiès
			setTimeout(() => mode === "play" && travel(world.regions.get("thies")), 2200);
		});
	},
	onLose() {
		const r = world.regions.get("diourbel");
		poetTried = true;
		openDialog(r, POET_LOSE.map(([, line]) => [POET_FIGURE, line]), () => world.setActive(nextActive()));
	},
	onQuit() {
		poetTried = true;
		world.setActive(nextActive());
		setMode("play");
		takeOverCamera();
	},
});

function startPoet(region) {
	showPrompt(null);
	const a = arrival(region);
	// The island keeps a long open run for this scene and its camera: it faces that way
	if (region.sceneDir) poetDir.copy(region.sceneDir);
	else poetDir.set(a.x - region.spot.x, 0, a.z - region.spot.z).normalize();
	setMode("puzzle");
	world.setActive(null);
	poet.start(region, player, poetDir);
	// The painting stands well behind the poet's board
	backdrops.raise(region.def.id, player.pos, 10.5);
}

// ---------- The Thiès tapestry ----------

const tapestry = createTapestryChallenge({
	alkebu,
	camera,
	pointer: input.pointer,
	showSolution: DEV_SITE,
	onTempo: (rate) => soundtrack.tempo("weave", rate),
	onWin(stats) {
		const r = world.regions.get("thies");
		openDialog(r, STORY_THIES, () => {
			completeActive(r);
			toast("Le Diander est réveillé", stats.moves <= stats.best ? `${stats.moves} coups, sans un faux pas` : `${stats.moves} coups (le moins possible : ${stats.best})`);
			// The car rapide takes her on to the sea
			setTimeout(() => mode === "play" && travel(world.regions.get("dakar")), 2200);
		});
	},
	onQuit: quitChallenge,
});

function startTapestry(region) {
	showPrompt(null);
	const a = arrival(region);
	const toward = new THREE.Vector3(a.x - region.spot.x, 0, a.z - region.spot.z);
	// The island keeps an open run for the loom and its camera: the scene faces that way
	if (region.sceneDir) toward.copy(region.sceneDir);
	// No free landing spot (a locked island in a debug run): face where she comes from
	if (toward.lengthSq() < 0.01) toward.set(player.pos.x - region.spot.x, 0, player.pos.z - region.spot.z);
	if (toward.lengthSq() < 0.01) toward.set(0, 0, 1);
	toward.normalize();
	setMode("weave");
	world.setActive(null);
	tapestry.start(region, player, toward);
	backdrops.raise(region.def.id, player.pos, 9.5);
}

// ---------- The Dakar surf bar ----------

const pirogue = createPirogueChallenge({
	alkebu,
	camera,
	clouds: world.clouds,
	onWin(stats) {
		const r = world.regions.get("dakar");
		openDialog(r, STORY_DAKAR, () => {
			completeActive(r);
			toast("Le pays lébou est réveillé", `${stats.fish} poisson${stats.fish > 1 ? "s" : ""} sur ${stats.total}, ${stats.hits ? `${stats.hits} choc${stats.hits > 1 ? "s" : ""}` : "sans un choc"}`);
			setTimeout(() => mode === "play" && toast("Fin de la démo", `Les ${ORDER.length} œuvres t'attendent à la bibliothèque`), 3000);
			// The finale: the wall of paintings won opens by itself, every frame lit
			setTimeout(() => mode === "play" && library.enter(), 6200);
		});
	},
	onQuit: quitChallenge,
});

function startPirogue(region) {
	showPrompt(null);
	setMode("skill");
	world.setActive(null);
	backdrops.raise(region.def.id, { x: region.spot.x - 10, z: region.spot.z }, 7);
	pirogue.start(region, player);
}

function startStrategy(region) {
	showPrompt(null);
	setMode("strategy");
	world.setActive(null);
	strategy.start(region, player);
	// Far enough to stand behind the biggest board
	backdrops.raise(region.def.id, player.pos, 11);
}

function startSabar(region) {
	showPrompt(null);
	setMode("music");
	// The light column would wash out the statue's colours
	world.setActive(null);
	challenge.start(region, player);
	backdrops.raise(region.def.id, challenge.viewPoint());
	alkebu.group.position.copy(player.pos);
	alkebu.group.rotation.set(0, player.facing, 0);
}

// A challenge won (or, on /dev, P): the kingdom wakes, the next one opens, the game is saved
function completeActive(r = world.active) {
	if (!r) return;
	const fresh = !done.has(r.def.id);
	done.add(r.def.id);
	if (fresh) library.unlock(r.def.id);
	persist();
	const next = ORDER[ORDER.indexOf(r.def.id) + 1];
	if (next) world.setOpen(next);
	world.setActive(nextActive());
	drawPips();
	toast(`${cap(r.def.the)} est réveillé`, next ? `${cap(world.regions.get(next).def.the)} s'ouvre` : "");
}

// Developer jump: the regions before it count as woken, it and the ones after start over
function jumpTo(region) {
	const i = ORDER.indexOf(region.def.id);
	ORDER.forEach((id, k) => {
		if (k < i) done.add(id);
		else done.delete(id);
		if (k <= i) world.setOpen(id, true);
	});
	world.setActive(nextActive());
	drawPips();
	travel(region);
	if (region === player.region) toast(region.def.name, "Le défi t'attend");
}

// ---------- The saved game ----------

const saveCode = $("save-code");
function persist() {
	const state = { done: ORDER.filter((id) => done.has(id)), seen: library.seen, best: saved.best };
	writeSave(state);
	drawSaveCode(state);
}
function drawSaveCode(state = { done: [...done], seen: library.seen }) {
	saveCode.hidden = !state.done.length;
	saveCode.querySelector("b").textContent = progressCode(state);
}
// The statues' last stages and the painted flats, as a challenge leaves them, at once
const RAISE = { saintlouis: 9, louga: 11, diourbel: 10.5, thies: 9.5, dakar: 7 };
function wakeInstantly(id) {
	const r = world.regions.get(id);
	done.add(id);
	world.setOpen(id, true);
	for (const m of r.statue.userData.stages.flat()) setPaint(m, 1);
	for (const e of r.statue.userData.eyes || []) e.scale.y = 1;
	const from = id === "dakar" ? { x: r.spot.x - 10, z: r.spot.z } : arrival(r);
	backdrops.raise(id, from, RAISE[id] ?? 9, true);
	const next = ORDER[ORDER.indexOf(id) + 1];
	if (next) world.setOpen(next, true);
}
function restoreSave() {
	for (const id of ORDER) if (saved.done.includes(id)) wakeInstantly(id);
	world.setActive(nextActive());
	drawPips();
	drawSaveCode();
}
const resuming = () => saved.done.some((id) => ORDER.includes(id));

// ---------- Map overview ----------

const card = $("card");
const raycaster = new THREE.Raycaster();
let hovered = null;

function setHover(region) {
	if (hovered === region) return;
	if (hovered) hovered.liftTarget = 0;
	hovered = region;
	if (!region) return card.classList.remove("on");
	region.liftTarget = 0.9;
	const d = region.def;
	const c = CHALLENGES[d.challenge];
	const status = DEV && ORDER.includes(d.id) && world.active !== region ? ["open", "Dev : clic pour faire ce défi"] : done.has(d.id) ? ["done", "Réveillé"] : world.active === region ? ["active", "Le défi t'attend"] : region.open ? ["open", "Ouvert"] : ["locked", "Endormi"];
	card.innerHTML = `
		<div class="kind"><i>${c.icon}</i>${c.label}</div>
		<h3>${d.name}</h3>
		<div class="figure">${d.figure}</div>
		<p>${d.teaser}</p>
		<div class="status ${status[0]}">${status[1]}</div>`;
	card.classList.add("on");
}

function pick(x, y) {
	raycaster.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), camera);
	const hit = raycaster.intersectObjects(world.pickables, false)[0];
	return hit ? world.regions.get(hit.object.userData.id) : null;
}

function toggleMap() {
	if (mode === "map") {
		setHover(null);
		setMode("play");
	} else {
		showPrompt(null);
		resetMap();
		setMode("map");
	}
}
for (const b of document.querySelectorAll("[data-zoom]")) b.addEventListener("click", () => zoomMap(Number(b.dataset.zoom)));

// Nothing raised on the islands between two points: the car rapide's camera keeps it in view with this
const _clearRay = new THREE.Raycaster();
_clearRay.firstHitOnly = true;
const _clearDir = new THREE.Vector3();
function clearBetween(from, to) {
	const r = world.regionAt(to.x, to.z) || world.regionAt(from.x, from.z);
	if (!r) return true;
	_clearDir.copy(from).sub(to);
	const len = _clearDir.length();
	if (len < 1e-3) return true;
	_clearRay.set(to, _clearDir.divideScalar(len));
	_clearRay.far = len;
	const list = world.landmarks.blockers.length ? [...r.blockers, ...world.landmarks.blockers] : r.blockers;
	list.forEach(withBounds);
	return !_clearRay.intersectObjects(list, false).length;
}
const flight = createFlight({ scene, world, alkebu, camera, clear: clearBetween, roomy: roomyView });

function travel(region) {
	setHover(null);
	if (region === player.region) {
		setMode("play");
		return toast(region.def.name, "Tu y es déjà");
	}
	showPrompt(null);
	setMode("fly");
	const a = arrival(region);
	flight.start(player.pos, region, a, () => {
		player.pos.set(a.x, 0, a.z);
		player.facing = a.facing;
		orbit.yaw = a.facing + Math.PI;
		orbit.pitch = 0.32;
		player.region = region;
		setMode("play");
		// From beside the car to behind her, gently
		settle = 1;
		toast(region.def.name, region.def.figure);
	});
}

// ---------- Frame ----------

const move = new THREE.Vector3();
function updatePlay(dt, inp) {
	orbit.yaw -= inp.dragX * 0.006;
	orbit.pitch = Math.min(1.1, Math.max(0.06, orbit.pitch + inp.dragY * 0.004));
	orbit.dist = Math.min(16, Math.max(3.5, orbit.dist + inp.wheel * 0.01));
	if (inp.dragX || inp.dragY) lookedAt = performance.now();
	walk(dt, orbit.yaw);
	// Standing inside something solid (set down there by a scene): she steps out of it on her own
	if (player.region && !world.walkable(player.pos.x, player.pos.z) && world.regionAt(player.pos.x, player.pos.z) === player.region) {
		const p = world.pushOut(player.pos.x, player.pos.z);
		const k = Math.min(1, dt * 6);
		player.pos.x += (p.x - player.pos.x) * k;
		player.pos.z += (p.z - player.pos.z) * k;
		alkebu.group.position.copy(player.pos);
	}
	followCamera(dt);

	const here = world.regionAt(player.pos.x, player.pos.z);
	if (here && here !== player.region) {
		player.region = here;
		toast(here.def.name, here.def.figure);
	}

	const a = world.active;
	const near = a && a.spot.distanceTo(player.pos) < 4.2;
	showPrompt(near ? (a.def.id === "saintlouis" ? "Réveiller la statue" : "Écouter le griot") : null);
	if (near && (inp.pressed.has("KeyE") || inp.pressed.has("Enter"))) openDialog(a);
	drawGoal(a, near);
}

// The next thing to do, always in view: reach the statue in the light, or fly to the kingdom that waits
const goalEl = $("goal");
let goalKey = "";
function drawGoal(a, near) {
	let key, html;
	if (!a) {
		key = "end";
		html = done.size ? (touch ? "Touche Bibliothèque pour relire tes œuvres" : "Relis tes œuvres à la bibliothèque <small>(V)</small>") : "";
	} else if (near) {
		key = "near";
		html = "";
	} else if (player.region === a) {
		// Rounded to 5 m so the text does not flicker every frame
		const m = Math.max(5, Math.round(a.spot.distanceTo(player.pos) / 5) * 5);
		key = `here:${a.def.id}:${m}`;
		html = `Rejoins ${a.def.figure} dans la lumière <small>${m} m</small>`;
	} else {
		key = `away:${a.def.id}`;
		html = touch ? `Touche Carte et vole vers ${a.def.the}` : `Ouvre la carte <small>(M)</small> et vole vers ${a.def.the}`;
	}
	if (key === goalKey) return;
	// A new objective (not just a new distance) gets a short pulse
	const fresh = key.split(":")[0] + key.split(":")[1] !== goalKey.split(":")[0] + goalKey.split(":")[1];
	goalKey = key;
	goalEl.innerHTML = html;
	if (fresh && html) {
		goalEl.classList.remove("fresh");
		void goalEl.offsetWidth;
		goalEl.classList.add("fresh");
	}
}

// While she walks, the camera swings back behind her on its own. Turning it by hand (mouse, finger)
// wins: the follow waits a moment after the last look before it takes over again.
let lookedAt = -Infinity;
function followCamera(dt) {
	if (player.move < 0.05 || performance.now() - lookedAt < 1500) return;
	let diff = player.facing + Math.PI - orbit.yaw;
	diff = Math.atan2(Math.sin(diff), Math.cos(diff));
	// Walking towards the camera: let her come rather than spin around her
	if (Math.abs(diff) > 2.3) return;
	// Quick to settle when she heads away from the camera, slow when she walks sideways (or she circles)
	const k = Math.min(1, dt * (0.25 + 1.2 * Math.max(0, Math.cos(diff))) * Math.min(1, player.move));
	orbit.yaw += diff * k;
	orbit.pitch += (0.32 - orbit.pitch) * k * 0.5;
}

// Walking relative to the camera: yaw is the way the camera looks. `can` says where she may stand:
// the islands by default, the library's floor in there
const onIslands = (x, z) => world.walkable(x, z);
function walk(dt, yaw, can = onIslands) {
	const { x, y, run, amount } = input.axis();
	move.set(0, 0, 0);
	if (x || y) {
		const fx = -Math.sin(yaw);
		const fz = -Math.cos(yaw);
		move.set(fx * y + Math.cos(yaw) * x, 0, fz * y - Math.sin(yaw) * x).normalize();
	}
	// The stick sets the pace: a light push walks slowly, and the steps slow down with it
	const speed = run ? 10 : 5.5 * amount;
	const want = move.lengthSq() ? (run ? 1.6 : amount) : 0;
	player.move += (want - player.move) * Math.min(1, dt * 10);
	if (move.lengthSq()) {
		const nx = player.pos.x + move.x * speed * dt;
		const nz = player.pos.z + move.z * speed * dt;
		// Slide along the edge rather than stopping dead
		if (can(nx, nz)) player.pos.set(nx, 0, nz);
		else if (can(nx, player.pos.z)) player.pos.x = nx;
		else if (can(player.pos.x, nz)) player.pos.z = nz;
		// Placed by a scene inside something solid (a base, a trunk), she is eased out of it instead of stuck
		else if (can === onIslands && !world.walkable(player.pos.x, player.pos.z)) {
			const p = world.pushOut(nx, nz);
			player.pos.set(p.x, 0, p.z);
		}
		const target = Math.atan2(move.x, move.z);
		let diff = target - player.facing;
		diff = Math.atan2(Math.sin(diff), Math.cos(diff));
		player.facing += diff * Math.min(1, dt * 12);
	}
	alkebu.group.position.copy(player.pos);
	alkebu.group.rotation.set(0, player.facing, 0);
}

function updateMap(inp) {
	if (inp.wheel) zoomMap(Math.exp(-inp.wheel * 0.0015));
	if (inp.pinch !== 1) zoomMap(inp.pinch);
	if (inp.dragX || inp.dragY) {
		// The map follows the finger: one screen pixel is this many world units at the current zoom
		const fit = mapFit() / mapView.zoom;
		const per = (2 * Math.hypot(fit * 1.05, fit * 0.55) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / innerHeight;
		mapView.pan.x -= inp.dragX * per;
		mapView.pan.z -= inp.dragY * per * 1.13;
		clampMap();
	}
	const p = input.pointer;
	const region = p.inside && !input.dragging ? pick(p.x, p.y) : null;
	setHover(region);
	if (region) {
		const w = card.offsetWidth;
		const h = card.offsetHeight;
		const left = p.x + 22 + w > innerWidth - 12 ? p.x - 22 - w : p.x + 22;
		card.style.transform = `translate(${Math.max(12, left)}px, ${Math.min(innerHeight - h - 12, Math.max(12, p.y - h / 2))}px)`;
	}
	if (inp.click) {
		const target = pick(inp.click.x, inp.click.y);
		if (target && DEV && ORDER.includes(target.def.id) && world.active !== target) jumpTo(target);
		else if (target && target.open) travel(target);
		else if (target) toast(target.def.name, "Ce royaume dort encore");
	}
}

let viewShift = 0;
// The names fade out for a moment after leaving the map
let labelsUntil = 0;
// The last frame drawn while a full-screen card hides the game
let lastCovered = -1;
const covered = () => mode === "title" && $("loading").classList.contains("off");
let last = performance.now();
let time = 0;
function frame(now) {
	const dt = Math.min(0.05, (now - last) / 1000);
	last = now;
	time += dt;
	windTime.value = time;
	const inp = input.frame();

	if (inp.pressed.has("KeyM") && (mode === "play" || mode === "map")) toggleMap();
	if (inp.pressed.has("KeyV") && (mode === "play" || mode === "map" || mode === "library")) library.toggle();
	if (DEV_SITE && inp.pressed.has("KeyP")) completeActive();
	if (DEV_SITE && inp.pressed.has("KeyN")) skipChallenge();

	if (mode === "play") {
		updatePlay(dt, inp);
		soundtrack.region(player.region?.def.id);
	}
	else if (mode === "map") updateMap(inp);
	else if (mode === "library") {
		if (!library.reading && !library.busy) walk(dt, 0, library.walkable);
		else player.move += (0 - player.move) * Math.min(1, dt * 10);
		library.update(dt, inp, player.pos);
	}
	else if (mode === "music") challenge.update(dt, inp);
	else if (mode === "strategy") strategy.update(dt, inp);
	else if (mode === "skill") pirogue.update(dt, inp);
	else if (mode === "weave") tapestry.update(dt, inp);
	else if (mode === "puzzle") {
		walk(dt, poet.yaw);
		poet.constrain(player.pos);
		alkebu.group.position.copy(player.pos);
		poet.update(dt, inp);
	}
	else if (mode === "title") {
		if (inp.pressed.has("Enter") || inp.pressed.has("Space") || inp.click) resuming() ? resumeGame() : playIntro();
	}
	else if (mode === "intro") {
		if (inp.pressed.has("Escape") || inp.pressed.has("Enter") || inp.pressed.has("Space")) endIntro();
	}
	else if (mode === "dialog") {
		player.move += (0 - player.move) * Math.min(1, dt * 10);
		if (inp.pressed.has("Enter") || inp.pressed.has("Space") || inp.pressed.has("KeyE") || inp.click) advance();
	}
	// The title card and the film cover the whole screen: the relic behind them only needs a frame now and then,
	// so the film gets the whole machine (it stuttered while the game drew and cast its camera rays behind it)
	// Under the film, no scene and no camera rays: every shader is already warm from the title card.
	// The canvas is still cleared each frame: a page that stops drawing altogether made the browser
	// deliver the film's frames in bursts (half-second stalls and dropped frames)
	if (mode === "intro" && introCovered) {
		renderer.clear();
		return requestAnimationFrame(frame);
	}
	if (covered()) {
		if (time - lastCovered < 1) return requestAnimationFrame(frame);
		lastCovered = time;
	}
	if (mode !== "play" && mode !== "puzzle" && mode !== "library") player.move *= 0.85;
	// Walking to the car's door and away from it: her steps follow the trip
	if (mode === "fly" && flight.stride) player.move = flight.stride;
	flight.update(dt);
	backdrops.update(dt);
	world.showRoute(mode === "map" ? player.pos : null, world.active && world.active !== player.region ? world.active.spot : null);
	// In a conversation she looks the hero in the face instead of glancing around
	alkebu.lookAt(mode === "dialog" && dialog && !dialog.stage ? faceOf(dialog.region) : null);
	alkebu.update(dt, player.move);

	if (mode === "fly") {
		flight.cameraTarget(desiredPos, desiredLook);
		avoidDecor(desiredPos, desiredLook, world.regionAt(desiredLook.x, desiredLook.z));
	}
	else if (mode === "music") challenge.cameraTarget(desiredPos, desiredLook);
	else if (mode === "strategy") strategy.cameraTarget(desiredPos, desiredLook);
	else if (mode === "puzzle") poet.cameraTarget(desiredPos, desiredLook);
	else if (mode === "skill") pirogue.cameraTarget(desiredPos, desiredLook);
	else if (mode === "weave") tapestry.cameraTarget(desiredPos, desiredLook);
	else if (mode === "library") library.cameraTarget(desiredPos, desiredLook, player.pos);
	else if (dialog?.stage) dialog.stage(desiredPos, desiredLook);
	else if (mode === "dialog" && dialog) talkCamera(desiredPos, desiredLook);
	else (mode === "map" ? mapCamera : playCamera)(desiredPos, desiredLook);
	// The place the camera heads for must itself be clear of the trunks and crowns. Below, the camera
	// is pushed out of them on its way: aiming inside one made it creep in, get pushed out and creep in
	// again, a judder every few frames (the stage of a challenge's story, set inside a palm at Saint-Louis)
	if ((mode === "music" || mode === "dialog") && player.region) clearOfDecor(desiredPos, desiredLook, player.region);
	if (NEIGHBOUR_MODES.has(mode)) clearOfNeighbours(desiredPos, desiredLook);
	else if (putAway.size) bringBack();
	// Back in her hands after a talk, the camera eases behind her instead of snapping there
	settle = Math.max(0, settle - dt * 0.8);
	const playRate = 9 - 6.5 * settle;
	const k = 1 - Math.exp(-dt * (mode === "map" ? 2.6 : mode === "skill" ? (pirogue.ashore ? 3 : 14) : mode === "music" || mode === "strategy" || mode === "puzzle" || mode === "weave" || mode === "dialog" ? 3 : mode === "fly" ? 5 : playRate));
	// During the challenges the picture slides away from the panel: right of it on a wide screen,
	// above it on a phone held upright, where the panel sits at the bottom
	const upright = innerWidth < innerHeight;
	const shift = mode === "music" ? (upright ? 0.27 : 0.2) : mode === "strategy" ? (upright ? 0.2 : 0.13) : mode === "puzzle" ? (upright ? 0.31 : 0.13) : mode === "skill" ? (upright ? -0.1 : -0.09) : mode === "weave" ? (upright ? -0.12 : -0.1) : 0;
	viewShift += (shift - viewShift) * Math.min(1, dt * 3);
	if (Math.abs(viewShift) > 0.002) camera.setViewOffset(innerWidth, innerHeight, upright ? 0 : -innerWidth * viewShift, upright ? innerHeight * viewShift : 0, innerWidth, innerHeight);
	else if (camera.view?.enabled) camera.clearViewOffset();
	camPos.lerp(desiredPos, k);
	camLook.lerp(desiredLook, k);
	// On its way to a clear place the camera could still brush through a trunk: the place it is really at stays clear too
	// It is eased out rather than thrown out, a trunk brushed in passing would otherwise make it jump
	if ((mode === "play" || mode === "dialog" || mode === "music") && player.region) {
		camClear.copy(camPos);
		clearOfDecor(camClear, camLook, player.region);
		camPos.lerp(camClear, 1 - Math.exp(-dt * 14));
	}
	camera.position.copy(camPos);
	camera.lookAt(camLook);

	// The sun follows what the camera looks at, so the shadows stay sharp around it
	sun.target.position.copy(mode === "map" ? world.center : mode === "fly" ? flight.focus : player.pos);
	sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 60);

	world.update(dt, time, camera);
	effect.render(scene, camera);
	// Labels only show on the map (the island names) and in the poet's challenge (the answers on his tablets):
	// placing them every frame elsewhere is wasted work
	if (mode === "map" || mode === "puzzle") labelsUntil = time + 0.8;
	if (time < labelsUntil) labels.render(scene, camera);
	requestAnimationFrame(frame);
}

addEventListener("resize", () => {
	fitCamera();
	renderer.setSize(innerWidth, innerHeight);
	labels.setSize(innerWidth, innerHeight);
});

// On /dev, a button wins the running challenge, so testers reach the next step quickly
function skipChallenge() {
	if (mode === "music") challenge.skip();
	else if (mode === "strategy") strategy.skip();
	else if (mode === "puzzle") poet.skip();
	else if (mode === "skill") pirogue.skip();
	else if (mode === "weave") tapestry.skip();
}
$("dev-skip").addEventListener("click", skipChallenge);

// The title card shows the key art; debug runs skip it unless #title is set
const showTitle = !flags.has("debug") || flags.has("title");
function startGame() {
	// The first key press is also what lets the browser play sound
	getEngine();
	$("title-screen").classList.remove("on");
	setMode("play");
	setTimeout(() => toast("Waalo", "Ndaté Yalla Mbodj"), 700);
}

// A saved game: no film, she is back where her journey stopped
function resumeGame() {
	getEngine();
	$("title-screen").classList.remove("on");
	const r = player.region;
	setMode("play");
	snapCamera();
	setTimeout(() => toast(cap(r.def.the), done.size >= ORDER.length ? "Toute la démo est réveillée" : "Ta partie reprend ici"), 500);
}

// The title card's saved-game choices: start over, or bring a game from another device by its code
{
	const box = $("resume");
	const n = saved.done.filter((id) => ORDER.includes(id)).length;
	if (resuming()) {
		box.hidden = false;
		box.querySelector(".resume-count").textContent = `${n} royaume${n > 1 ? "s" : ""} réveillé${n > 1 ? "s" : ""} sur ${ORDER.length}`;
		$("title-screen").querySelector(".start").innerHTML = touch ? "Touche l'écran pour reprendre ta partie" : "<kbd>Entrée</kbd> pour reprendre ta partie";
	}
	box.addEventListener("click", (e) => e.stopPropagation());
	box.querySelector(".resume-new").addEventListener("click", () => {
		if (!confirm("Recommencer depuis le début ? Les royaumes réveillés et les pages lues seront oubliés sur cet appareil.")) return;
		clearSave();
		location.reload();
	});
	const form = box.querySelector("form");
	box.querySelector(".resume-code").addEventListener("click", () => {
		form.hidden = !form.hidden;
		if (!form.hidden) form.querySelector("input").focus();
	});
	form.addEventListener("submit", (e) => {
		e.preventDefault();
		const state = readCode(form.querySelector("input").value);
		const msg = form.querySelector(".resume-msg");
		if (!state) {
			msg.textContent = "Ce code ne marche pas : vérifie les lettres.";
			return;
		}
		writeSave(state);
		location.reload();
	});
	// Keys typed in the code field are not the game's
	form.querySelector("input").addEventListener("keydown", (e) => e.stopPropagation());
}

// ---------- Intro film ----------
// Played from the title card, on music alone. Its last frame is the game's opening view, so the film melts into play.
const introEl = $("intro");
const introVideo = $("intro-video");
let introOver = false;
let introCovered = false;
// The film loads while the title card shows, so it starts at once and plays through without waiting on the network
if (showTitle) introVideo.src = "assets/intro.mp4";
function playIntro() {
	getEngine();
	setMode("intro");
	// The film fades in over the title card, which only goes once the film covers the screen:
	// fading both at once would let the game (and Alkebu) show through for a moment
	introEl.classList.add("on");
	setTimeout(() => {
		$("title-screen").classList.remove("on");
		if (!introOver) introCovered = true;
	}, 1000);
	if (!introVideo.src) introVideo.src = "assets/intro.mp4";
	introVideo.play().catch(() => {
		// A browser that refuses sound outside a tap still plays the film silently
		introVideo.muted = true;
		introVideo.play().catch(endIntro);
	});
}
function endIntro() {
	if (introOver) return;
	introOver = true;
	introCovered = false;
	$("title-screen").classList.remove("on");
	introEl.classList.remove("on");
	// The film's last frame is her idle loop's first one: start it there so she does not jump as the film fades
	alkebu.idleAt(0);
	startGame();
	// She has just landed: a short silence to take in the world, then her grandfather welcomes her in Wolof
	setTimeout(welcome, 900);
	setTimeout(() => {
		introVideo.pause();
		introVideo.removeAttribute("src");
		introVideo.load();
	}, 1000);
}
function welcome() {
	const line = new Audio("assets/welcome-wolof.mp3");
	const bus = getEngine().bus.gain;
	const t = getEngine().ctx.currentTime;
	// The game's own sounds step back while he speaks
	bus.setTargetAtTime(0.35, t, 0.25);
	const greeting = $("greeting");
	greeting.classList.add("on");
	let over = false;
	const done = () => {
		if (over) return;
		over = true;
		stopWelcome = null;
		greeting.classList.remove("on");
		bus.setTargetAtTime(0.85, getEngine().ctx.currentTime, 0.6);
	};
	stopWelcome = () => {
		line.pause();
		// Gone at once, not in a fade behind the first line of the talk
		greeting.style.transition = "none";
		done();
		void greeting.offsetWidth;
		greeting.style.transition = "";
	};
	line.addEventListener("ended", () => setTimeout(done, 1200));
	line.play().catch(() => setTimeout(done, 4500));
}
introVideo.addEventListener("ended", endIntro);
introVideo.addEventListener("error", endIntro);
$("intro-skip").addEventListener("click", endIntro);

// The opening view is the last frame of the intro film: the spot and the camera turn it was drawn from
restoreSave();
if (resuming()) placePlayer(world.active || world.regions.get(ORDER.filter((id) => done.has(id)).at(-1)));
else placePlayer(world.regions.get(ORDER[0]), -0.3, [9, 0]);
setMode(showTitle ? "title" : flags.has("map") ? "map" : "play");
if (showTitle) {
	// At once, under the loading screen: a fade here would cross the loading screen's own fade
	// when her model is already in the cache, and the game would show between the two
	const title = $("title-screen");
	title.style.transition = "none";
	title.classList.add("on");
	void title.offsetWidth;
	title.style.transition = "";
}
startSharing($("title-screen"));
snapCamera();
if (mode === "map") camPos.y += 40;
requestAnimationFrame((now) => {
	last = now;
	frame(now);
	// The loading screen waits for her model, so she never shows up as the stand-in first.
	// On a very slow network the stand-in takes her place after a while, until the model arrives.
	const slow = new Promise((resolve) => setTimeout(resolve, 30000));
	Promise.race([alkebu.ready, slow]).then(() => {
		alkebu.showStandIn();
		$("loading").classList.add("off");
		if (mode === "play" && !resuming()) setTimeout(() => toast("Waalo", "Ndaté Yalla Mbodj"), 600);
	});
});

// Handy from the console while building
window.alkebu = { soundtrack, library, openDialog: (id) => openDialog(world.regions.get(id)), faceOf: (id) => faceOf(world.regions.get(id)), renderer, scene, world, player, arrival: (id) => arrival(world.regions.get(id)), orbit, camera, model: alkebu, startSabar: (id) => startSabar(world.regions.get(id)), startPoet: () => startPoet(world.regions.get("diourbel")), completeActive, challenge, strategy, poet, pirogue, startPirogue: () => startPirogue(world.regions.get("dakar")), tapestry, startTapestry: () => startTapestry(world.regions.get("thies")), backdrops, travel: (id) => travel(world.regions.get(id)), setMode };
