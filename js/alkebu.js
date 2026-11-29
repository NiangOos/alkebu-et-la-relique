// Alkebu: the rigged model made from her character sheet, drawn with the game's toon shading.
// Until it has loaded, or if it cannot load, she is built from simple shapes in the colours of her outfit.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
// The model files are compressed (meshopt and quantized vertices): this decodes them
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { toon, noOutline } from "./toon.js";

const MODEL = "assets/alkebu.glb";
const IDLE = "assets/alkebu-idle.glb";
// Height of the model from the soles to the top of the braids, in world units
const HEIGHT = 2.05;

const COLORS = {
	skin: "#5a3624",
	tunic: "#d2d62a",
	gold: "#e9b730",
	red: "#c8322a",
	blue: "#2f56c9",
	hair: "#1b1410",
	ink: "#15110d",
};

// onProgress(share) tells how much of her model has arrived, from 0 to 1
export function createAlkebu({ onProgress = () => {} } = {}) {
	const M = Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [k, toon(v)]));
	const group = new THREE.Group();
	const body = new THREE.Group();
	// The stand-in stays hidden: it only shows if her model fails or takes too long to arrive
	body.visible = false;
	group.add(body);

	const add = (geo, mat, x = 0, y = 0, z = 0, parent = body) => {
		const m = new THREE.Mesh(geo, typeof mat === "string" ? M[mat] : mat);
		m.position.set(x, y, z);
		m.castShadow = true;
		parent.add(m);
		return m;
	};
	const cyl = (top, bottom, h, seg = 12) => new THREE.CylinderGeometry(top, bottom, h, seg);
	const pivot = (x, y, z) => {
		const p = new THREE.Group();
		p.position.set(x, y, z);
		body.add(p);
		return p;
	};

	// Legs and gold boots
	const legs = [-1, 1].map((s) => {
		const p = pivot(0.12 * s, 0.82, 0);
		add(cyl(0.065, 0.055, 0.62, 8), "skin", 0, -0.31, 0, p);
		add(cyl(0.085, 0.1, 0.24, 10), "gold", 0, -0.7, 0.01, p);
		add(new THREE.BoxGeometry(0.15, 0.08, 0.24), "gold", 0, -0.78, 0.06, p);
		return p;
	});

	// Layered skirt with a red band and a blue fringe
	add(cyl(0.2, 0.38, 0.32, 16), "tunic", 0, 0.86, 0);
	add(cyl(0.385, 0.395, 0.05, 16), "red", 0, 0.74, 0);
	add(cyl(0.36, 0.46, 0.2, 16), "tunic", 0, 0.64, 0);
	add(cyl(0.46, 0.48, 0.06, 16), "blue", 0, 0.52, 0);

	// Torso, belt and the red triangle at the neck
	add(cyl(0.16, 0.2, 0.42), "tunic", 0, 1.2, 0);
	add(cyl(0.205, 0.205, 0.06), "blue", 0, 1.0, 0);
	const neck = add(new THREE.ConeGeometry(0.1, 0.2, 3), "red", 0, 1.3, 0.16);
	neck.rotation.set(0, 0, Math.PI);
	neck.scale.z = 0.3;

	// The light collar
	add(cyl(0.34, 0.3, 0.05, 24), "tunic", 0, 1.42, 0);
	const rim = add(new THREE.TorusGeometry(0.33, 0.025, 6, 28), "gold", 0, 1.44, 0);
	rim.rotation.x = Math.PI / 2;
	for (let i = 0; i < 6; i++) {
		const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
		add(new THREE.SphereGeometry(0.03, 8, 6), "gold", Math.sin(a) * 0.24, 1.455, Math.cos(a) * 0.24);
	}

	// Cape, hanging from the shoulders
	const cape = pivot(0, 1.4, -0.16);
	const capeMat = noOutline(toon(COLORS.red, { side: THREE.DoubleSide }));
	add(new THREE.PlaneGeometry(0.5, 0.78).translate(0, -0.39, 0), capeMat, 0, 0, 0, cape);

	// Arms with gold bracelets
	const arms = [-1, 1].map((s) => {
		const p = pivot(0.25 * s, 1.36, 0);
		p.rotation.z = 0.12 * s;
		add(cyl(0.055, 0.05, 0.5, 8), "skin", 0, -0.25, 0, p);
		add(cyl(0.066, 0.066, 0.05, 10), "gold", 0, -0.42, 0, p);
		add(new THREE.SphereGeometry(0.06, 10, 8), "skin", 0, -0.53, 0, p);
		return p;
	});

	// Head, eyes and ears
	add(cyl(0.06, 0.07, 0.1, 8), "skin", 0, 1.49, 0);
	const head = pivot(0, 1.66, 0);
	add(new THREE.SphereGeometry(0.2, 18, 14), "skin", 0, 0, 0, head);
	for (const s of [-1, 1]) {
		add(new THREE.SphereGeometry(0.03, 8, 6), "ink", 0.07 * s, 0.02, 0.18, head);
		add(new THREE.SphereGeometry(0.045, 8, 6), "skin", 0.195 * s, -0.01, 0, head);
	}

	// Hair: a cap and a crown of five braids, each ending in a gold sun
	const cap = add(new THREE.SphereGeometry(0.215, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), "hair", 0, 0.02, -0.015, head);
	cap.rotation.x = -0.25;
	for (const a of [-1.05, -0.52, 0, 0.52, 1.05]) {
		const braid = new THREE.Group();
		braid.rotation.z = -a;
		braid.rotation.x = -0.15;
		head.add(braid);
		add(cyl(0.032, 0.05, 0.26, 6), "hair", 0, 0.31, 0, braid);
		const sun = add(cyl(0.065, 0.065, 0.025, 14), "gold", 0, 0.47, 0, braid);
		sun.rotation.x = Math.PI / 2;
	}

	// The sabar she plays in the challenges, held in front of her and tilted toward her
	const drum = new THREE.Group();
	// Its skin at her waist, a hand's length in front of her belly
	drum.position.set(0, 0.72, 0.4);
	drum.rotation.x = -0.35;
	drum.visible = false;
	group.add(drum);
	const drumAdd = (geo, mat, y) => add(geo, mat, 0, y, 0, drum);
	// A real sabar is a long drum, waist-high on a child: the skin stays at her waist and the body
	// reaches down almost to the ground, wider at the top
	drumAdd(cyl(0.22, 0.13, 1.15, 16), toon("#8a4f2a"), -0.175);
	drumAdd(cyl(0.222, 0.212, 0.06, 16), "red", 0.25);
	drumAdd(cyl(0.155, 0.148, 0.05, 16), "gold", -0.5);
	drumAdd(cyl(0.228, 0.228, 0.03, 18), toon("#f1dfb8"), 0.4);
	for (let i = 0; i < 10; i++) {
		const a = (i / 10) * Math.PI * 2;
		const peg = add(new THREE.ConeGeometry(0.03, 0.15, 5), toon("#4a2c1c"), Math.cos(a) * 0.21, 0.12, Math.sin(a) * 0.21, drum);
		peg.rotation.z = Math.PI;
	}

	let drumming = false;
	let sitting = false;
	function setSit(on) {
		sitting = on;
	}
	const strike = [0, 0];
	function setDrum(on) {
		drumming = on;
		drum.visible = on;
		// The idle looks around and turns her body: at the drum it holds its first frame
		if (on && rig.idle) rig.idle.time = 0;
	}
	// hand: 0 left, 1 right
	function hit(hand) {
		strike[hand] = 1;
	}

	let phase = 0;
	let time = 0;
	// move: 0 standing, 1 walking, about 1.6 running
	function update(dt, move) {
		time += dt;
		phase += dt * (7 + move * 3) * Math.min(1, move * 4);
		const amount = Math.min(move, 1.4);
		const swing = Math.sin(phase) * 0.65 * amount;
		legs[0].rotation.x = swing;
		legs[1].rotation.x = -swing;
		arms[0].rotation.x = -swing * 0.9;
		arms[1].rotation.x = swing * 0.9;
		if (drumming) {
			// Hands raised over the skin, dropping onto it on each stroke
			for (let i = 0; i < 2; i++) {
				strike[i] = Math.max(0, strike[i] - dt * 7);
				arms[i].rotation.x = -1.15 + strike[i] * 0.55 + Math.sin(time * 9 + i * 3) * 0.03;
			}
		}
		const breathe = Math.sin(time * 2.2) * 0.008 * (1 - Math.min(1, move));
		body.position.y = Math.abs(Math.cos(phase)) * 0.055 * amount + breathe;
		body.rotation.x = amount * 0.07;
		head.rotation.y = gaze.on ? 0 : Math.sin(time * 0.7) * 0.12 * (1 - Math.min(1, move));
		if (sitting) {
			// Knees forward on the bench, hands on the knees
			legs[0].rotation.x = legs[1].rotation.x = -1.45;
			arms[0].rotation.x = arms[1].rotation.x = -0.55;
			body.position.y = -0.35;
			body.rotation.x = 0;
		}
		cape.rotation.x = 0.12 + amount * 0.45 + Math.sin(phase * 2) * 0.05 * amount + Math.sin(time * 1.8) * 0.03;
	}

	// ---------- The rigged model ----------

	const rig = { root: null, mixer: null, walk: null, idle: null, bones: {}, rest: new Map(), face: new Map() };
	// Resolves once she can be shown: true with her model, false with the stand-in
	const ready = loadModel();

	async function loadModel() {
		const loader = new GLTFLoader();
		loader.setMeshoptDecoder(MeshoptDecoder);
		// Both files at once; the idle clip is optional
		const idleClip = loader.loadAsync(IDLE).catch(() => null);
		try {
			const gltf = await loader.loadAsync(MODEL, (e) => e.total && onProgress(e.loaded / e.total));
			const model = gltf.scene;
			model.traverse((o) => {
				if (!o.isMesh) return;
				// Keep her painted texture, swap the lighting for the same three flat steps as the rest of the world
				const old = o.material;
				o.material = toon("#ffffff", { map: old.map || null });
				if (o.material.map) o.material.map.colorSpace = THREE.SRGBColorSpace;
				old.dispose();
				o.castShadow = true;
				o.frustumCulled = false;
			});
			// Stand her on the ground at the right height, facing +z like the rest of the game
			// Precise: the box must follow the skinned vertices, not the armature's raw scale
			model.updateMatrixWorld(true);
			const box = new THREE.Box3().setFromObject(model, true);
			const scale = HEIGHT / (box.max.y - box.min.y);
			model.scale.setScalar(scale);
			model.position.y = -box.min.y * scale;
			model.traverse((o) => {
				if (!o.isBone) return;
				rig.bones[o.name] = o;
				rig.rest.set(o, o.quaternion.clone());
			});
			rig.mixer = new THREE.AnimationMixer(model);
			if (gltf.animations[0]) {
				rig.walk = rig.mixer.clipAction(gltf.animations[0]);
				rig.walk.play();
			}
			// No idle clip: she stands in the first frame of the walk
			const idle = await idleClip;
			if (idle?.animations[0]) {
				rig.idle = rig.mixer.clipAction(idle.animations[0]);
				rig.idle.play();
			}
			group.add(model);
			rig.root = model;
			// Which way each of her neck and head bones looks, in its own space, read off the rest pose (she faces +z)
			group.updateMatrixWorld(true);
			for (const name of ["neck", "Head"]) {
				const b = rig.bones[name];
				if (b) rig.face.set(b, new THREE.Vector3(0, 0, 1).transformDirection(group.matrixWorld).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()));
			}
			body.visible = false;
			return true;
		} catch (e) {
			console.warn("Alkebu model not loaded, keeping the simple one", e);
			body.visible = true;
			return false;
		}
	}

	const bone = (name) => rig.bones[name] || null;

	// Reaching: turn each bone of a chain in turn so its tip comes to the target (cyclic coordinate descent)
	const _bp = new THREE.Vector3();
	const _tp = new THREE.Vector3();
	const _to = new THREE.Vector3();
	const _q = new THREE.Quaternion();
	const _wq = new THREE.Quaternion();
	const _pq = new THREE.Quaternion();
	function reach(chain, tip, target) {
		if (!tip || chain.some((b) => !b)) return;
		for (let it = 0; it < 6; it++) {
			for (const b of chain) {
				b.getWorldPosition(_bp);
				tip.getWorldPosition(_tp);
				_tp.sub(_bp).normalize();
				_to.copy(target).sub(_bp).normalize();
				_q.setFromUnitVectors(_tp, _to);
				b.getWorldQuaternion(_wq).premultiply(_q);
				b.parent.getWorldQuaternion(_pq);
				b.quaternion.copy(_pq.invert().multiply(_wq));
				b.updateMatrixWorld(true);
			}
		}
	}

	// Turn the hips so her shoulders line up across her facing, square to the drum in front of her
	const _l = new THREE.Vector3();
	const _r = new THREE.Vector3();
	const UP = new THREE.Vector3(0, 1, 0);
	function squareUp(weight = 1) {
		const hips = bone("Hips");
		if (!hips || !bone("LeftArm") || !bone("RightArm")) return;
		group.worldToLocal(bone("LeftArm").getWorldPosition(_l));
		group.worldToLocal(bone("RightArm").getWorldPosition(_r));
		const yaw = Math.atan2(_l.z - _r.z, _l.x - _r.x);
		_q.setFromAxisAngle(UP, yaw * weight);
		hips.getWorldQuaternion(_wq).premultiply(_q);
		hips.parent.getWorldQuaternion(_pq);
		hips.quaternion.copy(_pq.invert().multiply(_wq));
		hips.updateMatrixWorld(true);
	}

	// Targets in Alkebu's own space (she faces +z): hands on the skin of the drum
	// The wrists sit just above the skin and a little back from its centre, so each palm lies flat on one half of it
	const SKIN = new THREE.Vector3(0, 0.72 + 0.4 * Math.cos(0.35), 0.4 - 0.4 * Math.sin(0.35));
	const HANDS = [new THREE.Vector3(0.12, SKIN.y + 0.035, SKIN.z - 0.09), new THREE.Vector3(-0.12, SKIN.y + 0.035, SKIN.z - 0.09)];
	// Along the skin, away from her: the fingers point this way, a little apart. Under the palm: the skin.
	const ALONG = new THREE.Vector3(0, Math.sin(0.35), Math.cos(0.35));
	const DOWN = new THREE.Vector3(0, -Math.cos(0.35), Math.sin(0.35));
	const SIDE = new THREE.Vector3(1, 0, 0);
	const target = new THREE.Vector3();
	const _f = new THREE.Vector3();
	const _n = new THREE.Vector3();
	const _want = new THREE.Vector3();
	const _q2 = new THREE.Quaternion();

	// Lay a hand flat on the skin: its bone runs toward the fingers (local y), the palm faces local `palm`
	function layHand(hand, out, palm) {
		hand.getWorldQuaternion(_wq);
		// Fingers forward along the skin, spread out a little on each side
		_want.copy(ALONG).addScaledVector(SIDE, out * 0.35).normalize().transformDirection(group.matrixWorld);
		_f.set(0, 1, 0).applyQuaternion(_wq);
		_q.setFromUnitVectors(_f, _want);
		_wq.premultiply(_q);
		// Then roll around the fingers so the palm faces the skin
		_n.copy(palm).applyQuaternion(_wq).projectOnPlane(_want).normalize();
		_f.copy(DOWN).transformDirection(group.matrixWorld).projectOnPlane(_want).normalize();
		_q2.setFromUnitVectors(_n, _f);
		_wq.premultiply(_q2);
		hand.parent.getWorldQuaternion(_pq);
		hand.quaternion.copy(_pq.invert().multiply(_wq));
		hand.updateMatrixWorld(true);
	}
	// Looking at someone: the bone turns its face toward the point, by a share k of the way,
	// within what a neck can do (a little over a quarter turn to each side, less up and down)
	const _gp = new THREE.Vector3();
	const _gt = new THREE.Vector3();
	const _gf = new THREE.Vector3();
	const _gq = new THREE.Quaternion();
	const _id = new THREE.Quaternion();
	const _gk = new THREE.Quaternion();
	function turnToward(b, point, k) {
		const face = rig.face.get(b);
		if (!b || !face) return;
		b.getWorldPosition(_gp);
		group.worldToLocal(_gp);
		_gt.copy(point);
		group.worldToLocal(_gt).sub(_gp);
		const yaw = THREE.MathUtils.clamp(Math.atan2(_gt.x, _gt.z), -1.2, 1.2);
		const pitch = THREE.MathUtils.clamp(Math.atan2(_gt.y, Math.hypot(_gt.x, _gt.z)), -0.5, 0.6);
		_gt.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).transformDirection(group.matrixWorld);
		b.getWorldQuaternion(_wq);
		_gf.copy(face).applyQuaternion(_wq);
		_gq.setFromUnitVectors(_gf, _gt);
		_gk.slerpQuaternions(_id, _gq, k);
		_wq.premultiply(_gk);
		b.parent.getWorldQuaternion(_pq);
		b.quaternion.copy(_pq.invert().multiply(_wq));
		b.updateMatrixWorld(true);
	}
	// Who she looks at, and how far her gaze has come (it turns in and lets go smoothly)
	const gaze = { at: new THREE.Vector3(), on: false, w: 0 };
	function holdGaze(dt) {
		gaze.w += ((gaze.on ? 1 : 0) - gaze.w) * Math.min(1, dt * 5);
		if (gaze.w < 0.01) return;
		group.updateMatrixWorld(true);
		// Shoulders square to the one she talks to, her neck takes part of the turn and her head the rest
		squareUp(gaze.w);
		turnToward(bone("neck"), gaze.at, 0.4 * gaze.w);
		turnToward(bone("Head"), gaze.at, gaze.w);
	}

	// Measured on her skeleton at rest: the left palm faces the hand bone's +x, the right one its -x
	const PALM = { Left: new THREE.Vector3(1, 0, 0), Right: new THREE.Vector3(-1, 0, 0) };
	const knee = new THREE.Vector3();

	function updateRig(dt, move) {
		time += dt;
		// Drumming and sitting stand still: only the idle plays under the pose
		const amount = drumming || sitting ? 0 : Math.min(move, 1.6);
		const w = Math.min(1, amount * 1.5);
		if (rig.walk) {
			rig.walk.setEffectiveWeight(rig.idle ? w : 1);
			// Faster steps when she runs, frozen mid-stride when standing without an idle clip
			rig.walk.timeScale = rig.idle ? 0.9 + amount * 0.5 : amount > 0.02 ? 0.9 + amount * 0.5 : 0;
		}
		if (rig.idle) {
			rig.idle.setEffectiveWeight(1 - w);
			// At the drum she holds still: the idle stops on one frame so only her hands move
			rig.idle.timeScale = drumming ? 0 : 1;
		}
		rig.mixer.update(dt);
		rig.root.position.y = rig.baseY - (sitting ? 0.5 : 0);
		if (!drumming && !sitting) return holdGaze(dt);
		group.updateMatrixWorld(true);

		if (drumming) {
			squareUp();
			["Left", "Right"].forEach((side, i) => {
				// Each hand lifts a little and drops onto the skin on its stroke
				const s = (strike[i] = Math.max(0, strike[i] - dt * 7));
				// Resting on the skin, raised a little before each stroke comes down
				const lift = 0.05 * (1 - s) * (1 - s) + Math.sin(time * 9 + i * 3) * 0.004;
				const hand = HANDS[side === "Left" ? 0 : 1];
				target.set(hand.x, hand.y + lift, hand.z);
				group.localToWorld(target);
				reach([bone(`${side}ForeArm`), bone(`${side}Arm`)], bone(`${side}Hand`), target);
				if (bone(`${side}Hand`)) layHand(bone(`${side}Hand`), side === "Left" ? 1 : -1, PALM[side]);
			});
		}
		if (sitting) {
			for (const side of ["Left", "Right"]) {
				const up = bone(`${side}UpLeg`);
				const leg = bone(`${side}Leg`);
				if (!up || !leg) continue;
				// Thigh level and forward, shin straight down
				up.getWorldPosition(knee);
				group.worldToLocal(knee);
				knee.z += 0.45;
				group.localToWorld(knee);
				reach([up], leg, knee);
				leg.getWorldPosition(target);
				group.worldToLocal(target);
				target.y -= 0.45;
				group.localToWorld(target);
				reach([leg], bone(`${side}Foot`), target);
				// Hands resting on the knees
				leg.getWorldPosition(target);
				group.worldToLocal(target);
				target.y += 0.06;
				target.z -= 0.08;
				group.localToWorld(target);
				reach([bone(`${side}ForeArm`), bone(`${side}Arm`)], bone(`${side}Hand`), target);
			}
		}
	}

	return {
		group,
		update(dt, move) {
			if (rig.root) {
				if (rig.baseY === undefined) rig.baseY = rig.root.position.y;
				updateRig(dt, move);
			} else {
				update(dt, move);
			}
		},
		setDrum,
		hit,
		// Puts the idle loop at a given second: the intro film ends on the loop's first frame and the game
		// restarts it there, so her pose carries on from the film without a jump
		idleAt(t = 0) {
			if (rig.idle) rig.idle.time = t;
		},
		get idleLength() {
			return rig.idle ? rig.idle.getClip().duration : 0;
		},
		// A point in the world to look at while she talks, or null to let her look around again
		lookAt(point) {
			gaze.on = !!point;
			if (point) gaze.at.copy(point);
		},
		setSit,
		ready,
		// A slow network: show the stand-in until her model arrives
		showStandIn() {
			if (!rig.root) body.visible = true;
		},
		// For tests from the console
		rig,
	};
}
