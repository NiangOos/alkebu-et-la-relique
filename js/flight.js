// A trip in the car rapide: it lands next to Alkebu, she climbs in, it flies over the relic,
// lands next to the chosen region's spot, she gets out, and it leaves.
import * as THREE from "three";
import { createCarRapide, CAR_SCALE } from "./car.js";
import { getEngine, engineHum, horn, whoosh } from "./audio.js";
import { speak, speaking, prefetch } from "./speech.js";

const HEIGHT = 26;
// Her distance to the car's centre when it lands beside her, and the room it needs on the ground
const SIDE = 4.2;
const CAR_ROOM = 3.5;
const smooth = (t) => t * t * (3 - 2 * t);
const out = (t) => 1 - (1 - t) * (1 - t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const fwd = (h) => new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
const right = (h) => new THREE.Vector3(-Math.cos(h), 0, Math.sin(h));
const angleLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
// An offset given in car space, turned to world space
const turn = (x, y, z, yaw) => new THREE.Vector3(x * Math.cos(yaw) + z * Math.sin(yaw), y, -x * Math.sin(yaw) + z * Math.cos(yaw));

// clear(from, to): true when nothing raised on the islands (a loom, a board) stands between two points
// roomy(eye, look): how many points of that picture meet decor close to the camera, 0 when clear
export function createFlight({ scene, world, alkebu, camera, clear = () => true, roomy = () => 0 }) {
	const car = createCarRapide();
	car.group.visible = false;
	scene.add(car.group);
	const bubble = document.getElementById("bubble");

	let trip = null;
	let bubbleUntil = 0;
	let time = 0;
	// How fast she walks while the trip moves her, for her steps
	let stride = 0;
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
	// `base`: the way to look for first (in front of her as the camera sees her, so the car lands in view)
	function landing(at, h, base = h + Math.PI / 2) {
		for (const d of [SIDE, SIDE + 1, SIDE + 2]) {
			for (let k = 0; k < 12; k++) {
				const a = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 6) + (k ? 0 : 0.5);
				const p = at.clone().add(new THREE.Vector3(Math.sin(a) * d, 0, Math.cos(a) * d));
				if (world.roomFor(p.x, p.z, CAR_ROOM)) return p;
			}
		}
		for (const s of [-1, 1]) {
			const p = at.clone().addScaledVector(right(h), SIDE * s);
			if (world.regionAt(p.x, p.z)) return p;
		}
		return at.clone().addScaledVector(right(h), -SIDE);
	}

	// Parked with its door side (the car's left, +x) turned toward a point: she walks straight to it
	const parkYaw = (at, toward) => Math.atan2(-(toward.z - at.z), toward.x - at.x);

	function start(from, region, arrival, onDone) {
		const dest = new THREE.Vector3(arrival.x, 0, arrival.z);
		const h = Math.atan2(dest.x - from.x, dest.z - from.z);
		// The way the camera looks at her as the trip starts: the ground shots keep it, no jump
		const camYaw = Math.atan2(camera.position.x - from.x, camera.position.z - from.z);
		const land1 = landing(from, h, camYaw + Math.PI);
		// The place chosen with her landing spot, when there is one
		const land2 = arrival.car ? new THREE.Vector3(arrival.car.x, 0, arrival.car.z) : landing(dest, h);
		const A = land1.clone().addScaledVector(fwd(h), 6).setY(HEIGHT);
		const B = land2.clone().addScaledVector(fwd(h), -6).setY(HEIGHT);
		const dist = A.distanceTo(B);
		const C = A.clone().lerp(B, 0.5).setY(HEIGHT + 6 + dist * 0.08);
		const phases = [
			["arrive", 2.6],
			["board", 2.6],
			["takeoff", 3.0],
			["cruise", Math.min(6, Math.max(2.6, dist / 42))],
			["land", 2.8],
			["exit", 2.0],
			["leave", 2.8],
		];
		let at = 0;
		const timeline = phases.map(([name, d]) => {
			const p = { name, start: at, end: at + d };
			at += d;
			return p;
		});
		trip = {
			from: from.clone(), dest, region, arrival, onDone, h, land1, land2, A, B, C, timeline, t: 0, phase: null, done: false, engine: getEngine(),
			camYaw,
			park1: parkYaw(land1, from),
			park2: parkYaw(land2, dest),
			// Off the edge of a piece too small to land on, the car hovers and she jumps across
			hover: !!arrival.car?.hover,
		};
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

	// The doorstep in the world, the car standing at `at` turned `yaw`
	function doorstepAt(at, yaw) {
		return at.clone().add(turn(car.doorstep.x * CAR_SCALE, 0, car.doorstep.z * CAR_SCALE, yaw));
	}

	function enter(name) {
		const r = trip;
		if (name === "board") {
			horn(r.engine);
			say(boardLine(r.region));
			r.boardFrom = alkebu.group.position.clone();
			r.step1 = doorstepAt(r.land1, r.park1);
		} else if (name === "takeoff") {
			car.setDoor(false);
			car.body.attach(alkebu.group);
			alkebu.group.position.copy(car.seat);
			alkebu.group.rotation.set(0, 0, 0);
			alkebu.setSit(true);
			// "Let's go" in Wolof, as every apprentice shouts when the car rapide sets off
			say("Aytcha niou dem !", 1.6);
			// The old engine coughs before anything moves
			car.ignite();
		} else if (name === "cruise") {
			say("Accroche-toi, petite, on survole la relique !", 3);
		} else if (name === "land") {
			say("Terminus ! Va doucement, hein.", 2.4);
		} else if (name === "exit") {
			scene.attach(alkebu.group);
			alkebu.group.scale.setScalar(1);
			alkebu.setSit(false);
			r.exitFrom = alkebu.group.position.clone();
			// Taken off the car, her turn can come back as a half turn about two axes plus a yaw (the same
			// pose, written differently). Only the yaw is set from here on, so the half turns would stay and
			// she would walk facing backwards: keep her upright with just the way she faces.
			const ahead = new THREE.Vector3(0, 0, 1).applyQuaternion(alkebu.group.quaternion);
			r.exitYaw = Math.atan2(ahead.x, ahead.z);
			alkebu.group.rotation.set(0, r.exitYaw, 0);
			r.step2 = r.hover ? null : doorstepAt(r.land2, r.park2);
			if (!r.hover) car.setDoor(true);
		} else if (name === "leave") {
			car.setDoor(false);
			horn(r.engine);
			car.ignite();
			r.onDone();
		}
	}

	// Rising straight up from the ground, the wings only open once clear of the roofs and the palm crowns
	const CLEAR = 9;
	let whooshed = false;
	function wingsOpen(r, at) {
		if (whooshed) return;
		whooshed = true;
		whoosh(r.engine, r.engine.ctx.currentTime + at, { length: 0.9, from: 260, to: 900, peak: 0.16 });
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
			whooshed = false;
			enter(ph.name);
		}
		const u = clamp01((r.t - ph.start) / (ph.end - ph.start));
		const s = state;
		stride = 0;
		// The bank eases off once the turn is over
		if (ph.name !== "cruise") s.roll *= Math.exp(-dt * 3);
		switch (ph.name) {
			case "arrive": {
				// In over her head along the way it came, wings folded once above the roofs, then straight down
				const over = r.land1.clone().setY(CLEAR);
				const high = r.land1.clone().addScaledVector(fwd(r.h), -30).setY(20);
				const a = clamp01(u / 0.55);
				const d = clamp01((u - 0.55) / 0.45);
				if (u < 0.55) pos.lerpVectors(high, over, out(a));
				else pos.copy(r.land1).setY(CLEAR * (1 - smooth(d)));
				Object.assign(s, {
					yaw: angleLerp(r.h, r.park1, smooth(clamp01((u - 0.5) / 0.45))),
					pitch: 0.12 * (1 - a) - 0.05 * Math.sin(Math.PI * d),
					fly: 1 - smooth(clamp01((u - 0.82) / 0.18)),
					thrust: u < 0.55 ? 0.7 * (1 - a) + 0.2 : 0.3 + 0.2 * (1 - d),
					wings: 1 - smooth(clamp01((u - 0.3) / 0.28)),
					rumble: 0,
					blink: false,
				});
				r.hum.set(0.8, 0.5 * (1 - u));
				break;
			}
			case "board": {
				pos.copy(r.land1);
				Object.assign(s, { yaw: r.park1, pitch: 0, fly: 0, thrust: 0, wings: 0, rumble: 0.35, blink: true });
				r.hum.set(0.4, 0.05);
				car.group.position.copy(pos);
				car.group.rotation.set(0, s.yaw, 0);
				car.group.updateMatrixWorld(true);
				if (u > 0.2) car.setDoor(true);
				// She waits for the apprenti's call, walks to the open door, then steps up onto the seat
				const w = clamp01((u - 0.3) / 0.42);
				const k = clamp01((u - 0.74) / 0.26);
				const g = alkebu.group;
				if (u < 0.74) {
					const prev = g.position.clone();
					g.position.lerpVectors(r.boardFrom, r.step1, smooth(w));
					const moved = g.position.distanceTo(prev);
					stride = Math.min(1, moved / Math.max(dt, 1e-3) / 5.5);
					const goal = w < 1 ? Math.atan2(r.step1.x - r.boardFrom.x, r.step1.z - r.boardFrom.z) : r.park1 - Math.PI / 2;
					g.rotation.y = angleLerp(g.rotation.y, moved > 1e-4 || w >= 1 ? goal : g.rotation.y, Math.min(1, dt * 8));
				} else {
					const seat = car.body.localToWorld(car.seat.clone());
					g.position.lerpVectors(r.step1, seat, smooth(k));
					g.position.y += Math.sin(k * Math.PI) * 0.9;
					g.rotation.y = angleLerp(g.rotation.y, s.yaw, Math.min(1, dt * 8));
				}
				break;
			}
			case "takeoff": {
				// It shudders on the spot, tears itself off the ground and climbs straight up, slow at first
				// as heavy as an old van should be; above the palms the wings open, then it surges forward
				const up = clamp01((u - 0.18) / 0.37);
				const go = clamp01((u - 0.55) / 0.45);
				const rise = up * up * (3 - 2 * up);
				pos.copy(r.land1).addScaledVector(fwd(r.h), 6 * go * go).setY(CLEAR * rise + (HEIGHT - CLEAR) * smooth(go));
				if (u > 0.4) wingsOpen(r, 0);
				Object.assign(s, {
					yaw: angleLerp(r.park1, r.h, smooth(clamp01((u - 0.25) / 0.35))),
					pitch: -0.08 * Math.sin(Math.PI * up) - 0.28 * Math.sin(Math.PI * go) * (1 - 0.3 * go),
					fly: smooth(clamp01((u - 0.2) / 0.25)),
					thrust: u < 0.16 ? 0.12 : 0.35 + 0.65 * smooth(clamp01((u - 0.16) / 0.5)),
					wings: smooth(clamp01((u - 0.42) / 0.33)),
					rumble: u < 0.22 ? 1 : 1 - 0.8 * up,
					blink: false,
				});
				r.hum.set(1, 0.4 + 0.3 * up);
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
				// Glide in over the spot above the roofs, fold the wings, settle straight down on its springs
				const over = r.land2.clone().setY(CLEAR);
				const a = clamp01(u / 0.5);
				const d = clamp01((u - 0.5) / 0.5);
				if (u < 0.5) pos.lerpVectors(r.B, over, out(a));
				else pos.copy(r.land2).setY(CLEAR * (1 - smooth(d)));
				Object.assign(s, {
					yaw: u < 0.5 ? angleLerp(s.yaw, r.h, Math.min(1, dt * 3)) : angleLerp(r.h, r.park2, smooth(clamp01((d - 0.05) / 0.8))),
					pitch: 0.15 * Math.sin(Math.PI * a) - 0.05 * Math.sin(Math.PI * d),
					fly: 1 - smooth(clamp01((u - 0.82) / 0.18)),
					thrust: 0.6 - 0.25 * d,
					wings: 1 - smooth(clamp01((u - 0.35) / 0.25)),
					rumble: 0.2 * d,
				});
				r.hum.set(0.8, 0.4);
				break;
			}
			case "exit": {
				pos.copy(r.land2);
				Object.assign(s, { yaw: r.park2, pitch: 0, fly: 0, thrust: 0, wings: 0, rumble: 0.3, blink: true });
				r.hum.set(0.4, 0.05);
				const g = alkebu.group;
				if (!r.step2) {
					// No ground under the door: one jump from her seat to the island
					g.position.lerpVectors(r.exitFrom, r.dest, smooth(u));
					g.position.y = r.exitFrom.y * (1 - u) + Math.sin(u * Math.PI) * 1.2;
					g.rotation.y = angleLerp(r.exitYaw, r.arrival.facing, smooth(u));
					break;
				}
				// Down from the seat through the open door, then she walks to her place
				const k = clamp01((u - 0.1) / 0.28);
				const w = clamp01((u - 0.4) / 0.6);
				if (u < 0.4) {
					g.position.lerpVectors(r.exitFrom, r.step2, smooth(k));
					g.position.y = r.exitFrom.y * (1 - smooth(k)) + Math.sin(k * Math.PI) * 0.7;
					g.rotation.y = angleLerp(r.exitYaw, r.park2 + Math.PI / 2, smooth(k));
				} else {
					const prev = g.position.clone();
					g.position.lerpVectors(r.step2, r.dest, smooth(w));
					stride = Math.min(1, g.position.distanceTo(prev) / Math.max(dt, 1e-3) / 5.5);
					const walkYaw = Math.atan2(r.dest.x - r.step2.x, r.dest.z - r.step2.z);
					g.rotation.y = angleLerp(g.rotation.y, w < 0.8 ? walkYaw : r.arrival.facing, Math.min(1, dt * 7));
				}
				break;
			}
			case "leave": {
				// Straight up out of the way, wings out above the roofs, then off
				const up = clamp01(u / 0.4);
				const go = clamp01((u - 0.35) / 0.65);
				pos.copy(r.land2).addScaledVector(fwd(r.h), 70 * go * go).setY(CLEAR * smooth(up) + 23 * smooth(go));
				if (u > 0.3) wingsOpen(r, 0);
				Object.assign(s, {
					yaw: angleLerp(r.park2, r.h, smooth(clamp01(u / 0.4))),
					pitch: -0.25 * Math.sin(Math.PI * go),
					fly: smooth(clamp01(u * 3)),
					thrust: 0.5 + 0.5 * up,
					wings: smooth(clamp01((u - 0.3) / 0.3)),
					rumble: 0.5 * (1 - up),
					blink: false,
				});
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

	// On the ground the camera keeps the side it had when she called the car, turned around the scene
	// as little as it takes to see both the car and Alkebu: after the Diander the loom stands next to her,
	// and it must not hide the car. Picked once per trip, so the view does not swing about.
	const TURNS = [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 2.6, -2.6, Math.PI];
	const _seeCar = new THREE.Vector3();
	const _seeHer = new THREE.Vector3();
	const _eye = new THREE.Vector3();
	const shotEye = (out, look, yaw) => out.set(Math.sin(yaw) * Math.cos(0.42), Math.sin(0.42), Math.cos(yaw) * Math.cos(0.42)).multiplyScalar(12).add(look);
	function groundTurn(r, look) {
		_seeCar.copy(r.land1).setY(1.4);
		_seeHer.copy(r.from).setY(1.1);
		// The car and her in view, then as little decor close to the camera as can be, turning as little as can be
		let best = 0;
		let bestScore = Infinity;
		for (const a of TURNS) {
			shotEye(_eye, look, r.camYaw + a);
			if (carInFront(_eye, _seeHer, r.land1) || !clear(_eye, _seeCar) || !clear(_eye, _seeHer)) continue;
			const score = roomy(_eye, look) + Math.abs(a) * 0.8;
			if (score < bestScore) {
				bestScore = score;
				best = a;
			}
			if (score === 0) break;
		}
		return best;
	}
	// The car itself would hide her: it stands across the line from the camera to her, on the ground
	const CAR_REACH = 2.6;
	function carInFront(eye, her, at) {
		const dx = her.x - eye.x;
		const dz = her.z - eye.z;
		const l = dx * dx + dz * dz;
		const t = l ? ((at.x - eye.x) * dx + (at.z - eye.z) * dz) / l : 0;
		if (t <= 0 || t >= 1) return false;
		return Math.hypot(eye.x + dx * t - at.x, eye.z + dz * t - at.z) < CAR_REACH;
	}

	// Beside the car on the ground, behind it in the air
	const _gT = new THREE.Vector3();
	const _gL = new THREE.Vector3();
	const phaseU = (r) => THREE.MathUtils.clamp((r.t - r.phase.start) / (r.phase.end - r.phase.start), 0, 1);
	// Seen the way the camera saw her when she called the car, a little further back to fit it in
	function groundShot(r, target, look) {
		const mid = r.land1.clone().lerp(r.from, 0.5);
		look.copy(mid).setY(1.4);
		if (r.turn1 === undefined) r.turn1 = groundTurn(r, look);
		shotEye(target, look, r.camYaw + r.turn1);
	}
	// Already where the play camera will be once she has her place: behind her, facing the statue,
	// so handing her back control moves nothing
	function exitShot(r, target, look) {
		const yaw = r.arrival.facing + Math.PI;
		const side = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
		look.copy(alkebu.group.position).lerp(r.dest, 0.6).setY(1.45).addScaledVector(side, 0.6);
		target.set(Math.sin(yaw) * Math.cos(0.32), Math.sin(0.32), Math.cos(yaw) * Math.cos(0.32)).multiplyScalar(8.5).add(look);
	}
	// Behind the car in the air, higher in the cruise; `high` and the turn to her landing place change smoothly
	function airShot(r, name, u, target, look) {
		const high = name === "cruise" ? 1 : name === "takeoff" ? 0.4 + 0.6 * smooth(u) : 1 - 0.6 * smooth(u);
		// High enough to see Alkebu over the roof of the back
		look.copy(car.group.position).add(turn(0, 0, 6, state.yaw)).add(new THREE.Vector3(0, 1 - 2 * high, 0));
		target.copy(car.group.position).add(turn(3.5, 8 + 2 * high, -12.5 - 3 * high, state.yaw));
		// Coming down, the eye turns to where she will step out: the island stays in view
		// even when the car hovers beside a piece too small to land on
		if (name === "land") look.lerp(_dest.copy(r.dest).setY(1.2), 0.65 * smooth(u));
	}

	// One continuous move from shot to shot: the next one takes over gradually instead of cutting
	function cameraTarget(target, look) {
		const r = trip;
		const name = r.phase?.name || "arrive";
		const u = r.phase ? phaseU(r) : 0;
		if (name === "arrive" || name === "board") return groundShot(r, target, look);
		if (name === "takeoff") {
			groundShot(r, _gT, _gL);
			airShot(r, name, u, target, look);
			const w = smooth(clamp01((r.t - r.phase.start) / 1.8));
			target.lerpVectors(_gT, target, w);
			look.lerpVectors(_gL, look, w);
			return;
		}
		if (name === "exit") {
			airShot(r, "land", 1, _gT, _gL);
			exitShot(r, target, look);
			const w = smooth(clamp01((r.t - r.phase.start) / 1.4));
			target.lerpVectors(_gT, target, w);
			look.lerpVectors(_gL, look, w);
			return;
		}
		airShot(r, name, u, target, look);
	}

	return {
		start,
		update,
		cameraTarget,
		// True while the trip still drives Alkebu and the camera
		get busy() {
			return !!trip && trip.phase?.name !== "leave";
		},
		get stride() {
			return trip ? stride : 0;
		},
		get focus() {
			return car.group.position;
		},
	};
}
