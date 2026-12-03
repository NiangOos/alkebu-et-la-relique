// The Waalo zone's three challenges (zone.html), each played on a panel over the zone:
//   "balance"  1659, the trading post: weigh the Waalo's goods against the merchant's until the scale is level
//   "gates"    1820, Nder: send the women to close the gates of the palisade before the riders' dust reaches them
//   "rhythm"   1855, the sabar: the griot plays a rhythm, Alkebu plays it back
// None asks to be quick with a hand: a child takes the time she needs, only Nder has a clock, and it is slow.
//
// createChallenge(kind, { root, engine, bonus, onProgress, onWin, onLose }) draws into `root` and returns { stop }.
//   engine      the sound engine, or null (no sound: before the first touch, or ?muet)
//   bonus       true when she carries the episode's object (js/zone-story.js)
//   onProgress  from 0 to 1 as she gets closer to winning (the statue warms up, for the sabar)
//   onWin(stats), onLose()  once; the zone shows the story then and stops the panel
import { sabar, sting, chime, hooves, splash, kora } from "./audio.js";

export function createChallenge(kind, opts) {
	return { balance, gates, rhythm }[kind](opts);
}

// Its own keys while the panel is open
function keys(handler) {
	const on = (e) => {
		if (e.repeat) return;
		if (handler(e.code)) e.preventDefault();
	};
	addEventListener("keydown", on);
	return () => removeEventListener("keydown", on);
}
const h = (html) => {
	const t = document.createElement("template");
	t.innerHTML = html.trim();
	return t.content.firstElementChild;
};

// ---------- 1659: the balance of the trading post ----------
// The merchant's goods sit on the left pan. She puts the Waalo's on the right one, and takes them off again by
// touching them, until the beam is level. With the calebasse, each good shows its worth in measures.

const WAALO_GOODS = [
	{ id: "peau", name: "Peau", worth: 1, draw: `<svg viewBox="0 0 40 40"><path d="M8 10c4-4 8 2 12 0s8-4 12 0c-2 6 2 10 0 16s-8 6-12 4-8 2-12-2c-2-6 2-10 0-18z" fill="#b07a45" stroke="#3b2414" stroke-width="2"/></svg>` },
	{ id: "mil", name: "Mil", worth: 2, draw: `<svg viewBox="0 0 40 40"><path d="M6 20h28c0 9-6 14-14 14S6 29 6 20z" fill="#d9a64a" stroke="#3b2414" stroke-width="2"/><ellipse cx="20" cy="20" rx="14" ry="4" fill="#f1d27a" stroke="#3b2414" stroke-width="2"/><g fill="#e8c35a" stroke="#8a6420" stroke-width="1"><circle cx="15" cy="16" r="3"/><circle cx="21" cy="14" r="3"/><circle cx="26" cy="17" r="3"/></g></svg>` },
	{ id: "gomme", name: "Gomme arabique", worth: 3, draw: `<svg viewBox="0 0 40 40"><g stroke="#5a3010" stroke-width="2"><path d="M10 24l6-10 8 4-2 12-10 2z" fill="#e0a13a"/><path d="M22 14l8-4 4 10-8 6z" fill="#f0b850"/><path d="M20 30l8-4 4 6-10 2z" fill="#d48f2a"/></g></svg>` },
];
const MERCHANT_GOODS = {
	tissu: { name: "Tissu", worth: 2, draw: `<svg viewBox="0 0 40 40"><path d="M6 12h28v18H6z" fill="#3a5fb0" stroke="#1d2a50" stroke-width="2"/><path d="M6 18h28M6 24h28" stroke="#f4ead2" stroke-width="2"/></svg>` },
	fer: { name: "Barre de fer", worth: 3, draw: `<svg viewBox="0 0 40 40"><path d="M4 24l26-12 6 4-26 12z" fill="#7d7f86" stroke="#2a2b30" stroke-width="2" stroke-linejoin="round"/></svg>` },
	cuivre: { name: "Bassine de cuivre", worth: 4, draw: `<svg viewBox="0 0 40 40"><path d="M4 16h32l-4 14H8z" fill="#c8743a" stroke="#5a2a10" stroke-width="2" stroke-linejoin="round"/><ellipse cx="20" cy="16" rx="16" ry="3" fill="#e89a5a" stroke="#5a2a10" stroke-width="2"/></svg>` },
};
// The three trades, in order: what the merchant puts down
const TRADES = [["tissu", "tissu"], ["fer", "cuivre"], ["cuivre", "fer", "tissu", "tissu"]];

function balance({ root, engine, bonus, onProgress, onWin }) {
	let round = 0;
	let pan = [];
	let settled = false;
	let timer = 0;
	const worthOf = (list) => list.reduce((a, g) => a + g.worth, 0);
	const tag = (g) => (bonus ? `<b class="zc-worth">vaut ${g.worth}</b>` : "");
	root.innerHTML = "";
	const el = h(`<div class="zc-balance">
		<p class="zc-step"></p>
		<svg class="zc-scale" viewBox="0 0 400 230" aria-hidden="true">
			<path d="M200 60v150M150 212h100" stroke="#5a3519" stroke-width="10" stroke-linecap="round"/>
			<g class="zc-beam"><path d="M60 60h280" stroke="#7a4a24" stroke-width="10" stroke-linecap="round"/><circle cx="200" cy="60" r="10" fill="#e9b730" stroke="#3b2414" stroke-width="3"/>
				<g class="zc-pan-l"><path d="M60 60l-38 70M60 60l38 70" stroke="#3b2414" stroke-width="2"/><path d="M14 130h92c0 14-20 22-46 22s-46-8-46-22z" fill="#c9a36a" stroke="#3b2414" stroke-width="3"/></g>
				<g class="zc-pan-r"><path d="M340 60l-38 70M340 60l38 70" stroke="#3b2414" stroke-width="2"/><path d="M294 130h92c0 14-20 22-46 22s-46-8-46-22z" fill="#c9a36a" stroke="#3b2414" stroke-width="3"/></g>
			</g>
		</svg>
		<div class="zc-pans"><div class="zc-left"><small>Le marchand</small><div></div></div><div class="zc-right"><small>Le Waalo · touche pour reprendre</small><div></div></div></div>
		<div class="zc-stock"></div>
	</div>`);
	root.append(el);
	const beam = el.querySelector(".zc-beam");
	const step = el.querySelector(".zc-step");
	el.querySelector(".zc-stock").innerHTML = WAALO_GOODS.map((g, i) => `<button type="button" data-i="${i}"><kbd>${i + 1}</kbd>${g.draw}<span>${g.name}</span>${tag(g)}</button>`).join("");
	el.querySelector(".zc-stock").addEventListener("click", (e) => {
		const b = e.target.closest("button");
		if (b) put(WAALO_GOODS[+b.dataset.i]);
	});
	el.querySelector(".zc-right div").addEventListener("click", (e) => {
		const b = e.target.closest("button");
		if (b) takeBack(+b.dataset.i);
	});
	function draw() {
		const left = TRADES[round].map((id) => MERCHANT_GOODS[id]);
		const diff = worthOf(pan) - worthOf(left);
		// The heavier side goes down: a little more for each measure, up to a limit
		const a = Math.max(-14, Math.min(14, diff * 3.5));
		beam.style.transform = `rotate(${a}deg)`;
		el.querySelector(".zc-pan-l").style.transform = `rotate(${-a}deg)`;
		el.querySelector(".zc-pan-r").style.transform = `rotate(${-a}deg)`;
		el.querySelector(".zc-left div").innerHTML = left.map((g) => `<span class="zc-good">${g.draw}<i>${g.name}</i>${tag(g)}</span>`).join("");
		el.querySelector(".zc-right div").innerHTML = pan.length
			? pan.map((g, i) => `<button type="button" class="zc-good" data-i="${i}" aria-label="Reprendre : ${g.name}">${g.draw}<i>${g.name}</i>${tag(g)}</button>`).join("")
			: `<em>Choisis des marchandises du Waalo, en bas</em>`;
		step.textContent = `Échange ${round + 1} sur ${TRADES.length} · ${diff === 0 && pan.length ? "La balance est droite !" : diff < 0 ? "Le côté du marchand est plus lourd" : "Le côté du Waalo est plus lourd"}`;
		el.classList.toggle("level", diff === 0 && pan.length > 0);
	}
	function put(g) {
		if (settled || pan.length >= 8) return;
		pan.push(g);
		if (engine) chime(engine, engine.ctx.currentTime, 0.25);
		check();
	}
	function takeBack(i) {
		if (settled) return;
		pan.splice(i, 1);
		check();
	}
	function check() {
		draw();
		const left = TRADES[round].map((id) => MERCHANT_GOODS[id]);
		if (worthOf(pan) !== worthOf(left)) return;
		// Level: a moment to see it, then the next trade
		settled = true;
		if (engine) sting(engine, true);
		onProgress((round + 1) / TRADES.length);
		timer = setTimeout(() => {
			round++;
			pan = [];
			settled = false;
			if (round >= TRADES.length) return onWin({ trades: TRADES.length });
			draw();
		}, 1300);
	}
	const off = keys((code) => {
		const n = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[code];
		if (n !== undefined) return put(WAALO_GOODS[n]), true;
		if (code === "Backspace" && pan.length) return takeBack(pan.length - 1), true;
	});
	draw();
	return {
		stop() {
			off();
			clearTimeout(timer);
		},
		// For the test scripts: as if the last trade were level
		win: () => onWin({ trades: TRADES.length }),
	};
}

// ---------- 1820: the gates of Nder ----------
// Seen from above: the town in its round palisade, six gates. Clouds of dust come from the north toward a gate;
// touching a gate (or its number) sends a woman to hold it shut until the riders turn back from it. There are
// three of them: sending a fourth calls back the one who has held her gate the longest. The pirogue of the two princesses
// crosses the river along the bottom: once it is across, the town has held long enough.

const GATES = 6;
const HOLD = 40; // seconds until the pirogue is across
const GUARDS = 3; // women to hold the gates
const BREACHES = 3;

function gates({ root, engine, onProgress, onWin, onLose }) {
	root.innerHTML = "";
	const el = h(`<div class="zc-gates">
		<p class="zc-step">Touche une porte quand la poussière approche</p>
		<canvas width="520" height="420" aria-label="Nder et ses six portes"></canvas>
		<div class="zc-gate-keys">${Array.from({ length: GATES }, (_, i) => `<button type="button" data-i="${i}"><kbd>${i + 1}</kbd>Porte ${i + 1}</button>`).join("")}</div>
	</div>`);
	root.append(el);
	const canvas = el.querySelector("canvas");
	const g = canvas.getContext("2d");
	const step = el.querySelector(".zc-step");
	const W = canvas.width, H = canvas.height, CX = W / 2, CY = 232, RING = 96, FAR = 222;
	// The gates face the north half, where the riders come from, and the sides
	const gateAngle = (i) => -Math.PI / 2 + (i - (GATES - 1) / 2) * 0.55;
	const gatesState = Array.from({ length: GATES }, () => ({ closed: false, since: 0, broken: 0, flash: 0 }));
	let clouds = [];
	let t = 0, next = 1.2, breaches = 0, done = false, raf = 0, last = performance.now();
	function close(i) {
		if (done) return;
		const s = gatesState[i];
		if (s.closed) return;
		const held = gatesState.filter((g) => g.closed);
		if (held.length >= GUARDS) held.reduce((a, b) => (a.since < b.since ? a : b)).closed = false;
		s.closed = true;
		s.since = t;
		s.flash = 0.3;
		if (engine) chime(engine, engine.ctx.currentTime, 0.3);
	}
	canvas.addEventListener("pointerdown", (e) => {
		const r = canvas.getBoundingClientRect();
		const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
		let best = -1, bestD = 60;
		for (let i = 0; i < GATES; i++) {
			const a = gateAngle(i);
			const d = Math.hypot(x - (CX + Math.cos(a) * RING), y - (CY + Math.sin(a) * RING));
			if (d < bestD) (best = i), (bestD = d);
		}
		if (best >= 0) close(best);
	});
	el.querySelector(".zc-gate-keys").addEventListener("click", (e) => {
		const b = e.target.closest("button");
		if (b) close(+b.dataset.i);
	});
	const off = keys((code) => {
		const m = /^(?:Digit|Numpad)([1-6])$/.exec(code);
		if (m) return close(+m[1] - 1), true;
	});
	function tick(now) {
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		if (!done) update(dt);
		draw();
		raf = requestAnimationFrame(tick);
	}
	function update(dt) {
		t += dt;
		onProgress(Math.min(1, t / HOLD));
		// More riders as time goes on, never more than three clouds at once; each a little faster than the last
		next -= dt;
		const most = t < 12 ? 1 : t < 26 ? 2 : 3;
		if (next <= 0 && clouds.length < most) {
			const free = [...Array(GATES).keys()].filter((i) => !clouds.some((c) => c.gate === i));
			const gate = free[Math.floor(Math.random() * free.length)];
			clouds.push({ gate, d: FAR, speed: 26 + t * 0.7, puff: Math.random() * 6 });
			next = Math.max(1.4, 3.2 - t * 0.04);
			if (engine) hooves(engine);
		}
		for (const s of gatesState) {
			s.flash = Math.max(0, s.flash - dt);
			s.broken = Math.max(0, s.broken - dt);
		}
		for (const c of clouds) {
			c.d -= c.speed * dt;
			if (c.d > RING + 6) continue;
			const s = gatesState[c.gate];
			c.gone = true;
			if (s.closed) {
				// The gate holds: the riders turn back, and she can go to another gate
				s.closed = false;
				s.flash = 0.5;
				if (engine) sting(engine, true);
			} else {
				breaches++;
				s.broken = 1.2;
				if (engine) sting(engine, false);
			}
		}
		clouds = clouds.filter((c) => !c.gone);
		step.textContent = `Gardiennes aux portes : ${gatesState.filter((g) => g.closed).length} sur ${GUARDS} · portes forcées : ${breaches} sur ${BREACHES}`;
		if (breaches >= BREACHES) {
			done = true;
			setTimeout(onLose, 900);
		} else if (t >= HOLD) {
			done = true;
			if (engine) splash(engine, engine.ctx.currentTime, 0.8);
			setTimeout(() => onWin({ breaches }), 900);
		}
	}
	function draw() {
		g.clearRect(0, 0, W, H);
		// Ground, the river along the bottom and the pirogue on it
		g.fillStyle = "#d8b97a";
		g.fillRect(0, 0, W, H);
		g.fillStyle = "#4f86b8";
		g.fillRect(0, H - 70, W, 70);
		g.fillStyle = "#6fa3cf";
		for (let x = (t * 30) % 40; x < W; x += 40) g.fillRect(x, H - 50, 18, 3);
		const px = 30 + (W - 90) * Math.min(1, t / HOLD);
		g.fillStyle = "#6b3d22";
		g.beginPath();
		g.moveTo(px - 30, H - 40);
		g.quadraticCurveTo(px, H - 22, px + 34, H - 40);
		g.lineTo(px + 28, H - 34);
		g.quadraticCurveTo(px, H - 26, px - 24, H - 34);
		g.fill();
		g.fillStyle = "#e9b730";
		g.beginPath();
		g.arc(px - 6, H - 46, 5, 0, Math.PI * 2);
		g.arc(px + 8, H - 46, 5, 0, Math.PI * 2);
		g.fill();
		// The palisade, its gates, and the town inside
		g.lineWidth = 10;
		g.strokeStyle = "#7a4a24";
		g.beginPath();
		g.arc(CX, CY, RING, 0, Math.PI * 2);
		g.stroke();
		g.fillStyle = "#c9a24f";
		for (let i = 0; i < 7; i++) {
			const a = i * 0.9 + 0.4, r = i ? 30 + (i % 3) * 22 : 0;
			g.beginPath();
			g.arc(CX + Math.cos(a) * r, CY + Math.sin(a) * r, 12, 0, Math.PI * 2);
			g.fill();
			g.strokeStyle = "#8a6420";
			g.lineWidth = 2;
			g.stroke();
		}
		gatesState.forEach((s, i) => {
			const a = gateAngle(i), x = CX + Math.cos(a) * RING, y = CY + Math.sin(a) * RING;
			g.save();
			g.translate(x, y);
			g.rotate(a + Math.PI / 2);
			g.fillStyle = s.broken > 0 ? "#b8322a" : s.closed ? "#2f9e55" : "#f4ead2";
			g.fillRect(-20, -9, 40, 18);
			g.strokeStyle = "#3b2414";
			g.lineWidth = 3;
			g.strokeRect(-20, -9, 40, 18);
			if (s.closed) {
				// The woman who holds it
				g.fillStyle = "#2c4f8f";
				g.beginPath();
				g.arc(0, 18, 8, 0, Math.PI * 2);
				g.fill();
			}
			g.restore();
			g.fillStyle = "#3b2414";
			g.font = "700 18px 'DM Sans', sans-serif";
			g.textAlign = "center";
			g.textBaseline = "middle";
			g.fillText(String(i + 1), CX + Math.cos(a) * (RING + 30), CY + Math.sin(a) * (RING + 30));
			if (s.flash > 0) {
				g.strokeStyle = `rgba(255, 236, 160, ${s.flash * 2})`;
				g.lineWidth = 6;
				g.beginPath();
				g.arc(x, y, 28, 0, Math.PI * 2);
				g.stroke();
			}
		});
		// The dust of the riders: a cloud of puffs coming in along the line of its gate
		for (const c of clouds) {
			const a = gateAngle(c.gate);
			const x = CX + Math.cos(a) * c.d, y = CY + Math.sin(a) * c.d;
			const near = 1 - (c.d - RING) / (FAR - RING);
			for (let k = 0; k < 5; k++) {
				const w = Math.sin(t * 5 + k * 1.7 + c.puff);
				g.fillStyle = `rgba(150, 120, 80, ${0.35 + near * 0.35})`;
				g.beginPath();
				g.arc(x + Math.cos(k * 1.3) * 12 + w * 3, y + Math.sin(k * 1.3) * 9, 13 + near * 6, 0, Math.PI * 2);
				g.fill();
			}
			// A line toward its gate, brighter as it gets close: which gate it is going for
			g.strokeStyle = `rgba(184, 50, 42, ${0.2 + near * 0.6})`;
			g.setLineDash([6, 8]);
			g.lineWidth = 3;
			g.beginPath();
			g.moveTo(x, y);
			g.lineTo(CX + Math.cos(a) * (RING + 14), CY + Math.sin(a) * (RING + 14));
			g.stroke();
			g.setLineDash([]);
		}
	}
	raf = requestAnimationFrame(tick);
	return {
		stop() {
			off();
			cancelAnimationFrame(raf);
			done = true;
		},
		win: () => onWin({ breaches }),
	};
}

// ---------- 1855: the sabar, call and answer ----------
// The griot plays a short rhythm on four strokes (the pads light up as they sound), then it is her turn to play it
// back, at her own pace. Five rhythms, a little longer each time. Three wrong strokes and the rhythm is lost;
// the queen's own sabar forgives two more.

const PADS = [
	{ code: "KeyD", label: "D", name: "grave", color: "#2f9e55", stroke: "main", pitch: 0.82 },
	{ code: "KeyF", label: "F", name: "aigu", color: "#e9b730", stroke: "main", pitch: 1.2 },
	{ code: "KeyJ", label: "J", name: "baguette", color: "#c8322a", stroke: "baguette", pitch: 1 },
	{ code: "KeyK", label: "K", name: "claqué", color: "#2f56c9", stroke: "claque", pitch: 1 },
];
const LENGTHS = [3, 4, 4, 5, 6];
const BEAT = 0.42; // seconds between two of the griot's strokes

function rhythm({ root, engine, bonus, onProgress, onWin, onLose }) {
	root.innerHTML = "";
	const el = h(`<div class="zc-rhythm">
		<p class="zc-step"></p>
		<div class="zc-lives" aria-label="Fausses notes permises"></div>
		<div class="zc-seq" aria-hidden="true"></div>
		<div class="zc-pads">${PADS.map((p, i) => `<button type="button" data-i="${i}" style="--c:${p.color}"><kbd>${p.label}</kbd><span>${p.name}</span></button>`).join("")}</div>
	</div>`);
	root.append(el);
	const step = el.querySelector(".zc-step");
	const pads = [...el.querySelectorAll(".zc-pads button")];
	const seqEl = el.querySelector(".zc-seq");
	const lives = 3 + (bonus ? 2 : 0);
	let left = lives, round = 0, pattern = [], at = 0, heard = 0, turn = "griot", done = false;
	const timers = [];
	const later = (fn, s) => timers.push(setTimeout(fn, s * 1000));
	// Each rhythm is drawn once, and the same each time she tries again: a rhythm to learn, not a lottery
	let seed = 7;
	const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
	const RHYTHMS = LENGTHS.map((n) => Array.from({ length: n }, () => Math.floor(rand() * PADS.length)));
	function strike(i, good = true) {
		const p = PADS[i];
		if (engine) sabar(engine, p.stroke, engine.ctx.currentTime, good ? 1 : 0.5, p.pitch);
		const b = pads[i];
		b.classList.remove("hit", "miss");
		void b.offsetWidth;
		b.classList.add(good ? "hit" : "miss");
	}
	function drawLives() {
		el.querySelector(".zc-lives").innerHTML = Array.from({ length: lives }, (_, i) => `<i class="${i < left ? "" : "lost"}"></i>`).join("");
	}
	function drawSeq() {
		// Each stroke shows its colour once the griot has played it, and fills once she has played it back
		seqEl.innerHTML = pattern.map((p, i) => `<i style="--c:${i < heard ? PADS[p].color : "rgba(255,255,255,0.3)"}" class="${turn === "player" && i < at ? "done" : ""}"></i>`).join("");
	}
	function play() {
		turn = "griot";
		pattern = RHYTHMS[round];
		at = 0;
		heard = 0;
		step.textContent = `Rythme ${round + 1} sur ${LENGTHS.length} · écoute le griot…`;
		el.classList.add("listening");
		drawSeq();
		pattern.forEach((p, k) =>
			later(() => {
				strike(p);
				heard = k + 1;
				drawSeq();
			}, 0.6 + k * BEAT),
		);
		later(() => {
			turn = "player";
			el.classList.remove("listening");
			step.textContent = `Rythme ${round + 1} sur ${LENGTHS.length} · à toi de le rejouer`;
			drawSeq();
		}, 0.6 + pattern.length * BEAT + 0.2);
	}
	function press(i) {
		if (done || turn !== "player") return;
		if (i === pattern[at]) {
			strike(i);
			at++;
			drawSeq();
			if (at < pattern.length) return;
			// The whole rhythm came back
			round++;
			onProgress(round / LENGTHS.length);
			turn = "wait";
			if (round >= LENGTHS.length) {
				done = true;
				step.textContent = "Le rythme est revenu !";
				if (engine) sting(engine, true, engine.ctx.currentTime + 0.2);
				return later(() => onWin({ rhythms: LENGTHS.length, missed: lives - left }), 1.2);
			}
			step.textContent = "Bien joué !";
			if (engine) kora(engine, 392, engine.ctx.currentTime + 0.15, 0.6);
			return later(play, 1.1);
		}
		// A wrong stroke: one less, and the griot plays this rhythm again
		strike(i, false);
		left--;
		drawLives();
		turn = "wait";
		if (left <= 0) {
			done = true;
			step.textContent = "Le rythme s'est perdu…";
			if (engine) sting(engine, false);
			return later(onLose, 1.2);
		}
		step.textContent = "Pas tout à fait… écoute encore";
		later(play, 1.1);
	}
	el.querySelector(".zc-pads").addEventListener("pointerdown", (e) => {
		const b = e.target.closest("button");
		if (b) press(+b.dataset.i);
	});
	const off = keys((code) => {
		const i = PADS.findIndex((p) => p.code === code);
		if (i >= 0) return press(i), true;
	});
	drawLives();
	play();
	return {
		stop() {
			off();
			done = true;
			timers.forEach(clearTimeout);
		},
		win: () => onWin({ rhythms: LENGTHS.length, missed: 0 }),
	};
}
