// The Waalo's first episode, played in the zone itself: the man of the waters (the legend of Ndiadiane Ndiaye).
// He rises from the river in a column of light, shares the fish, then dives. He comes up again further along the
// river, again and again: Alkebu runs along the bank to reach him before he dives once more. Golden fish flop
// on the bank on the way, each one gives a little more time. Three breaths: each time he gets away, one is lost.
//
// createChase({ scene, player, height, riverZ, man, legs, engine, bonus, hud, onRisen, onProgress, onWin, onLose })
//   man    his figure (a THREE.Group, its materials transparent): this module moves it and fades it
//   legs   where he comes up, in order: [{ x, z }] in the water, first the spot where he rises
//   hud    the element that shows the chase (zone.html #chase)
//   onRisen()  once he stands on the water the first time: the zone tells it, then calls run()
// Returns { run, update(dt), stop, win, target(), state }.
import * as THREE from "three";
import { splash, chime, sting, whoosh, kora } from "./audio.js";
import { noOutline } from "./toon.js";

const RISE = 2.6; // seconds for him to rise the first time
const UP = 0.7; // seconds to come up again further on
const DOWN = 0.6; // seconds to dive
const REACH = 5; // metres from him that count as reaching him (she stops at the bank)
const BREATHS = 3;
const FISH_PER_LEG = 3;
const WATER = -1.02;

export function createChase({ scene, player, height, riverZ, man, legs, engine, bonus, hud, onRisen, onProgress, onWin, onLose }) {
	const group = new THREE.Group();
	scene.add(group);
	const mats = new Set();
	man.traverse((o) => o.isMesh && mats.add(o.material));
	const fade = (a) => mats.forEach((m) => (m.opacity = a));
	man.visible = false;
	const now = () => engine?.ctx.currentTime;

	// Light on the water where he stands: a beam seen from afar, rings spreading on the river, spray
	const beam = new THREE.Mesh(
		new THREE.CylinderGeometry(0.9, 1.6, 160, 16, 1, true).translate(0, 80, 0),
		noOutline(new THREE.MeshBasicMaterial({ color: "#bfe6ff", transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })),
	);
	const core = new THREE.Mesh(
		new THREE.CylinderGeometry(0.35, 0.6, 160, 12, 1, true).translate(0, 80, 0),
		noOutline(new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })),
	);
	const rings = Array.from({ length: 4 }, (_, i) => {
		const m = new THREE.Mesh(
			new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2),
			noOutline(new THREE.MeshBasicMaterial({ color: "#e8f7ff", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })),
		);
		m.userData.phase = i / 4;
		return m;
	});
	const light = new THREE.Group();
	light.add(beam, core, ...rings);
	light.visible = false;
	group.add(light);

	// Silver fish leaping around him, and golden fish flopping on the bank
	const fishGeo = (() => {
		const body = new THREE.SphereGeometry(0.32, 10, 6).scale(1, 0.45, 0.28);
		const tail = new THREE.ConeGeometry(0.16, 0.26, 4).rotateZ(Math.PI / 2).translate(-0.4, 0, 0).scale(1, 1, 0.3);
		const g = new THREE.BufferGeometry();
		// Two pieces, one mesh: simpler to merge by hand than to pull in a helper for so little
		const a = body.toNonIndexed(), b = tail.toNonIndexed();
		const pos = new Float32Array(a.attributes.position.count * 3 + b.attributes.position.count * 3);
		pos.set(a.attributes.position.array, 0);
		pos.set(b.attributes.position.array, a.attributes.position.array.length);
		g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
		g.computeVertexNormals();
		return g;
	})();
	const silver = new THREE.MeshBasicMaterial({ color: "#dfe8ee" });
	const gold = new THREE.MeshBasicMaterial({ color: "#ffcf3a" });
	const leapers = Array.from({ length: 5 }, (_, i) => {
		const m = new THREE.Mesh(fishGeo, silver);
		m.userData = { phase: i * 0.37, side: i % 2 ? 1 : -1, r: 2 + (i % 3) };
		light.add(m);
		return m;
	});
	let fish = [];
	function layFish(from, to) {
		for (const f of fish) group.remove(f.mesh);
		fish = [];
		for (let k = 1; k <= FISH_PER_LEG; k++) {
			const t = k / (FISH_PER_LEG + 1);
			const x = from.x + (to.x - from.x) * t;
			// On the bank, a few steps from the water
			const z = riverZ(x) - 6.8 - (k % 2) * 1.6;
			const mesh = new THREE.Mesh(fishGeo, gold);
			mesh.position.set(x, height(x, z) + 0.3, z);
			group.add(mesh);
			fish.push({ mesh, x, z, ph: k * 1.7 });
		}
	}

	let state = "rise";
	let leg = 0; // which spot he is at
	let t = 0; // seconds in the current state
	let left = 0, total = 1; // seconds left to reach him, out of
	let breaths = BREATHS;
	let clock = 0;
	// From the moment he first dives: the time counts
	let running = false;
	const spot = () => legs[leg];
	// Where she should run to: the bank in front of him
	const bankOf = (p) => ({ x: p.x, z: riverZ(p.x) - 6.5 });

	function place(y) {
		const p = spot();
		man.position.set(p.x, y, p.z);
		// He faces the bank, where she comes from
		man.rotation.y = Math.atan2(player.pos.x - p.x, player.pos.z - p.z);
		light.position.set(p.x, WATER + 0.02, p.z);
	}
	function timeFor(from) {
		const b = bankOf(spot());
		const d = Math.hypot(b.x - from.x, b.z - from.z);
		// A little less time on each new spot: walking still makes it, running makes it easily
		return d / (5.2 + leg * 0.3) + 3.2;
	}
	function drawHud() {
		hud.hidden = !running;
		hud.querySelector("b").textContent = `Rattrape l'homme des eaux · ${Math.max(0, leg - 1)} sur ${legs.length - 1}`;
		const bar = hud.querySelector(".bar i");
		const k = state === "wait" ? Math.max(0, left / total) : 1;
		bar.style.width = `${(k * 100).toFixed(1)}%`;
		hud.classList.toggle("hurry", state === "wait" && k < 0.3);
		hud.querySelector(".breaths").innerHTML = Array.from({ length: BREATHS }, (_, i) => `<i class="${i < breaths ? "" : "lost"}"></i>`).join("");
	}
	function gain(text) {
		const el = hud.querySelector(".gain");
		el.textContent = text;
		el.classList.remove("on");
		void el.offsetWidth;
		el.classList.add("on");
	}

	// The first rise
	man.visible = true;
	light.visible = true;
	fade(0);
	place(WATER - 3.4);
	if (engine) {
		splash(engine, now(), 1.2);
		whoosh(engine, now() + 0.2, { length: 1.6, from: 200, to: 1400, peak: 0.25 });
	}
	drawHud();

	function surface(next) {
		// He comes up again at the next spot
		leg = next;
		state = "up";
		t = 0;
		place(WATER - 2.6);
		light.visible = true;
		if (engine) splash(engine, now(), 0.9);
	}
	function dive(after) {
		state = "down";
		t = 0;
		dive.after = after;
		if (engine) splash(engine, now(), 0.7);
	}

	function update(dt) {
		clock += dt;
		t += dt;
		const p = spot();
		// The light on the water breathes, the rings spread, the silver fish leap
		beam.material.opacity = 0.26 + 0.08 * Math.sin(clock * 3);
		for (const r of rings) {
			const k = (clock * 0.6 + r.userData.phase) % 1;
			r.scale.setScalar(1 + k * 6);
			r.material.opacity = 0.55 * (1 - k);
		}
		for (const f of leapers) {
			const { phase, side, r } = f.userData;
			const k = (clock * 0.7 + phase) % 1;
			const a = phase * 9;
			f.visible = k < 0.6;
			const s = k / 0.6;
			f.position.set(Math.cos(a) * r * side, Math.sin(s * Math.PI) * 1.6, Math.sin(a) * r);
			f.rotation.set(0, a, (0.5 - s) * 2.4);
		}
		for (const f of fish) {
			// A golden fish flops on the sand
			f.mesh.rotation.set(Math.sin(clock * 9 + f.ph) * 0.5, clock * 0.8 + f.ph, 0);
			f.mesh.position.y = height(f.x, f.z) + 0.25 + Math.abs(Math.sin(clock * 5 + f.ph)) * 0.35;
		}

		if (state === "rise") {
			const k = Math.min(1, t / RISE);
			const e = 1 - (1 - k) ** 3;
			place(WATER - 3.4 + 3.4 * e);
			fade(Math.min(1, k * 1.4));
			if (k >= 1) {
				state = "risen";
				onRisen();
			}
		} else if (state === "up") {
			const k = Math.min(1, t / UP);
			place(WATER - 2.6 + 2.6 * (1 - (1 - k) ** 2));
			fade(k);
			if (k >= 1) {
				state = "wait";
				t = 0;
			}
		} else if (state === "wait") {
			left -= dt;
			// The golden fish she runs over
			for (const f of fish) {
				if (f.taken || Math.hypot(player.pos.x - f.x, player.pos.z - f.z) > 1.7) continue;
				f.taken = true;
				group.remove(f.mesh);
				const more = bonus ? 3 : 1.5;
				left = Math.min(total + more, left + more);
				gain(`+${String(more).replace(".", ",")} s`);
				if (engine) chime(engine, now(), 0.5);
			}
			fish = fish.filter((f) => !f.taken);
			if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < REACH) {
				// Reached: he dives and comes up further on, or, at the last spot, he lets her come
				onProgress(leg / (legs.length - 1));
				if (engine) kora(engine, 392 + leg * 50, now(), 0.7);
				if (leg >= legs.length - 1) {
					state = "done";
					running = false;
					hud.hidden = true;
					for (const f of fish) group.remove(f.mesh);
					fish = [];
					if (engine) sting(engine, true);
					return onWin({ breaths });
				}
				const from = bankOf(p);
				dive(() => {
					surface(leg + 1);
					total = left = timeFor(from);
					layFish(from, bankOf(spot()));
				});
			} else if (left <= 0) {
				// Too late: he dives, and comes up at the same spot once she has her breath back
				breaths--;
				if (engine) sting(engine, false);
				gain("Il a replongé !");
				dive(() => {
					if (breaths <= 0) {
						state = "done";
						running = false;
						hud.hidden = true;
						return onLose();
					}
					surface(leg);
					total = left = timeFor(player.pos);
				});
			}
		} else if (state === "down") {
			const k = Math.min(1, t / DOWN);
			place(WATER - 2.6 * k * k);
			fade(1 - k);
			if (k >= 1) {
				light.visible = false;
				state = "gone";
				t = 0;
			}
		} else if (state === "gone" && t > 0.5) {
			dive.after();
		}
		drawHud();
	}

	return {
		get state() {
			return state;
		},
		// Once the zone has told what happened: he dives, and the chase is on
		run() {
			running = true;
			const from = bankOf(legs[0]);
			dive(() => {
				surface(1);
				total = left = timeFor(player.pos);
				layFish(from, bankOf(spot()));
			});
		},
		update,
		// Where she has to go: the bank in front of him
		target: () => bankOf(spot()),
		stop() {
			scene.remove(group);
			hud.hidden = true;
			if (state !== "done" || breaths <= 0) man.visible = false;
		},
		// For the test scripts: as if she had reached him at the last spot
		win: () => {
			leg = legs.length - 1;
			place(WATER);
			fade(1);
			state = "done";
			running = false;
			hud.hidden = true;
			onWin({ breaths });
		},
	};
}
