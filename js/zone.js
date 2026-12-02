// The test zone of the roadmap's phase 0 (zone.html): one large closed mission area, the Waalo asleep.
// It answers one question before the game grows: does a much bigger area, full of real trees, grey and
// silent until the relic is freed, still run in a phone's browser? The read-out top right says how it fares.
//
// What keeps it light:
// - every kind of tree, bush, grass tuft, hut, person and bird is ONE instanced mesh: a forest is a few draw calls
// - grey or alive is not two versions of the decor: one shader effect, a wave of colour spreading from the relic.
//   While grey, the tree crowns shrink to bare clumps in the vertex shader, so nothing is rebuilt on the CPU
// - the grey wall of the Oubli closes the zone and the fog closes the view: nothing far is drawn
// - ?q=low|mid|high sets the density, the shadows and the pixel ratio
import * as THREE from "three";
import { OutlineEffect } from "three/addons/effects/OutlineEffect.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { createAlkebu } from "./alkebu.js";
import { createInput } from "./input.js";
import { toon, noOutline, rng } from "./toon.js";
import { getEngine, wind as windBed, chirp, chime, sting } from "./audio.js";
import { createSoundtrack } from "./score.js";

const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1;
document.body.classList.toggle("touchscreen", touch);
const params = new URLSearchParams(location.search);

// ---------- Quality ----------

const QUALITY = {
	low: { baobab: 36, acacia: 160, palm: 110, bush: 500, grass: 4000, shadow: 0, ratio: 1, seg: 110 },
	mid: { baobab: 60, acacia: 280, palm: 180, bush: 1000, grass: 12000, shadow: 1024, ratio: 1.25, seg: 160 },
	high: { baobab: 90, acacia: 420, palm: 260, bush: 1600, grass: 24000, shadow: 2048, ratio: 2, seg: 220 },
};
const qName = QUALITY[params.get("q")] ? params.get("q") : touch ? "mid" : "high";
const Q = QUALITY[qName];

// ---------- The ground ----------

// Radius of the mission area: Alkebu cannot leave it, the grey wall of the Oubli stands at its edge
const R = 160;
const VILLAGE = new THREE.Vector2(-62, -46);
const riverZ = (x) => 74 + 26 * Math.sin(x / 55) + 10 * Math.sin(x / 23 + 1.3);
const smooth = (a, b, x) => {
	const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
	return t * t * (3 - 2 * t);
};
// The paths: from the relic to the village and down to the river
const PATHS = [
	[new THREE.Vector2(0, 0), VILLAGE],
	[new THREE.Vector2(0, 0), new THREE.Vector2(24, 62)],
	[VILLAGE, new THREE.Vector2(-80, 40)],
];
function pathDist(x, z) {
	let best = Infinity;
	for (const [a, b] of PATHS) {
		const dx = b.x - a.x, dz = b.y - a.y;
		const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.y) * dz) / (dx * dx + dz * dz)));
		best = Math.min(best, Math.hypot(a.x + dx * t - x, a.y + dz * t - z));
	}
	return best;
}
function height(x, z) {
	let h = 2.4 * Math.sin(x * 0.021 + 0.7) * Math.cos(z * 0.017) + 1.5 * Math.sin(x * 0.047 + z * 0.031) + 0.5 * Math.sin(x * 0.11 - z * 0.09);
	// Hollows stay dry: only the river bed goes under the water line (-1.05)
	h = Math.max(h, -0.4);
	// The river bed, then the flat ground of the relic's plaza and of the village
	const bank = smooth(5, 17, Math.abs(z - riverZ(x)));
	h = h * bank + (1 - bank) * -1.8;
	const plaza = smooth(10, 26, Math.hypot(x, z));
	h = h * plaza + (1 - plaza) * 0.3;
	const village = smooth(16, 30, Math.hypot(x - VILLAGE.x, z - VILLAGE.y));
	h = h * village + (1 - village) * 0.6;
	// The ground rises toward the edge, so the wall and the fog close the view
	return h + Math.max(0, Math.hypot(x, z) - R + 34) * 0.16;
}

// ---------- Grey, then alive: one effect for every material ----------

// The wave of colour: its radius from the relic, in metres (0 = all grey, past the edge = all alive)
const wave = { value: 0 };
const soft = { value: 14 };
const front = { value: 0 };
const windTime = { value: 0 };
const LIFE_VERTEX = /* glsl */ `
uniform float uWave;
uniform float uSoft;
uniform float windTime;
varying vec3 vLifePos;
#ifdef ZONE_WIND
attribute float sway;
#endif
#ifdef ZONE_CROWN
attribute vec3 clump;
#endif
`;
const LIFE_BEGIN = /* glsl */ `
	vec4 lifeBase = vec4(transformed, 1.0);
	#ifdef USE_INSTANCING
	lifeBase = instanceMatrix * lifeBase;
	#endif
	lifeBase = modelMatrix * lifeBase;
	vLifePos = lifeBase.xyz;
	float lifeV = 1.0 - smoothstep(uWave - uSoft, uWave, length(lifeBase.xz));
	#ifdef ZONE_CROWN
	// Bare while grey: each clump of leaves shrinks to a third around its own centre
	transformed = mix(clump + (transformed - clump) * 0.32, transformed, lifeV);
	#endif
	#ifdef ZONE_WIND
	float ph = dot(lifeBase.xz, vec2(0.37, 0.53));
	float gust = 0.55 + 0.45 * sin(windTime * 0.41 + ph * 0.13);
	vec3 push = vec3(0.45 + sin(windTime * 1.7 + ph) * 0.75, 0.0, cos(windTime * 1.3 + ph * 0.8) * 0.5);
	transformed += push * sway * gust;
	#endif
`;
const LIFE_FRAGMENT = /* glsl */ `
	{
		float d = length(vLifePos.xz);
		float lifeF = 1.0 - smoothstep(uWave - uSoft, uWave, d);
		float l = dot(gl_FragColor.rgb, vec3(0.3, 0.59, 0.11));
		vec3 grey = mix(vec3(l), vec3(0.56, 0.58, 0.64) * l * 1.3, 0.4) * 0.82;
		float edge = smoothstep(uSoft * 1.6, 0.0, abs(d - uWave)) * uFront;
		gl_FragColor.rgb = mix(grey, gl_FragColor.rgb, lifeF) + vec3(1.0, 0.8, 0.38) * edge * 0.28;
	}
`;
function lifeUniforms(shader) {
	shader.uniforms.uWave = wave;
	shader.uniforms.uSoft = soft;
	shader.uniforms.uFront = front;
	shader.uniforms.windTime = windTime;
}
// A toon material that turns grey outside the wave; `wind` moves its vertices by their `sway`, `crown` shrinks its clumps
function zoneMat(color, { wind = false, crown = false, ...extra } = {}) {
	const mat = toon(color, extra);
	const defines = (wind ? "#define ZONE_WIND\n" : "") + (crown ? "#define ZONE_CROWN\n" : "");
	mat.onBeforeCompile = (shader) => {
		lifeUniforms(shader);
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${defines}${LIFE_VERTEX}`)
			.replace("#include <begin_vertex>", `#include <begin_vertex>\n${LIFE_BEGIN}`);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", "#include <common>\nuniform float uWave;\nuniform float uSoft;\nuniform float uFront;\nvarying vec3 vLifePos;")
			.replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${LIFE_FRAGMENT}`);
	};
	mat.customProgramCacheKey = () => `zone-${wind}-${crown}`;
	mat.userData.zone = { defines };
	return mat;
}
// The ink outline is drawn by its own material: it gets the same wind and the same bare crowns, so the line follows.
// OutlineEffect swaps each mesh's onBeforeRender for its own during the outline pass and does not call the old one,
// so the hook is wrapped at the moment it is set: whatever OutlineEffect installs runs ours first
function outlineFollows(mesh) {
	const { defines } = mesh.material.userData.zone;
	if (!defines) return mesh;
	const patch = (material) => {
		if (material.type !== "OutlineEffect" || material.userData.zoneDone) return;
		material.onBeforeCompile = (shader) => {
			lifeUniforms(shader);
			shader.vertexShader = shader.vertexShader
				.replace("#include <common>", `#include <common>
${defines}${LIFE_VERTEX}`)
				.replace("#include <begin_vertex>", `#include <begin_vertex>
${LIFE_BEGIN}`);
		};
		material.customProgramCacheKey = () => `zone-outline-${defines}`;
		material.userData.zoneDone = true;
		material.needsUpdate = true;
	};
	let hook = () => {};
	Object.defineProperty(mesh, "onBeforeRender", {
		configurable: true,
		get: () => hook,
		set: (fn) => {
			hook = (renderer, scene, camera, geometry, material, group) => {
				patch(material);
				fn?.(renderer, scene, camera, geometry, material, group);
			};
		},
	});
	mesh.onBeforeRender = null;
	return mesh;
}

// ---------- Building blocks with their wind and crown attributes ----------

// Every vertex of a part: how far it sways in the wind, and (for leaves) the centre of its clump
function tag(geo, { sway = () => 0, clump = null } = {}) {
	const g = geo.index ? geo.toNonIndexed() : geo;
	const pos = g.attributes.position;
	const s = new Float32Array(pos.count);
	const c = new Float32Array(pos.count * 3);
	for (let i = 0; i < pos.count; i++) {
		s[i] = sway(pos.getX(i), pos.getY(i), pos.getZ(i));
		if (clump) c.set([clump.x, clump.y, clump.z], i * 3);
	}
	g.setAttribute("sway", new THREE.BufferAttribute(s, 1));
	g.setAttribute("clump", new THREE.BufferAttribute(c, 3));
	g.deleteAttribute("uv");
	return g;
}
// A clump of leaves: a lumpy ball, flattened, at a point
function leafClump(r, at, flat, seed) {
	const rand = rng(seed);
	const g = new THREE.IcosahedronGeometry(r, 1);
	const p = g.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const k = 0.82 + rand() * 0.32;
		p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * flat, p.getZ(i) * k);
	}
	g.translate(at.x, at.y, at.z);
	return tag(g, { sway: (x, y) => 0.06 + Math.max(0, y - at.y + r) * 0.02, clump: at });
}
// A branch from a to b, tapering
function branch(a, b, r0, r1) {
	const len = a.distanceTo(b);
	const g = new THREE.CylinderGeometry(r1, r0, len, 6, 1);
	g.translate(0, len / 2, 0);
	g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
	g.translate(a.x, a.y, a.z);
	return tag(g, { sway: (x, y) => Math.max(0, y - 4) * 0.012 });
}

// The baobab: a huge bottle of a trunk, short thick branches, little foliage at their tips
function baobab() {
	const profile = [[0, 0], [1.9, 0], [2.1, 1.2], [1.95, 3.2], [1.55, 5.2], [1.05, 6.6], [0.7, 7.2], [0, 7.3]].map(([r, y]) => new THREE.Vector2(r, y));
	const trunk = [tag(new THREE.LatheGeometry(profile, 12))];
	const leaves = [];
	const rand = rng(7);
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2 + rand() * 0.4;
		const from = new THREE.Vector3(Math.cos(a) * 0.5, 6.6, Math.sin(a) * 0.5);
		const to = new THREE.Vector3(Math.cos(a) * (3 + rand() * 1.4), 8.6 + rand() * 1.6, Math.sin(a) * (3 + rand() * 1.4));
		trunk.push(branch(from, to, 0.5, 0.2));
		leaves.push(leafClump(1.1 + rand() * 0.4, to.clone().add(new THREE.Vector3(0, 0.4, 0)), 0.6, 30 + i));
	}
	return { trunk: mergeGeometries(trunk), leaves: mergeGeometries(leaves) };
}
// The acacia: a slim leaning trunk opening into a flat umbrella crown
function acacia() {
	const rand = rng(3);
	const top = new THREE.Vector3(0.5, 3.4, 0.2);
	const trunk = [branch(new THREE.Vector3(0, 0, 0), top, 0.2, 0.13)];
	const leaves = [];
	for (let i = 0; i < 4; i++) {
		const a = (i / 4) * Math.PI * 2 + 0.3;
		trunk.push(branch(top, new THREE.Vector3(top.x + Math.cos(a) * 1.9, 4.5, top.z + Math.sin(a) * 1.9), 0.11, 0.06));
	}
	for (let i = 0; i < 7; i++) {
		const a = (i / 7) * Math.PI * 2;
		const rr = i ? 2.1 + rand() * 0.6 : 0;
		leaves.push(leafClump(1.1 + rand() * 0.3, new THREE.Vector3(top.x + Math.cos(a) * rr * 0.8, 4.7 + rand() * 0.3, top.z + Math.sin(a) * rr * 0.8), 0.34, 60 + i));
	}
	return { trunk: mergeGeometries(trunk), leaves: mergeGeometries(leaves) };
}
// The rônier palm: a tall trunk with a swelling halfway up, a head of fan leaves
function palm() {
	const profile = [[0, 0], [0.42, 0], [0.34, 3], [0.44, 7.5], [0.3, 11], [0.26, 12.4], [0, 12.5]].map(([r, y]) => new THREE.Vector2(r, y));
	const trunk = [tag(new THREE.LatheGeometry(profile, 8), { sway: (x, y) => Math.max(0, y - 8) * 0.01 })];
	const leaves = [];
	for (let i = 0; i < 13; i++) {
		const a = (i / 13) * Math.PI * 2;
		const tilt = i % 2 ? 0.5 : -0.1;
		const fan = new THREE.CircleGeometry(1.9, 10, -0.75, 1.5);
		fan.rotateX(-Math.PI / 2 + tilt);
		fan.translate(0, 0, 1.4);
		fan.rotateY(a);
		fan.translate(0, 12.3, 0);
		const tip = new THREE.Vector3(Math.sin(a) * 1.4, 12.3, Math.cos(a) * 1.4);
		leaves.push(tag(fan, { sway: (x, y, z) => Math.hypot(x, z) * 0.05, clump: tip }));
	}
	return { trunk: mergeGeometries(trunk), leaves: mergeGeometries(leaves) };
}
// A bush: three low clumps
function bush() {
	return mergeGeometries([0, 1, 2].map((i) => {
		const g = new THREE.IcosahedronGeometry(0.7 - i * 0.12, 0);
		const at = new THREE.Vector3((i - 1) * 0.55, 0.45, (i % 2) * 0.3);
		g.translate(at.x, at.y, at.z);
		return tag(g, { sway: (x, y) => y * 0.04, clump: at });
	}));
}
// A tuft of grass: five thin blades
function tuft() {
	const blades = [];
	for (let i = 0; i < 5; i++) {
		const a = (i / 5) * Math.PI * 2;
		const h = 0.45 + (i % 3) * 0.14;
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.Float32BufferAttribute([-0.04, 0, 0, 0.04, 0, 0, Math.sin(a) * 0.12, h, Math.cos(a) * 0.12], 3));
		g.computeVertexNormals();
		blades.push(tag(g, { sway: (x, y) => y * 0.18, clump: new THREE.Vector3(0, 0, 0) }));
	}
	return mergeGeometries(blades);
}

// ---------- Placing things ----------

const occupied = [];
const free = (x, z, r) => occupied.every((o) => (o.x - x) ** 2 + (o.z - z) ** 2 > (o.r + r) ** 2);
// Random spots in the zone, away from the plaza, the village, the paths and the river, in loose groves
function scatter(count, seed, { r = 1, river = false, inRiver = 8, plaza = 24, path = 3, keep = true } = {}) {
	const rand = rng(seed);
	const out = [];
	for (let tries = 0; out.length < count && tries < count * 40; tries++) {
		const a = rand() * Math.PI * 2;
		const d = Math.sqrt(rand()) * (R - 10);
		const x = Math.cos(a) * d, z = Math.sin(a) * d;
		const toRiver = Math.abs(z - riverZ(x));
		if (Math.hypot(x, z) < plaza || pathDist(x, z) < path || toRiver < inRiver) continue;
		if (Math.hypot(x - VILLAGE.x, z - VILLAGE.y) < 26 && r > 0.6) continue;
		// Groves: dense in places, sparse elsewhere; palms gather along the river
		const grove = 0.5 + 0.5 * Math.sin(x * 0.045 + 1.1) * Math.cos(z * 0.052 - 0.4);
		const want = river ? smooth(40, 10, toRiver) : grove;
		if (rand() > want * 0.9 + 0.1) continue;
		if (keep && !free(x, z, r)) continue;
		if (keep) occupied.push({ x, z, r });
		out.push({ x, z, y: height(x, z), rot: rand() * Math.PI * 2, s: 0.8 + rand() * 0.45, tint: rand() });
	}
	return out;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
// One instanced mesh for all the copies of one part
function instances(geo, mat, spots, { shadow = true, tints = null, cull = false } = {}) {
	const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
	spots.forEach((o, i) => {
		_m.compose(_p.set(o.x, o.y, o.z), _q.setFromAxisAngle(UP, o.rot), _s.setScalar(o.s));
		mesh.setMatrixAt(i, _m);
		if (tints) mesh.setColorAt(i, tints(o));
	});
	mesh.castShadow = shadow && Q.shadow > 0;
	mesh.receiveShadow = Q.shadow > 0;
	// Its bounds cover every copy: the camera and the shadow skip it when it is out of their view
	if (cull) mesh.computeBoundingSphere();
	mesh.frustumCulled = cull;
	return outlineFollows(mesh);
}
// The same, cut into squares of the zone: only the squares in view are drawn, in the picture, the outline and the shadows.
// `far` (metres): squares further than that from Alkebu are not drawn at all (the grass, the bushes)
const CELL = 80;
const chunked = [];
function patches(geo, mat, spots, opts = {}, far = Infinity) {
	const cells = new Map();
	for (const o of spots) {
		const key = `${Math.floor(o.x / CELL)},${Math.floor(o.z / CELL)}`;
		if (!cells.has(key)) cells.set(key, []);
		cells.get(key).push(o);
	}
	const group = new THREE.Group();
	for (const list of cells.values()) {
		const mesh = instances(geo, mat, list, { ...opts, cull: true });
		mesh.userData.far = far;
		group.add(mesh);
		chunked.push(mesh);
	}
	return group;
}

// ---------- The scene ----------

const renderer = new THREE.WebGLRenderer({ antialias: !touch });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.ratio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = Q.shadow > 0;
renderer.shadowMap.type = THREE.PCFShadowMap;
$("app").appendChild(renderer.domElement);
const effect = new OutlineEffect(renderer, { defaultThickness: 0.0032, defaultColor: [0.08, 0.05, 0.04] });
// The ink outline draws the scene twice: count both passes (and the shadows) as one frame
renderer.info.autoReset = false;
const scene = new THREE.Scene();
const SKY_GREY = new THREE.Color("#9ea2a9"), SKY_ALIVE = new THREE.Color("#f2a96c");
const FOG_GREY = new THREE.Color("#a9acb2"), FOG_ALIVE = new THREE.Color("#f3b27a");
scene.background = SKY_GREY.clone();
scene.fog = new THREE.Fog(FOG_GREY.clone(), 60, 210);
const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.3, 420);
const hemi = new THREE.HemisphereLight("#fff0d8", "#5a4a7a", 1.2);
const sun = new THREE.DirectionalLight("#ffe2b0", 1.4);
sun.castShadow = Q.shadow > 0;
if (Q.shadow) {
	sun.shadow.mapSize.setScalar(Q.shadow);
	Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 160 });
	sun.shadow.bias = -0.0005;
	sun.shadow.normalBias = 0.04;
}
scene.add(hemi, sun, sun.target);
const SUN_DIR = new THREE.Vector3(-0.55, 1, -0.35).normalize();

// The ground: one mesh, its colours painted per vertex (dry grass, paths in sand, green banks, the river bed)
{
	const size = (R + 40) * 2;
	const g = new THREE.PlaneGeometry(size, size, Q.seg, Q.seg).rotateX(-Math.PI / 2);
	const p = g.attributes.position;
	const col = new Float32Array(p.count * 3);
	const dry = new THREE.Color("#c8b06a"), sand = new THREE.Color("#e2cd98"), green = new THREE.Color("#8eae5a"), bed = new THREE.Color("#6f5d40");
	const c = new THREE.Color();
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), z = p.getZ(i);
		p.setY(i, height(x, z));
		const toRiver = Math.abs(z - riverZ(x));
		c.copy(dry).lerp(green, smooth(30, 8, toRiver) * 0.8).lerp(bed, smooth(9, 4, toRiver));
		c.lerp(sand, smooth(3.2, 1.6, pathDist(x, z)) * 0.9);
		c.lerp(sand, smooth(24, 14, Math.hypot(x, z)) * 0.6);
		const n = 0.94 + 0.06 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
		col.set([c.r * n, c.g * n, c.b * n], i * 3);
	}
	g.setAttribute("color", new THREE.BufferAttribute(col, 3));
	g.computeVertexNormals();
	const ground = new THREE.Mesh(g, noOutline(zoneMat("#ffffff", { vertexColors: true })));
	ground.receiveShadow = Q.shadow > 0;
	scene.add(ground);
	// The river: one water sheet below the ground, seen only where the bed dips under it
	const water = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), noOutline(zoneMat("#3d8cc4")));
	water.position.y = -1.05;
	scene.add(water);
}

// The relic on its plaza: a carved stone and the glass it holds
const relic = new THREE.Group();
{
	const stone = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.4, 8), zoneMat("#8d8478"));
	stone.position.y = 1;
	const frame = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.3, 0.18), zoneMat("#4a2d19"));
	frame.position.y = 2.6;
	const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.95), noOutline(new THREE.MeshBasicMaterial({ color: "#ffd36a" })));
	glass.position.set(0, 2.6, 0.1);
	relic.add(stone, frame, glass);
	relic.userData.glass = glass;
	relic.position.y = height(0, 0);
	scene.add(relic);
	occupied.push({ x: 0, z: 0, r: 3 });
}

// The village: round huts of banco under straw roofs
const huts = [];
for (let i = 0; i < 9; i++) {
	const a = (i / 9) * Math.PI * 2 + 0.3;
	const x = VILLAGE.x + Math.cos(a) * (10 + (i % 3) * 4), z = VILLAGE.y + Math.sin(a) * (10 + (i % 3) * 4);
	huts.push({ x, z, y: height(x, z), rot: a, s: 0.9 + (i % 3) * 0.12 });
	occupied.push({ x, z, r: 3.2 });
}
scene.add(instances(new THREE.CylinderGeometry(2.1, 2.2, 2.3, 12).translate(0, 1.15, 0), zoneMat("#b9865a"), huts));
scene.add(instances(new THREE.ConeGeometry(2.9, 2.4, 12).translate(0, 3.4, 0), zoneMat("#c9a24f"), huts));

// The trees, the bushes and the grass
const counts = {};
function plant(name, build, n, seed, opts, colours) {
	const spots = scatter(n, seed, opts);
	counts[name] = spots.length;
	const parts = build();
	scene.add(patches(parts.trunk, zoneMat(colours.trunk, { wind: true }), spots));
	scene.add(patches(parts.leaves, zoneMat("#ffffff", { wind: true, crown: true }), spots, { tints: (o) => new THREE.Color(colours.leaf).offsetHSL(0, 0, (o.tint - 0.5) * 0.08) }));
}
plant("baobabs", baobab, Q.baobab, 11, { r: 4.5 }, { trunk: "#9a8676", leaf: "#6f8f3a" });
plant("acacias", acacia, Q.acacia, 12, { r: 3 }, { trunk: "#5b4636", leaf: "#7d9a45" });
plant("rôniers", palm, Q.palm, 13, { r: 2.2, river: true, inRiver: 7 }, { trunk: "#7b6a55", leaf: "#5f7f3a" });
{
	const spots = scatter(Q.bush, 14, { r: 0.9, plaza: 14, path: 2 });
	counts.buissons = spots.length;
	scene.add(patches(bush(), zoneMat("#ffffff", { wind: true, crown: true }), spots, { tints: (o) => new THREE.Color("#6e8a3c").offsetHSL(0, 0, (o.tint - 0.5) * 0.1) }, 130));
	const tufts = scatter(Q.grass, 15, { r: 0, plaza: 6, path: 1.4, inRiver: 5, keep: false });
	counts.herbe = tufts.length;
	scene.add(patches(tuft(), noOutline(zoneMat("#ffffff", { wind: true, side: THREE.DoubleSide })), tufts, { shadow: false, tints: (o) => new THREE.Color("#b5a457").lerp(new THREE.Color("#7f9e4a"), o.tint) }, 95));
}

// The people of the village and of the river bank, and the birds: they only appear once the colour reaches them
const PEOPLE = [];
for (let i = 0; i < 14; i++) {
	const a = i * 2.3, d = i < 9 ? 6 + (i % 4) * 3 : 0;
	const x = i < 9 ? VILLAGE.x + Math.cos(a) * d : -60 + (i - 9) * 22, z = i < 9 ? VILLAGE.y + Math.sin(a) * d : riverZ(-60 + (i - 9) * 22) - 9;
	PEOPLE.push({ x, z, y: height(x, z), rot: a, s: 1, tint: i / 14 });
}
const peopleBody = instances(new THREE.CylinderGeometry(0.26, 0.42, 1.25, 8).translate(0, 0.62, 0), zoneMat("#ffffff"), PEOPLE, { tints: (o) => new THREE.Color().setHSL(o.tint, 0.65, 0.5) });
const peopleHead = instances(new THREE.SphereGeometry(0.22, 10, 8).translate(0, 1.47, 0), zoneMat("#5a3a26"), PEOPLE);
scene.add(peopleBody, peopleHead);
const BIRDS = Array.from({ length: 48 }, (_, i) => ({ cx: Math.cos(i * 0.9) * 70, cz: Math.sin(i * 1.3) * 70, r: 8 + (i % 5) * 3, h: 16 + (i % 7) * 2, speed: 0.6 + (i % 4) * 0.15, ph: i }));
const birdGeo = new THREE.BufferGeometry();
birdGeo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.25, -0.55, 0.12, -0.1, 0, 0, -0.1, 0, 0, 0.25, 0.55, 0.12, -0.1, 0, 0, -0.1], 3));
birdGeo.computeVertexNormals();
const birds = new THREE.InstancedMesh(birdGeo, noOutline(new THREE.MeshBasicMaterial({ color: "#2a1a11", side: THREE.DoubleSide })), BIRDS.length);
birds.frustumCulled = false;
scene.add(birds);

// The wall of the Oubli: grey mist at the edge of the zone
{
	const c = document.createElement("canvas");
	c.width = 4;
	c.height = 128;
	const g = c.getContext("2d");
	const grad = g.createLinearGradient(0, 0, 0, 128);
	grad.addColorStop(0, "rgba(170,172,178,0)");
	grad.addColorStop(0.45, "rgba(170,172,178,0.85)");
	grad.addColorStop(1, "rgba(150,152,158,0.95)");
	g.fillStyle = grad;
	g.fillRect(0, 0, 4, 128);
	const wall = new THREE.Mesh(
		new THREE.CylinderGeometry(R - 2, R - 2, 60, 64, 1, true),
		noOutline(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })),
	);
	wall.position.y = 14;
	scene.add(wall);
}

// ---------- Alkebu, the controls, the camera ----------

const alkebu = createAlkebu();
scene.add(alkebu.group);
const input = createInput(renderer.domElement);
input.attachStick($("stick"));
for (const el of document.querySelectorAll("[data-key]")) el.addEventListener("click", () => input.press(el.dataset.key));
const player = { pos: new THREE.Vector3(-30, 0, -20), facing: 0.8, move: 0 };
const orbit = { yaw: 0.8 + Math.PI, pitch: 0.42, dist: 11 };
const move = new THREE.Vector3();
function walk(dt) {
	const { x, y, run, amount } = input.axis();
	move.set(0, 0, 0);
	if (x || y) move.set(-Math.sin(orbit.yaw) * y + Math.cos(orbit.yaw) * x, 0, -Math.cos(orbit.yaw) * y - Math.sin(orbit.yaw) * x).normalize();
	const speed = run ? 10 : 5.5 * amount;
	player.move += ((move.lengthSq() ? (run ? 1.6 : amount) : 0) - player.move) * Math.min(1, dt * 10);
	if (move.lengthSq()) {
		const nx = player.pos.x + move.x * speed * dt, nz = player.pos.z + move.z * speed * dt;
		// The zone is closed: the Oubli stops her at its edge
		if (Math.hypot(nx, nz) < R - 8 && Math.abs(nz - riverZ(nx)) > 4.5) player.pos.set(nx, 0, nz);
		else if (Math.hypot(nx, nz) >= R - 8) toast("L'Oubli recouvre encore le reste du royaume");
		let d = Math.atan2(move.x, move.z) - player.facing;
		d = Math.atan2(Math.sin(d), Math.cos(d));
		player.facing += d * Math.min(1, dt * 12);
	}
	player.pos.y = height(player.pos.x, player.pos.z);
	alkebu.group.position.copy(player.pos);
	alkebu.group.rotation.set(0, player.facing, 0);
}
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function follow(dt, inp) {
	orbit.yaw -= inp.dragX * 0.006;
	orbit.pitch = Math.min(1.1, Math.max(0.08, orbit.pitch + inp.dragY * 0.004));
	orbit.dist = Math.min(18, Math.max(4, orbit.dist + inp.wheel * 0.01));
	const look = _p.copy(player.pos).add(new THREE.Vector3(0, 1.4, 0));
	const want = new THREE.Vector3(Math.sin(orbit.yaw) * Math.cos(orbit.pitch), Math.sin(orbit.pitch), Math.cos(orbit.yaw) * Math.cos(orbit.pitch)).multiplyScalar(orbit.dist).add(look);
	want.y = Math.max(want.y, height(want.x, want.z) + 0.8);
	const k = 1 - Math.exp(-dt * 8);
	camPos.lerp(want, k);
	camLook.lerp(look, k);
	camera.position.copy(camPos);
	camera.lookAt(camLook);
}

let toastTimer = 0;
function toast(text) {
	const el = $("toast");
	if (el.classList.contains("on") && el.textContent === text) return;
	el.textContent = text;
	el.classList.add("on");
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => el.classList.remove("on"), 2400);
}
function prompt(text) {
	const el = $("prompt");
	if (text) el.querySelector("span").textContent = text;
	el.classList.toggle("on", !!text);
}

// ---------- Freeing the relic ----------

let engine = null;
let air = null;
let soundtrack = null;
let freeing = 0;
let freed = false;
const WAVE_TIME = 9;
function free_() {
	if (freed || freeing) return;
	freeing = 0.001;
	front.value = 1;
	prompt(null);
	if (engine) {
		sting(engine, true);
		chime(engine, engine.ctx.currentTime + 0.4, 1);
	}
}
function regrey() {
	freeing = 0;
	freed = false;
	wave.value = 0;
	front.value = 0;
	soundtrack?.mode("map");
	air?.set(1, 1.5);
}

// ---------- The read-out ----------

let frames = 0, acc = 0, fps = 0, worst = 0, ms = 0;
function drawPerf(dt) {
	frames++;
	acc += dt;
	worst = Math.max(worst, dt);
	if (acc < 1) return;
	fps = frames / acc;
	ms = (acc / frames) * 1000;
	const info = renderer.info.render;
	const total = Object.values(counts).reduce((a, b) => a + b, 0);
	$("perf").innerHTML = `<b>${fps.toFixed(0)} i/s</b>  ${ms.toFixed(1)} ms (pire ${(worst * 1000).toFixed(0)})\nappels ${info.calls} · ${(info.triangles / 1000).toFixed(0)} k triangles\nqualité ${qName} · ${renderer.getPixelRatio()}× · ${innerWidth}×${innerHeight}\n${total} plantes et arbres\nzone ${R * 2} m · ${freed ? "libérée" : freeing ? "la couleur revient…" : "grise"}`;
	frames = 0;
	acc = 0;
	worst = 0;
}

// ---------- The loop ----------

const clock = new THREE.Clock();
let started = params.has("auto");
function frame() {
	const dt = Math.min(0.05, clock.getDelta());
	windTime.value += dt;
	const inp = input.frame();
	if (started) {
		walk(dt);
		if (inp.pressed.has("KeyR")) regrey();
		const near = Math.hypot(player.pos.x, player.pos.z) < 5;
		if (!freed && !freeing) prompt(near ? "Libérer la relique" : null);
		if (near && !freed && (inp.pressed.has("KeyE") || inp.pressed.has("Enter"))) free_();
	}
	alkebu.update(dt, player.move);
	follow(dt, inp);

	// The wave of colour spreads from the relic, the music comes in behind it
	if (freeing) {
		freeing += dt;
		const t = Math.min(1, freeing / WAVE_TIME);
		wave.value = (R + 40) * (1 - (1 - t) ** 2.2);
		if (freeing > 1.5 && soundtrack && !freed) soundtrack.mode("strategy");
		if (t >= 1) {
			freeing = 0;
			freed = true;
			front.value = 0;
			air?.set(0.35, 3);
		}
	}
	const alive = Math.min(1, wave.value / (R + 40));
	scene.background.copy(SKY_GREY).lerp(SKY_ALIVE, alive);
	scene.fog.color.copy(FOG_GREY).lerp(FOG_ALIVE, alive);
	hemi.intensity = 1.2 + 0.5 * alive;
	sun.intensity = 1.4 + 1.2 * alive;
	relic.userData.glass.material.color.set(freed || freeing ? "#ffd36a" : "#c9c4b8");
	if (engine && alive > 0.3 && Math.random() < dt * 0.6) chirp(engine, engine.ctx.currentTime, 0.7);

	// People and birds appear where the colour has reached
	PEOPLE.forEach((o, i) => {
		const here = Math.hypot(o.x, o.z) < wave.value - soft.value ? 1 : 0;
		const sway = Math.sin(windTime.value * 2 + i) * 0.04;
		_m.compose(_p.set(o.x, o.y + sway * here, o.z), _q.setFromAxisAngle(UP, o.rot), _s.setScalar(Math.max(0.001, here)));
		peopleBody.setMatrixAt(i, _m);
		peopleHead.setMatrixAt(i, _m);
	});
	peopleBody.instanceMatrix.needsUpdate = peopleHead.instanceMatrix.needsUpdate = true;
	BIRDS.forEach((b, i) => {
		const here = Math.hypot(b.cx, b.cz) < wave.value - soft.value ? 1 : 0;
		const a = windTime.value * b.speed + b.ph;
		_p.set(b.cx + Math.cos(a) * b.r, b.h + Math.sin(a * 2) * 0.6, b.cz + Math.sin(a) * b.r);
		_q.setFromAxisAngle(UP, -a);
		_s.set(here, here * (0.6 + 0.4 * Math.abs(Math.sin(windTime.value * 9 + i))), here);
		birds.setMatrixAt(i, _m.compose(_p, _q, _s));
	});
	birds.instanceMatrix.needsUpdate = true;

	// Grass and bushes only around her: far squares of them are not drawn
	for (const mesh of chunked) {
		if (mesh.userData.far === Infinity) continue;
		const c = mesh.boundingSphere.center;
		mesh.visible = Math.hypot(c.x - player.pos.x, c.z - player.pos.z) - mesh.boundingSphere.radius < mesh.userData.far;
	}
	sun.target.position.copy(player.pos);
	sun.position.copy(player.pos).addScaledVector(SUN_DIR, 80);
	renderer.info.reset();
	effect.render(scene, camera);
	drawPerf(dt);
	requestAnimationFrame(frame);
}
addEventListener("resize", () => {
	camera.aspect = innerWidth / innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(innerWidth, innerHeight);
});

// Sound needs a first touch: the card's button starts it, the zone opens on the wind alone
function enter() {
	$("start").hidden = true;
	started = true;
	engine = getEngine();
	air = windBed(engine);
	air.set(1, 2);
	soundtrack = createSoundtrack();
}
$("go").addEventListener("click", enter);
if (params.has("auto")) $("start").hidden = true;
camPos.set(player.pos.x + 8, 6, player.pos.z + 8);

// For checks from the console and the test scripts
window.zone = {
	peek: () => ({ fps: +fps.toFixed(1), ms: +ms.toFixed(2), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, wave: +wave.value.toFixed(1), freed, quality: qName, counts }),
	free: () => {
		player.pos.set(2, 0, 2);
		free_();
	},
	regrey,
	player,
	orbit,
};
frame();
