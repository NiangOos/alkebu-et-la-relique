// The music challenge: strokes fall onto the four buttons of Alkebu's drum while the band plays.
// The gauge starts at 10 %: every good stroke fills it, a missed stroke or a wrong key empties it a little.
// At 100 % Ndaté Yalla wakes at once and the sabar stops; reaching the end of the song without falling to 0 % wakes her too.
// At 0 % the sabar falls silent and the player starts again.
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
const PERFECT = 0.08;
const EARLY = 0.18;
// How long a stroke may pass the line and still count; after that it is missed and keeps falling
const LATE = 0.15;
// The gauge: where it starts, and what a missed stroke or a wrong key takes away
const GAUGE_START = 0.1;
const COST = 0.01;
// Playing this share of the song perfectly is enough to fill the gauge
const NEEDED = 0.7;
// What a "Bien" is worth next to a "Parfait"
const GOOD = 0.75;
// Pixels per second, before the screen scale
const SPEED = 300;
const BAND_VOLUME = 0.6;
// The Waalo's song; the other music kingdoms pass their own to start()
const WAALO = {
	title: "Le sabar de Ndaté Yalla",
	milestones: ["La pierre se réchauffe", "Le Waalo se souvient", "Elle ouvre les yeux", "Ndaté Yalla est réveillée"],
	fail: "Le sabar s'est tu... Ndaté Yalla se rendort.",
	chart: undefined,
	key: 1,
};
let song = WAALO;
const GOLD = new THREE.Color("#ffc94d");
// Stage trick: Alkebu and the statue face each other on a line turned this far (radians) from the camera axis,
// so both open up to the player and her hands on the drum show
const OPEN = 0.65;
// How much each of them turns from the other toward the camera (radians)
const CHEAT = 0.3;
// Camera offset from the statue, along the axis Alkebu came from and to its side
const CAM_BACK = 6.6;
const CAM_SIDE = 3.4;

// A yaw turned by CHEAT toward the camera, seen from `from`
function cheat(yaw, from, cam) {
	const toCam = Math.atan2(cam.x - from.x, cam.z - from.z);
	const diff = Math.atan2(Math.sin(toCam - yaw), Math.cos(toCam - yaw));
	return yaw + Math.sign(diff) * Math.min(Math.abs(diff), CHEAT);
}

export function createSabarChallenge({ alkebu, onWin, onQuit }) {
	const root = document.getElementById("music");
	const canvas = root.querySelector("canvas");
	const g = canvas.getContext("2d");
	const bar = root.querySelector(".progress i");
	const percent = root.querySelector(".progress b");
	const msg = root.querySelector(".msg");
	const griot = root.querySelector(".griot");

	let state = "off";
	let chart = [];
	let backing = [];
	let clock = 0;
	// Only the dev skip stops the clock now
	let paused = false;
	let gauge = GAUGE_START;
	let gain = 0;
	let lostAt = 0;
	let hurt = 0;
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
	const stats = { perfect: 0, good: 0, misses: 0 };
	// view: the camera axis, from the statue toward where Alkebu came from. dir: from the statue to Alkebu.
	const stand = { pos: new THREE.Vector3(), dir: new THREE.Vector3(), view: new THREE.Vector3(), side: new THREE.Vector3() };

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
		// The start message sits over the lanes
		msg.style.top = `${canvas.offsetTop + canvas.clientHeight * 0.26}px`;
	}
	addEventListener("resize", () => state !== "off" && resize());

	canvas.addEventListener("pointerdown", (e) => {
		if (state === "off") return;
		// The nearest drum button, wherever the click lands
		const r = canvas.getBoundingClientRect();
		const x = (e.clientX - r.left) * dpr;
		const { buttonX } = layout();
		let lane = 0;
		for (let i = 1; i < 4; i++) if (Math.abs(buttonX(i) - x) < Math.abs(buttonX(lane) - x)) lane = i;
		press(lane);
	});

	// ---------- Flow ----------

	// A fresh song, from the count-in, with the gauge back at its start
	function reset() {
		chart = buildChart(song.chart);
		backing = buildBacking(song.key || 1);
		gain = 0.9 / (chart.length * NEEDED);
		gauge = GAUGE_START;
		clock = 0;
		next = evNext = 0;
		paused = false;
		quarter = 0;
		hurt = 0;
		Object.assign(stats, { perfect: 0, good: 0, misses: 0 });
		bursts.length = judges.length = 0;
		document.body.classList.remove("paused");
		state = "ready";
	}

	function start(r, player, cfg = WAALO) {
		song = { ...WAALO, ...cfg };
		root.querySelector(".title h2").textContent = song.title;
		region = r;
		engine = getEngine();
		band = subEngine(engine, BAND_VOLUME);
		paint = 0;
		reset();

		// Alkebu and the statue face each other a few steps apart, both turned a little toward the camera
		stand.view.copy(player.pos).sub(r.spot).setY(0);
		if (stand.view.lengthSq() < 0.01) stand.view.set(0, 0, 1);
		stand.view.normalize();
		stand.side.set(stand.view.z, 0, -stand.view.x);
		stand.dir.copy(stand.view).multiplyScalar(Math.cos(OPEN)).addScaledVector(stand.side, -Math.sin(OPEN));
		stand.pos.copy(r.spot).addScaledVector(stand.dir, 2.9);
		player.pos.copy(stand.pos);
		// Each one also cheats a little toward the camera, like actors facing each other on a stage
		const cam = r.spot.clone().addScaledVector(stand.view, CAM_BACK).addScaledVector(stand.side, CAM_SIDE);
		player.facing = cheat(Math.atan2(-stand.dir.x, -stand.dir.z), stand.pos, cam);
		r.statue.rotation.y = cheat(Math.atan2(stand.dir.x, stand.dir.z), r.spot, cam);
		alkebu.setDrum(true);

		sparks.position.copy(r.spot);
		r.group.add(sparks);
		root.classList.add("on");
		document.body.classList.remove("paused");
		resize();
		setMessage(startText("pour lancer le sabar"));
		drawProgress();
	}

	const startText = (what) => document.body.classList.contains("touchscreen")
		? `Tape sur un bouton du tambour ${what}`
		: `Appuie sur <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> ou <kbd>K</kbd> ${what}`;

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

	function press(lane) {
		if (state === "off" || state === "won") return;
		const L = LANES[lane];
		sabar(engine, L.stroke, engine.ctx.currentTime, 1, L.pitch);
		alkebu.hit(L.hand);
		laneFlash[lane] = 1;
		if (state === "lost") {
			// A short silence first, so the stroke that lost does not restart at once
			if (time - lostAt < 1.2) return;
			reset();
			setMessage(startText("pour lancer le sabar"));
			drawProgress();
			return;
		}
		if (state === "ready") {
			state = "play";
			run();
			return;
		}
		// The stroke waiting in this lane, if it is close enough to the line
		let n = null;
		for (let k = next; k < chart.length && chart[k].t <= clock + EARLY; k++) {
			const c = chart[k];
			if (!c.done && c.lane === lane && clock - c.t <= LATE) {
				n = c;
				break;
			}
		}
		if (!n) {
			const early = chart.slice(next).some((c) => !c.done && c.lane === lane && c.t - clock < EARLY * 2.5);
			return lose(lane, early ? "Trop tôt" : "Mauvais coup");
		}
		const perfect = Math.abs(clock - n.t) <= PERFECT;
		n.done = "hit";
		stats[perfect ? "perfect" : "good"]++;
		judges.push({ lane, text: perfect ? "Parfait" : "Bien", age: 0 });
		bursts.push({ lane, age: 0, perfect });
		pulse = 1;
		flash = 1;
		gauge = Math.min(1, gauge + gain * (perfect ? 1 : GOOD));
		advance();
		progressChanged();
		if (gauge >= 1 - 1e-9) win();
	}

	// The first stroke not played yet
	function advance() {
		while (next < chart.length && chart[next].done) next++;
	}

	// A missed stroke or a wrong key: the gauge drops, and at zero the sabar falls silent
	function lose(lane, text) {
		judges.push({ lane, text, age: 0, miss: true });
		gauge = Math.max(0, gauge - COST);
		hurt = 1;
		drawProgress();
		if (gauge <= 1e-6) fail(song.fail);
	}

	function fail(text) {
		state = "lost";
		lostAt = time;
		band.gain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.08);
		document.body.classList.add("paused");
		setMessage(`${text}<br>${startText("pour recommencer")}`);
	}

	function progressChanged() {
		drawProgress();
		const q = Math.floor(gauge * 4 + 1e-6);
		if (q > quarter) {
			quarter = q;
			banner = { text: song.milestones[q - 1], age: 0 };
			bounce = 1;
			wave();
			if (q >= 2) setTimeout(() => state !== "off" && wave(), 250);
		}
	}

	// She is awake: the strokes still to come vanish and the band fades out over the landing
	function win() {
		state = "won";
		wonAt = time;
		setMessage("");
		for (const n of chart) if (!n.done) n.done = "skip";
		next = chart.length;
		if (band) band.gain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.35);
	}

	function setMessage(html) {
		msg.innerHTML = html;
		msg.classList.toggle("on", !!html);
	}

	function drawProgress() {
		bar.style.width = `${gauge * 100}%`;
		percent.textContent = `${Math.round(gauge * 100)} %`;
		bar.closest(".progress").classList.toggle("hurt", hurt > 0);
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

		// After a loss the lanes freeze where the last stroke was missed
		if ((state === "play" || state === "won") && !paused) {
			clock = startClock + (engine.ctx.currentTime - startCtx);
		}
		// Strokes that passed the line unplayed are missed: they keep falling and the gauge drops
		if (state === "play") {
			for (let k = next; k < chart.length && chart[k].t + LATE < clock; k++) {
				if (chart[k].done) continue;
				chart[k].done = "miss";
				stats.misses++;
				lose(chart[k].lane, "Raté");
				if (state !== "play") break;
			}
			advance();
			// The last stroke is behind her and the gauge never ran dry: the queen wakes up
			if (state === "play" && next >= chart.length) {
				gauge = 1;
				progressChanged();
				win();
			}
		}
		if (hurt > 0) {
			hurt = Math.max(0, hurt - dt * 3);
			if (hurt === 0) drawProgress();
		}
		// Only what is about to sound is scheduled, so losing stops the band within a beat
		if (!paused && state === "play") {
			while (evNext < backing.length && backing[evNext].t < clock + 0.12) {
				const ev = backing[evNext++];
				ev.play(band, engine.ctx.currentTime + Math.max(0, ev.t - clock));
			}
		}

		// The griot nods on every beat while the band plays
		const nod = state === "play" ? Math.pow(1 - (((clock - START) / (BAR / 4)) % 1 + 1) % 1, 3) : 0;
		griot.style.transform = `translateY(${-nod * 4}px) rotate(${nod * -6}deg)`;
		pulse = Math.max(0, pulse - dt * 5);
		flash = Math.max(0, flash - dt * 4);
		for (let i = 0; i < 4; i++) laneFlash[i] = Math.max(0, laneFlash[i] - dt * 5);
		banner.age += dt;

		// The statue takes its colours back as the song moves on
		paint += (gauge - paint) * Math.min(1, dt * 3);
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

	// ---------- Drawing the panel ----------
	// Four lanes fall straight onto the skin of Alkebu's drum, one button per stroke.

	function layout() {
		const W = canvas.width;
		const H = canvas.height;
		const d = dpr;
		const rx = W / 2 - 10 * d;
		// Four buttons side by side inside the skin, smaller on a short screen so the lanes keep room
		const br = Math.min((rx * 1.7) / 8 - 4 * d, 42 * d, H * 0.12);
		const ry = br + Math.min(42 * d, H * 0.07);
		const skinY = H - ry - Math.min(50 * d, H * 0.08);
		const laneW = 2 * br + 10 * d;
		const buttonX = (i) => W / 2 + (i - 1.5) * laneW;
		return { W, H, d, br, rx, ry, skinY, hitY: skinY, laneW, buttonX, top: 10 * d };
	}

	function draw() {
		const L = layout();
		const { W, H, d, br, hitY, laneW, buttonX, top } = L;
		// Short lanes (a phone on its side) slow the notes down, so each one still shows for over a second
		const px = Math.min(SPEED * d, (hitY - top) / 1.3);
		g.clearRect(0, 0, W, H);
		g.textAlign = "center";
		g.textBaseline = "middle";

		// Lanes, lit in their colour on each hit
		LANES.forEach((ln, i) => {
			const x = buttonX(i) - laneW / 2 + 4 * d;
			const w = laneW - 8 * d;
			g.fillStyle = "rgba(21,17,13,0.42)";
			rounded(x, top, w, hitY - top, 16 * d);
			g.fill();
			if (laneFlash[i] > 0) {
				const grad = g.createLinearGradient(0, hitY, 0, hitY - (hitY - top) * 0.7);
				grad.addColorStop(0, hexA(ln.color, 0.55 * laneFlash[i]));
				grad.addColorStop(1, hexA(ln.color, 0));
				g.fillStyle = grad;
				rounded(x, top, w, hitY - top, 16 * d);
				g.fill();
			}
		});

		// Beat lines sliding down with the notes, stronger on each bar
		const beat = BAR / 4;
		const left = buttonX(0) - laneW / 2 + 4 * d;
		const right = buttonX(3) + laneW / 2 - 4 * d;
		for (let j = Math.max(0, Math.floor((clock - START) / beat)); ; j++) {
			const y = hitY - (START + j * beat - clock) * px;
			if (y < top) break;
			if (y > hitY) continue;
			g.fillStyle = j % 4 ? "rgba(233,183,48,0.12)" : "rgba(233,183,48,0.3)";
			g.fillRect(left, y - d, right - left, 2 * d);
		}

		drum(L);

		// The notes falling onto the buttons
		g.save();
		g.beginPath();
		g.rect(0, top, W, H);
		g.clip();
		// Missed strokes go on falling past the line, greyed, and fade into the drum
		for (let k = Math.max(0, next - 8); k < chart.length; k++) {
			const n = chart[k];
			const y = hitY - (n.t - clock) * px;
			if (y < top - 30 * d) break;
			if (n.done === "hit" || n.done === "skip") continue;
			if (n.done === "miss") {
				const fade = 1 - (y - hitY) / (H - hitY);
				if (fade > 0) note(buttonX(n.lane), y, n.lane, 0.9, Math.min(0.85, fade), 0, true);
				continue;
			}
			note(buttonX(n.lane), y, n.lane, 1, 1, 0);
		}
		g.restore();

		for (let i = bursts.length - 1; i >= 0; i--) {
			const b = bursts[i];
			b.age += 1 / 60;
			const k = b.age / 0.4;
			if (k >= 1) {
				bursts.splice(i, 1);
				continue;
			}
			g.beginPath();
			g.arc(buttonX(b.lane), hitY, br * (1 + k * 0.6), 0, Math.PI * 2);
			g.lineWidth = (b.perfect ? 7 : 5) * d * (1 - k);
			g.strokeStyle = hexA(b.perfect ? "#ffd86b" : LANES[b.lane].color, 1 - k);
			g.stroke();
		}

		for (let i = judges.length - 1; i >= 0; i--) {
			const j = judges[i];
			j.age += 1 / 60;
			if (j.age > 0.6 || !j.text) {
				judges.splice(i, 1);
				continue;
			}
			const x = buttonX(j.lane);
			const y = hitY - br - 26 * d - j.age * 30 * d;
			g.globalAlpha = 1 - j.age / 0.6;
			g.font = `${16 * d}px "Lilita One", sans-serif`;
			const w = g.measureText(j.text).width + 20 * d;
			g.fillStyle = "#15110d";
			rounded(x - w / 2, y - 12 * d + 3 * d, w, 25 * d, 12 * d);
			g.fill();
			g.fillStyle = j.miss ? "#f3c9a0" : j.text === "Parfait" ? "#ffd86b" : "#fff3d6";
			rounded(x - w / 2, y - 12 * d, w, 25 * d, 12 * d);
			g.fill();
			g.fillStyle = "#15110d";
			g.fillText(j.text, x, y + d);
			g.globalAlpha = 1;
		}

		// Count-in numbers, then the milestone banners
		const mid = (top + hitY - br) / 2;
		if (state === "play" && clock < START + BAR) {
			const b = Math.floor((clock - START) / beat);
			if (b >= 0 && b < 4) bigText(String(b + 1), 1, 64, mid);
		}
		if (banner.age < 2.2) bigText(banner.text, Math.min(1, (2.2 - banner.age) * 2), 26, mid);
	}

	// A round stroke token: cream face, ring in the colour of its key, toon outline
	function note(x, y, lane, s, alpha, glow, missed = false) {
		const d = dpr;
		const r = 21 * d * s;
		const col = missed ? "#7d6f63" : LANES[lane].color;
		g.globalAlpha = alpha;
		if (glow) {
			g.shadowColor = col;
			g.shadowBlur = 20 * d * glow;
		}
		g.beginPath();
		g.arc(x, y + 3 * d, r + 2 * d, 0, Math.PI * 2);
		g.fillStyle = "#15110d";
		g.fill();
		g.shadowBlur = 0;
		g.beginPath();
		g.arc(x, y, r, 0, Math.PI * 2);
		g.fillStyle = missed ? "#b9ab98" : "#fff3d6";
		g.fill();
		g.lineWidth = 3.5 * d;
		g.strokeStyle = col;
		g.stroke();
		g.beginPath();
		g.arc(x, y, r + 2.2 * d, 0, Math.PI * 2);
		g.lineWidth = 1.6 * d;
		g.strokeStyle = "#15110d";
		g.stroke();
		icon(LANES[lane].stroke === "main" ? (lane === 0 ? "grave" : "aigu") : LANES[lane].stroke, x, y, r * 1.2, "#2a1a11");
		g.globalAlpha = 1;
	}

	// The top of Alkebu's sabar, its buttons are the four strokes
	function drum({ W, H, d, br, rx, ry, skinY, buttonX }) {
		const cx = W / 2;
		// Body, in the colours of her outfit
		g.save();
		g.beginPath();
		g.moveTo(cx - rx, skinY);
		g.lineTo(cx + rx, skinY);
		g.lineTo(cx + rx * 0.9, H + 4 * d);
		g.lineTo(cx - rx * 0.9, H + 4 * d);
		g.closePath();
		g.fillStyle = "#8a4f2a";
		g.fill();
		g.clip();
		const band = skinY + ry + 10 * d;
		[["#c8322a", 9], ["#e9b730", 6], ["#2f56c9", 5]].reduce((y, [c, h]) => {
			g.fillStyle = c;
			g.fillRect(0, y, W, h * d);
			return y + h * d + 2 * d;
		}, band);
		// The ropes that tie the skin down
		g.strokeStyle = "rgba(241,223,184,0.7)";
		g.lineWidth = 2 * d;
		g.beginPath();
		for (let x = cx - rx, up = true; x <= cx + rx; x += 22 * d, up = !up) g.lineTo(x, up ? skinY + ry * 0.6 : band - 2 * d);
		g.stroke();
		g.restore();

		// Rim and skin
		g.beginPath();
		g.ellipse(cx, skinY + 4 * d, rx + 2 * d, ry + 2 * d, 0, 0, Math.PI * 2);
		g.fillStyle = "#15110d";
		g.fill();
		g.beginPath();
		g.ellipse(cx, skinY, rx, ry, 0, 0, Math.PI * 2);
		g.fillStyle = "#4a2c1c";
		g.fill();
		const skin = g.createRadialGradient(cx, skinY - ry * 0.3, 0, cx, skinY, rx);
		skin.addColorStop(0, "#f6e7c4");
		skin.addColorStop(1, "#d6b47c");
		g.beginPath();
		g.ellipse(cx, skinY, rx - 8 * d, ry - 7 * d, 0, 0, Math.PI * 2);
		g.fillStyle = skin;
		g.fill();
		for (let i = 0; i < 20; i++) {
			const a = (i / 20) * Math.PI * 2;
			g.beginPath();
			g.arc(cx + Math.cos(a) * (rx - 4 * d), skinY + Math.sin(a) * (ry - 3.5 * d), 2.2 * d, 0, Math.PI * 2);
			g.fillStyle = "#f1dfb8";
			g.fill();
		}

		LANES.forEach((ln, i) => {
			const bx = buttonX(i);
			const f = laneFlash[i];
			const by = skinY + f * 3 * d;
			if (f > 0) {
				g.beginPath();
				g.arc(bx, by, br * (1 + (1 - f) * 0.35), 0, Math.PI * 2);
				g.lineWidth = 5 * d * f;
				g.strokeStyle = hexA(ln.color, f);
				g.stroke();
			}
			g.beginPath();
			g.arc(bx, skinY + 5 * d, br, 0, Math.PI * 2);
			g.fillStyle = "#15110d";
			g.fill();
			g.beginPath();
			g.arc(bx, by, br, 0, Math.PI * 2);
			g.fillStyle = f ? "#fff9e8" : "#fff3d6";
			g.fill();
			g.lineWidth = 4.5 * d;
			g.strokeStyle = ln.color;
			g.stroke();
			g.beginPath();
			g.arc(bx, by, br + 2.5 * d, 0, Math.PI * 2);
			g.lineWidth = 2 * d;
			g.strokeStyle = "#15110d";
			g.stroke();
			icon(ln.stroke === "main" ? (i === 0 ? "grave" : "aigu") : ln.stroke, bx, by - br * 0.2, br * 0.9, "#2a1a11");
			g.fillStyle = "#2a1a11";
			g.font = `${Math.round(br * 0.27)}px "Lilita One", sans-serif`;
			g.fillText(ln.name.toUpperCase(), bx, by + br * 0.5);
			// The key, like a keycap pinned on the button
			const kx = bx + br * 0.66;
			const ky = by - br * 0.7;
			const ks = 20 * d;
			g.fillStyle = "#15110d";
			rounded(kx - ks / 2, ky - ks / 2 + 2.5 * d, ks, ks, 5 * d);
			g.fill();
			g.fillStyle = "#fff3d6";
			rounded(kx - ks / 2, ky - ks / 2, ks, ks, 5 * d);
			g.fill();
			g.lineWidth = 1.5 * d;
			g.strokeStyle = "#15110d";
			g.stroke();
			g.fillStyle = "#15110d";
			g.font = `700 ${12 * d}px "DM Sans", sans-serif`;
			g.fillText(ln.label, kx, ky + d);
		});
	}

	// Stroke pictograms: open hand low, spread hand high, the stick, the two-handed slap
	function icon(kind, x, y, s, color) {
		g.save();
		g.translate(x, y);
		g.fillStyle = color;
		g.strokeStyle = color;
		if (kind === "baguette") {
			g.rotate(0.75);
			rounded(-0.06 * s, -0.4 * s, 0.12 * s, 0.8 * s, 0.06 * s);
			g.fill();
			g.beginPath();
			g.arc(0, -0.4 * s, 0.1 * s, 0, Math.PI * 2);
			g.fill();
		} else if (kind === "claque") {
			for (const side of [-1, 1]) {
				g.save();
				g.translate(side * 0.17 * s, 0.08 * s);
				g.rotate(side * 0.32);
				g.scale(side * 0.68, 0.68);
				hand(s, true);
				g.restore();
			}
			g.lineWidth = 0.06 * s;
			g.lineCap = "round";
			for (const a of [-0.5, 0, 0.5]) {
				g.beginPath();
				g.moveTo(Math.sin(a) * 0.36 * s, -0.36 * s);
				g.lineTo(Math.sin(a) * 0.5 * s, -0.5 * s);
				g.stroke();
			}
		} else {
			g.translate(0, 0.02 * s);
			hand(s, kind === "aigu");
		}
		g.restore();
	}

	function hand(s, spread) {
		rounded(-0.25 * s, -0.04 * s, 0.5 * s, 0.42 * s, 0.13 * s);
		g.fill();
		[0.32, 0.38, 0.36, 0.28].forEach((len, i) => {
			g.save();
			g.translate((-0.18 + i * 0.12) * s, 0.02 * s);
			g.rotate(spread ? (i - 1.5) * 0.17 : 0);
			rounded(-0.055 * s, -len * s, 0.11 * s, len * s + 0.06 * s, 0.055 * s);
			g.fill();
			g.restore();
		});
		g.save();
		g.translate(-0.22 * s, 0.16 * s);
		g.rotate(spread ? -1.05 : -0.8);
		rounded(-0.055 * s, -0.28 * s, 0.11 * s, 0.3 * s, 0.055 * s);
		g.fill();
		g.restore();
	}

	function bigText(text, alpha, size, y) {
		g.globalAlpha = alpha;
		g.font = `${size * dpr}px "Lilita One", sans-serif`;
		g.lineWidth = 6 * dpr;
		g.strokeStyle = "#15110d";
		g.strokeText(text, canvas.width / 2, y);
		g.fillStyle = "#ffd86b";
		g.fillText(text, canvas.width / 2, y);
		g.globalAlpha = 1;
	}

	function rounded(x, y, w, h, r) {
		g.beginPath();
		g.roundRect(x, y, w, h, r);
	}

	// Camera: on the axis Alkebu came from, so she shows in profile and the statue three quarters toward us
	function cameraTarget(pos, look) {
		look.copy(stand.pos).lerp(region.spot, 0.5).setY(1.7);
		pos.copy(region.spot).addScaledVector(stand.view, CAM_BACK).addScaledVector(stand.side, CAM_SIDE).setY(3.1);
	}

	// Dev shortcut: every note counts as a perfect hit, the statue still wakes and the story still plays
	function skip() {
		if (state === "off" || state === "won") return;
		// Silence the band and stop the clock, nothing is left to play
		paused = true;
		if (band) band.gain.gain.setTargetAtTime(0, engine.ctx.currentTime, 0.06);
		document.body.classList.remove("paused");
		setMessage("");
		evNext = backing.length;
		stats.perfect = chart.length;
		stats.good = stats.misses = 0;
		for (const n of chart) n.done = "hit";
		next = chart.length;
		gauge = 1;
		progressChanged();
		win();
	}

	return {
		start,
		update,
		cameraTarget,
		// A point on the camera axis, for the painted backdrop
		viewPoint: () => region.spot.clone().addScaledVector(stand.view, 3),
		press,
		skip,
		// For tests from the console
		peek: () => ({ state, clock, next, gauge, total: chart.length, nextNote: chart[next], stats: { ...stats } }),
		get active() {
			return state !== "off";
		},
	};
}

function hexA(hex, a) {
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
