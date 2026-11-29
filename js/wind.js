// The wind of the relic: palm fronds, tree crowns, shawls, sleeves, a mane and a tail move with it.
// Each vertex carries a `sway` weight, its reach in the wind (0 for what stands still, a few centimetres at a frond tip),
// and the vertex shader moves it. The ink outline, drawn by its own material, gets the same push so the line follows.
import * as THREE from "three";

// Seconds of wind, advanced by the game loop
export const windTime = { value: 0 };
// For what is always in the wind (the decor)
export const ALWAYS = { value: 1 };

const CHUNK = /* glsl */ `
attribute float sway;
uniform float windTime;
uniform float windAmount;
vec3 windOffset(vec3 p, float s) {
	if (s <= 0.0) return vec3(0.0);
	// Neighbouring things move a little out of step, and the wind comes in slow gusts
	float ph = dot(p.xz, vec2(0.37, 0.53));
	float gust = 0.55 + 0.45 * sin(windTime * 0.41 + ph * 0.13);
	vec3 push = vec3(
		0.45 + sin(windTime * 1.7 + ph) * 0.75 + sin(windTime * 4.3 + ph * 2.1) * 0.18,
		sin(windTime * 2.3 + ph * 1.3) * 0.22,
		cos(windTime * 1.3 + ph * 0.8) * 0.5
	);
	return push * s * gust * windAmount;
}
`;

function inject(shader, amount) {
	shader.uniforms.windTime = windTime;
	shader.uniforms.windAmount = amount;
	shader.vertexShader = shader.vertexShader
		.replace("#include <common>", "#include <common>\n" + CHUNK)
		.replace("#include <begin_vertex>", "#include <begin_vertex>\n\ttransformed += windOffset(transformed, sway);");
}

// A material whose vertices follow the wind, as strongly as amount.value (0 still, 1 full)
export function windy(mat, amount = ALWAYS) {
	mat.onBeforeCompile = (shader) => inject(shader, amount);
	mat.customProgramCacheKey = () => "windy";
	mat.userData.windy = true;
	mat.userData.windAmount = amount;
	return mat;
}

// The ink outline replaces the mesh's material for its own pass: give that material the same wind
function outlineInWind(renderer, scene, camera, geometry, material) {
	if (material.userData.windy || material.type !== "OutlineEffect") return;
	const amount = this.userData.wind;
	material.onBeforeCompile = (shader) => inject(shader, amount);
	material.customProgramCacheKey = () => "windy-outline";
	material.userData.windy = true;
	material.needsUpdate = true;
}
export function windyMesh(mesh, amount = ALWAYS) {
	mesh.userData.wind = amount;
	mesh.onBeforeRender = outlineInWind;
	return mesh;
}

// Gives a geometry its sway weights: amp at the far end, growing from nothing along the axis `dir`
// from `from` to `from + dir * len` (in the geometry's own coordinates). `pow` bends the growth.
export function swayAlong(geo, from, dir, len, amp, pow = 1.6) {
	const pos = geo.attributes.position;
	const w = new Float32Array(pos.count);
	const d = dir.clone().normalize();
	const p = new THREE.Vector3();
	for (let i = 0; i < pos.count; i++) {
		p.fromBufferAttribute(pos, i).sub(from);
		const t = Math.min(1, Math.max(0, p.dot(d) / len));
		w[i] = amp * Math.pow(t, pow);
	}
	geo.setAttribute("sway", new THREE.BufferAttribute(w, 1));
	return geo;
}

// Above height `base`, a crown moves more the higher it is: a tree, a frond, a tuft of grass
export const swayUp = (geo, base, height, amp, pow = 1.6) => swayAlong(geo, new THREE.Vector3(0, base, 0), new THREE.Vector3(0, 1, 0), height, amp, pow);

// Every geometry merged together must carry the same attributes: still parts get a weight of 0
export function stillIfUnset(geo) {
	if (!geo.attributes.sway) geo.setAttribute("sway", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
	return geo;
}
