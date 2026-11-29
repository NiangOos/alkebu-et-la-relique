// A trip in the car rapide: it lands next to Alkebu, she climbs in, it flies over the relic,
// lands next to the chosen region's spot, she gets out, and it leaves.
import * as THREE from "three";
import { createCarRapide } from "./car.js";
import { getEngine, engineHum, horn, whoosh } from "./audio.js";
import { speak, speaking, prefetch } from "./speech.js";

const HEIGHT = 26;
const SIDE = 2.7;
const smooth = (t) => t * t * (3 - 2 * t);
const out = (t) => 1 - (1 - t) * (1 - t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const fwd = (h) => new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
const right = (h) => new THREE.Vector3(-Math.cos(h), 0, Math.sin(h));
const angleLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
// An offset given in car space, turned to world space
const turn = (x, y, z, yaw) => new THREE.Vector3(x * Math.cos(yaw) + z * Math.sin(yaw), y, -x * Math.sin(yaw) + z * Math.cos(yaw));

// clear(from, to): true when nothing raised on the islands (a loom, a board) stands between two points
export function createFlight({ scene, world, alkebu, camera, clear = () => true }) {
	const car = createCarRapide();
	car.group.visible = false;
	scene.add(car.group);
	const bubble = document.getElementById("bubble");

	let trip = null;
	let bubbleUntil = 0;
	let time = 0;
	const pos = new THREE.Vector3();
	const _dest = new THREE.Vector3();
	const state = { yaw: 0, pitch: 0, roll: 0, fly: 0, thrust: 0, wings: 0, rumble: 0, blink: false };

	// The apprentice's lines wait for the one he is still shouting, so none is cut off
	const queue = [];
	function say(text, seconds = 2.6) {
		if (speaking()) queue.push([text, seconds]);
		else show(text, seconds);
	}
	function show(text, seconds) {
		bubble.textContent = text;
		bubble.classList.add("on");
		bubbleUntil = time + seconds;
		// A recorded line keeps its bubble up until he stops talking
		if (speak(text, nextLine)) bubbleUntil = Infinity;
	}
	function nextLine() {
		bubbleUntil = time + 0.4;
		const line = queue.shift();
		if (line) show(...line);
	}

	const boardLine = (region) => `${region.def.name} ! ${region.def.name} ! Montez, il reste une place !`;

	// A place for the car next to a point: clear of trees, roofs and rocks when there is one,
	// beside her first, then further around; on an island at least
	function landing(at, h) {
		for (const d of [SIDE, 3.6, 4.6]) {
			for (let k = 0; k < 12; k++) {
				const a = h + Math.PI / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6);
				const p = at.clone().add(new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d));
				if (world.roomFor(p.x, p.z, 2.4)) return p;
			}
		}
		for (const s of [-1, 1]) {
			const p = at.clone().addScaledVector(right(h), SIDE * s);
			if (world.regionAt(p.x, p.z)) return p;
		}
		return at.clone().addScaledVector(right(h), -SIDE);
	}

	function start(from, region, arrival, onDone) {
		const dest = new THREE.Vector3(arrival.x, 0, arrival.z);
		const h = Math.atan2(dest.x - from.x, dest.z - from.z);
		const land1 = landing(from, h);
		// The place chosen with her landing spot, when there is one
		const land2 = arrival.car ? new THREE.Vector3(arrival.car.x, 0, arrival.car.z) : landing(dest, h);
		const A = land1.clone().addScaledVector(fwd(h), 4).setY(HEIGHT);
		const B = land2.clone().addScaledVector(fwd(h), -4).setY(HEIGHT);
		const dist = A.distanceTo(B);
		const C = A.clone().lerp(B, 0.5).setY(HEIGHT + 6 + dist * 0.08);
		const phases = [
			["arrive", 2.0],
			["board", 1.7],
			["takeoff", 2.6],
			["cruise", Math.min(6, Math.max(2.6, dist / 42))],
			["land", 2.0],
			["exit", 0.9],
			["leave", 2.6],
		];
		let at = 0;
		const timeline = phases.map(([name, d]) => {
			const p = { name, start: at, end: at + d };
			at += d;
			return p;
		});
		trip = { from: from.clone(), dest, region, arrival, onDone, h, land1, land2, A, B, C, timeline, t: 0, phase: null, done: false, engine: getEngine() };
		trip.hum = engineHum(trip.engine);
		car.group.visible = true;
		queue.length = 0;
		prefetch(boardLine(region));
	}

	function bezier(u) {
		const { A, B, C } = trip;
		const k = 1 - u;
		const p = A.clone().multiplyScalar(k * k).addScaledVector(C, 2 * k * u).addScaledVector(B, u * u);
		const tan = C.clone().sub(A).multiplyScalar(2 * k).addScaledVector(B.clone().sub(C), 2 * u);
		return { p, tan };
	}

	function enter(name) {
		const r = trip;
		if (name === "board") {
			horn(r.engine);
			say(boardLine(r.region));
		} else if (name === "takeoff") {
			car.body.attach(alkebu.group);
			alkebu.group.position.copy(car.seat);
			alkebu.group.rotation.set(0, 0, 0);
			alkebu.setSit(true);
			// "Let's go" in Wolof, as every apprentice shouts when the car rapide sets off
			say("Aytcha niou dem !", 1.6);
			// The old engine coughs, the wings swing out with a hiss
			car.ignite();
			whoosh(r.engine, r.engine.ctx.currentTime + 0.25, { length: 0.9, from: 260, to: 900, peak: 0.16 });
		} else if (name === "cruise") {
			say("Accroche-toi, petite, on survole la relique !", 3);
		} else if (name === "land") {
			say("Terminus ! Va doucement, hein.", 2.4);
		} else if (name === "exit") {
			scene.attach(alkebu.group);
			alkebu.setSit(false);
			r.exitFrom = alkebu.group.position.clone();
			r.exitYaw = alkebu.group.rotation.y;
		} else if (name === "leave") {
			horn(r.engine);
			car.ignite();
			whoosh(r.engine, r.engine.ctx.currentTime, { length: 0.6, from: 300, to: 1100, peak: 0.12 });
			r.onDone();
		}
	}

	// Moves the car, and Alkebu when she is not riding it
	function step(dt) {
		const r = trip;
		r.t += dt;
		const ph = r.timeline.find((p) => r.t < p.end) || null;
		if (!ph) {
			r.hum.stop();
			car.group.visible = false;
			trip = null;
			return;
		}
		if (ph !== r.phase) {
			r.phase = ph;
			enter(ph.name);
		}
		const u = clamp01((r.t - ph.start) / (ph.end - ph.start));
		const s = state;
		// The bank eases off once the turn is over
		if (ph.name !== "cruise") s.roll *= Math.exp(-dt * 3);
		switch (ph.name) {
			case "arrive": {
				const high = r.land1.clone().addScaledVector(fwd(r.h), -30).setY(20);
				pos.lerpVectors(high, r.land1, out(u));
				Object.assign(s, { yaw: r.h, pitch: 0.12 * (1 - u), fly: 1 - smooth(clamp01((u - 0.75) / 0.25)), thrust: 0.7 * (1 - u) + 0.15, wings: 1 - smooth(clamp01((u - 0.72) / 0.28)), rumble: 0, blink: false });
				r.hum.set(0.8, 0.5 * (1 - u));
				break;
			}
			case "board": {
				pos.copy(r.land1);
				Object.assign(s, { pitch: 0, fly: 0, thrust: 0, wings: 0, rumble: 0.35, blink: true });
				r.hum.set(0.4, 0.05);
				// She waits for the apprenti's call, then jumps in
				const k = clamp01((u - 0.45) / 0.55);
				car.group.position.copy(pos);
				car.group.rotation.set(0, s.yaw, 0);
				car.group.updateMatrixWorld(true);
				const seat = car.body.localToWorld(car.seat.clone());
				alkebu.group.position.lerpVectors(r.from, seat, smooth(k));
				alkebu.group.position.y += Math.sin(k * Math.PI) * 1.4;
				alkebu.group.rotation.y = angleLerp(alkebu.group.rotation.y, s.yaw, Math.min(1, dt * 8));
				break;
			}
			case "takeoff": {
				// It shudders on the spot while the wings open, then tears itself off the ground:
				// slow to rise at first, nose up, as heavy as an old van should be
				const lift = clamp01((u - 0.24) / 0.76);
				const rise = lift * lift * (3 - 2 * lift);
				pos.copy(r.land1).addScaledVector(fwd(r.h), 4 * lift * lift).setY(HEIGHT * rise * rise * (2 - rise));
				Object.assign(s, {
					yaw: r.h,
					pitch: -0.3 * Math.sin(Math.PI * Math.min(1, lift * 1.4)) * (1 - 0.4 * lift),
					fly: smooth(clamp01((u - 0.2) / 0.3)),
					thrust: u < 0.18 ? 0.12 : 0.35 + 0.65 * smooth(clamp01((u - 0.18) / 0.4)),
					wings: smooth(clamp01((u - 0.02) / 0.42)),
					rumble: u < 0.28 ? 1 : 1 - 0.8 * lift,
					blink: false,
				});
				r.hum.set(1, 0.4 + 0.3 * lift);
				break;
			}
			case "cruise": {
				const { p, tan } = bezier(smooth(u));
				pos.copy(p);
				const yaw = Math.atan2(tan.x, tan.z);
				const turnRate = Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)) / Math.max(dt, 0.001);
				s.roll += (THREE.MathUtils.clamp(-turnRate * 0.9, -0.45, 0.45) - s.roll) * Math.min(1, dt * 2.5);
				Object.assign(s, { yaw, pitch: -Math.atan2(tan.y, Math.hypot(tan.x, tan.z)) * 0.6, fly: 1, thrust: 1, wings: 1, rumble: 0 });
				r.hum.set(1, 1);
				break;
			}
			case "land": {
				pos.lerpVectors(r.B, r.land2, out(u)).setY(HEIGHT * (1 - smooth(u)));
				Object.assign(s, { yaw: angleLerp(s.yaw, r.h, Math.min(1, dt * 3)), pitch: 0.15 * Math.sin(Math.PI * u), fly: 1 - smooth(clamp01((u - 0.8) / 0.2)), thrust: 0.6, wings: 1, rumble: 0.2 * u });
				r.hum.set(0.8, 0.4);
				break;
			}
			case "exit": {
				pos.copy(r.land2);
				Object.assign(s, { pitch: 0, fly: 0, thrust: 0, wings: 1 - smooth(u), rumble: 0.3, blink: true });
				r.hum.set(0.4, 0.05);
				alkebu.group.position.lerpVectors(r.exitFrom, r.dest, smooth(u));
				alkebu.group.position.y = r.exitFrom.y * (1 - u) + Math.sin(u * Math.PI) * 1.2;
				alkebu.group.rotation.y = angleLerp(r.exitYaw, r.arrival.facing, smooth(u));
				break;
			}
			case "leave": {
				pos.copy(r.land2).addScaledVector(fwd(r.h), 70 * u * u).setY(32 * smooth(u));
				Object.assign(s, { yaw: r.h, pitch: -0.25 * Math.sin(Math.PI * Math.min(1, u * 2)), fly: smooth(clamp01(u * 3)), thrust: 1, wings: smooth(clamp01(u * 2.5)), rumble: 0.5 * (1 - u), blink: false });
				r.hum.set(1 - u, 0.9);
				break;
			}
		}
		car.group.position.copy(pos);
		car.group.rotation.set(s.pitch, s.yaw, s.roll, "YXZ");
		car.update(dt, s.fly, s.thrust, s.wings, s.rumble, s.blink);
	}

	function update(dt) {
		time += dt;
		if (trip) step(dt);
		if (bubble.classList.contains("on")) {
			if (time > bubbleUntil || !car.group.visible) bubble.classList.remove("on");
			else {
				const p = car.apprenti.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.4, 0)).project(camera);
				bubble.style.transform = `translate(${((p.x + 1) / 2) * innerWidth}px, ${((1 - p.y) / 2) * innerHeight}px) translate(-50%, -100%)`;
			}
		}
	}

	// On the ground the camera stands beside the car, turned around the scene as little as it takes
	// to see both the car and Alkebu: after the Diander the loom stands next to her, and it must not
	// hide the car. Picked once for each end of the trip, so the view does not swing about.
	const TURNS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI];
	const _seeCar = new THREE.Vector3();
	const _seeHer = new THREE.Vector3();
	function groundTurn(base, her, mid) {
		_seeCar.copy(base).setY(1.4);
		_seeHer.copy(her).setY(1.1);
		for (const a of TURNS) {
			const eye = mid.clone().add(turn(-6, 5.5, -5.5, trip.h + a));
			if (clear(eye, _seeCar) && clear(eye, _seeHer)) return a;
		}
		return 0;
	}

	// Beside the car on the ground, behind it in the air
	function cameraTarget(target, look) {
		const r = trip;
		const name = r.phase?.name || "arrive";
		const ground = name === "arrive" || name === "board" || name === "exit";
		if (ground) {
			const end = name === "exit" ? "turn2" : "turn1";
			const base = name === "exit" ? r.land2 : r.land1;
			const her = name === "exit" ? r.dest : r.from;
			const mid = base.clone().lerp(her, 0.5);
			if (r[end] === undefined) r[end] = groundTurn(base, her, mid);
			look.copy(mid).add(new THREE.Vector3(0, 1.3, 0));
			target.copy(mid).add(turn(-6, 5.5, -5.5, r.h + r[end]));
		} else {
			const high = name === "cruise" ? 1 : 0.4;
			// High enough to see Alkebu over the roof of the back
			look.copy(car.group.position).add(turn(0, 0, 6, state.yaw)).add(new THREE.Vector3(0, 1 - 2 * high, 0));
			target.copy(car.group.position).add(turn(3, 7 + 2 * high, -10 - 3 * high, state.yaw));
			// Coming down, the eye turns to where she will step out: the island stays in view
			// even when the car hovers beside a piece too small to land on
			if (name === "land") {
				const u = THREE.MathUtils.clamp((r.t - r.phase.start) / (r.phase.end - r.phase.start), 0, 1);
				look.lerp(_dest.copy(r.dest).setY(1.2), 0.65 * u * u * (3 - 2 * u));
			}
		}
	}

	return {
		start,
		update,
		cameraTarget,
		// True while the trip still drives Alkebu and the camera
		get busy() {
			return !!trip && trip.phase?.name !== "leave";
		},
		get focus() {
			return car.group.position;
		},
	};
}
