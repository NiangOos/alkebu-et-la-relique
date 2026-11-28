// The music challenge: keys scroll down four lanes, and the band only plays while Alkebu keeps hitting.
// A missed key does not fail: the music waits on it, and starts again with the next hit.
import * as THREE from "three";
import { getEngine, subEngine, sabar } from "./audio.js";
import { buildChart, buildBacking, START, BAR } from "./song.js";
import { setPaint, noOutline } from "./toon.js";

const LANES = [
	{ code: "KeyD", label: "D", name: "grave", color: "#2f9e55", stroke: "main", pitch: 0.82, hand: 0 },
	{ code: "KeyF", label: "F", name: "aigu", color: "#e9b730", stroke: "main", pitch: 1.2, hand: 1 },
	{ code: "KeyJ", label: "J", name: "baguette", color: "#c8322a", stroke: "baguette", pitch: 1, hand: 1 },
	{ code: "KeyK", label: "K", name: "claqué", color: "#2f56c9", stroke: "claque", pitch: 1, hand: 0 },
];
// Seconds around a key that still count as a hit
const PERFECT = 0.06;
const EARLY = 0.14;
// How long a key may pass the line before the music waits for it
const LATE = 0.1;
// Pixels per second, before the screen scale
const SPEED = 360;
const BAND_VOLUME = 0.6;
const MILESTONES = ["La pierre se réchauffe", "Le Waalo se souvient", "Elle ouvre les yeux", "Ndaté Yalla est réveillée"];
const GOLD = new THREE.Color("#ffc94d");

export function createSabarChallenge({ alkebu, onWin, onQuit }) {
	const root = document.getElementById("music");
	const canvas = root.querySelector("canvas");
	const g = canvas.getContext("2d");
	const bar = root.querySelector(".progress i");
	const percent = root.querySelector(".progress b");
	const msg = root.querySelector(".msg");

	let state = "off";
	let chart = [];
	let backing = [];
	let clock = 0;
	let paused = false;
	let next = 0;
	let evNext = 0;
	let engine = null;
	let band = null;
	let startCtx = 0;
	let startClock = 0;
	let region = null;
	let quarter = 0;
	let paint = 0;
	let wonAt = 0;
	let time = 0;
	let dpr = 1;
	let pulse = 0;
	let flash = 0;
	let banner = { text: "", age: 9 };
	const laneFlash = [0, 0, 0, 0];
	const bursts = [];
	const judges = [];
	const stats = { perfect: 0, good: 0, waits: 0 };
	const stand = { pos: new THREE.Vector3(), dir: new THREE.Vector3() };

	// ---------- 3D effects around the statue ----------

	const waves = [];
	const waveMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd36a", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
	function wave() {
		const ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 64).rotateX(-Math.PI / 2), waveMat.clone());
		ring.position.copy(region.spot).setY(0.12);
		region.group.add(ring);
		waves.push({ ring, age: 0 });
	}

	const SPARKS = 140;
	const sparkGeo = new THREE.BufferGeometry();
	sparkGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
	const dot = document.createElement("canvas");
	dot.width = dot.height = 32;
	const dg = dot.getContext("2d");
	const grad = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
	grad.addColorStop(0, "rgba(255,255,255,1)");
	grad.addColorStop(0.4, "rgba(255,255,255,0.6)");
	grad.addColorStop(1, "rgba(255,255,255,0)");
	dg.fillStyle = grad;
	dg.fillRect(0, 0, 32, 32);
	const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: "#ffd36a", size: 0.3, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
	const sparkSeed = Array.from({ length: SPARKS }, () => ({ a: Math.random() * Math.PI * 2, r: 0.8 + Math.random() * 2.6, s: 0.6 + Math.random() * 1.4, o: Math.random() * 5 }));
	let bounce = 0;

	// ---------- Canvas size ----------

	function resize() {
		dpr = Math.min(devicePixelRatio, 2);
		canvas.width = Math.round(canvas.clientWidth * dpr);
		canvas.height = Math.round(canvas.clientHeight * dpr);
	}
	addEventListener("resize", () => state !== "off" && resize());

	canvas.addEventListener("pointerdown", (e) => {
		if (state === "off") return;
		const r = canvas.getBoundingClientRect();
		press(Math.min(3, Math.max(0, Math.floor(((e.clientX - r.left) / r.width) * 4))));
	});

	// ---------- Flow ----------

	function start(r, player) {
		region = r;
		engine = getEngine();
		band = subEngine(engine, BAND_VOLUME);
		chart = buildChart();
		backing = buildBacking();
		clock = 0;
		next = evNext = 0;
		paused = false;
		quarter = 0;
		paint = 0;
		Object.assign(stats, { perfect: 0, good: 0, waits: 0 });
		bursts.length = judges.length = 0;
		state = "ready";

		// Alkebu faces the statue from a few steps away, the statue turns to her
		stand.dir.copy(player.pos).sub(r.spot).setY(0);
		if (stand.dir.lengthSq() < 0.01) stand.dir.set(0, 0, 1);
		stand.dir.normalize();
		stand.pos.copy(r.spot).addScaledVector(stand.dir, 2.9);
		player.pos.copy(stand.pos);
		player.facing = Math.atan2(-stand.dir.x, -stand.dir.z);
		r.statue.rotation.y = Math.atan2(stand.dir.x, stand.dir.z);
		alkebu.setDrum(true);

		sparks.position.copy(r.spot);
		r.group.add(sparks);
		root.classList.add("on");
		document.body.classList.remove("paused");
		resize();
		setMessage("Appuie sur <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> ou <kbd>K</kbd> pour lancer le sabar");
		drawProgress();
	}

	function stop() {
		state = "off";
		root.classList.remove("on");
		document.body.classList.remove("paused");
		alkebu.setDrum(false);
		if (band) band.gain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.1);
		sparks.removeFromParent();
		for (const w of waves) w.ring.removeFromParent();
		waves.length = 0;
		for (const m of region.decor) m.scale.y = 1;
	}

	function quit() {
		stop();
		// The statue goes back to sleep if the song was not finished
		paint = 0;
		paintStatue();
		onQuit();
	}

	function run() {
		paused = false;
		startCtx = engine.ctx.currentTime;
		startClock = clock;
		band.gain.gain.cancelScheduledValues(startCtx);
		band.gain.gain.setTargetAtTime(BAND_VOLUME, startCtx, 0.02);
		document.body.classList.remove("paused");
		setMessage("");
	}

	function wait() {
		paused = true;
		stats.waits++;
		band.gain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.06);
		document.body.classList.add("paused");
		setMessage("La musique attend ton sabar");
	}

	function press(lane) {
		if (state === "off" || state === "won") return;
		const L = LANES[lane];
		sabar(engine, L.stroke, engine.ctx.currentTime, 1, L.pitch);
		alkebu.hit(L.hand);
		laneFlash[lane] = 1;
		if (state === "ready") {
			state = "play";
			run();
			return;
		}
		const n = chart[next];
		if (!n) return;
		const dt = clock - n.t;
		if (lane !== n.lane || dt < -EARLY) {
			judges.push({ lane, text: lane !== n.lane ? "" : "Trop tôt", age: 0, miss: true });
			return;
		}
		const perfect = !paused && Math.abs(dt) <= PERFECT;
		stats[perfect ? "perfect" : "good"]++;
		judges.push({ lane, text: perfect ? "Parfait" : "Bien", age: 0 });
		bursts.push({ lane, age: 0, perfect });
		next++;
		pulse = 1;
		flash = 1;
		if (paused) run();
		progressChanged();
		if (next === chart.length) win();
	}

	function progressChanged() {
		drawProgress();
		const q = Math.floor((next / chart.length) * 4 + 1e-6);
		if (q > quarter) {
			quarter = q;
			banner = { text: MILESTONES[q - 1], age: 0 };
			bounce = 1;
			wave();
			if (q >= 2) setTimeout(() => state !== "off" && wave(), 250);
		}
	}

	function win() {
		state = "won";
		wonAt = time;
		setMessage("");
	}

	function setMessage(html) {
		msg.innerHTML = html;
		msg.classList.toggle("on", !!html);
	}

	function drawProgress() {
		const p = chart.length ? next / chart.length : 0;
		bar.style.width = `${p * 100}%`;
		percent.textContent = `${Math.round(p * 100)} %`;
	}

	function paintStatue() {
		const { stages, eyes } = region.statue.userData;
		stages.forEach((mats, i) => {
			const t = Math.min(1, Math.max(0, paint * 4 - i));
			for (const m of mats) {
				setPaint(m, t);
				// The painted backdrop has no glow of its own
				m.emissive?.copy(GOLD).multiplyScalar(flash * 0.35 + (state === "won" ? 0.15 : 0));
			}
		});
		const open = Math.min(1, Math.max(0, (paint - 0.7) / 0.2));
		for (const e of eyes) e.scale.y = 0.15 + 0.85 * open;
	}

	// ---------- Frame ----------

	function update(dt, inp) {
		time += dt;
		if (state === "off") return;
		if (inp.pressed.has("Escape")) return quit();
		for (const code of inp.pressed) {
			const lane = LANES.findIndex((l) => l.code === code);
			if (lane >= 0) press(lane);
		}

		if ((state === "play" || state === "won") && !paused) {
			clock = startClock + (engine.ctx.currentTime - startCtx);
			const n = chart[next];
			if (n && clock > n.t + LATE) {
				clock = n.t + LATE;
				wait();
			}
		}
		// Only what is about to sound is scheduled, so a wait stops the band within a beat
		if (!paused && state !== "ready") {
			while (evNext < backing.length && backing[evNext].t < clock + 0.12) {
				const ev = backing[evNext++];
				ev.play(band, engine.ctx.currentTime + Math.max(0, ev.t - clock));
			}
		}

		pulse = Math.max(0, pulse - dt * 5);
		flash = Math.max(0, flash - dt * 4);
		for (let i = 0; i < 4; i++) laneFlash[i] = Math.max(0, laneFlash[i] - dt * 5);
		banner.age += dt;

		// The statue takes its colours back as the song moves on
		const target = chart.length ? next / chart.length : 0;
		paint += (target - paint) * Math.min(1, dt * 3);
		paintStatue();

		// The island dances: every hit makes the trees jump a little, each milestone a lot
		bounce = Math.max(0, bounce - dt * 1.2);
		const jump = 1 + pulse * 0.035 + Math.sin(bounce * Math.PI * 4) * bounce * 0.18;
		for (const m of region.decor) m.scale.y = jump;
		for (let i = waves.length - 1; i >= 0; i--) {
			const w = waves[i];
			w.age += dt;
			w.ring.scale.setScalar(1 + w.age * 26);
			w.ring.material.opacity = Math.max(0, 0.9 - w.age * 0.6);
			if (w.age > 1.6) {
				w.ring.removeFromParent();
				waves.splice(i, 1);
			}
		}
		const pos = sparkGeo.attributes.position;
		for (let i = 0; i < SPARKS; i++) {
			const s = sparkSeed[i];
			const h = (time * s.s + s.o) % 5;
			const a = s.a + time * 0.4;
			pos.setXYZ(i, Math.cos(a) * s.r, h, Math.sin(a) * s.r);
		}
		pos.needsUpdate = true;
		const sparkTarget = quarter >= 3 ? (state === "won" ? 1 : 0.7) : quarter >= 2 ? 0.3 : 0;
		sparks.material.opacity += (sparkTarget - sparks.material.opacity) * Math.min(1, dt * 2);

		draw();

		if (state === "won" && time - wonAt > 3.2) {
			stop();
			paint = 1;
			paintStatue();
			onWin({ ...stats, total: chart.length });
		}
	}

	// ---------- Drawing the lanes ----------

	function draw() {
		const W = canvas.width;
		const H = canvas.height;
		const d = dpr;
		const lw = W / 4;
		const hitY = H - 96 * d;
		g.clearRect(0, 0, W, H);

		for (let i = 0; i < 4; i++) {
			const x = i * lw;
			if (laneFlash[i] > 0) {
				const grad = g.createLinearGradient(0, hitY, 0, hitY - H * 0.6);
				grad.addColorStop(0, hexA(LANES[i].color, 0.5 * laneFlash[i]));
				grad.addColorStop(1, hexA(LANES[i].color, 0));
				g.fillStyle = grad;
				g.fillRect(x, 0, lw, hitY);
			}
			if (i) {
				g.fillStyle = "rgba(233,183,48,0.18)";
				g.fillRect(x - d, 0, 2 * d, H);
			}
		}

		g.fillStyle = paused ? "rgba(255,216,107,0.95)" : "rgba(233,183,48,0.85)";
		g.fillRect(0, hitY - 2 * d, W, 4 * d);

		// Targets on the line, with the key to press
		const tr = Math.min(lw * 0.34, 34 * d);
		g.textAlign = "center";
		g.textBaseline = "middle";
		LANES.forEach((L, i) => {
			const cx = lw * (i + 0.5);
			g.beginPath();
			g.arc(cx, hitY, tr * (1 + laneFlash[i] * 0.12), 0, Math.PI * 2);
			g.fillStyle = "rgba(21,17,13,0.55)";
			g.fill();
			g.lineWidth = 4 * d;
			g.strokeStyle = L.color;
			g.stroke();
			g.fillStyle = "#fff3d6";
			g.font = `700 ${20 * d}px "DM Sans", sans-serif`;
			g.fillText(L.label, cx, hitY + d);
			g.fillStyle = "rgba(255,243,214,0.75)";
			g.font = `600 ${11 * d}px "DM Sans", sans-serif`;
			g.fillText(L.name, cx, hitY + tr + 16 * d);
		});

		// The keys coming down
		const tileW = lw * 0.7;
		const tileH = 30 * d;
		for (let k = next; k < chart.length; k++) {
			const n = chart[k];
			const y = hitY - (n.t - clock) * SPEED * d;
			if (y < -tileH) break;
			const waiting = k === next && paused;
			const s = waiting ? 1 + Math.sin(time * 10) * 0.08 : 1;
			const cx = lw * (n.lane + 0.5);
			const w = tileW * s;
			const h = tileH * s;
			const col = LANES[n.lane].color;
			if (waiting) {
				g.shadowColor = col;
				g.shadowBlur = 24 * d;
			}
			g.fillStyle = "#15110d";
			rounded(cx - w / 2, y - h / 2 + 4 * d, w, h, 9 * d);
			g.fill();
			g.fillStyle = col;
			rounded(cx - w / 2, y - h / 2, w, h, 9 * d);
			g.fill();
			g.shadowBlur = 0;
			g.lineWidth = 2 * d;
			g.strokeStyle = "#15110d";
			g.stroke();
			// A small diamond, like the motifs of the outfit
			g.fillStyle = "rgba(255,243,214,0.9)";
			g.beginPath();
			g.moveTo(cx, y - h * 0.28);
			g.lineTo(cx + h * 0.28, y);
			g.lineTo(cx, y + h * 0.28);
			g.lineTo(cx - h * 0.28, y);
			g.closePath();
			g.fill();
		}

		for (let i = bursts.length - 1; i >= 0; i--) {
			const b = bursts[i];
			b.age += 1 / 60;
			const k = b.age / 0.4;
			if (k >= 1) {
				bursts.splice(i, 1);
				continue;
			}
			g.beginPath();
			g.arc(lw * (b.lane + 0.5), hitY, tr * (1 + k * 1.2), 0, Math.PI * 2);
			g.lineWidth = (b.perfect ? 6 : 4) * d * (1 - k);
			g.strokeStyle = hexA(b.perfect ? "#ffd86b" : LANES[b.lane].color, 1 - k);
			g.stroke();
		}

		for (let i = judges.length - 1; i >= 0; i--) {
			const j = judges[i];
			j.age += 1 / 60;
			if (j.age > 0.6 || !j.text) {
				if (j.age > 0.6 || !j.text) judges.splice(i, 1);
				continue;
			}
			g.globalAlpha = 1 - j.age / 0.6;
			g.fillStyle = j.miss ? "#f3c9a0" : j.text === "Parfait" ? "#ffd86b" : "#fff3d6";
			g.font = `${18 * d}px "Lilita One", sans-serif`;
			g.fillText(j.text, lw * (j.lane + 0.5), hitY - tr - (14 + j.age * 40) * d);
			g.globalAlpha = 1;
		}

		// Count-in numbers, then the milestone banners
		if (state === "play" && clock < START + BAR) {
			const beat = Math.floor((clock - START) / (BAR / 4));
			if (beat >= 0 && beat < 4) bigText(String(beat + 1), 1);
		}
		if (banner.age < 2.2) bigText(banner.text, Math.min(1, (2.2 - banner.age) * 2), 26);
	}

	function bigText(text, alpha, size = 64) {
		g.globalAlpha = alpha;
		g.font = `${size * dpr}px "Lilita One", sans-serif`;
		g.lineWidth = 6 * dpr;
		g.strokeStyle = "#15110d";
		g.strokeText(text, canvas.width / 2, canvas.height * 0.36);
		g.fillStyle = "#ffd86b";
		g.fillText(text, canvas.width / 2, canvas.height * 0.36);
		g.globalAlpha = 1;
	}

	function rounded(x, y, w, h, r) {
		g.beginPath();
		g.roundRect(x, y, w, h, r);
	}

	// Camera: three quarters behind Alkebu, the statue in front of her, both on the right of the lanes
	function cameraTarget(pos, look) {
		const side = new THREE.Vector3(stand.dir.z, 0, -stand.dir.x);
		look.copy(stand.pos).lerp(region.spot, 0.45).setY(1.7);
		pos.copy(stand.pos).addScaledVector(stand.dir, 4.2).addScaledVector(side, 3.4).setY(3.1);
	}

	// Dev shortcut: every note counts as a perfect hit, the statue still wakes and the story still plays
	function skip() {
		if (state === "off" || state === "won") return;
		// Silence the band and stop the clock, nothing is left to play
		paused = true;
		if (band) band.gain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.06);
		document.body.classList.remove("paused");
		evNext = backing.length;
		stats.perfect = chart.length;
		stats.good = stats.waits = 0;
		next = chart.length;
		progressChanged();
		win();
	}

	return {
		start,
		update,
		cameraTarget,
		press,
		skip,
		// For tests from the console
		peek: () => ({ state, clock, next, paused, total: chart.length, nextNote: chart[next], stats: { ...stats } }),
		get active() {
			return state !== "off";
		},
	};
}

function hexA(hex, a) {
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
