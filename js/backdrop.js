// Painted backdrops, like a theatre flat: a wooden panel rises behind the statue when the challenge starts.
// The painting stays grey until the statue takes its colours back, then it comes alive with her.
import * as THREE from "three";
import { toon } from "./toon.js";

const FILES = {
	saintlouis: "assets/backdrop-saintlouis.webp",
	louga: "assets/backdrop-louga.webp",
	diourbel: "assets/backdrop-diourbel.webp",
	thies: "assets/backdrop-thies.webp",
	dakar: "assets/backdrop-dakar.webp",
};
const HEIGHT = 6;
const RISE = 1.6;

const loader = new THREE.TextureLoader();

// The colour slider is material.color.r, so the challenges can drive it with setPaint like any statue part
function paintingMaterial(url, onLoad) {
	const map = loader.load(url, onLoad);
	map.colorSpace = THREE.SRGBColorSpace;
	map.anisotropy = 4;
	const mat = new THREE.MeshBasicMaterial({ map, color: 0x000000, fog: false });
	mat.userData.locked = new THREE.Color(0, 0, 0);
	mat.userData.open = new THREE.Color(1, 1, 1);
	mat.onBeforeCompile = (shader) => {
		shader.fragmentShader = shader.fragmentShader.replace(
			"#include <map_fragment>",
			`vec4 texel = texture2D( map, vMapUv );
			float grey = dot( texel.rgb, vec3( 0.3, 0.59, 0.11 ) );
			vec3 stone = mix( vec3( grey ), vec3( 0.42, 0.44, 0.52 ), 0.35 ) * 0.9;
			diffuseColor = vec4( mix( stone, texel.rgb, diffuse.r ), 1.0 );`,
		);
	};
	return mat;
}

export function createBackdrops(world) {
	const list = new Map();

	for (const [id, url] of Object.entries(FILES)) {
		const region = world.regions.get(id);
		if (!region) continue;
		// Width follows the picture once it has loaded, 21:9 until then
		let size = () => {};
		const painting = paintingMaterial(url, (t) => size(HEIGHT * (t.image.width / t.image.height)));
		const wood = toon("#6b4326");
		const back = toon("#b48a5a");
		const group = new THREE.Group();
		const pivot = new THREE.Group();
		group.add(pivot);
		const panel = new THREE.Group();
		pivot.add(panel);

		const face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), painting);
		face.position.z = 0.09;
		const board = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.16), back);
		board.castShadow = true;
		const rails = [0, 1, 2, 3].map(() => {
			const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.3), wood);
			m.castShadow = true;
			return m;
		});
		const legs = [-1, 1].map(() => {
			const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.2, 0.3), wood);
			m.rotation.x = -0.45;
			m.castShadow = true;
			return m;
		});
		panel.add(board, face, ...rails, ...legs);

		size = (w) => {
			const h = HEIGHT;
			face.scale.set(w, h, 1);
			board.scale.set(w + 0.2, h + 0.2, 1);
			const t = 0.32;
			rails[0].scale.set(w + 0.6, t, 1);
			rails[0].position.set(0, h / 2 + t / 2, 0.05);
			rails[1].scale.set(w + 0.6, t, 1);
			rails[1].position.set(0, -h / 2 - t / 2, 0.05);
			rails[2].scale.set(t, h, 1);
			rails[2].position.set(-w / 2 - t / 2, 0, 0.05);
			rails[3].scale.set(t, h, 1);
			rails[3].position.set(w / 2 + t / 2, 0, 0.05);
			legs[0].position.set(-w * 0.32, -h / 2 + 0.6, -0.7);
			legs[1].position.set(w * 0.32, -h / 2 + 0.6, -0.7);
			panel.position.y = h / 2 + 0.4;
		};
		size(HEIGHT * (21 / 9));

		group.visible = false;
		region.group.add(group);
		list.set(id, { region, group, pivot, panel, painting, raised: 0, target: 0, width: () => face.scale.x });
	}

	return {
		// The statue's last colour stage takes the painting along
		paintable(id) {
			return list.get(id)?.painting || null;
		},
		// Stand the flat behind the statue, seen from where Alkebu stands
		// `instant`: already standing (a saved game), without the pop-up
		raise(id, from, distance = 9, instant = false) {
			const b = list.get(id);
			if (!b) return;
			const dir = new THREE.Vector3(from.x - b.region.spot.x, 0, from.z - b.region.spot.z);
			if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
			dir.normalize();
			b.group.position.copy(b.region.spot).addScaledVector(dir, -distance);
			b.group.rotation.y = Math.atan2(dir.x, dir.z);
			if (!b.group.visible) {
				b.group.visible = true;
				b.raised = 0;
				// The camera must not go through it, and Alkebu must not walk through it
				b.region.blockers.push(...b.panel.children);
				world.landmarks.blockers.push(...b.panel.children);
				const side = new THREE.Vector3(dir.z, 0, -dir.x);
				const half = b.width() / 2;
				for (let s = -half; s <= half; s += 1.2) {
					const p = b.group.position.clone().addScaledVector(side, s);
					b.region.colliders.push({ x: p.x, z: p.z, r: 0.7 });
					world.landmarks.volumes.push({ x: p.x, z: p.z, r: 0.7, y0: 0, y1: HEIGHT + 1 });
				}
			}
			b.target = 1;
			if (instant) {
				b.raised = 1;
				b.pivot.rotation.x = 0;
			}
		},
		update(dt) {
			for (const b of list.values()) {
				if (!b.group.visible || b.raised >= b.target) continue;
				b.raised = Math.min(b.target, b.raised + dt / RISE);
				// Springs up out of the ground with a little overshoot, like a pop-up book
				const k = b.raised;
				const ease = 1 - Math.pow(1 - k, 3) + Math.sin(k * Math.PI) * 0.08;
				b.pivot.rotation.x = -(1 - Math.min(1, ease)) * (Math.PI / 2);
			}
		},
	};
}
