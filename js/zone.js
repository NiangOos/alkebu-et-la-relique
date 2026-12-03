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
import { SPECIES, palmLeafTexture } from "./zone-trees.js";
import { flyShard } from "./shards.js";
import { objectsOf, cap } from "./objects.js";
import { buildKing, buildQueen, KING, QUEEN, mergeByMaterial } from "./figures.js";
import { EPISODES as STORY, OPENING, ENDING, GRANDPA_HINTS, FACES } from "./zone-story.js";
import { createChallenge } from "./zone-challenges.js";
import { createChase } from "./zone-chase.js";

const $ = (id) => document.getElementById(id);
const touch = matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 1;
document.body.classList.toggle("touchscreen", touch);
const params = new URLSearchParams(location.search);

// ---------- Quality ----------

const QUALITY = {
	low: { baobab: 30, acacia: 120, palm: 100, bush: 400, grass: 4000, shadow: 0, ratio: 1, seg: 110, near: 38 },
	mid: { baobab: 50, acacia: 190, palm: 160, bush: 700, grass: 12000, shadow: 1024, ratio: 1.25, seg: 160, near: 52 },
	high: { baobab: 75, acacia: 280, palm: 230, bush: 1100, grass: 24000, shadow: 2048, ratio: 2, seg: 220, near: 72 },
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
// Where Alkebu stands: grass and bushes bend away from her
const uPlayer = { value: new THREE.Vector3(1e5, 0, 0) };
const LIFE_VERTEX = /* glsl */ `
uniform float uWave;
uniform float uSoft;
uniform float windTime;
uniform vec3 uPlayer;
varying vec3 vLifePos;
varying float vTreeLife;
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
	#ifdef ZONE_PICTURE
	// A far tree turns green all at once, when the colour reaches its foot
	vec4 treeFoot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
	vTreeLife = step(length(treeFoot.xz), uWave - uSoft * 0.5);
	#endif
	#ifdef ZONE_CROWN
	// Bare while grey: each clump of leaves shrinks to a third around its own centre
	transformed = mix(clump + (transformed - clump) * 0.32, transformed, lifeV);
	#endif
	#ifdef ZONE_WIND
	// The whole plant sways together: its phase comes from where it stands, not from each vertex,
	// or a crown would twist like jelly. Only the leaves add a small flutter of their own
	#ifdef USE_INSTANCING
	vec4 windFoot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
	#else
	vec4 windFoot = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
	#endif
	float ph = dot(windFoot.xz, vec2(0.37, 0.53));
	float gust = 0.55 + 0.45 * sin(windTime * 0.41 + ph * 0.13);
	vec3 push = vec3(0.45 + sin(windTime * 1.7 + ph) * 0.75, 0.0, cos(windTime * 1.3 + ph * 0.8) * 0.5);
	transformed += push * sway * gust;
	#ifdef ZONE_CROWN
	// Each leaf card flutters as one piece, out of step with its neighbours
	float flutter = sin(windTime * 4.3 + ph + dot(clump, vec3(2.3, 1.7, 3.1)));
	transformed += vec3(flutter * 0.012, flutter * 0.02, flutter * 0.015) * gust;
	#endif
	#endif
	#ifdef ZONE_BEND
	{
		// Brushed aside. The push is worked out in the world, then brought back into the plant's own turned and
		// scaled frame. Whatever the plant, its base stays put and only what stands higher gives way
		vec4 plantFoot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
		float near = step(abs(uPlayer.y - plantFoot.y), 2.5);
		float up = clamp(lifeBase.y - plantFoot.y, 0.0, 1.6);
		vec3 lean = vec3(0.0);
		#ifdef ZONE_BEND_SOFT
		// A bush: the twigs touching her body are pushed out of it, so the bush parts around her and closes behind.
		// Each twig moves on its own, as far as she pushes it, never past her: nothing flips when she crosses the foot
		float stiff = smoothstep(0.1, 1.1, up);
		vec2 fromBody = lifeBase.xz - uPlayer.xz;
		float db = length(fromBody);
		float inside = max(0.0, 1.0 - db / ZONE_BEND);
		// (a soft push over the whole reach, and inside her body's width every twig is moved to its edge)
		lean.xz = fromBody / max(db, 0.001) * (inside * inside * 0.45 + max(0.0, 0.55 - db)) * stiff;
		// and the whole bush gives a little, away from her, only while she is at its edge (zero at its foot)
		vec2 fromFoot = plantFoot.xz - uPlayer.xz;
		float df = length(fromFoot);
		float edge = smoothstep(0.0, 0.8, df) * (1.0 - smoothstep(0.8, ZONE_BEND + 0.8, df));
		lean += vec3(fromFoot.x / max(df, 0.001), -0.1, fromFoot.y / max(df, 0.001)) * edge * 0.1 * up * up;
		#else
		// A blade of grass leans straight away from her (on its foot it is under her shoe and stays down)
		vec2 away = plantFoot.xz - uPlayer.xz;
		float d = length(away);
		float touch = 1.0 - smoothstep(0.3, ZONE_BEND, d);
		lean = vec3(away.x / max(d, 0.001) * smoothstep(0.0, 0.25, d), -0.3, away.y / max(d, 0.001) * smoothstep(0.0, 0.25, d)) * touch * up * 0.75;
		#endif
		mat3 im = mat3(instanceMatrix);
		transformed += transpose(im) * lean * near / dot(im[0], im[0]);
	}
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
// A far tree's picture holds four views: front and side (left, right), leafy (top) and bare (bottom)
const PICTURE_MAP = /* glsl */ `
#ifdef ZONE_PICTURE
	diffuseColor *= texture2D(map, vMapUv - vec2(0.0, 0.5 * (1.0 - vTreeLife)));
#else
	#include <map_fragment>
#endif
`;
function lifeUniforms(shader) {
	shader.uniforms.uWave = wave;
	shader.uniforms.uSoft = soft;
	shader.uniforms.uFront = front;
	shader.uniforms.windTime = windTime;
	shader.uniforms.uPlayer = uPlayer;
}
// A material that turns grey outside the wave; `wind` moves its vertices by their `sway`, `crown` shrinks its clumps.
// `painted`: a lit, textured material (the vegetation) instead of the toon one (Alkebu's world of ink and flat light).
// `picture`: a far tree's picture, which shows the tree bare until the colour reaches the tree's foot.
// `bend` (metres): grass and bushes closer than that to Alkebu lean away from her; `bendSoft`: the base stays, the top gives (bushes)
function zoneMat(color, { wind = false, crown = false, painted = false, picture = false, bend = 0, bendSoft = false, ...extra } = {}) {
	const mat = painted ? new THREE.MeshLambertMaterial({ color, ...extra }) : toon(color, extra);
	const defines = (wind ? "#define ZONE_WIND\n" : "") + (crown ? "#define ZONE_CROWN\n" : "") + (picture ? "#define ZONE_PICTURE\n" : "") + (bend ? `#define ZONE_BEND ${bend.toFixed(2)}\n` : "") + (bendSoft ? "#define ZONE_BEND_SOFT\n" : "");
	mat.onBeforeCompile = (shader) => {
		lifeUniforms(shader);
		shader.vertexShader = shader.vertexShader
			.replace("#include <common>", `#include <common>\n${defines}${LIFE_VERTEX}`)
			.replace("#include <begin_vertex>", `#include <begin_vertex>\n${LIFE_BEGIN}`);
		shader.fragmentShader = shader.fragmentShader
			.replace("#include <common>", `#include <common>\n${defines}uniform float uWave;\nuniform float uSoft;\nuniform float uFront;\nvarying vec3 vLifePos;\nvarying float vTreeLife;`)
			.replace("#include <map_fragment>", PICTURE_MAP)
			.replace("#include <opaque_fragment>", `#include <opaque_fragment>\n${LIFE_FRAGMENT}`);
	};
	mat.customProgramCacheKey = () => `zone-${painted}-${wind}-${crown}-${picture}-${bend}-${bendSoft}`;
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
	// OutlineEffect also puts the old hook back after its pass: one of ours is kept as it is, never wrapped again
	// (wrapping it each frame nested one call deeper every frame, until the stack overflowed after a few minutes)
	const ours = new WeakSet();
	let hook = () => {};
	ours.add(hook);
	Object.defineProperty(mesh, "onBeforeRender", {
		configurable: true,
		get: () => hook,
		set: (fn) => {
			if (fn && ours.has(fn)) return void (hook = fn);
			hook = (renderer, scene, camera, geometry, material, group) => {
				patch(material);
				fn?.(renderer, scene, camera, geometry, material, group);
			};
			ours.add(hook);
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
// What Alkebu cannot walk through, sorted into squares of the ground so she only checks the few around her
const BLOCK_CELL = 8;
const blocks = new Map();
function block(x, z, r) {
	for (let i = Math.floor((x - r) / BLOCK_CELL); i <= Math.floor((x + r) / BLOCK_CELL); i++) {
		for (let j = Math.floor((z - r) / BLOCK_CELL); j <= Math.floor((z + r) / BLOCK_CELL); j++) {
			const key = `${i},${j}`;
			if (!blocks.has(key)) blocks.set(key, []);
			blocks.get(key).push({ x, z, r });
		}
	}
}
// Pushes a point out of whatever it stands in: walking into a trunk slides her along it
const BODY = 0.45;
function unblock(p) {
	const list = blocks.get(`${Math.floor(p.x / BLOCK_CELL)},${Math.floor(p.z / BLOCK_CELL)}`);
	if (!list) return;
	for (let pass = 0; pass < 2; pass++) {
		for (const b of list) {
			const dx = p.x - b.x, dz = p.z - b.z;
			const d = Math.hypot(dx, dz), min = b.r + BODY;
			if (d >= min) continue;
			if (d < 1e-4) p.x += min;
			else {
				p.x = b.x + (dx / d) * min;
				p.z = b.z + (dz / d) * min;
			}
		}
	}
}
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

// A photo of ground turned into a grey grain, mean 0.5, softened: a mid grey until it has loaded
function groundGrain(url) {
	const c = document.createElement("canvas");
	c.width = c.height = 1;
	c.getContext("2d").fillStyle = "#808080";
	c.getContext("2d").fillRect(0, 0, 1, 1);
	const t = new THREE.CanvasTexture(c);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	const img = new Image();
	img.onload = () => {
		const big = document.createElement("canvas");
		big.width = big.height = 512;
		const g = big.getContext("2d");
		g.drawImage(img, 0, 0, 512, 512);
		const d = g.getImageData(0, 0, 512, 512);
		const px = d.data;
		let mean = 0;
		for (let i = 0; i < px.length; i += 4) mean += px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
		mean /= px.length / 4;
		for (let i = 0; i < px.length; i += 4) {
			const l = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) / mean;
			const v = Math.max(0, Math.min(255, 128 + (l - 1) * 128 * 0.55));
			px[i] = px[i + 1] = px[i + 2] = v;
		}
		g.putImageData(d, 0, 0);
		// A new size: the old picture is let go before the new one goes up
		t.dispose();
		t.image = big;
		t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
		t.needsUpdate = true;
	};
	img.src = url;
	return t;
}

// The ground: one mesh, its colours painted per vertex (dry grass, paths in sand, green banks, the river bed)
{
	const size = (R + 40) * 2;
	const g = new THREE.PlaneGeometry(size, size, Q.seg, Q.seg).rotateX(-Math.PI / 2);
	const p = g.attributes.position;
	const col = new Float32Array(p.count * 3);
	const dry = new THREE.Color("#bfa76a"), sand = new THREE.Color("#e2cd98"), green = new THREE.Color("#8eae5a"), bed = new THREE.Color("#6f5d40"), earth = new THREE.Color("#9a7a52");
	const c = new THREE.Color();
	for (let i = 0; i < p.count; i++) {
		const x = p.getX(i), z = p.getZ(i);
		p.setY(i, height(x, z));
		const toRiver = Math.abs(z - riverZ(x));
		c.copy(dry).lerp(green, smooth(30, 8, toRiver) * 0.8).lerp(bed, smooth(9, 4, toRiver));
		c.lerp(sand, smooth(3.2, 1.6, pathDist(x, z)) * 0.9);
		c.lerp(sand, smooth(24, 14, Math.hypot(x, z)) * 0.6);
		// Large patches: bare darker earth here, greener grass there
		const patch = Math.sin(x * 0.06 + 0.4) * Math.cos(z * 0.05 - 1.1) + 0.5 * Math.sin(x * 0.13 - z * 0.11);
		c.lerp(earth, smooth(0.5, 1.2, patch) * 0.45).lerp(green, smooth(-0.6, -1.2, patch) * 0.3);
		const n = 0.94 + 0.06 * Math.sin(x * 1.7) * Math.cos(z * 1.3);
		col.set([c.r * n, c.g * n, c.b * n], i * 3);
	}
	g.setAttribute("color", new THREE.BufferAttribute(col, 3));
	g.computeVertexNormals();
	// Painted, with the grain of real ground (grass and earth, CC0) over its colours: the photo is turned into a
	// grey grain around 0.5 and the material doubles it, so the colours painted per vertex stay what they are
	const grain = groundGrain("assets/ez-tree/grass.jpg");
	grain.repeat.set(size / 5, size / 5);
	const ground = new THREE.Mesh(g, noOutline(zoneMat(new THREE.Color(2, 2, 2), { painted: true, vertexColors: true, map: grain })));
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
	// The glass is broken in three: each éclat de mémoire found puts its piece back
	const PIECES = [
		[[-0.725, -0.475], [-0.1, -0.475], [0.15, 0.05], [-0.25, 0.475], [-0.725, 0.475]],
		[[-0.1, -0.475], [0.725, -0.475], [0.725, 0.1], [0.15, 0.05]],
		[[0.15, 0.05], [0.725, 0.1], [0.725, 0.475], [-0.25, 0.475]],
	];
	const glassMat = noOutline(new THREE.MeshBasicMaterial({ color: "#c9c4b8" }));
	const pieces = PIECES.map((pts) => {
		const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), glassMat);
		m.position.set(0, 2.6, 0.1);
		m.visible = false;
		return m;
	});
	relic.add(stone, frame, ...pieces);
	relic.userData.glass = glassMat;
	relic.userData.pieces = pieces;
	relic.position.y = height(0, 0);
	scene.add(relic);
	occupied.push({ x: 0, z: 0, r: 3 });
	block(0, 0, 1.8);
}

// The village: round huts of banco under straw roofs
const huts = [];
for (let i = 0; i < 9; i++) {
	const a = (i / 9) * Math.PI * 2 + 0.3;
	const x = VILLAGE.x + Math.cos(a) * (10 + (i % 3) * 4), z = VILLAGE.y + Math.sin(a) * (10 + (i % 3) * 4);
	huts.push({ x, z, y: height(x, z), rot: a, s: 0.9 + (i % 3) * 0.12 });
	occupied.push({ x, z, r: 3.2 });
	block(x, z, 2.2 * huts.at(-1).s);
}
scene.add(instances(new THREE.CylinderGeometry(2.1, 2.2, 2.3, 12).translate(0, 1.15, 0), zoneMat("#b9865a"), huts));
scene.add(instances(new THREE.ConeGeometry(2.9, 2.4, 12).translate(0, 3.4, 0), zoneMat("#c9a24f"), huts));

// ---------- The episodes, their places and their éclats de mémoire ----------
// The Waalo's piece of the relic is broken in three, one éclat per episode of the kingdom (js/zone-story.js).
// Each episode happens at its place and is told by its figure; the column of light stands over the next one to live.
// Winning its challenge gives its éclat, which flies to the relic.
const placeOf = (at) => ({ x: at.x, z: at.bank !== undefined ? riverZ(at.x) + at.bank : at.z });
const SHARDS = STORY.map((ep) => ({ id: ep.id, name: ep.shard, ep, ...placeOf(ep.at) }));
const SHARD_KEY = "alkebu-zone-shards";
const got = new Set();
try {
	for (const id of JSON.parse(localStorage.getItem(SHARD_KEY) || "[]")) if (SHARDS.some((s) => s.id === id)) got.add(id);
} catch {}
const keepShards = () => {
	try {
		localStorage.setItem(SHARD_KEY, JSON.stringify([...got]));
	} catch {}
};
// The next episode to live: they come in the order of history
const current = () => SHARDS.find((sh) => !got.has(sh.id)) || null;
// What the story has shown already: the grandfather's opening, the ending
const STORY_KEY = "alkebu-zone-story";
const story = { opened: false, ended: false };
try {
	Object.assign(story, JSON.parse(localStorage.getItem(STORY_KEY) || "{}"));
} catch {}
const keepStory = () => {
	try {
		localStorage.setItem(STORY_KEY, JSON.stringify(story));
	} catch {}
};

// The people of the story, in colour in the grey: the Oubli has not taken them, they are memory.
// Their shapes are the game's carved figures (js/figures.js), dressed for each one; the guardian of Nder holds no pipe.
const LOOKS = {
	grandpa: { build: "king", colours: { ...KING, robe: "#6b4a2e", trim: "#e9b730", hat: "#f4efe4", sash: "#e9b730", beard: "#e4ded2", leather: "#3b2414" } },
	griot: { build: "king", colours: { ...KING, robe: "#9a3324", trim: "#e9b730", hat: "#2a2320", sash: "#f1e6cc" } },
	fisher: { build: "king", colours: { ...KING, robe: "#c9b28a", trim: "#6b4a2e", hat: "#2c4f8f", sash: "#f4ead2", beard: "#2a2320" } },
	fisherA: { build: "king", colours: { ...KING, robe: "#8a5a3a", trim: "#c9a24f", hat: "#f4ead2", sash: "#c8322a" } },
	fisherB: { build: "king", colours: { ...KING, robe: "#3f6a8a", trim: "#e9b730", hat: "#a8322a", sash: "#f4ead2" } },
	guardian: { build: "queen", colours: { ...QUEEN, robe: "#6b4226", trim: "#c9a24f", wrap: "#8a2f2a", gold: "#c9a24f" }, hide: ["pipe", "bowl"] },
};
const nothing = noOutline(new THREE.MeshBasicMaterial({ visible: false }));
// Life size next to Alkebu: the carved figures are statues, a little taller than life
const PERSON = 0.82;
function person(look, x, z, faceTo = { x: 0, z: 0 }) {
	const { build, colours, hide = [] } = LOOKS[look];
	const mats = new Map();
	const mat = (part) => {
		if (hide.includes(part)) return nothing;
		if (!mats.has(part)) mats.set(part, toon(colours[part] || "#8a6a4a"));
		return mats.get(part);
	};
	const g = build === "queen" ? buildQueen(mat) : buildKing(mat);
	mergeByMaterial(g);
	g.scale.setScalar(PERSON);
	g.position.set(x, height(x, z), z);
	g.rotation.y = Math.atan2(faceTo.x - x, faceTo.z - z);
	scene.add(g);
	occupied.push({ x, z, r: 2.5 });
	block(x, z, 0.55);
	return g;
}
// Turns a figure toward a point, as she comes to talk
const faceToward = (g, x, z) => (g.rotation.y = Math.atan2(x - g.position.x, z - g.position.z));

// The grandfather waits by the relic, where the story begins and ends
const GRANDPA_AT = { x: -5.5, z: 4.5 };
const grandpa = person("grandpa", GRANDPA_AT.x, GRANDPA_AT.z, { x: -9, z: 10 });
for (const sh of SHARDS) sh.figure = person(sh.ep.figure.look, sh.x, sh.z);

// Ndaté Yalla, in stone on her plinth beside the griot, until the sabar brings her back: each rhythm warms her colours
const STONE = new THREE.Color("#a59d92");
const queenMats = new Map();
const queen = buildQueen((part) => {
	if (!queenMats.has(part)) {
		const m = toon("#a59d92");
		m.userData.open = new THREE.Color(QUEEN[part] || "#a59d92");
		queenMats.set(part, m);
	}
	return queenMats.get(part);
});
mergeByMaterial(queen, queen.userData.eyes);
let warmth = 0;
function warmQueen(t) {
	warmth = t;
	for (const m of queenMats.values()) m.color.copy(STONE).lerp(m.userData.open, t);
}
{
	const sh = SHARDS.find((s) => s.ep.challenge === "rhythm");
	const x = sh.x + 2.6, z = sh.z + 1.6, y = height(x, z);
	const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1, 0.5, 12), zoneMat("#7d766d"));
	plinth.position.set(x, y + 0.25, z);
	plinth.castShadow = plinth.receiveShadow = true;
	queen.position.set(x, y + 0.5, z);
	queen.scale.setScalar(0.95);
	queen.rotation.y = Math.atan2(-x, -z);
	scene.add(plinth, queen);
	occupied.push({ x, z, r: 2.5 });
	block(x, z, 1.1);
	sh.statue = queen;
	warmQueen(got.has(sh.id) ? 1 : 0);
}

// The places: the fishermen's camp on the bank, in the legend of the man of the waters, and Nder behind its palisade in 1820
{
	const sh = SHARDS.find((s) => s.ep.challenge === "chase");
	const dark = zoneMat("#4a2d19");
	const bank = (dx, dz, mesh, y = 0, r = 0.8) => {
		const x = sh.x + dx, z = sh.z + dz;
		mesh.position.set(x, height(x, z) + y, z);
		mesh.castShadow = mesh.receiveShadow = true;
		scene.add(mesh);
		occupied.push({ x, z, r: r + 1 });
		block(x, z, r);
		return mesh;
	};
	// Two pirogues pulled up on the sand, a basket of the catch between the quarrelling fishermen
	const pirogue = () => {
		const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 5.5, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI), dark);
		m.scale.set(1, 0.7, 1);
		return m;
	};
	bank(-5, 3.5, pirogue(), 0.5, 1.2).rotation.y = 0.4;
	bank(6, 3.8, pirogue(), 0.5, 1.2).rotation.y = -0.3;
	bank(0.5, 4.2, new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.5, 0.6, 12), zoneMat("#c9a24f")), 0.3, 0.7);
	// The two sides of the quarrel, facing each other over the basket
	const basket = { x: sh.x + 0.5, z: sh.z + 4.2 };
	person("fisherA", sh.x - 1.6, sh.z + 5.6, basket);
	person("fisherA", sh.x - 2.2, sh.z + 3.6, basket);
	person("fisherB", sh.x + 2.8, sh.z + 5.2, basket);
}
// The man of the waters: a figure of light, who rises from the river (js/zone-chase.js)
const waters = (() => {
	const glow = toon("#ffe3a0", { emissive: "#ffb21f", emissiveIntensity: 0.85, transparent: true, opacity: 0 });
	const g = buildKing(() => glow);
	mergeByMaterial(g);
	g.scale.setScalar(PERSON);
	g.visible = false;
	scene.add(g);
	return g;
})();
// Where he comes up, from the fishermen's camp downstream along the river: in the water, a few metres from the bank
const CHASE = [64, 40, 15, -10, -36, -62].map((x) => ({ x, z: riverZ(x) - 2.4 }));
// No trees on the fishermen's camp, nor on the strip of bank she runs along: the palms stand back from it
{
	const camp = SHARDS.find((s) => s.ep.challenge === "chase");
	occupied.push({ x: camp.x, z: camp.z, r: 14 });
	for (let x = CHASE[0].x + 6; x >= CHASE.at(-1).x - 6; x -= 3) occupied.push({ x, z: riverZ(x) - 6.5, r: 3 });
}
function showWaters() {
	// Once the legend is lived, he stays standing on the water where she caught up with him
	const won = got.has(SHARDS.find((s) => s.ep.challenge === "chase").id);
	const p = CHASE.at(-1);
	if (!won) return;
	waters.visible = true;
	waters.position.set(p.x, -1.02, p.z);
	waters.rotation.y = Math.atan2(-p.x, -p.z);
	waters.traverse((o) => o.isMesh && (o.material.opacity = 1));
}
{
	const sh = SHARDS.find((s) => s.ep.challenge === "gates");
	// The town stands behind its guardian, its gate facing her
	const cx = sh.x + 7, cz = sh.z - 7, ring = 9;
	const gap = Math.atan2(sh.z - cz, sh.x - cx);
	const stakes = [];
	for (let i = 0; i < 64; i++) {
		const a = (i / 64) * Math.PI * 2;
		if (Math.abs(Math.atan2(Math.sin(a - gap), Math.cos(a - gap))) < 0.22) continue;
		const x = cx + Math.cos(a) * ring, z = cz + Math.sin(a) * ring;
		stakes.push({ x, z, y: height(x, z), rot: a, s: 0.9 + (i % 3) * 0.08 });
		block(x, z, 0.35);
	}
	scene.add(instances(new THREE.CylinderGeometry(0.13, 0.17, 2.4, 6).translate(0, 1.2, 0), zoneMat("#6b4a2e"), stakes));
	occupied.push({ x: cx, z: cz, r: ring + 3 });
	const homes = [[-3, 2], [2.5, 3], [0, -3.5]].map(([dx, dz], i) => {
		const x = cx + dx, z = cz + dz;
		block(x, z, 2);
		return { x, z, y: height(x, z), rot: i, s: 0.85 };
	});
	scene.add(instances(new THREE.CylinderGeometry(2.1, 2.2, 2.3, 12).translate(0, 1.15, 0), zoneMat("#b9865a"), homes));
	scene.add(instances(new THREE.ConeGeometry(2.9, 2.4, 12).translate(0, 3.4, 0), zoneMat("#c9a24f"), homes));
}

{
	// Over the next episode: an éclat floating above its figure, a soft halo, and a thin beam of light seen from afar
	const c = document.createElement("canvas");
	c.width = c.height = 64;
	const g = c.getContext("2d");
	const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
	grad.addColorStop(0, "rgba(255, 236, 160, 1)");
	grad.addColorStop(0.35, "rgba(255, 210, 90, 0.45)");
	grad.addColorStop(1, "rgba(255, 200, 80, 0)");
	g.fillStyle = grad;
	g.fillRect(0, 0, 64, 64);
	const halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false });
	const crystalGeo = new THREE.OctahedronGeometry(0.42, 0).scale(1, 1.7, 1);
	const crystalMat = new THREE.MeshBasicMaterial({ color: "#ffd86b" });
	// Tall above the trees and untouched by the fog: seen from anywhere in the zone
	// It rises from the éclat over the figure and widens as it goes up, so it still shows at the far end of the zone
	const beamGeo = new THREE.CylinderGeometry(10, 0.45, 220, 16, 1, true).translate(0, 110, 0);
	const beamMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffb21f", transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false }));
	const coreGeo = new THREE.CylinderGeometry(3, 0.16, 220, 10, 1, true).translate(0, 110, 0);
	const coreMat = noOutline(new THREE.MeshBasicMaterial({ color: "#fff1b0", transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, fog: false }));
	halo.fog = false;
	for (const sh of SHARDS) {
		const group = new THREE.Group();
		const crystal = new THREE.Mesh(crystalGeo, crystalMat);
		const glow = new THREE.Sprite(halo);
		glow.scale.setScalar(2.1);
		const beam = new THREE.Mesh(beamGeo, beamMat);
		const core = new THREE.Mesh(coreGeo, coreMat);
		beam.position.y = core.position.y = 0.4;
		beam.frustumCulled = core.frustumCulled = false;
		group.add(crystal, glow, beam, core);
		group.position.set(sh.x, height(sh.x, sh.z) + 3.4, sh.z);
		scene.add(group);
		sh.group = group;
		sh.crystal = crystal;
	}
}
function drawMarkers() {
	const next = story.opened ? current() : null;
	for (const sh of SHARDS) sh.group.visible = sh === next;
	showWaters();
}
drawMarkers();
// The relic's diamonds, top left: one per éclat
const shardsHud = $("shards");
shardsHud.innerHTML = `<span class="zone-shards-name">Relique du Waalo</span>` + SHARDS.map((sh) => `<span class="pip" data-id="${sh.id}" title="${sh.ep.year} · ${sh.name}"></span>`).join("");
function drawShards() {
	SHARDS.forEach((sh, i) => {
		shardsHud.querySelector(`[data-id="${sh.id}"]`).className = "pip" + (got.has(sh.id) ? " done" : " open");
		relic.userData.pieces[i].visible = got.has(sh.id);
	});
	shardsHud.setAttribute("aria-label", `Relique du Waalo : ${got.size} éclat${got.size > 1 ? "s" : ""} de mémoire sur ${SHARDS.length}`);
}
drawShards();
const missing = () => SHARDS.length - got.size;
const missingText = () => `Il manque ${missing()} éclat${missing() > 1 ? "s" : ""} de mémoire`;
function take(sh, show = true) {
	if (!sh || got.has(sh.id)) return;
	got.add(sh.id);
	keepShards();
	drawMarkers();
	if (engine) chime(engine, engine.ctx.currentTime, 1);
	if (!show) return drawShards();
	flyShard({
		name: sh.name,
		target: shardsHud.querySelector(`[data-id="${sh.id}"]`),
		landed: () => {
			drawShards();
			toast(missing() ? `${missingText()} : suis la colonne de lumière` : "La relique est entière : rapporte-la à grand-père !");
		},
	});
}

// ---------- The objects ----------
// The Waalo's three objects (js/objects.js) lie somewhere in the zone, to be searched for: no column of light,
// only a glint once she comes within a few dozen metres. Taking one shows its card and puts it in her bag.
const OBJECT_SPOTS = {
	"waalo-sabar": { x: VILLAGE.x + 3, z: VILLAGE.y - 4 },
	"waalo-calebasse": { x: -40, z: riverZ(-40) - 6 },
	"waalo-pagne": { x: -120, z: 20 },
};
const OBJECTS = objectsOf("saintlouis").map((o) => ({ ...o, ...OBJECT_SPOTS[o.id] }));
const OBJECT_KEY = "alkebu-zone-objects";
const owned = new Set();
try {
	for (const id of JSON.parse(localStorage.getItem(OBJECT_KEY) || "[]")) if (OBJECTS.some((o) => o.id === id)) owned.add(id);
} catch {}
const keepObjects = () => {
	try {
		localStorage.setItem(OBJECT_KEY, JSON.stringify([...owned]));
	} catch {}
};
{
	// Their shapes: a sabar lying on its side, a calebasse turned up, a folded pagne in indigo strips
	const shapes = {
		"waalo-sabar": () => {
			const g = new THREE.Group();
			const body = new THREE.Mesh(new THREE.LatheGeometry([[0.16, 0], [0.2, 0.08], [0.12, 0.38], [0.15, 0.72], [0.21, 0.92], [0.22, 0.96]].map(([x, y]) => new THREE.Vector2(x, y)), 14), zoneMat("#a8652f"));
			const skin = new THREE.Mesh(new THREE.CircleGeometry(0.22, 14).rotateX(-Math.PI / 2).translate(0, 0.96, 0), zoneMat("#efdcb3"));
			g.add(body, skin);
			g.rotation.set(0, 0.6, Math.PI / 2 - 0.15);
			g.position.y = 0.2;
			return g;
		},
		"waalo-calebasse": () => {
			const m = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), zoneMat("#d9a64a", { side: THREE.DoubleSide }));
			m.position.y = 0.3;
			return m;
		},
		"waalo-pagne": () => {
			const c = document.createElement("canvas");
			c.width = 64;
			c.height = 16;
			const g = c.getContext("2d");
			g.fillStyle = "#f4ead2";
			g.fillRect(0, 0, 64, 16);
			g.fillStyle = "#2c4f8f";
			for (let i = 0; i < 8; i++) g.fillRect(i * 8, i % 2 ? 0 : 8, 8, 8);
			const t = new THREE.CanvasTexture(c);
			t.colorSpace = THREE.SRGBColorSpace;
			const m = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.55), zoneMat("#ffffff", { map: t }));
			m.position.y = 0.07;
			m.rotation.y = 0.4;
			return m;
		},
	};
	// A four-pointed twinkle, drawn once
	const c = document.createElement("canvas");
	c.width = c.height = 64;
	const g = c.getContext("2d");
	const glow = g.createRadialGradient(32, 32, 0, 32, 32, 14);
	glow.addColorStop(0, "rgba(255, 250, 225, 1)");
	glow.addColorStop(1, "rgba(255, 230, 150, 0)");
	g.fillStyle = glow;
	g.fillRect(0, 0, 64, 64);
	g.fillStyle = "rgba(255, 246, 216, 0.9)";
	for (const [w, h] of [[3, 30], [30, 3]]) {
		g.beginPath();
		g.ellipse(32, 32, w, h, 0, 0, Math.PI * 2);
		g.fill();
	}
	const glint = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
	for (const o of OBJECTS) {
		const group = new THREE.Group();
		group.add(shapes[o.id]());
		o.glint = new THREE.Sprite(glint.clone());
		o.glint.position.y = 0.8;
		o.glint.scale.setScalar(0.7);
		group.add(o.glint);
		group.position.set(o.x, height(o.x, o.z), o.z);
		group.visible = !owned.has(o.id);
		scene.add(group);
		o.group = group;
		occupied.push({ x: o.x, z: o.z, r: 2.5 });
	}
}

// The trees, the bushes and the grass.
// Each species comes in three shapes grown by code (js/zone-trees.js). Around Alkebu the trees are drawn in full:
// bark, leaves, wind and shadow. Further off, each tree is a picture of itself on two crossed cards, four triangles.
// Which trees are near is sorted again every few metres she walks.
const counts = {};
// The textures load on their own manager: the far trees' pictures are drawn once all of them are in
const textures = new THREE.TextureLoader();
const loaded = new Promise((done) => (textures.manager = new THREE.LoadingManager(done)));
const anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
function texture(url, srgb = true) {
	const t = textures.load(url);
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.anisotropy = anisotropy;
	if (srgb) t.colorSpace = THREE.SRGBColorSpace;
	return t;
}
const barkMaps = {}, leafMaps = {};
for (const k of ["oak", "willow"]) barkMaps[k] = { map: texture(`assets/ez-tree/${k}_color_1k.jpg`), normalMap: texture(`assets/ez-tree/${k}_normal_1k.jpg`, false) };
for (const k of ["ash", "aspen"]) leafMaps[k] = texture(`assets/ez-tree/${k}_color.png`);
leafMaps.palm = palmLeafTexture();

// A tree's picture, drawn from the front and the side, leafy and bare (its leaves shrunk as while grey).
// It is drawn once the textures have arrived; until then the far trees are invisible
const shot = { scene: new THREE.Scene(), camera: new THREE.OrthographicCamera() };
const TILE = touch ? 192 : 256;
function picture(parts, sp, leafColour) {
	const box = new THREE.Box3().setFromBufferAttribute(parts.trunk.attributes.position).union(new THREE.Box3().setFromBufferAttribute(parts.leaves.attributes.position));
	const half = Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) * 1.04;
	const top = box.max.y * 1.03;
	const target = new THREE.WebGLRenderTarget(TILE * 2, TILE * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
	const draw = () => {
		const bare = parts.leaves.clone();
		const p = bare.attributes.position, c = bare.attributes.clump;
		for (let i = 0; i < p.count; i++) p.setXYZ(i, c.getX(i) + (p.getX(i) - c.getX(i)) * 0.32, c.getY(i) + (p.getY(i) - c.getY(i)) * 0.32, c.getZ(i) + (p.getZ(i) - c.getZ(i)) * 0.32);
		const trunk = new THREE.Mesh(parts.trunk, new THREE.MeshBasicMaterial({ map: barkMaps[sp.bark].map, color: sp.barkTint }));
		const leaves = new THREE.Mesh(parts.leaves, new THREE.MeshBasicMaterial({ map: leafMaps[sp.leaves], color: leafColour, alphaTest: 0.5, side: THREE.DoubleSide }));
		shot.scene.add(trunk, leaves);
		const cam = shot.camera;
		Object.assign(cam, { left: -half, right: half, top, bottom: 0, near: -200, far: 200 });
		cam.updateProjectionMatrix();
		const clear = renderer.getClearColor(new THREE.Color()), clearAlpha = renderer.getClearAlpha();
		// See-through around the tree, in the colour of its leaves, so the blurred edges far away are not dark
		renderer.setClearColor(leafColour.clone().multiplyScalar(0.3), 0);
		target.viewport.set(0, 0, TILE * 2, TILE * 2);
		renderer.setRenderTarget(target);
		renderer.clear();
		for (const side of [0, 1]) {
			for (const leafy of [0, 1]) {
				leaves.geometry = leafy ? parts.leaves : bare;
				cam.position.set(side ? 50 : 0, 0, side ? 0 : 50);
				cam.lookAt(0, 0, 0);
				target.viewport.set(side * TILE, leafy * TILE, TILE, TILE);
				renderer.setRenderTarget(target);
				renderer.render(shot.scene, cam);
			}
		}
		renderer.setRenderTarget(null);
		renderer.setClearColor(clear, clearAlpha);
		shot.scene.remove(trunk, leaves);
		trunk.material.dispose();
		leaves.material.dispose();
		bare.dispose();
	};
	// The two crossed cards, showing the leafy views (the shader moves down to the bare ones while grey)
	const g = new THREE.BufferGeometry();
	const w = half, h = top;
	g.setAttribute("position", new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, w, h, 0, -w, h, 0, 0, 0, w, 0, 0, -w, 0, h, -w, 0, h, w], 3));
	g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0.5, 0.5, 0.5, 0.5, 1, 0, 1, 0.5, 0.5, 1, 0.5, 1, 1, 0.5, 1], 2));
	// Lit from above like the ground, so a far tree is as bright as the land around it. Each card is drawn
	// on both faces by its own triangles: a double-sided material would light the back face from below
	g.setAttribute("normal", new THREE.Float32BufferAttribute(Array.from({ length: 8 }, () => [0, 1, 0]).flat(), 3));
	g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 2, 1, 0, 3, 2, 0, 6, 5, 4, 7, 6, 4]);
	return { geometry: g, map: target.texture, draw };
}

// The trees near Alkebu and the far ones
const groves = [];
// The leaf photos are of dark European leaves: the Sahel's are paler
const LEAF_GAIN = 1.4;
// `block`: she bumps into the trunks; `bend`: the plant leans away from her instead (the bushes)
function grove(name, n, seed, opts, { near = Q.near, shadow = true, bend = 0, solid = true } = {}) {
	const sp = SPECIES[name];
	const spots = scatter(n, seed, opts);
	counts[name] = spots.length;
	const shapes = sp.variants(3);
	const leafColour = new THREE.Color(sp.leafTint).multiplyScalar(LEAF_GAIN);
	const bark = noOutline(zoneMat(sp.barkTint, { painted: true, wind: true, bend, bendSoft: true, ...barkMaps[sp.bark] }));
	const leaf = noOutline(zoneMat(leafColour, { painted: true, wind: true, crown: true, bend, bendSoft: true, map: leafMaps[sp.leaves], alphaTest: 0.5, side: THREE.DoubleSide }));
	shapes.forEach((parts, k) => {
		const mine = spots.filter((_, i) => i % shapes.length === k);
		if (!mine.length) return;
		const matrices = new Float32Array(mine.length * 16);
		mine.forEach((o, i) => _m.compose(_p.set(o.x, o.y, o.z), _q.setFromAxisAngle(UP, o.rot), _s.setScalar(o.s)).toArray(matrices, i * 16));
		const pic = picture(parts, sp, leafColour);
		// The trunk's width at the foot, for bumping into it
		if (solid) {
			const p = parts.trunk.attributes.position;
			let foot = 0;
			for (let i = 0; i < p.count; i++) if (p.getY(i) < 1) foot = Math.max(foot, Math.hypot(p.getX(i), p.getZ(i)));
			for (const o of mine) block(o.x, o.z, foot * o.s * 0.92);
		}
		loaded.then(pic.draw);
		const meshes = {
			trunk: new THREE.InstancedMesh(parts.trunk, bark, mine.length),
			leaves: new THREE.InstancedMesh(parts.leaves, leaf, mine.length),
			far: new THREE.InstancedMesh(pic.geometry, noOutline(zoneMat("#ffffff", { painted: true, picture: true, map: pic.map, alphaTest: 0.45 })), mine.length),
		};
		for (const m of [meshes.trunk, meshes.leaves]) {
			m.castShadow = shadow && Q.shadow > 0;
			m.receiveShadow = Q.shadow > 0;
			m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), near + 25);
			m.count = 0;
		}
		meshes.far.receiveShadow = Q.shadow > 0;
		meshes.far.frustumCulled = false;
		meshes.far.count = 0;
		scene.add(meshes.trunk, meshes.leaves, meshes.far);
		groves.push({ name, spots: mine, matrices, meshes, near2: near * near });
	});
}
// Sorts the trees into near and far around a point, when it has moved a few metres since the last time
const sortedAt = new THREE.Vector3(1e9, 0, 0);
function sortGroves(at) {
	if (sortedAt.distanceToSquared(at) < 9) return;
	sortedAt.copy(at);
	for (const { spots, matrices, meshes, near2 } of groves) {
		let n = 0, f = 0;
		const trunkArr = meshes.trunk.instanceMatrix.array, leafArr = meshes.leaves.instanceMatrix.array, farArr = meshes.far.instanceMatrix.array;
		for (let i = 0; i < spots.length; i++) {
			const m = matrices.subarray(i * 16, i * 16 + 16);
			if ((spots[i].x - at.x) ** 2 + (spots[i].z - at.z) ** 2 < near2) {
				trunkArr.set(m, n * 16);
				leafArr.set(m, n * 16);
				n++;
			} else farArr.set(m, f++ * 16);
		}
		meshes.trunk.count = meshes.leaves.count = n;
		meshes.far.count = f;
		meshes.trunk.instanceMatrix.needsUpdate = meshes.leaves.instanceMatrix.needsUpdate = meshes.far.instanceMatrix.needsUpdate = true;
		meshes.trunk.boundingSphere.center.copy(at);
		meshes.leaves.boundingSphere.center.copy(at);
	}
}
grove("baobab", Q.baobab, 11, { r: 5 });
grove("acacia", Q.acacia, 12, { r: 3.5 });
grove("palm", Q.palm, 13, { r: 2.4, river: true, inRiver: 7 });
grove("bush", Q.bush, 14, { r: 1, plaza: 14, path: 2 }, { near: Q.near * 0.7, shadow: false, bend: 1.0, solid: false });
{
	const tufts = scatter(Q.grass, 15, { r: 0, plaza: 6, path: 1.4, inRiver: 5, keep: false });
	counts.herbe = tufts.length;
	scene.add(patches(tuft(), noOutline(zoneMat("#ffffff", { wind: true, bend: 1, side: THREE.DoubleSide })), tufts, { shadow: false, tints: (o) => new THREE.Color("#b5a457").lerp(new THREE.Color("#7f9e4a"), o.tint) }, 95));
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
// She starts beside her grandfather, by the relic
const START = { x: -9, z: 10 };
const player = { pos: new THREE.Vector3(START.x, 0, START.z), facing: Math.atan2(GRANDPA_AT.x - START.x, GRANDPA_AT.z - START.z), move: 0 };
const orbit = { yaw: player.facing + Math.PI + 0.3, pitch: 0.36, dist: 9 };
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
		const next = _p.set(nx, 0, nz);
		unblock(next);
		if (Math.hypot(next.x, next.z) < R - 8 && Math.abs(next.z - riverZ(next.x)) > 4.5) player.pos.set(next.x, 0, next.z);
		else if (Math.hypot(nx, nz) >= R - 8) toast("L'Oubli recouvre encore le reste du royaume");
		let d = Math.atan2(move.x, move.z) - player.facing;
		d = Math.atan2(Math.sin(d), Math.cos(d));
		player.facing += d * Math.min(1, dt * 12);
	}
}
// Where she stands, every frame: also while she talks or plays, when she does not walk
function place() {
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
// `action`: false when there is nothing to press yet (the relic still missing pieces): the key is not shown
function prompt(text, action = true) {
	const el = $("prompt");
	if (text) el.querySelector("span").textContent = text;
	el.classList.toggle("on", !!text);
	el.classList.toggle("no-key", !action);
}

// Where the pagne sits on her (metres from her feet)
const PAGNE = { y: 0.81, h: 0.44, top: 0.27, bottom: 0.45, z: 0.03 };

// ---------- The bag ----------
const bagBtn = $("bag-btn"), bagEl = $("bag");
let bagOpen = false;
const KIND = { héros: "Objet de héros", trésor: "Trésor du quotidien" };
function drawBag(fresh = null) {
	bagBtn.querySelector("b").textContent = `${owned.size}/${OBJECTS.length}`;
	bagEl.querySelector("h2").textContent = fresh ? `Tu as trouvé ${fresh.name} !` : "Le sac d'Alkebu";
	$("bag-list").innerHTML = OBJECTS.map((o) =>
		owned.has(o.id)
			? `<article class="bag-item${fresh === o ? " new" : ""}"><div class="bag-icon">${o.icon}</div><div><small>${KIND[o.kind]} · ${o.era}</small><h3>${cap(o.name)}</h3><p>${o.about}</p><p class="bag-use"><b>Dans le jeu :</b> ${o.use}</p></div></article>`
			: `<article class="bag-item missing"><div class="bag-icon">?</div><div><small>${KIND[o.kind]}</small><h3>Encore à trouver</h3><p>${o.where}</p></div></article>`
	).join("");
}
function showBag(open, fresh = null) {
	bagOpen = open;
	if (open) drawBag(fresh);
	bagEl.hidden = !open;
	if (open) prompt(null);
}
drawBag();
function takeObject(o) {
	if (!o || owned.has(o.id)) return;
	owned.add(o.id);
	keepObjects();
	o.group.visible = false;
	if (engine) chime(engine, engine.ctx.currentTime, 0.8);
	dress();
	showBag(true, o);
}
// The pagne, once found: she wears it knotted at the waist, in the Waalo's indigo strips
const pagneWrap = (() => {
	const c = document.createElement("canvas");
	c.width = 128;
	c.height = 32;
	const g = c.getContext("2d");
	g.fillStyle = "#f4ead2";
	g.fillRect(0, 0, 128, 32);
	g.fillStyle = "#2c4f8f";
	for (let i = 0; i < 16; i++) g.fillRect(i * 8, i % 2 ? 0 : 16, 8, 16);
	g.fillStyle = "#c8322a";
	g.fillRect(0, 29, 128, 3);
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.wrapS = THREE.RepeatWrapping;
	t.repeat.x = 2;
	const m = new THREE.Mesh(new THREE.CylinderGeometry(PAGNE.top, PAGNE.bottom, PAGNE.h, 20, 1, true), toon("#ffffff", { map: t, side: THREE.DoubleSide }));
	m.position.set(0, PAGNE.y, PAGNE.z);
	m.castShadow = true;
	m.visible = false;
	alkebu.group.add(m);
	return m;
})();
function dress() {
	pagneWrap.visible = owned.has("waalo-pagne");
}
dress();
// The sabar's rhythm points to where the story goes on: the next episode, or the relic once whole.
// An arrow that beats like the drum
const guideEl = $("guide");
function guide() {
	// While she runs after the man of the waters, it shows where he is, sabar or not
	const chasing = playing?.inWorld && !talk && ["up", "wait"].includes(playing.ch.state);
	const busy = bagOpen || talk || playing || !endEl.hidden || !story.opened;
	const on = chasing || (owned.has("waalo-sabar") && !freed && !freeing && started && !busy);
	guideEl.classList.toggle("on", on);
	if (!on) return;
	const best = chasing ? playing.ch.target() : current() || { x: 0, z: 0 };
	const bestD = Math.hypot(best.x - player.pos.x, best.z - player.pos.z);
	// In the camera's frame: ahead is up on the screen
	const dx = best.x - player.pos.x, dz = best.z - player.pos.z;
	const fx = -Math.sin(orbit.yaw), fz = -Math.cos(orbit.yaw);
	const a = Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz);
	guideEl.style.setProperty("--a", `${a.toFixed(3)}rad`);
	guideEl.querySelector("span").textContent = `${Math.round(bestD)} m`;
}

// ---------- Talking ----------
// The dialogue box of the game (css/style.css): a speaker, a line, a painted face for those who have one.
// E, Enter, Space or a touch on the box goes on; a line stays at least a moment, so mashing a key skips nothing.
const dialogEl = $("dialog");
dialogEl.addEventListener("click", () => input.press("Enter"));
if (touch) dialogEl.querySelector(".next").textContent = "Touche pour continuer";
for (const src of Object.values(FACES)) new Image().src = src;
let talk = null;
let lineAt = 0;
// `at`: the figure she talks to (she turns to it, it turns to her)
function say(lines, onEnd = null, at = null) {
	if (!lines?.length) return onEnd?.();
	talk = { lines, i: 0, onEnd };
	if (at) {
		player.facing = Math.atan2(at.position.x - player.pos.x, at.position.z - player.pos.z);
		alkebu.group.rotation.set(0, player.facing, 0);
		// The queen turns to her once awake, not while she is stone
		if (at !== queen || warmth === 1) faceToward(at, player.pos.x, player.pos.z);
		// The camera comes round behind her, a little to the side, so both of them show
		orbit.yaw = Math.atan2(player.pos.x - at.position.x, player.pos.z - at.position.z) + 0.55;
		orbit.pitch = Math.min(orbit.pitch, 0.4);
		alkebu.lookAt(new THREE.Vector3(at.position.x, at.position.y + 2, at.position.z));
	}
	prompt(null);
	showLine();
	dialogEl.classList.add("on");
}
function showLine() {
	lineAt = performance.now();
	const [who, text] = talk.lines[talk.i];
	const face = dialogEl.querySelector(".face");
	const src = FACES[who];
	dialogEl.classList.toggle("has-face", !!src);
	if (src && !face.src.endsWith(src)) {
		face.src = src;
		face.classList.remove("pop");
		void face.offsetWidth;
		face.classList.add("pop");
	}
	// A line with no speaker is the narrator's: where and when we are
	dialogEl.classList.toggle("narrator", !who);
	dialogEl.querySelector(".speaker").textContent = who || "";
	dialogEl.querySelector(".line").textContent = text;
	dialogEl.classList.toggle("alkebu", who === "Alkebu");
}
function advanceTalk() {
	if (performance.now() - lineAt < 350) return;
	talk.i++;
	if (talk.i < talk.lines.length) return showLine();
	dialogEl.classList.remove("on");
	alkebu.lookAt(null);
	const { onEnd } = talk;
	talk = null;
	onEnd?.();
}
// "Parler à l'envoyé", "Parler au griot": French joins à and le
function talkTo(name) {
	const [first, ...rest] = name.split(" ");
	const tail = rest.join(" ");
	if (first === "Le") return `Parler au ${tail}`;
	if (first === "Les") return `Parler aux ${tail}`;
	if (/^L'/.test(name)) return `Parler à l'${name.slice(2)}`;
	return `Parler à ${first.charAt(0).toLowerCase() + first.slice(1)}${tail ? " " + tail : ""}`;
}
function begin() {
	if (story.opened) return;
	say(OPENING, () => {
		story.opened = true;
		keepStory();
		drawMarkers();
		toast("Suis la colonne de lumière");
	}, grandpa);
}
function talkToGrandpa() {
	if (!story.opened) return begin();
	if (freed) return say(GRANDPA_HINTS.freed, null, grandpa);
	const next = current();
	say(next ? GRANDPA_HINTS.next(next.ep) : GRANDPA_HINTS.whole, null, grandpa);
}

// ---------- The episodes ----------
// Talking to the figure of the next episode tells its story, then its challenge opens on a panel (js/zone-challenges.js).
// Won: the figure tells what came of it, and its éclat flies to the relic. Lost: a word, and it starts again.
// Escape leaves it: she can come back and try again.
const panel = $("challenge");
let playing = null;
function talkToFigure(sh) {
	const { ep } = sh;
	const who = sh.statue && got.has(sh.id) ? sh.statue : sh.figure;
	if (got.has(sh.id)) return say(ep.after, null, who);
	if (!story.opened || current() !== sh) return say(ep.early, null, who);
	const lines = [...ep.intro];
	if (ep.bonus && owned.has(ep.bonus.object)) lines.splice(lines.length - 1, 0, ep.bonus.line);
	say(lines, () => play(sh), who);
}
function play(sh) {
	const { ep } = sh;
	if (ep.challenge === "chase") return chase(sh);
	panel.querySelector(".zc-year").textContent = ep.year;
	panel.querySelector("h2").textContent = ep.title;
	panel.hidden = false;
	panel.dataset.kind = ep.challenge;
	// The column of light would stand in the way of what she watches
	sh.group.visible = false;
	prompt(null);
	const ch = createChallenge(ep.challenge, {
		root: panel.querySelector(".zc-body"),
		engine,
		bonus: !!(ep.bonus && owned.has(ep.bonus.object)),
		onProgress: (t) => sh.statue && warmQueen(t * 0.6),
		onWin: () => {
			stopPlaying();
			sh.group.visible = false;
			if (sh.statue) warmQueen(1);
			if (engine) sting(engine, true);
			say(ep.won, () => take(sh), sh.statue || sh.figure);
		},
		onLose: () => {
			stopPlaying();
			say(ep.lost.length ? ep.lost : [[ep.figure.name, "On recommence ?"]], () => play(sh), sh.figure);
		},
	});
	playing = { sh, ch };
}
// The first episode is played in the zone itself: she runs along the river after the man of the waters
function chase(sh) {
	const { ep } = sh;
	sh.group.visible = false;
	prompt(null);
	// The camera turns to the river, where he rises
	const p = CHASE[0];
	orbit.yaw = Math.atan2(player.pos.x - p.x, player.pos.z - p.z) + 0.35;
	orbit.pitch = 0.3;
	orbit.dist = Math.min(orbit.dist, 9);
	player.facing = Math.atan2(p.x - player.pos.x, p.z - player.pos.z);
	const ch = createChase({
		scene,
		player,
		height,
		riverZ,
		man: waters,
		legs: CHASE,
		engine,
		bonus: !!(ep.bonus && owned.has(ep.bonus.object)),
		hud: $("chase"),
		onRisen: () =>
			say(ep.risen, () => {
				ch.run();
				// The camera turns to where he will come up next: downstream, along the river
				const to = CHASE[1];
				orbit.yaw = Math.atan2(player.pos.x - to.x, player.pos.z - to.z);
				orbit.pitch = 0.32;
			}, waters),
		onProgress: () => {},
		onWin: () => {
			stopPlaying();
			sh.group.visible = false;
			say(ep.won, () => take(sh), waters);
		},
		onLose: () => {
			stopPlaying();
			say(ep.lost, () => {
				// Back to the fishermen's camp, where he rises again
				const at = unblockAt(sh.x - 1.5, sh.z - 2);
				player.pos.set(at.x, 0, at.z);
				chase(sh);
			}, sh.figure);
		},
	});
	playing = { sh, ch, inWorld: true };
}
const unblockAt = (x, z) => {
	const p = new THREE.Vector3(x, 0, z);
	unblock(p);
	return p;
};
function stopPlaying() {
	if (!playing) return;
	playing.ch.stop();
	panel.hidden = true;
	playing = null;
	drawMarkers();
}
function quitPlaying() {
	const { sh } = playing;
	stopPlaying();
	if (sh.statue) warmQueen(0);
	const again = talkTo(sh.ep.figure.name);
	toast(`Reviens quand tu veux : ${again.charAt(0).toLowerCase() + again.slice(1)} pour reprendre`);
}

// ---------- The end of the zone ----------
// Once the colour is back, the grandfather says what she has done, then a card sums it up
const endEl = $("end");
function showEnd() {
	story.ended = true;
	keepStory();
	$("end-list").innerHTML = SHARDS.map((sh) => `<li><b>${sh.ep.year}</b> ${sh.ep.title}<small>Éclat : ${sh.name}</small></li>`).join("");
	$("end-objects").textContent = owned.size === OBJECTS.length ? "Tu as trouvé les trois objets du Waalo." : `Objets trouvés : ${owned.size} sur ${OBJECTS.length}. Les autres t'attendent encore quelque part dans la zone.`;
	endEl.hidden = false;
	prompt(null);
}
function closeEnd() {
	endEl.hidden = true;
}
$("end-stay").addEventListener("click", closeEnd);
$("end-again").addEventListener("click", () => {
	closeEnd();
	regrey();
	story.opened = false;
	keepStory();
	player.pos.set(START.x, 0, START.z);
	drawMarkers();
	begin();
});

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
	got.clear();
	keepShards();
	story.ended = false;
	keepStory();
	drawMarkers();
	drawShards();
	warmQueen(0);
	stopPlaying();
	waters.visible = false;
	owned.clear();
	keepObjects();
	for (const o of OBJECTS) o.group.visible = true;
	drawBag();
	dress();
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
	$("perf").innerHTML = `<b>${fps.toFixed(0)} i/s</b>  ${ms.toFixed(1)} ms (pire ${(worst * 1000).toFixed(0)})\nappels ${info.calls} · ${(info.triangles / 1000).toFixed(0)} k triangles\nqualité ${qName} · ${renderer.getPixelRatio()}× · ${innerWidth}×${innerHeight}\n${total} plantes et arbres\nzone ${R * 2} m · ${freed ? "libérée" : freeing ? "la couleur revient…" : "grise"} · éclats ${got.size}/${SHARDS.length} · objets ${owned.size}/${OBJECTS.length}`;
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
	const goOn = ["KeyE", "Enter", "Space"].some((k) => inp.pressed.has(k));
	if (!started) {
		// The start card is up
	} else if (talk) {
		if (goOn) advanceTalk();
	} else if (playing) {
		// The challenge has its own keys; Escape (or the ×) leaves it. The chase is run in the zone: she walks
		if (playing.inWorld && !["rise", "risen"].includes(playing.ch.state)) walk(dt);
		if (inp.pressed.has("Escape")) quitPlaying();
	} else if (!endEl.hidden) {
		if (goOn || inp.pressed.has("Escape")) closeEnd();
	} else if (bagOpen) {
		// The bag is open: she waits, the same keys close it
		if (["KeyI", "KeyE", "Enter", "Escape", "Space"].some((k) => inp.pressed.has(k))) showBag(false);
	} else {
		walk(dt);
		if (inp.pressed.has("KeyR")) regrey();
		if (inp.pressed.has("KeyI")) showBag(true);
		const act = inp.pressed.has("KeyE") || inp.pressed.has("Enter");
		const near = Math.hypot(player.pos.x, player.pos.z) < 5;
		const found = OBJECTS.find((o) => !owned.has(o.id) && Math.hypot(player.pos.x - o.x, player.pos.z - o.z) < 2.2);
		// Who stands near enough to talk to: the figure of an episode (or the queen beside hers), the grandfather
		const by = (g, r = 3) => Math.hypot(player.pos.x - g.position.x, player.pos.z - g.position.z) < r;
		const who = SHARDS.find((sh) => by(sh.figure) || (sh.statue && by(sh.statue, 3.4)));
		const nearGrandpa = by(grandpa, 2.8);
		if (found) {
			prompt(`Prendre ${found.name}`);
			if (act) takeObject(found);
		} else if (who) {
			const queenAwake = who.statue && got.has(who.id);
			prompt(queenAwake ? "Parler à Ndaté Yalla" : talkTo(who.ep.figure.name));
			if (act) talkToFigure(who);
		} else if (nearGrandpa) {
			prompt("Parler à grand-père");
			if (act) talkToGrandpa();
		} else if (!freed && !freeing) {
			prompt(near ? (missing() ? missingText() : "Libérer la relique") : null, !missing());
			if (near && !missing() && act) free_();
		} else prompt(null);
	}
	if (playing?.inWorld) playing.ch.update(dt);
	if (talk || bagOpen || (playing && !playing.inWorld) || (playing?.inWorld && ["rise", "risen"].includes(playing.ch.state))) player.move = 0;
	place();
	alkebu.update(dt, player.move);
	follow(dt, inp);
	for (const sh of SHARDS) {
		if (!sh.group.visible) continue;
		sh.crystal.rotation.y += dt * 1.3;
		sh.crystal.position.y = Math.sin(windTime.value * 2 + sh.x) * 0.15;
	}
	// An object glints only once she is near enough to look around for it
	for (const o of OBJECTS) {
		if (!o.group.visible) continue;
		const d = Math.hypot(player.pos.x - o.x, player.pos.z - o.z);
		o.glint.visible = d < 35;
		o.glint.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(windTime.value * 3 + o.x));
	}
	guide();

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
			// The grandfather has watched the colour come back: he speaks, then the card ends the zone
			if (!story.ended) say(ENDING, showEnd, grandpa);
		}
	}
	const alive = Math.min(1, wave.value / (R + 40));
	scene.background.copy(SKY_GREY).lerp(SKY_ALIVE, alive);
	scene.fog.color.copy(FOG_GREY).lerp(FOG_ALIVE, alive);
	hemi.intensity = 1.2 + 0.5 * alive;
	sun.intensity = 1.4 + 1.2 * alive;
	relic.userData.glass.color.set(freed || freeing ? "#ffd36a" : "#c9c4b8");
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
	// The trees around her in full, the others as pictures
	sortGroves(player.pos);
	uPlayer.value.copy(player.pos);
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
	begin();
	// ?muet: no sound at all (test windows)
	if (params.has("muet")) return;
	engine = getEngine();
	air = windBed(engine);
	air.set(1, 2);
	soundtrack = createSoundtrack();
}
$("go").addEventListener("click", enter);
if (params.has("auto")) $("start").hidden = true;
if (started) begin();
camPos.set(player.pos.x + Math.sin(orbit.yaw) * 9, 5, player.pos.z + Math.cos(orbit.yaw) * 9);

// For checks from the console and the test scripts
window.zone = {
	peek: () => ({ fps: +fps.toFixed(1), ms: +ms.toFixed(2), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, wave: +wave.value.toFixed(1), freed, quality: qName, counts }),
	free: () => {
		story.opened = true;
		for (const sh of SHARDS) take(sh, false);
		player.pos.set(2, 0, 2);
		free_();
	},
	// The story: where it stands, going on with a line, playing or winning an episode as if she had
	story: () => ({ ...story, next: current()?.id || null, talking: talk ? talk.lines[talk.i] : null, playing: playing?.sh.id || null, end: !endEl.hidden }),
	next: () => talk && ((lineAt = 0), advanceTalk()),
	skipTalk: () => {
		while (talk) (lineAt = 0), advanceTalk();
	},
	talkTo: (id) => (id === "grandpa" ? talkToGrandpa() : talkToFigure(SHARDS.find((sh) => sh.id === id))),
	play: (id) => play(SHARDS.find((sh) => sh.id === id)),
	win: () => playing && playing.ch.win?.(),
	// The chase: where she has to run to, and where it stands ("rise", "up", "wait", "down", "gone", "done")
	chaseTarget: () => (playing?.inWorld ? playing.ch.target() : null),
	chaseState: () => (playing?.inWorld ? playing.ch.state : null),
	// The éclats: where they are, which are found, and taking one as if she walked into it
	shards: () => SHARDS.map(({ id, name, x, z }) => ({ id, name, x, z, got: got.has(id) })),
	grandpa: () => ({ x: grandpa.position.x, z: grandpa.position.z }),
	// The objects: where they lie, which are in the bag; taking one as if she pressed E beside it
	objects: () => OBJECTS.map(({ id, name, x, z }) => ({ id, name, x, z, owned: owned.has(id) })),
	takeObject: (id) => takeObject(OBJECTS.find((o) => o.id === id)),
	bag: (open = true) => showBag(open),
	take: (id) => take(SHARDS.find((sh) => sh.id === id)),
	regrey,
	player,
	orbit,
	// The spots of a species (checks of the bushes bending, the trunks blocking)
	spots: (name) => groves.filter((g) => g.name === name).flatMap((g) => g.spots),
	// The trunk nearest to a point, and where a step into it would leave her
	nearestBlock: (x, z) => [...blocks.values()].flat().reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)),
	unblock: (x, z) => {
		const p = new THREE.Vector3(x, 0, z);
		unblock(p);
		return { x: p.x, z: p.z };
	},
};
frame();
