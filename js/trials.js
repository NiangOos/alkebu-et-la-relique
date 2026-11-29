// The trials of the nine kingdoms after the Lebu country: one small game per kingdom, each drawn from
// what that land is known for. They share one panel (a canvas over the scene, a progress bar, a close
// button) and each game only says how it plays and how it looks.
// - lutte: the Serer wrestling of the Sine, balance then the throw at the right moment
// - sel: the salt basins of the Saloum, filled, dried by the sun, raked when white
// - pierres: the stone circles of Wanar, a song of stones to repeat
// - digues: the Diola dikes of the Kasa, keeping the salt tide out of the rice
// - kora: the jali's kora of the Kaabu, tuned by sliding its leather rings
// - troupeau: the Fulani herd of the Fouladou, brought into the thorn kraal
// - or: the gold of the Bambouk, washed in a calabash
// - photo: the animals of the Niokolo-Koba, photographed without scaring them
// - walo: the flood farming of the Fouta-Toro, sowing as the river withdraws

import { getEngine, kora, chime, sting, splash, chirp, tama, shaker, whistle } from "./audio.js";
import { setPaint } from "./toon.js";

const W = 960, H = 600;
const DISPLAY = `"Lilita One", "Trebuchet MS", sans-serif`;
const BODY = `"DM Sans", "Trebuchet MS", sans-serif`;
const C = {
	night: "#1d1b4a",
	night2: "#2b2866",
	cream: "#fff3d6",
	cream2: "#f6e3b8",
	gold: "#e9b730",
	goldHi: "#ffd86b",
	ink: "#15110d",
	red: "#b42d25",
	green: "#5aa34c",
	brown: "#6e4b34",
};

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[(Math.random() * list.length) | 0];
const shuffle = (list) => {
	const a = [...list];
	for (let i = a.length - 1; i > 0; i--) {
		const j = (Math.random() * (i + 1)) | 0;
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
};
const ease = (t) => t * t * (3 - 2 * t);

function rr(g, x, y, w, h, r) {
	g.beginPath();
	g.roundRect(x, y, w, h, r);
}
function text(g, s, x, y, size = 28, color = C.cream, align = "center", font = DISPLAY) {
	g.font = `${size}px ${font}`;
	g.fillStyle = color;
	g.textAlign = align;
	g.textBaseline = "middle";
	g.fillText(s, x, y);
}
// Text with a dark ink outline, readable on any background
function label(g, s, x, y, size = 28, color = C.cream, align = "center") {
	g.font = `${size}px ${DISPLAY}`;
	g.textAlign = align;
	g.textBaseline = "middle";
	g.lineJoin = "round";
	g.lineWidth = Math.max(4, size / 5);
	g.strokeStyle = C.ink;
	g.strokeText(s, x, y);
	g.fillStyle = color;
	g.fillText(s, x, y);
}
function skyGradient(g, top, bottom, h = H) {
	const s = g.createLinearGradient(0, 0, 0, h);
	s.addColorStop(0, top);
	s.addColorStop(1, bottom);
	g.fillStyle = s;
	g.fillRect(0, 0, W, h);
}
// Small marks (falls, mistakes, film...) drawn as a row of dots
function pips(g, x, y, total, used, color, align = "left") {
	const step = 22;
	const start = align === "right" ? x - (total - 1) * step : x;
	for (let i = 0; i < total; i++) {
		g.beginPath();
		g.arc(start + i * step, y, 8, 0, Math.PI * 2);
		g.fillStyle = i < used ? "rgba(21,17,13,0.45)" : color;
		g.fill();
		g.lineWidth = 3;
		g.strokeStyle = C.ink;
		g.stroke();
	}
}
// A card at the top left: what the trial asks for right now
function hud(g, title, value) {
	rr(g, 18, 16, 250, 58, 14);
	g.fillStyle = "rgba(21,17,13,0.62)";
	g.fill();
	text(g, title, 34, 34, 15, C.cream2, "left", BODY);
	text(g, value, 34, 56, 24, C.goldHi, "left");
}

// ---------- Sounds, all synthesized, and silent if audio is not running yet ----------

const sound = {
	run(fn) {
		try {
			const e = getEngine();
			fn(e, e.ctx.currentTime);
		} catch {}
	},
	pluck(freq, v = 1) {
		this.run((e, t) => kora(e, freq, t, v));
	},
	good() {
		this.run((e, t) => sting(e, true, t));
	},
	bad() {
		this.run((e, t) => sting(e, false, t));
	},
	bell(v = 1) {
		this.run((e, t) => chime(e, t, v));
	},
	splash(p = 0.6) {
		this.run((e, t) => splash(e, t, p));
	},
	bird(v = 0.6) {
		this.run((e, t) => chirp(e, t, v));
	},
	drum(freq = 180, v = 0.8) {
		this.run((e, t) => tama(e, freq, t, v));
	},
	shake(accent = false) {
		this.run((e, t) => shaker(e, t, accent));
	},
	whistle() {
		this.run((e, t) => whistle(e, t));
	},
};

// =====================================================================================
// The Sine: the laamb, Serer wrestling
// =====================================================================================
function lutte(api) {
	const NEED = 3, FALLS = 3;
	let bal = 0, vel = 0, push = 0, pushT = 0;
	let throws = 0, falls = 0;
	let ring = null, nextRing = 2.6;
	let thrown = 0, fallen = 0, beat = 0, t = 0;
	const dust = [];
	const puff = (x, y, n = 14) => {
		for (let i = 0; i < n; i++) dust.push({ x, y, vx: rand(-120, 120), vy: rand(-90, -10), life: rand(0.5, 1) });
	};
	return {
		keys: "← → garder l'équilibre · Espace attaquer",
		peek: () => ({ bal, vel, ring, throws, falls, busy: thrown > 0 || fallen > 0 }),
		buttons: [{ label: "←", code: "ArrowLeft" }, { label: "Attaquer", code: "Space", wide: true }, { label: "→", code: "ArrowRight" }],
		key(code) {
			if (code !== "Space" || thrown > 0 || fallen > 0 || throws >= NEED) return;
			if (ring && ring.u < 0.24 && Math.abs(bal) < 0.5) {
				throws++;
				api.progress(throws / NEED);
				sound.good();
				sound.drum(120, 1);
				api.flash(throws < NEED ? "Mbapatt ! Il touche le sable" : "Victoire !", C.goldHi);
				thrown = 1.5;
				ring = null;
				nextRing = rand(2.2, 3.4);
				puff(560, 430, 22);
				if (throws >= NEED) setTimeout(() => api.win(`${NEED} prises, ${falls} chute${falls > 1 ? "s" : ""}`), 900);
			} else {
				// Attacking at the wrong time gives him the opening
				vel += (bal >= 0 ? 1 : -1) * 0.9;
				ring = null;
				nextRing = rand(1.4, 2.2);
				sound.drum(90, 0.6);
				api.flash(Math.abs(bal) >= 0.5 ? "Retrouve d'abord ton équilibre" : "Trop tôt !", C.cream);
			}
		},
		update(dt) {
			t += dt;
			// The drums of the arena keep the pace
			beat -= dt;
			if (beat <= 0) {
				beat = 0.5;
				sound.drum(Math.random() < 0.3 ? 240 : 170, 0.35);
			}
			for (const d of dust) {
				d.x += d.vx * dt;
				d.y += d.vy * dt;
				d.vy += 160 * dt;
				d.life -= dt;
			}
			for (let i = dust.length - 1; i >= 0; i--) if (dust[i].life <= 0) dust.splice(i, 1);
			if (thrown > 0 || throws >= NEED) {
				thrown -= dt;
				bal *= 0.9;
				vel = 0;
				return;
			}
			if (fallen > 0) {
				fallen -= dt;
				return;
			}
			// He pushes one way, then the other, harder as the bout goes on
			pushT -= dt;
			if (pushT <= 0) {
				push = rand(-1, 1) * (0.9 + throws * 0.3);
				pushT = rand(0.5, 1.3);
			}
			const input = api.held("ArrowRight", "KeyD") - api.held("ArrowLeft", "KeyA", "KeyQ");
			vel += (push * 1.25 + bal * 1.1 + input * 3.1) * dt;
			vel *= Math.exp(-dt * 2.8);
			bal += vel * dt;
			if (Math.abs(bal) > 1) {
				falls++;
				sound.bad();
				puff(400 + bal * 60, 440, 26);
				bal = 0;
				vel = 0;
				ring = null;
				nextRing = 2;
				fallen = 1.3;
				if (falls >= FALLS) api.lose("Tu as touché le sable trois fois... le champion se rendort.");
				else api.flash("Tu es tombée ! Encore un essai", C.cream);
				return;
			}
			if (!ring) {
				nextRing -= dt;
				if (nextRing <= 0) ring = { u: 1 };
			} else {
				ring.u -= dt * (0.55 + throws * 0.08);
				if (ring.u < -0.05) {
					ring = null;
					nextRing = rand(1.2, 2);
					api.flash("L'ouverture est passée", C.cream2);
				}
			}
		},
		draw(g) {
			// Evening over the arena, the crowd all around
			skyGradient(g, "#3a2a6a", "#e58b4b", 330);
			g.fillStyle = "#f4b860";
			g.beginPath();
			g.arc(790, 250, 70, 0, Math.PI * 2);
			g.fill();
			for (let row = 0; row < 3; row++) {
				for (let i = 0; i < 26; i++) {
					const x = i * 38 + (row % 2) * 19 + 10;
					const y = 250 + row * 26 + Math.sin(t * 6 + i * 1.7 + row) * (row === 2 ? 3 : 1.5);
					g.fillStyle = ["#2a1d3c", "#3d2a48", "#55354f"][row];
					g.beginPath();
					g.arc(x, y, 11, 0, Math.PI * 2);
					g.fill();
					g.fillRect(x - 13, y + 8, 26, 30);
				}
			}
			// The sand ring
			g.fillStyle = "#e7c27d";
			g.fillRect(0, 330, W, H - 330);
			g.beginPath();
			g.ellipse(480, 440, 420, 120, 0, 0, Math.PI * 2);
			g.fillStyle = "#f0d293";
			g.fill();
			g.lineWidth = 6;
			g.strokeStyle = "#c99a52";
			g.stroke();
			// Two drummers on the edge
			for (const x of [90, 870]) {
				g.fillStyle = "#7a4a2a";
				rr(g, x - 18, 380, 36, 60, 10);
				g.fill();
				g.fillStyle = C.cream2;
				g.beginPath();
				g.ellipse(x, 382, 18, 6, 0, 0, Math.PI * 2);
				g.fill();
			}

			// The wrestlers, locked together and leaning with the balance
			const lean = thrown > 0 ? 0 : bal * 0.5;
			const cx = 480 + bal * 40;
			const opp = thrown > 0 ? ease(clamp((1.5 - thrown) / 0.6)) : 0;
			drawWrestler(g, cx - 52, 452, lean, "#b42d25", false, fallen > 0 ? clamp(fallen) : 0, t);
			drawWrestler(g, cx + 52, 452, lean + opp * 1.4, "#1f6a8a", true, 0, t);
			for (const d of dust) {
				g.globalAlpha = clamp(d.life);
				g.fillStyle = "#d9b273";
				g.beginPath();
				g.arc(d.x, d.y, 9, 0, Math.PI * 2);
				g.fill();
			}
			g.globalAlpha = 1;

			// The opening: a golden ring closing in on him
			if (ring) {
				const r = 34 + Math.max(0, ring.u) * 150;
				g.lineWidth = 8;
				g.strokeStyle = ring.u < 0.24 ? C.goldHi : "rgba(255,216,107,0.7)";
				g.beginPath();
				g.arc(cx + 46, 360, r, 0, Math.PI * 2);
				g.stroke();
				g.lineWidth = 3;
				g.strokeStyle = "rgba(255,243,214,0.8)";
				g.beginPath();
				g.arc(cx + 46, 360, 34, 0, Math.PI * 2);
				g.stroke();
				if (ring.u < 0.24) label(g, "Maintenant !", cx + 46, 260, 30, C.goldHi);
			}

			// The balance bar
			rr(g, 300, 96, 360, 26, 13);
			g.fillStyle = "rgba(21,17,13,0.6)";
			g.fill();
			rr(g, 480 - 90, 99, 180, 20, 10);
			g.fillStyle = "rgba(90,163,76,0.75)";
			g.fill();
			g.fillStyle = Math.abs(bal) > 0.75 ? C.red : C.goldHi;
			g.beginPath();
			g.arc(480 + bal * 170, 109, 14, 0, Math.PI * 2);
			g.fill();
			g.lineWidth = 3;
			g.strokeStyle = C.ink;
			g.stroke();
			text(g, "Équilibre", 480, 82, 16, C.cream2, "center", BODY);
			hud(g, "Prises", `${throws} / ${NEED}`);
			text(g, "Chutes", W - 30, 34, 15, C.cream2, "right", BODY);
			pips(g, W - 34, 58, FALLS, falls, C.goldHi, "right");
		},
	};
}
function drawWrestler(g, x, y, lean, cloth, right, down, t) {
	// Facing the other one: the left wrestler leans right, the right one leans left
	const s = right ? -1 : 1;
	g.save();
	g.translate(x, y);
	g.rotate(lean + down * -s * 1.3);
	g.lineJoin = "round";
	g.lineCap = "round";
	const ink = (w) => {
		g.lineWidth = w;
		g.strokeStyle = C.ink;
		g.stroke();
	};
	// Legs, apart and bent
	for (const [hx, fx] of [[-10, -30], [10, 18]]) {
		g.beginPath();
		g.moveTo(hx * s, -56);
		g.lineTo((hx + fx) * 0.5 * s, -26);
		g.lineTo(fx * s, 0);
		g.lineWidth = 20;
		g.strokeStyle = C.ink;
		g.stroke();
		g.lineWidth = 14;
		g.strokeStyle = "#5a3522";
		g.stroke();
	}
	// Torso bent forward into the clinch
	g.save();
	g.translate(4 * s, -70);
	g.rotate(0.55 * s);
	rr(g, -20, -62, 40, 66, 18);
	g.fillStyle = "#6a3f27";
	g.fill();
	ink(3);
	// The loincloth (the ngemb) with the grigris around the waist
	rr(g, -22, -8, 44, 22, 8);
	g.fillStyle = cloth;
	g.fill();
	ink(3);
	g.fillStyle = C.gold;
	for (let i = 0; i < 4; i++) {
		g.beginPath();
		g.arc(-14 + i * 9.5, -10, 3.5, 0, Math.PI * 2);
		g.fill();
	}
	// Head, low, over the other's shoulder
	g.beginPath();
	g.arc(0, -78, 16, 0, Math.PI * 2);
	g.fillStyle = "#6a3f27";
	g.fill();
	ink(3);
	// Arms reaching forward
	g.beginPath();
	g.moveTo(-6 * s, -50);
	g.lineTo(30 * s, -60 + Math.sin(t * 8) * 2);
	g.lineWidth = 15;
	g.strokeStyle = C.ink;
	g.stroke();
	g.lineWidth = 10;
	g.strokeStyle = "#6a3f27";
	g.stroke();
	g.restore();
	g.restore();
}

// =====================================================================================
// The Saloum: salt from the basins by the river
// =====================================================================================
function sel(api) {
	const NEED = 8, DAY = 75;
	const basins = Array.from({ length: 6 }, (_, i) => ({
		x: 150 + (i % 3) * 230,
		y: 232 + Math.floor(i / 3) * 172,
		w: 200,
		h: 122,
		s: "empty",
		t: 0,
		speed: rand(0.85, 1.2),
		hit: 0,
	}));
	const DURATION = { fill: 1.1, dry: 7, ripe: 2.8, burnt: 2.2 };
	let bags = 0, wasted = 0, time = 0;
	const sparks = [];
	function act(b) {
		if (bags >= NEED) return;
		b.hit = 0.25;
		if (b.s === "empty") {
			b.s = "fill";
			b.t = 0;
			sound.splash(0.35);
		} else if (b.s === "fill" || b.s === "dry") {
			wasted++;
			b.s = "empty";
			sound.bad();
			api.flash("Trop tôt : ce n'est encore que de l'eau salée", C.cream);
		} else if (b.s === "ripe") {
			bags++;
			b.s = "empty";
			api.progress(bags / NEED);
			sound.bell(0.8);
			for (let i = 0; i < 16; i++) sparks.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, vx: rand(-160, 160), vy: rand(-220, -60), life: 0.9 });
			if (bags >= NEED) setTimeout(() => api.win(`${bags} sacs de sel${wasted ? `, ${wasted} bassin${wasted > 1 ? "s" : ""} gâché${wasted > 1 ? "s" : ""}` : ""}`), 700);
		} else if (b.s === "burnt") {
			b.s = "empty";
			sound.bad();
			api.flash("Trop tard : le sel a durci et noirci", C.cream);
		}
	}
	return {
		keys: "Clic ou 1 à 6 : ouvrir le canal, puis récolter le sel blanc",
		peek: () => ({ basins, bags }),
		down(x, y) {
			for (const b of basins) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) act(b);
		},
		key(code) {
			const n = /^Digit([1-6])$/.exec(code);
			if (n) act(basins[+n[1] - 1]);
		},
		update(dt) {
			time += dt;
			for (const b of basins) {
				b.hit = Math.max(0, b.hit - dt);
				if (b.s === "empty") continue;
				b.t += (dt * b.speed) / DURATION[b.s];
				if (b.t >= 1) {
					b.t = 0;
					b.s = { fill: "dry", dry: "ripe", ripe: "burnt", burnt: "empty" }[b.s];
					if (b.s === "ripe") sound.shake(true);
				}
			}
			for (const s of sparks) {
				s.x += s.vx * dt;
				s.y += s.vy * dt;
				s.vy += 400 * dt;
				s.life -= dt;
			}
			for (let i = sparks.length - 1; i >= 0; i--) if (sparks[i].life <= 0) sparks.splice(i, 1);
			if (time >= DAY && bags < NEED) api.lose("Le soleil s'est couché sur les bassins... la récolteuse se rendort.");
		},
		draw(g) {
			const day = clamp(time / DAY);
			skyGradient(g, day < 0.75 ? "#6fb3d8" : "#5a3d7a", day < 0.75 ? "#f6e3b8" : "#f08a4b", 200);
			// The sun crosses the sky: the clock of the harvest
			const sx = lerp(80, 880, day), sy = 150 - Math.sin(day * Math.PI) * 110;
			g.fillStyle = day < 0.75 ? "#ffe9a8" : "#ff9b5a";
			g.beginPath();
			g.arc(sx, sy, 34, 0, Math.PI * 2);
			g.fill();
			// The river Saloum and the mangrove beyond
			g.fillStyle = "#3f8fb0";
			g.fillRect(0, 168, W, 32);
			g.fillStyle = "#2f6b3a";
			for (let i = 0; i < 24; i++) {
				g.beginPath();
				g.arc(i * 42 + 10, 168, 22, Math.PI, 0);
				g.fill();
			}
			g.fillStyle = "#d9c6a0";
			g.fillRect(0, 200, W, H - 200);
			for (let i = 0; i < basins.length; i++) {
				const b = basins[i];
				const k = b.hit * 12;
				rr(g, b.x - 6 - k / 2, b.y - 6 - k / 2, b.w + 12 + k, b.h + 12 + k, 18);
				g.fillStyle = "#a8875c";
				g.fill();
				rr(g, b.x, b.y, b.w, b.h, 14);
				g.save();
				g.clip();
				g.fillStyle = "#8a6a4a";
				g.fillRect(b.x, b.y, b.w, b.h);
				if (b.s === "fill") {
					g.fillStyle = "#4aa3c8";
					g.fillRect(b.x, b.y + b.h * (1 - b.t), b.w, b.h * b.t);
				} else if (b.s === "dry") {
					// The water turns pink as it thickens, then crystals appear
					g.fillStyle = `rgb(${lerp(74, 232, b.t) | 0},${lerp(163, 176, b.t) | 0},${lerp(200, 190, b.t) | 0})`;
					g.fillRect(b.x, b.y, b.w, b.h);
					g.fillStyle = "rgba(255,255,255,0.9)";
					const n = Math.floor(b.t * b.t * 40);
					for (let j = 0; j < n; j++) {
						const px = b.x + ((j * 53) % b.w), py = b.y + ((j * 37 + 11) % b.h);
						g.fillRect(px, py, 5, 5);
					}
				} else if (b.s === "ripe") {
					g.fillStyle = "#fbf7f0";
					g.fillRect(b.x, b.y, b.w, b.h);
					g.fillStyle = "#e6ddd0";
					for (let j = 0; j < 4; j++) {
						g.beginPath();
						g.ellipse(b.x + 36 + j * 44, b.y + b.h - 24, 30, 22, 0, Math.PI, 0);
						g.fill();
					}
				} else if (b.s === "burnt") {
					g.fillStyle = "#6c6156";
					g.fillRect(b.x, b.y, b.w, b.h);
					g.strokeStyle = "#3b332c";
					g.lineWidth = 3;
					for (let j = 0; j < 6; j++) {
						g.beginPath();
						g.moveTo(b.x + j * 36, b.y);
						g.lineTo(b.x + j * 36 + 20, b.y + b.h / 2);
						g.lineTo(b.x + j * 36 - 6, b.y + b.h);
						g.stroke();
					}
				}
				g.restore();
				if (b.s === "ripe") {
					const p = 0.5 + 0.5 * Math.sin(time * 10);
					rr(g, b.x - 3, b.y - 3, b.w + 6, b.h + 6, 16);
					g.lineWidth = 5;
					g.strokeStyle = `rgba(255,216,107,${0.6 + 0.4 * p})`;
					g.stroke();
					label(g, "Récolte !", b.x + b.w / 2, b.y + b.h / 2 - 8, 26, C.goldHi);
				}
				label(g, String(i + 1), b.x + 18, b.y + 20, 20, C.cream);
				// Each basin's own clock
				if (b.s !== "empty") {
					g.beginPath();
					g.arc(b.x + b.w - 22, b.y + 22, 13, -Math.PI / 2, -Math.PI / 2 + b.t * Math.PI * 2);
					g.lineWidth = 5;
					g.strokeStyle = b.s === "ripe" ? C.goldHi : b.s === "burnt" ? C.red : C.cream;
					g.stroke();
				} else label(g, "vide", b.x + b.w / 2, b.y + b.h / 2, 20, "rgba(255,243,214,0.75)");
			}
			for (const s of sparks) {
				g.globalAlpha = clamp(s.life);
				g.fillStyle = "#fff";
				g.fillRect(s.x, s.y, 6, 6);
			}
			g.globalAlpha = 1;
			hud(g, "Sacs de sel", `${bags} / ${NEED}`);
		},
	};
}

// =====================================================================================
// The Ndoukoumane: the singing stones of Wanar
// =====================================================================================
function pierres(api) {
	const N = 8, ROUNDS = [3, 4, 5, 6], MISTAKES = 3;
	const NOTES = [196, 220, 262, 294, 330, 392, 440, 523];
	const stones = Array.from({ length: N }, (_, i) => {
		const a = (i / N) * Math.PI * 2 + Math.PI / 2;
		return { x: 480 + Math.cos(a) * 300, y: 372 + Math.sin(a) * 128, lit: 0, lyre: i === 0, h: i === 0 ? 92 : 64 + ((i * 7) % 5) * 6 };
	});
	const seq = Array.from({ length: 6 }, () => (Math.random() * N) | 0);
	let round = 0, state = "wait", timer = 1.2, step = 0, pos = 0, mistakes = 0, t = 0;
	function light(i) {
		stones[i].lit = 1;
		sound.pluck(NOTES[i], 0.9);
	}
	function press(i) {
		if (state !== "input") return;
		light(i);
		if (i === seq[pos]) {
			pos++;
			if (pos >= ROUNDS[round]) {
				round++;
				api.progress(round / ROUNDS.length);
				sound.bell(0.7);
				if (round >= ROUNDS.length) {
					state = "done";
					setTimeout(() => api.win(mistakes ? `Le chant des pierres, ${mistakes} erreur${mistakes > 1 ? "s" : ""}` : "Le chant des pierres sans une erreur"), 800);
				} else {
					state = "wait";
					timer = 1.3;
					api.flash("Les pierres chantent plus longtemps", C.goldHi);
				}
			}
		} else {
			mistakes++;
			sound.bad();
			if (mistakes >= MISTAKES) {
				state = "done";
				api.lose("Les pierres se sont tues... la gardienne se rendort.");
			} else {
				api.flash("Ce n'est pas le chant. Écoute encore", C.cream);
				state = "wait";
				timer = 1.4;
			}
		}
	}
	return {
		keys: "Écoute, puis touche les pierres dans le même ordre (ou 1 à 8)",
		peek: () => ({ state, seq, pos, round }),
		down(x, y) {
			let best = -1, bd = 60;
			stones.forEach((s, i) => {
				const d = Math.hypot(x - s.x, (y - (s.y - s.h / 2)) * 0.8);
				if (d < bd) {
					bd = d;
					best = i;
				}
			});
			if (best >= 0) press(best);
		},
		key(code) {
			const n = /^Digit([1-8])$/.exec(code);
			if (n) press(+n[1] - 1);
		},
		update(dt) {
			t += dt;
			for (const s of stones) s.lit = Math.max(0, s.lit - dt * 2.4);
			if (state === "wait") {
				timer -= dt;
				if (timer <= 0) {
					state = "show";
					step = 0;
					timer = 0.2;
				}
			} else if (state === "show") {
				timer -= dt;
				if (timer <= 0) {
					if (step < ROUNDS[round]) {
						light(seq[step]);
						step++;
						timer = Math.max(0.42, 0.66 - round * 0.06);
					} else {
						state = "input";
						pos = 0;
					}
				}
			}
		},
		draw(g) {
			skyGradient(g, "#1f1846", "#c8657e", 260);
			g.fillStyle = "rgba(255,243,214,0.8)";
			for (let i = 0; i < 40; i++) g.fillRect((i * 211) % W, (i * 97) % 160, 2, 2);
			g.fillStyle = "#ffcf7a";
			g.beginPath();
			g.arc(160, 210, 40, 0, Math.PI * 2);
			g.fill();
			// Baobabs on the horizon
			g.fillStyle = "#2a1f2f";
			for (const [x, s] of [[90, 1], [760, 1.3], [880, 0.8]]) {
				g.fillRect(x - 12 * s, 260 - 70 * s, 24 * s, 70 * s);
				g.beginPath();
				g.ellipse(x, 260 - 80 * s, 50 * s, 22 * s, 0, 0, Math.PI * 2);
				g.fill();
			}
			g.fillStyle = "#b07a45";
			g.fillRect(0, 250, W, H - 250);
			g.beginPath();
			g.ellipse(480, 372, 340, 156, 0, 0, Math.PI * 2);
			g.fillStyle = "#c48d55";
			g.fill();
			// Back stones first, so the near ones stand in front
			const order = stones.map((s, i) => i).sort((a, b) => stones[a].y - stones[b].y);
			for (const i of order) {
				const s = stones[i];
				const glow = s.lit;
				if (glow > 0) {
					const r = g.createRadialGradient(s.x, s.y - s.h / 2, 4, s.x, s.y - s.h / 2, 90);
					r.addColorStop(0, `rgba(255,216,107,${0.7 * glow})`);
					r.addColorStop(1, "rgba(255,216,107,0)");
					g.fillStyle = r;
					g.fillRect(s.x - 90, s.y - s.h / 2 - 90, 180, 180);
				}
				g.fillStyle = "rgba(21,17,13,0.25)";
				g.beginPath();
				g.ellipse(s.x + 10, s.y + 4, 30, 9, 0, 0, Math.PI * 2);
				g.fill();
				const body = glow > 0 ? `rgb(${lerp(165, 255, glow) | 0},${lerp(83, 200, glow) | 0},${lerp(47, 90, glow) | 0})` : "#a5532f";
				if (s.lyre) {
					// The lyre stone: two pillars carved from one block
					g.fillStyle = body;
					rr(g, s.x - 26, s.y - s.h, 18, s.h, 8);
					g.fill();
					rr(g, s.x + 8, s.y - s.h, 18, s.h, 8);
					g.fill();
					rr(g, s.x - 26, s.y - 30, 52, 30, 6);
					g.fill();
					g.lineWidth = 3;
					g.strokeStyle = C.ink;
					for (const [x, y, w, h] of [[s.x - 26, s.y - s.h, 18, s.h], [s.x + 8, s.y - s.h, 18, s.h]]) {
						rr(g, x, y, w, h, 8);
						g.stroke();
					}
				} else {
					g.fillStyle = body;
					rr(g, s.x - 22, s.y - s.h, 44, s.h, 12);
					g.fill();
					g.lineWidth = 3;
					g.strokeStyle = C.ink;
					g.stroke();
					g.fillStyle = "rgba(255,255,255,0.12)";
					rr(g, s.x - 16, s.y - s.h + 6, 10, s.h - 14, 5);
					g.fill();
				}
				label(g, String(i + 1), s.x, s.y + 22, 18, C.cream);
			}
			hud(g, "Chant", `${Math.min(round + 1, ROUNDS.length)} / ${ROUNDS.length}`);
			text(g, "Erreurs", W - 30, 34, 15, C.cream2, "right", BODY);
			pips(g, W - 34, 58, MISTAKES, mistakes, C.goldHi, "right");
			const say = state === "show" || state === "wait" ? "Écoute les pierres..." : state === "input" ? `À toi : ${pos} / ${ROUNDS[round]}` : "";
			if (say) label(g, say, 480, 112, 34, state === "input" ? C.goldHi : C.cream);
		},
	};
}

// =====================================================================================
// The Kasa: Diola dikes against the salt tide
// =====================================================================================
function digues(api) {
	const COLS = 14, ROWS = 8, S = 56, OX = (W - COLS * S) / 2, OY = 108;
	const NEED = 12;
	const map = [];
	for (let y = 0; y < ROWS; y++) {
		map.push([]);
		for (let x = 0; x < COLS; x++) {
			let c = "land";
			if (x === COLS - 1) c = "sea";
			else if (x === 7 && ![1, 4, 6].includes(y)) c = "tree";
			else if ((y <= 1 || y >= 6) && x <= 2) c = "rice";
			else if ((y === 3 || y === 4) && x <= 1) c = "rice";
			map[y].push(c);
		}
	}
	for (const [x, y] of [[10, 2], [11, 6], [9, 0], [4, 2], [5, 5], [10, 7]]) map[y][x] = "tree";
	const total = map.flat().filter((c) => c === "rice").length;
	const water = map.map((row) => row.map((c) => c === "sea"));
	let dikes = 5, countdown = 6, step = 0, done = false, t = 0;
	let cursor = { x: 6, y: 4 };
	const ripples = [];
	function place(x, y) {
		if (done || x < 0 || y < 0 || x >= COLS || y >= ROWS || water[y][x]) return;
		const c = map[y][x];
		if (c === "dike") {
			map[y][x] = "land";
			dikes++;
			sound.drum(140, 0.4);
		} else if (c === "land") {
			if (!dikes) return api.flash("Plus de digues", C.cream);
			map[y][x] = "dike";
			dikes--;
			sound.drum(110, 0.7);
		}
	}
	function saved() {
		let n = 0;
		for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (map[y][x] === "rice" && !water[y][x]) n++;
		return n;
	}
	return {
		keys: "Clic : poser ou retirer une digue · Flèches et Espace aussi",
		peek: () => ({ map, water, countdown, dikes }),
		down(x, y) {
			place(Math.floor((x - OX) / S), Math.floor((y - OY) / S));
		},
		key(code) {
			const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyQ: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyZ: [0, -1], KeyS: [0, 1] }[code];
			if (d) cursor = { x: clamp(cursor.x + d[0], 0, COLS - 2), y: clamp(cursor.y + d[1], 0, ROWS - 1) };
			if (code === "Space" || code === "Enter") place(cursor.x, cursor.y);
		},
		update(dt) {
			t += dt;
			for (const r of ripples) r.life -= dt;
			for (let i = ripples.length - 1; i >= 0; i--) if (ripples[i].life <= 0) ripples.splice(i, 1);
			if (done) return;
			if (countdown > 0) {
				const before = Math.ceil(countdown);
				countdown -= dt;
				if (Math.ceil(countdown) !== before && countdown > 0) sound.drum(200, 0.3);
				if (countdown <= 0) {
					sound.splash(0.8);
					api.flash("La marée monte !", C.cream);
				}
				return;
			}
			step -= dt;
			if (step > 0) return;
			step = 0.42;
			// The salt water takes one more cell in every direction it can
			const next = [];
			for (let y = 0; y < ROWS; y++)
				for (let x = 0; x < COLS; x++) {
					if (water[y][x]) continue;
					const c = map[y][x];
					if (c === "tree" || c === "dike") continue;
					if ((water[y][x - 1]) || (water[y][x + 1]) || (water[y - 1]?.[x]) || (water[y + 1]?.[x])) next.push([x, y]);
				}
			for (const [x, y] of next) {
				water[y][x] = true;
				ripples.push({ x: OX + x * S + S / 2, y: OY + y * S + S / 2, life: 0.6 });
				if (map[y][x] === "rice") sound.bad();
			}
			api.progress(0.2 + 0.8 * (saved() / total) * 0.5);
			if (!next.length) {
				done = true;
				const n = saved();
				api.progress(n / total);
				if (n >= NEED) setTimeout(() => api.win(`${n} rizières sur ${total} gardées douces`), 600);
				else api.lose(`Le sel a pris ${total - n} rizières... Aline Sitoé se rendort.`);
			}
		},
		draw(g) {
			skyGradient(g, "#86c5d8", "#d9eec0", OY);
			g.fillStyle = "#9cb86f";
			g.fillRect(0, OY, W, H - OY);
			g.fillStyle = "#2f7fa8";
			g.fillRect(OX + (COLS - 1) * S, OY, W - OX - (COLS - 1) * S, ROWS * S);
			label(g, "Bolong", OX + (COLS - 0.5) * S + 10, OY + ROWS * S + 22, 18, C.cream);
			label(g, "Rizières", OX + 1.5 * S, OY + ROWS * S + 22, 18, C.cream);
			for (let y = 0; y < ROWS; y++)
				for (let x = 0; x < COLS; x++) {
					const px = OX + x * S, py = OY + y * S, c = map[y][x];
					const wet = water[y][x];
					if (c === "sea") {
						g.fillStyle = "#2f7fa8";
						g.fillRect(px, py, S, S);
						g.strokeStyle = "rgba(255,255,255,0.35)";
						g.lineWidth = 2;
						g.beginPath();
						g.moveTo(px + 6, py + 28 + Math.sin(t * 3 + y) * 4);
						g.quadraticCurveTo(px + 28, py + 18, px + 50, py + 28 + Math.sin(t * 3 + y + 1) * 4);
						g.stroke();
						continue;
					}
					if (c === "rice") {
						g.fillStyle = wet ? "#8b8170" : "#6fbf4a";
						g.fillRect(px, py, S, S);
						g.strokeStyle = wet ? "#6b6355" : "#4f9a35";
						g.lineWidth = 3;
						for (let k = 0; k < 4; k++) {
							g.beginPath();
							g.moveTo(px + 8 + k * 13, py + 46);
							g.lineTo(px + 8 + k * 13 + (wet ? 6 : Math.sin(t * 2 + k + x) * 3), py + 14);
							g.stroke();
						}
					} else {
						g.fillStyle = (x + y) % 2 ? "#cdbb86" : "#c6b47f";
						g.fillRect(px, py, S, S);
					}
					if (wet) {
						g.fillStyle = "rgba(47,127,168,0.62)";
						g.fillRect(px, py, S, S);
					}
					if (c === "tree") {
						// Mangrove: roots in the mud and a dark crown
						g.strokeStyle = "#5b3a22";
						g.lineWidth = 3;
						for (let k = -2; k <= 2; k++) {
							g.beginPath();
							g.moveTo(px + S / 2, py + 30);
							g.quadraticCurveTo(px + S / 2 + k * 8, py + 40, px + S / 2 + k * 11, py + 52);
							g.stroke();
						}
						g.fillStyle = "#2f6b3a";
						g.beginPath();
						g.arc(px + S / 2, py + 22, 20, 0, Math.PI * 2);
						g.fill();
					}
					if (c === "dike") {
						g.fillStyle = "#7a5432";
						rr(g, px + 3, py + 8, S - 6, S - 16, 14);
						g.fill();
						g.fillStyle = "#94683f";
						rr(g, px + 8, py + 12, S - 16, 12, 6);
						g.fill();
					}
				}
			for (const r of ripples) {
				g.strokeStyle = `rgba(255,255,255,${r.life})`;
				g.lineWidth = 2;
				g.beginPath();
				g.arc(r.x, r.y, 26 * (1 - r.life) + 6, 0, Math.PI * 2);
				g.stroke();
			}
			g.lineWidth = 4;
			g.strokeStyle = C.goldHi;
			g.strokeRect(OX + cursor.x * S + 2, OY + cursor.y * S + 2, S - 4, S - 4);
			hud(g, "Digues à poser", String(dikes));
			text(g, `Rizières douces : ${saved()} / ${total}`, W - 24, 46, 20, C.ink, "right");
			if (countdown > 0) label(g, `La marée monte dans ${Math.ceil(countdown)}`, 480, 80, 30, C.cream);
		},
	};
}

// =====================================================================================
// The Kaabu: tuning the jali's kora
// =====================================================================================
function koraTune(api) {
	const TARGETS = [196, 220, 247, 294, 330];
	const LIMIT = 110;
	const strings = TARGETS.map((f) => ({ f, v: (Math.random() < 0.5 ? -1 : 1) * rand(1.4, 3), done: false }));
	let cur = 0, cycle = 0, steady = 0, time = 0, onString = 0, drag = null, wob = 0, t = 0;
	const s = () => strings[cur];
	return {
		keys: "↑ ↓ ou glisser : faire glisser l'anneau de cuir le long du manche (Maj : plus fin)",
		peek: () => ({ cur, v: s().v }),
		down(x, y) {
			drag = { y, v: s().v };
		},
		move(x, y) {
			if (drag) s().v = clamp(drag.v + (y - drag.y) / 30, -4, 4);
		},
		up() {
			drag = null;
		},
		update(dt) {
			t += dt;
			time += dt;
			onString += dt;
			const str = s();
			// Down the neck the string gets shorter and the note higher
			const input = api.held("ArrowDown", "KeyS") - api.held("ArrowUp", "KeyW", "KeyZ");
			const fine = api.held("ShiftLeft", "ShiftRight") ? 0.25 : 1;
			str.v = clamp(str.v + input * dt * 1.3 * fine, -4, 4);
			// The jali plays his string, then yours answers: two notes that beat together until they match
			cycle += dt;
			if (cycle >= 1.5) cycle -= 1.5;
			if (cycle - dt < 0 || (cycle < dt && cycle >= 0)) sound.pluck(str.f, 0.7);
			if (cycle >= 0.75 && cycle - dt < 0.75) sound.pluck(str.f * Math.pow(2, str.v / 12), 0.9);
			wob += dt * (0.6 + Math.abs(str.v) * 9);
			if (Math.abs(str.v) < 0.09) {
				steady += dt;
				if (steady > 1.1) {
					str.done = true;
					str.v = 0;
					sound.bell(0.8);
					cur++;
					steady = 0;
					onString = 0;
					api.progress(cur / strings.length);
					if (cur >= strings.length) {
						cur = strings.length - 1;
						api.win(`Cinq cordes accordées en ${Math.round(time)} secondes`);
						return;
					}
					api.flash("Corde accordée ! La suivante", C.goldHi);
				}
			} else steady = Math.max(0, steady - dt * 2);
			if (time > LIMIT) api.lose("Le chant a commencé sans toi... le jali se rendort.");
		},
		draw(g) {
			skyGradient(g, "#2d2a63", "#6b4a8a");
			// The courtyard floor
			g.fillStyle = "#4a3360";
			g.fillRect(0, 470, W, 130);
			// The kora: calabash, cowhide, neck, the strings fanning out from the bridge
			const cx = 480, cy = 470;
			g.fillStyle = "#7a4a26";
			g.beginPath();
			g.arc(cx, cy, 150, 0, Math.PI * 2);
			g.fill();
			g.fillStyle = "#f1dcb0";
			g.beginPath();
			g.arc(cx, cy, 128, 0, Math.PI * 2);
			g.fill();
			g.fillStyle = "#c79a5d";
			for (let i = 0; i < 12; i++) {
				const a = (i / 12) * Math.PI * 2;
				g.beginPath();
				g.arc(cx + Math.cos(a) * 139, cy + Math.sin(a) * 139, 4, 0, Math.PI * 2);
				g.fill();
			}
			g.strokeStyle = "#5b3a22";
			g.lineWidth = 16;
			g.beginPath();
			g.moveTo(cx, cy + 40);
			g.lineTo(cx, 40);
			g.stroke();
			// The bridge stands on the hide; each string runs up from it to its leather ring on the neck
			g.fillStyle = "#e9d2a0";
			rr(g, cx - 70, cy - 46, 140, 20, 6);
			g.fill();
			g.lineWidth = 3;
			g.strokeStyle = C.ink;
			g.stroke();
			strings.forEach((st, i) => {
				const ringY = 96 + i * 46 + st.v * 9;
				const footX = cx - 56 + i * 28, footY = cy - 46;
				const active = i === cur && !st.done;
				const off = active ? Math.sin(wob + i) * Math.min(12, Math.abs(st.v) * 5) : 0;
				g.strokeStyle = st.done ? C.goldHi : active ? C.cream : "rgba(255,243,214,0.4)";
				g.lineWidth = active ? 4 : 2.5;
				g.beginPath();
				g.moveTo(cx, ringY);
				g.quadraticCurveTo((cx + footX) / 2 + off, (ringY + footY) / 2, footX, footY);
				g.stroke();
				// Its leather ring: slid up the neck the string is longer and lower, slid down it is higher
				rr(g, cx - 17, ringY - 7, 34, 14, 6);
				g.fillStyle = st.done ? C.gold : "#9a5a2c";
				g.fill();
				g.lineWidth = active ? 4 : 2;
				g.strokeStyle = active ? C.goldHi : C.ink;
				g.stroke();
				if (active) label(g, "◀", cx + 34, ringY, 18, C.goldHi);
			});
			// How far the two notes are: the beat slows down and goes still when they match
			rr(g, 620, 200, 300, 120, 18);
			g.fillStyle = "rgba(21,17,13,0.55)";
			g.fill();
			text(g, "Battement", 770, 222, 16, C.cream2, "center", BODY);
			g.strokeStyle = Math.abs(s().v) < 0.09 ? C.goldHi : C.cream;
			g.lineWidth = 3;
			g.beginPath();
			for (let x = 0; x <= 260; x += 4) {
				const amp = Math.min(34, 6 + Math.abs(s().v) * 12) * Math.cos(wob * 0.5);
				const y = 270 + Math.sin(x * 0.12 + t * 14) * amp * Math.sin((x / 260) * Math.PI);
				if (x) g.lineTo(640 + x, y);
				else g.moveTo(640 + x, y);
			}
			g.stroke();
			rr(g, 640, 300, 260, 8, 4);
			g.fillStyle = "rgba(255,243,214,0.2)";
			g.fill();
			rr(g, 640, 300, 260 * clamp(steady / 1.1), 8, 4);
			g.fillStyle = C.goldHi;
			g.fill();
			// After a while on one string, the jali gives a hint
			if (onString > 12 && Math.abs(s().v) > 0.3) label(g, s().v > 0 ? "Le jali : ta note est trop aiguë" : "Le jali : ta note est trop grave", 770, 360, 22, C.goldHi);
			hud(g, "Cordes accordées", `${strings.filter((x) => x.done).length} / ${strings.length}`);
			text(g, `${Math.max(0, Math.ceil(LIMIT - time))} s`, W - 28, 44, 26, C.cream, "right");
		},
	};
}

// =====================================================================================
// The Fouladou: bringing the Fulani herd into the kraal
// =====================================================================================
function troupeau(api) {
	const KRAAL = { x: 180, y: 330, r: 115 };
	const GATE = 0.8;
	const LIMIT = 120;
	const herder = { x: 760, y: 330, tx: null, ty: null, step: 0 };
	const cows = Array.from({ length: 8 }, (_, i) => ({
		x: rand(470, 760),
		y: rand(140, 520),
		vx: 0,
		vy: 0,
		a: rand(0, 6.28),
		penned: false,
		coat: i % 3 === 0 ? "#f4ede0" : i % 3 === 1 ? "#a8643a" : "#d9c3a0",
		moo: rand(2, 8),
	}));
	let time = 0, count = 0;
	const inGate = (x, y) => Math.abs(Math.atan2(y - KRAAL.y, x - KRAAL.x)) < GATE;
	return {
		keys: "Flèches ou ZQSD : marcher · ou garde le doigt où aller",
		peek: () => ({ cows, herder, KRAAL }),
		down(x, y) {
			herder.tx = x;
			herder.ty = y;
		},
		move(x, y) {
			if (herder.tx !== null) {
				herder.tx = x;
				herder.ty = y;
			}
		},
		up() {
			herder.tx = herder.ty = null;
		},
		update(dt) {
			time += dt;
			let mx = api.held("ArrowRight", "KeyD") - api.held("ArrowLeft", "KeyA", "KeyQ");
			let my = api.held("ArrowDown", "KeyS") - api.held("ArrowUp", "KeyW", "KeyZ");
			if (herder.tx !== null) {
				const dx = herder.tx - herder.x, dy = herder.ty - herder.y, d = Math.hypot(dx, dy);
				if (d > 8) {
					mx = dx / d;
					my = dy / d;
				}
			}
			const ml = Math.hypot(mx, my);
			if (ml) {
				herder.x = clamp(herder.x + (mx / ml) * 230 * dt, 30, W - 30);
				herder.y = clamp(herder.y + (my / ml) * 230 * dt, 110, H - 30);
				herder.step += dt * 10;
			}
			const cx = cows.reduce((s, c) => s + c.x, 0) / cows.length, cy = cows.reduce((s, c) => s + c.y, 0) / cows.length;
			count = 0;
			for (const c of cows) {
				c.moo -= dt;
				if (c.moo <= 0) {
					c.moo = rand(4, 10);
					sound.run((e, t) => tama(e, 95, t, 0.25));
				}
				let ax = 0, ay = 0;
				// Wander, stay near the others, keep a little space, flee from the herder
				c.a += rand(-1, 1) * dt * 2;
				ax += Math.cos(c.a) * 18;
				ay += Math.sin(c.a) * 18;
				if (!c.penned) {
					ax += (cx - c.x) * 0.15;
					ay += (cy - c.y) * 0.15;
				}
				for (const o of cows) {
					if (o === c) continue;
					const dx = c.x - o.x, dy = c.y - o.y, d = Math.hypot(dx, dy);
					if (d < 46 && d > 0.1) {
						ax += (dx / d) * (46 - d) * 6;
						ay += (dy / d) * (46 - d) * 6;
					}
				}
				const hx = c.x - herder.x, hy = c.y - herder.y, hd = Math.hypot(hx, hy);
				if (hd < 160 && !c.penned) {
					ax += (hx / hd) * (160 - hd) * 4.2;
					ay += (hy / hd) * (160 - hd) * 4.2;
				}
				c.vx = (c.vx + ax * dt) * Math.exp(-dt * 1.6);
				c.vy = (c.vy + ay * dt) * Math.exp(-dt * 1.6);
				const sp = Math.hypot(c.vx, c.vy);
				if (sp > 150) {
					c.vx *= 150 / sp;
					c.vy *= 150 / sp;
				}
				let nx = c.x + c.vx * dt, ny = c.y + c.vy * dt;
				const before = Math.hypot(c.x - KRAAL.x, c.y - KRAAL.y), after = Math.hypot(nx - KRAAL.x, ny - KRAAL.y);
				if (c.penned) {
					// Inside the thorns, they stay
					if (after > KRAAL.r - 22) {
						const k = (KRAAL.r - 22) / after;
						nx = KRAAL.x + (nx - KRAAL.x) * k;
						ny = KRAAL.y + (ny - KRAAL.y) * k;
					}
				} else if (after < KRAAL.r && !inGate(c.x, c.y) && !inGate(nx, ny)) {
					// The fence of thorn branches: only the gate lets them in. Pushed against it, a cow walks
					// along it instead of sticking there, so she can be led round to the gate
					const ux = (c.x - KRAAL.x) / before, uy = (c.y - KRAAL.y) / before;
					const vr = c.vx * ux + c.vy * uy;
					if (vr < 0) {
						c.vx -= vr * ux;
						c.vy -= vr * uy;
					}
					const out = Math.max(before, KRAAL.r) + 0.5;
					nx = KRAAL.x + ux * out + c.vx * dt;
					ny = KRAAL.y + uy * out + c.vy * dt;
				} else if (after < KRAAL.r - 30) {
					c.penned = true;
					sound.bell(0.5);
					api.flash("Une vache dans l'enclos", C.goldHi);
				}
				c.x = clamp(nx, 30, W - 30);
				c.y = clamp(ny, 110, H - 30);
				if (c.penned) count++;
			}
			api.progress(count / cows.length);
			if (count === cows.length) api.win(`Tout le troupeau rentré en ${Math.round(time)} secondes`);
			else if (time > LIMIT) api.lose("La nuit tombe sur la brousse... Moussa Molo se rendort.");
		},
		draw(g) {
			skyGradient(g, "#9fd0e0", "#f3dca0", 110);
			g.fillStyle = "#c9b45e";
			g.fillRect(0, 100, W, H - 100);
			// Tufts of dry grass and a few acacias
			g.fillStyle = "#b39c48";
			for (let i = 0; i < 70; i++) {
				const x = (i * 137) % W, y = 120 + ((i * 89) % 470);
				g.beginPath();
				g.moveTo(x, y);
				g.lineTo(x + 6, y - 14);
				g.lineTo(x + 12, y);
				g.fill();
			}
			for (const [x, y] of [[520, 140], [880, 470], [640, 560], [400, 520]]) {
				g.strokeStyle = "#5b3a22";
				g.lineWidth = 6;
				g.beginPath();
				g.moveTo(x, y);
				g.lineTo(x, y - 46);
				g.stroke();
				g.fillStyle = "#6f8a3a";
				g.beginPath();
				g.ellipse(x, y - 52, 46, 14, 0, 0, Math.PI * 2);
				g.fill();
			}
			// The kraal, a ring of thorn branches with its gate open towards the herd
			g.fillStyle = "#bfa85a";
			g.beginPath();
			g.arc(KRAAL.x, KRAAL.y, KRAAL.r, 0, Math.PI * 2);
			g.fill();
			for (let i = 0; i < 64; i++) {
				const a = (i / 64) * Math.PI * 2;
				if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < GATE) continue;
				const x = KRAAL.x + Math.cos(a) * KRAAL.r, y = KRAAL.y + Math.sin(a) * KRAAL.r;
				g.strokeStyle = "#5b3a22";
				g.lineWidth = 3;
				for (let k = 0; k < 3; k++) {
					g.beginPath();
					g.moveTo(x, y);
					g.lineTo(x + Math.cos(a + k) * 12, y + Math.sin(a + k * 2) * 12);
					g.stroke();
				}
			}
			label(g, "Enclos", KRAAL.x, KRAAL.y - KRAAL.r - 18, 20, C.cream);
			label(g, "Entrée ▶", KRAAL.x + KRAAL.r + 4, KRAAL.y - 56, 18, C.goldHi, "left");
			// The herd: zebus with their lyre-shaped horns
			const all = [...cows.map((c) => ({ c, y: c.y })), { h: true, y: herder.y }].sort((a, b) => a.y - b.y);
			for (const o of all) {
				if (o.h) {
					drawHerder(g, herder.x, herder.y, herder.step);
					continue;
				}
				const c = o.c;
				const dir = Math.abs(c.vx) > 4 ? Math.sign(c.vx) : 1;
				g.save();
				g.translate(c.x, c.y);
				g.scale(dir, 1);
				g.fillStyle = "rgba(21,17,13,0.2)";
				g.beginPath();
				g.ellipse(0, 18, 30, 7, 0, 0, Math.PI * 2);
				g.fill();
				g.strokeStyle = "#3b2a1c";
				g.lineWidth = 5;
				for (const lx of [-18, -8, 10, 18]) {
					g.beginPath();
					g.moveTo(lx, 4);
					g.lineTo(lx, 18);
					g.stroke();
				}
				g.fillStyle = c.coat;
				g.beginPath();
				g.ellipse(0, 0, 28, 15, 0, 0, Math.PI * 2);
				g.fill();
				// The hump
				g.beginPath();
				g.ellipse(14, -12, 9, 7, 0, 0, Math.PI * 2);
				g.fill();
				g.beginPath();
				g.ellipse(32, -4, 10, 8, 0.3, 0, Math.PI * 2);
				g.fill();
				g.strokeStyle = "#f6ecd2";
				g.lineWidth = 3;
				g.beginPath();
				g.moveTo(30, -10);
				g.quadraticCurveTo(22, -30, 32, -36);
				g.moveTo(36, -10);
				g.quadraticCurveTo(46, -28, 40, -36);
				g.stroke();
				g.restore();
			}
			hud(g, "Dans l'enclos", `${count} / ${cows.length}`);
			text(g, `${Math.max(0, Math.ceil(LIMIT - time))} s`, W - 28, 44, 26, C.ink, "right");
		},
	};
}
function drawHerder(g, x, y, step) {
	g.fillStyle = "rgba(21,17,13,0.25)";
	g.beginPath();
	g.ellipse(x, y + 22, 16, 5, 0, 0, Math.PI * 2);
	g.fill();
	g.strokeStyle = "#3b2a1c";
	g.lineWidth = 5;
	g.beginPath();
	g.moveTo(x - 4, y + 6);
	g.lineTo(x - 6 + Math.sin(step) * 5, y + 22);
	g.moveTo(x + 4, y + 6);
	g.lineTo(x + 6 - Math.sin(step) * 5, y + 22);
	g.stroke();
	g.fillStyle = "#2f6d9a";
	rr(g, x - 11, y - 22, 22, 30, 8);
	g.fill();
	g.fillStyle = "#5a3522";
	g.beginPath();
	g.arc(x, y - 30, 9, 0, Math.PI * 2);
	g.fill();
	// The tall conical Fulani hat
	g.fillStyle = "#e3c27a";
	g.beginPath();
	g.moveTo(x - 20, y - 34);
	g.lineTo(x, y - 58);
	g.lineTo(x + 20, y - 34);
	g.closePath();
	g.fill();
	// The herding stick
	g.strokeStyle = "#7a4a26";
	g.lineWidth = 4;
	g.beginPath();
	g.moveTo(x + 14, y - 20);
	g.lineTo(x + 26, y + 16);
	g.stroke();
}

// =====================================================================================
// The Bambouk: washing for gold in a calabash
// =====================================================================================
function or(api) {
	const PANS = 3, FLAKES = 5, LOSE = 5;
	const CX = 480, CY = 340, R = 190;
	let parts = [], pan = 0, kept = 0, lost = 0, omega = 0, lastKey = null, angle = 0, drag = null, between = 0, t = 0;
	function fill() {
		parts = [];
		for (let i = 0; i < 90; i++) parts.push({ r: Math.sqrt(Math.random()) * 140, a: rand(0, 6.28), gold: false, out: 0 });
		for (let i = 0; i < FLAKES; i++) parts.push({ r: Math.sqrt(Math.random()) * 120, a: rand(0, 6.28), gold: true, out: 0 });
	}
	fill();
	return {
		keys: "← → l'un après l'autre, ou tourne en rond avec la souris",
		peek: () => ({ omega, lastKey, pan, kept, lost }),
		buttons: [{ label: "↺", code: "ArrowLeft" }, { label: "↻", code: "ArrowRight" }],
		key(code) {
			const side = code === "ArrowLeft" || code === "KeyA" || code === "KeyQ" ? "L" : code === "ArrowRight" || code === "KeyD" ? "R" : null;
			if (!side) return;
			// Alternating hands give the swirl its rhythm
			omega += side !== lastKey ? 1.25 : 0.3;
			lastKey = side;
			sound.splash(0.12);
		},
		down(x, y) {
			drag = Math.atan2(y - CY, x - CX);
		},
		move(x, y) {
			if (drag === null) return;
			const a = Math.atan2(y - CY, x - CX);
			let d = a - drag;
			if (d > Math.PI) d -= Math.PI * 2;
			if (d < -Math.PI) d += Math.PI * 2;
			omega += Math.abs(d) * 1.6;
			drag = a;
		},
		up() {
			drag = null;
		},
		update(dt) {
			t += dt;
			omega *= Math.exp(-dt * 0.9);
			omega = Math.min(omega, 9);
			angle += omega * dt;
			if (between > 0) {
				between -= dt;
				if (between <= 0) {
					fill();
					omega = 0;
				}
				return;
			}
			let sand = 0;
			for (const p of parts) {
				if (p.out) {
					p.out += dt;
					continue;
				}
				p.a += omega * (p.gold ? 0.6 : 1) * dt;
				// Light sand climbs to the rim and spills; heavy gold sinks, unless the swirl is far too strong
				const dr = p.gold ? Math.max(0, omega - 5.4) * 26 - 14 : Math.max(0, omega - 1.4) * 15 - 2;
				p.r = clamp(p.r + dr * dt, 0, R + 10);
				if (p.r >= R) {
					p.out = 0.001;
					if (p.gold) {
						lost++;
						sound.bad();
						api.flash("Une paillette d'or est partie avec l'eau !", C.cream);
						if (lost >= LOSE) api.lose("Trop d'or perdu dans la rivière... l'ancienne se rendort.");
					}
				}
				if (!p.gold && !p.out) sand++;
			}
			if (sand <= 3) {
				const gold = parts.filter((p) => p.gold && !p.out).length;
				kept += gold;
				pan++;
				api.progress(pan / PANS);
				sound.bell(0.9);
				if (pan >= PANS) api.win(`${kept} paillettes d'or sur ${PANS * FLAKES}`);
				else {
					api.flash(`${gold} paillette${gold > 1 ? "s" : ""} au fond. Une autre calebasse !`, C.goldHi);
					between = 1.4;
				}
			}
		},
		draw(g) {
			// The Falémé, shallow and brown, and the hills
			skyGradient(g, "#8cc2d0", "#cfe3b8", 120);
			g.fillStyle = "#4f7d3a";
			g.beginPath();
			g.moveTo(0, 120);
			for (let x = 0; x <= W; x += 80) g.lineTo(x, 70 + Math.sin(x * 0.012) * 30);
			g.lineTo(W, 120);
			g.fill();
			g.fillStyle = "#7c9c7a";
			g.fillRect(0, 120, W, H - 120);
			g.strokeStyle = "rgba(255,255,255,0.25)";
			g.lineWidth = 2;
			for (let i = 0; i < 14; i++) {
				const y = 140 + i * 34, o = (t * 40 + i * 70) % W;
				g.beginPath();
				g.moveTo(o - 60, y);
				g.lineTo(o, y);
				g.stroke();
			}
			// The calabash
			g.fillStyle = "rgba(21,17,13,0.25)";
			g.beginPath();
			g.ellipse(CX + 14, CY + 18, R + 18, R + 10, 0, 0, Math.PI * 2);
			g.fill();
			g.fillStyle = "#8a5428";
			g.beginPath();
			g.arc(CX, CY, R + 16, 0, Math.PI * 2);
			g.fill();
			const inner = g.createRadialGradient(CX, CY, 10, CX, CY, R);
			inner.addColorStop(0, "#5f4a32");
			inner.addColorStop(1, "#9c7a52");
			g.fillStyle = inner;
			g.beginPath();
			g.arc(CX, CY, R, 0, Math.PI * 2);
			g.fill();
			// The swirl of water on top
			g.strokeStyle = "rgba(170,210,220,0.35)";
			g.lineWidth = 3;
			for (let k = 0; k < 5; k++) {
				g.beginPath();
				g.arc(CX, CY, 40 + k * 32, angle + k, angle + k + 1.2 + omega * 0.1);
				g.stroke();
			}
			for (const p of parts) {
				const r = p.out ? R + p.out * 160 : p.r;
				if (p.out > 0.6) continue;
				const x = CX + Math.cos(p.a) * r, y = CY + Math.sin(p.a) * r;
				g.globalAlpha = p.out ? 1 - p.out / 0.6 : 1;
				if (p.gold) {
					g.fillStyle = C.goldHi;
					g.beginPath();
					g.arc(x, y, 6, 0, Math.PI * 2);
					g.fill();
					if (Math.sin(t * 9 + p.a * 5) > 0.6) {
						g.fillStyle = "#fff";
						g.fillRect(x - 1, y - 9, 2, 18);
						g.fillRect(x - 9, y - 1, 18, 2);
					}
				} else {
					g.fillStyle = "#c8a46e";
					g.beginPath();
					g.arc(x, y, 3.4, 0, Math.PI * 2);
					g.fill();
				}
			}
			g.globalAlpha = 1;
			// The swirl gauge: too slow nothing moves, too fast the gold flies out
			const gx = 836, gy = 330;
			g.lineWidth = 18;
			for (const [from, to, col] of [[0, 1.4, "#8a8a8a"], [1.4, 5.4, "#5aa34c"], [5.4, 9, C.red]]) {
				g.strokeStyle = col;
				g.beginPath();
				g.arc(gx, gy, 80, Math.PI + (from / 9) * Math.PI, Math.PI + (to / 9) * Math.PI);
				g.stroke();
			}
			const na = Math.PI + (Math.min(omega, 9) / 9) * Math.PI;
			g.strokeStyle = C.cream;
			g.lineWidth = 5;
			g.beginPath();
			g.moveTo(gx, gy);
			g.lineTo(gx + Math.cos(na) * 76, gy + Math.sin(na) * 76);
			g.stroke();
			text(g, "Tourbillon", gx, gy + 26, 18, C.cream, "center");
			hud(g, "Calebasses", `${Math.min(pan + 1, PANS)} / ${PANS}   or : ${kept}`);
			text(g, "Or perdu", W - 30, 34, 15, C.cream, "right", BODY);
			pips(g, W - 34, 58, LOSE, lost, C.goldHi, "right");
		},
	};
}

// =====================================================================================
// The Boundou: photographing the animals of the Niokolo-Koba
// =====================================================================================
const SPECIES = {
	eland: { name: "l'élan de Derby", w: 120, h: 80 },
	chimp: { name: "le chimpanzé", w: 70, h: 80 },
	lion: { name: "le lion", w: 120, h: 70 },
	hippo: { name: "l'hippopotame", w: 110, h: 50 },
	warthog: { name: "le phacochère", w: 90, h: 50 },
};
function photo(api) {
	const NEED = 5, FILM = 14;
	const targets = shuffle(Object.keys(SPECIES));
	const LAYERS = [{ y: 300, slots: [140, 330, 520, 720, 860] }, { y: 400, slots: [90, 280, 470, 660, 850] }];
	const RIVER = { y: 520, slots: [200, 480, 760] };
	let found = 0, film = FILM, spawn = 0.4, t = 0, shutter = 0, prev = null, speed = 0;
	const view = { x: 480, y: 330 };
	const animals = [];
	function spawnOne() {
		const want = targets[found];
		const sp = Math.random() < 0.45 ? want : pick(Object.keys(SPECIES));
		let x, y, layer;
		if (sp === "hippo") {
			x = pick(RIVER.slots);
			y = RIVER.y;
			layer = 2;
		} else {
			const L = Math.random() < 0.5 ? 0 : 1;
			x = pick(LAYERS[L].slots);
			y = LAYERS[L].y;
			layer = L;
		}
		if (animals.some((a) => Math.abs(a.x - x) < 120 && a.layer === layer)) return;
		animals.push({ sp, x, y, layer, rise: 0, life: rand(2.6, 4.2), scared: false, dir: Math.random() < 0.5 ? -1 : 1 });
	}
	function snap() {
		if (film <= 0 || found >= NEED) return;
		film--;
		shutter = 1;
		sound.shake(true);
		const want = targets[found];
		const inFrame = animals.filter((a) => a.rise > 0.7 && !a.scared && Math.abs(a.x - view.x) < 95 && Math.abs(a.y - SPECIES[a.sp].h / 2 - view.y) < 75);
		const hit = inFrame.find((a) => a.sp === want);
		if (hit) {
			found++;
			api.progress(found / NEED);
			sound.bell(0.8);
			hit.life = Math.min(hit.life, 0.6);
			if (found >= NEED) setTimeout(() => api.win(`Cinq animaux photographiés, ${FILM - film} photos prises`), 700);
			else api.flash(`Belle photo de ${SPECIES[want].name} !`, C.goldHi);
		} else if (inFrame.length) api.flash(`Ça, c'est ${SPECIES[inFrame[0].sp].name}. Cherche ${SPECIES[want].name}`, C.cream);
		else api.flash("Photo ratée : rien dans le cadre", C.cream);
		if (film <= 0 && found < NEED) setTimeout(() => api.lose("Plus de pellicule... le garde se rendort."), 600);
	}
	function moveTo(x, y) {
		if (prev) speed = Math.hypot(x - prev.x, y - prev.y);
		view.x = clamp(x, 60, W - 60);
		view.y = clamp(y, 120, H - 50);
		prev = { x: view.x, y: view.y };
	}
	return {
		keys: "Vise avec la souris ou les flèches, Clic ou Espace : photo. Doucement !",
		peek: () => ({ animals, want: targets[found], found, film, view }),
		down(x, y) {
			moveTo(x, y);
			snap();
		},
		move(x, y) {
			moveTo(x, y);
		},
		key(code) {
			if (code === "Space" || code === "Enter") snap();
		},
		update(dt) {
			t += dt;
			shutter = Math.max(0, shutter - dt * 3);
			const kx = api.held("ArrowRight", "KeyD") - api.held("ArrowLeft", "KeyA", "KeyQ");
			const ky = api.held("ArrowDown", "KeyS") - api.held("ArrowUp", "KeyW", "KeyZ");
			if (kx || ky) {
				view.x = clamp(view.x + kx * 300 * dt, 60, W - 60);
				view.y = clamp(view.y + ky * 300 * dt, 120, H - 50);
			}
			// A sweep of the lens too fast near an animal sends it back into the grass
			const fast = speed / Math.max(dt, 0.001) > 1500;
			speed = 0;
			spawn -= dt;
			if (spawn <= 0 && animals.length < 3) {
				spawnOne();
				spawn = rand(0.7, 1.4);
			}
			for (const a of animals) {
				if (fast && !a.scared && a.rise > 0.3 && Math.hypot(a.x - view.x, a.y - view.y) < 150) {
					a.scared = true;
					api.flash("Doucement ! Tu lui as fait peur", C.cream);
				}
				a.life -= dt * (a.scared ? 4 : 1);
				a.rise = clamp(a.rise + (a.life > 0.5 ? dt * 2.5 : -dt * 2.5));
			}
			for (let i = animals.length - 1; i >= 0; i--) if (animals[i].life <= 0 && animals[i].rise <= 0) animals.splice(i, 1);
		},
		draw(g) {
			skyGradient(g, "#f2b36b", "#f8dfa0", 260);
			g.fillStyle = "#a0805a";
			g.beginPath();
			g.moveTo(0, 240);
			for (let x = 0; x <= W; x += 60) g.lineTo(x, 200 + Math.sin(x * 0.01) * 26);
			g.lineTo(W, 240);
			g.fill();
			// Flat-topped trees of the savanna
			for (const [x, s] of [[180, 1], [610, 1.2], [900, 0.9]]) {
				g.fillStyle = "#4a3a28";
				g.fillRect(x - 4 * s, 240 - 50 * s, 8 * s, 50 * s);
				g.fillStyle = "#5f7a35";
				g.beginPath();
				g.ellipse(x, 240 - 54 * s, 60 * s, 14 * s, 0, 0, Math.PI * 2);
				g.fill();
			}
			g.fillStyle = "#cdb86a";
			g.fillRect(0, 240, W, H - 240);
			g.fillStyle = "#4a8fb0";
			g.fillRect(0, 495, W, 60);
			for (let layer = 0; layer <= 2; layer++) {
				for (const a of animals) if (a.layer === layer) drawAnimal(g, a, t);
				if (layer < 2) {
					// The tall grass in front of this row
					const y = LAYERS[layer].y;
					g.fillStyle = layer ? "#b49b45" : "#c2aa55";
					g.beginPath();
					g.moveTo(0, H);
					g.lineTo(0, y);
					for (let x = 0; x <= W; x += 14) g.lineTo(x, y - 10 - ((x * 7 + layer * 13) % 22) + Math.sin(t * 2 + x * 0.05) * 3);
					g.lineTo(W, y);
					g.lineTo(W, layer ? 495 : 420);
					g.lineTo(0, layer ? 495 : 420);
					g.closePath();
					g.fill();
				}
			}
			g.fillStyle = "#4a8fb0";
			g.fillRect(0, 528, W, 30);
			g.fillStyle = "#a89048";
			g.fillRect(0, 556, W, H - 556);
			// The viewfinder
			g.strokeStyle = C.cream;
			g.lineWidth = 4;
			const vx = view.x - 95, vy = view.y - 75;
			for (const [x, y, dx, dy] of [[vx, vy, 1, 1], [vx + 190, vy, -1, 1], [vx, vy + 150, 1, -1], [vx + 190, vy + 150, -1, -1]]) {
				g.beginPath();
				g.moveTo(x + dx * 26, y);
				g.lineTo(x, y);
				g.lineTo(x, y + dy * 26);
				g.stroke();
			}
			g.beginPath();
			g.arc(view.x, view.y, 6, 0, Math.PI * 2);
			g.stroke();
			if (shutter > 0) {
				g.fillStyle = `rgba(255,255,255,${shutter * 0.8})`;
				g.fillRect(0, 0, W, H);
			}
			const want = targets[Math.min(found, NEED - 1)];
			hud(g, "Photographie", found >= NEED ? "Terminé !" : SPECIES[want].name);
			text(g, `Photos ${found} / ${NEED}`, W - 28, 30, 18, C.ink, "right");
			text(g, `Pellicule : ${film}`, W - 28, 56, 18, C.ink, "right");
		},
	};
}
function drawAnimal(g, a, t) {
	const h = SPECIES[a.sp].h;
	const off = (1 - ease(a.rise)) * (h + 20);
	g.save();
	g.translate(a.x, a.y + off);
	g.scale(a.dir, 1);
	if (a.sp === "eland") {
		g.fillStyle = "#b8865a";
		g.beginPath();
		g.ellipse(0, -46, 50, 24, 0, 0, Math.PI * 2);
		g.fill();
		g.strokeStyle = "#fff6e0";
		g.lineWidth = 3;
		for (let i = -3; i <= 3; i++) {
			g.beginPath();
			g.moveTo(i * 11, -66);
			g.lineTo(i * 11 + 2, -30);
			g.stroke();
		}
		g.fillStyle = "#3b2a1c";
		g.beginPath();
		g.ellipse(46, -78, 18, 14, 0.4, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = "#b8865a";
		g.beginPath();
		g.moveTo(34, -60);
		g.lineTo(54, -86);
		g.lineTo(62, -74);
		g.lineTo(44, -50);
		g.fill();
		// The long spiral horns
		g.strokeStyle = "#2a1d12";
		g.lineWidth = 4;
		g.beginPath();
		g.moveTo(50, -92);
		g.lineTo(42, -130);
		g.moveTo(56, -90);
		g.lineTo(58, -128);
		g.stroke();
	} else if (a.sp === "chimp") {
		g.fillStyle = "#2b211b";
		g.beginPath();
		g.ellipse(0, -36, 30, 34, 0, 0, Math.PI * 2);
		g.fill();
		g.beginPath();
		g.arc(0, -82, 20, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = "#c79a7a";
		g.beginPath();
		g.ellipse(4, -78, 13, 12, 0, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = "#2b211b";
		g.beginPath();
		g.arc(0, -84, 2.5, 0, Math.PI * 2);
		g.arc(9, -84, 2.5, 0, Math.PI * 2);
		g.fill();
		g.beginPath();
		g.arc(-20, -84, 7, 0, Math.PI * 2);
		g.arc(20, -84, 7, 0, Math.PI * 2);
		g.fill();
	} else if (a.sp === "lion") {
		g.fillStyle = "#d4a24c";
		g.beginPath();
		g.ellipse(-10, -34, 52, 22, 0, 0, Math.PI * 2);
		g.fill();
		g.strokeStyle = "#d4a24c";
		g.lineWidth = 5;
		g.beginPath();
		g.moveTo(-60, -36);
		g.quadraticCurveTo(-80, -50, -72, -64 + Math.sin(t * 4) * 4);
		g.stroke();
		g.fillStyle = "#8a4b1e";
		g.beginPath();
		g.arc(40, -54, 30, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = "#e0b35e";
		g.beginPath();
		g.arc(46, -52, 18, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = C.ink;
		g.beginPath();
		g.arc(52, -56, 2.5, 0, Math.PI * 2);
		g.fill();
	} else if (a.sp === "hippo") {
		// Only the head above the water
		g.fillStyle = "#7d6f78";
		g.beginPath();
		g.ellipse(0, -18, 54, 22, 0, Math.PI, 0);
		g.fill();
		g.beginPath();
		g.ellipse(40, -20, 24, 18, 0, Math.PI, 0);
		g.fill();
		g.fillStyle = "#5e525a";
		g.beginPath();
		g.arc(-16, -40, 6, 0, Math.PI * 2);
		g.arc(4, -40, 6, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = "#fff";
		g.beginPath();
		g.arc(-6, -30, 4, 0, Math.PI * 2);
		g.fill();
		g.strokeStyle = "rgba(255,255,255,0.6)";
		g.lineWidth = 2;
		g.beginPath();
		g.ellipse(0, -16, 70, 6, 0, 0, Math.PI * 2);
		g.stroke();
	} else {
		g.fillStyle = "#6b5a4e";
		g.beginPath();
		g.ellipse(0, -26, 40, 18, 0, 0, Math.PI * 2);
		g.fill();
		g.beginPath();
		g.ellipse(38, -26, 18, 14, 0.2, 0, Math.PI * 2);
		g.fill();
		g.strokeStyle = "#f6ecd2";
		g.lineWidth = 3;
		g.beginPath();
		g.moveTo(48, -20);
		g.quadraticCurveTo(58, -26, 54, -36);
		g.stroke();
		// The tail straight up, like a little flag
		g.strokeStyle = "#6b5a4e";
		g.beginPath();
		g.moveTo(-38, -30);
		g.lineTo(-44, -64);
		g.stroke();
	}
	g.restore();
}

// =====================================================================================
// The Fouta-Toro: sowing the walo as the river withdraws
// =====================================================================================
function walo(api) {
	const NEED = 6, FAILS = 3, N = 8;
	const gy = (x) => 250 + ((x - 40) / 880) * 230;
	const plots = Array.from({ length: N }, (_, i) => {
		const x = 120 + i * 100;
		return { x, y: gy(x), s: "under", m: 1, grow: 0, hit: 0 };
	});
	// The flood line, as a height on screen: it goes down as the water withdraws
	let level = 235, speed = 4, speedT = 0, sown = 0, fails = 0, t = 0;
	const birds = [];
	function sow(p) {
		if (sown >= NEED || fails >= FAILS) return;
		p.hit = 0.3;
		if (p.s === "sown" || p.s === "dead") return;
		if (p.s === "under") {
			sound.splash(0.3);
			return api.flash("Ce champ est encore sous l'eau : attends qu'il sorte", C.cream);
		} else if (p.m > 0.86) {
			fails++;
			p.s = "dead";
			sound.bad();
			api.flash("Boue trop molle : la graine a pourri", C.cream);
		} else if (p.m > 0.32) {
			sown++;
			p.s = "sown";
			api.progress(sown / NEED);
			sound.bell(0.7);
			if (sown >= NEED) setTimeout(() => api.win(`${sown} champs semés, ${fails} graine${fails > 1 ? "s" : ""} perdue${fails > 1 ? "s" : ""}`), 900);
		} else {
			fails++;
			p.s = "dead";
			sound.bad();
			api.flash("Trop tard : la terre est déjà sèche", C.cream);
		}
		if (fails >= FAILS && sown < NEED) api.lose("Trop de graines perdues... Thierno Souleymane Baal se rendort.");
	}
	return {
		keys: "Clic ou 1 à 8 : semer quand la terre est sortie de l'eau, encore humide",
		peek: () => ({ plots, sown, fails }),
		down(x, y) {
			let best = null, bd = 60;
			for (const p of plots) {
				const d = Math.hypot(x - p.x, y - p.y);
				if (d < bd) {
					bd = d;
					best = p;
				}
			}
			if (best) sow(best);
		},
		key(code) {
			const n = /^Digit([1-8])$/.exec(code);
			if (n) sow(plots[+n[1] - 1]);
		},
		update(dt) {
			t += dt;
			// The river does not withdraw at a steady pace: it waits, then drops
			speedT -= dt;
			if (speedT <= 0) {
				speed = pick([1.5, 4, 6, 9]);
				speedT = rand(1.5, 3.5);
			}
			level += speed * dt;
			for (const p of plots) {
				p.hit = Math.max(0, p.hit - dt);
				if (p.s === "under" && level > p.y + 4) {
					p.s = "wet";
					p.m = 1;
					sound.bird(0.4);
				}
				if (p.s === "wet") {
					p.m -= dt / 7.5;
					if (p.m <= 0) {
						p.s = "dead";
						fails++;
						api.flash("Un champ a séché sans être semé", C.cream);
						if (fails >= FAILS && sown < NEED) api.lose("Trop de champs perdus... Thierno Souleymane Baal se rendort.");
					}
				}
				if (p.s === "sown") p.grow = Math.min(1, p.grow + dt / 3);
			}
			const left = plots.filter((p) => p.s === "under" || p.s === "wet").length;
			if (sown + left < NEED && fails < FAILS) {
				fails = FAILS;
				api.lose("Il ne reste plus assez de champs... Thierno Souleymane Baal se rendort.");
			}
			if (Math.random() < dt * 0.3) birds.push({ x: -20, y: rand(60, 160), v: rand(60, 110) });
			for (const b of birds) b.x += b.v * dt;
			for (let i = birds.length - 1; i >= 0; i--) if (birds[i].x > W + 30) birds.splice(i, 1);
		},
		draw(g) {
			skyGradient(g, "#9fcde0", "#f6dfa8", 300);
			g.strokeStyle = "#3b2a1c";
			g.lineWidth = 2;
			for (const b of birds) {
				const f = Math.sin(t * 10 + b.x) * 5;
				g.beginPath();
				g.moveTo(b.x - 10, b.y - f);
				g.lineTo(b.x, b.y);
				g.lineTo(b.x + 10, b.y - f);
				g.stroke();
			}
			// The bank, high diéri on the left down to the river on the right
			g.fillStyle = "#c9a56a";
			g.beginPath();
			g.moveTo(0, H);
			g.lineTo(0, gy(0) - 10);
			for (let x = 0; x <= W; x += 20) g.lineTo(x, gy(x));
			g.lineTo(W, H);
			g.fill();
			text(g, "diéri", 60, gy(60) - 60, 22, C.brown, "center");
			// The water, its surface moving down over the slope
			g.fillStyle = "rgba(60,130,170,0.88)";
			g.fillRect(0, level, W, H - level);
			g.strokeStyle = "rgba(255,255,255,0.5)";
			g.lineWidth = 3;
			g.beginPath();
			for (let x = 0; x <= W; x += 10) {
				const y = level + Math.sin(x * 0.05 + t * 3) * 2;
				if (x) g.lineTo(x, y);
				else g.moveTo(x, y);
			}
			g.stroke();
			// A pirogue on the river
			const px = 820 + Math.sin(t * 0.5) * 30, py = Math.max(level, 520) - 4;
			g.fillStyle = "#6b3b1e";
			g.beginPath();
			g.moveTo(px - 60, py);
			g.quadraticCurveTo(px, py + 22, px + 60, py);
			g.closePath();
			g.fill();
			for (let i = 0; i < plots.length; i++) {
				const p = plots[i];
				const k = 1 + p.hit;
				if (p.s !== "under") {
					// Wet earth is dark, it pales as it dries
					const dark = p.s === "wet" ? p.m : p.s === "sown" ? 0.6 : 0;
					g.fillStyle = `rgb(${lerp(196, 92, dark) | 0},${lerp(160, 62, dark) | 0},${lerp(104, 40, dark) | 0})`;
					g.beginPath();
					g.ellipse(p.x, p.y + 2, 40 * k, 12 * k, 0.24, 0, Math.PI * 2);
					g.fill();
				}
				if (p.s === "wet") {
					// Its moisture: the gold arc is the moment to sow
					g.lineWidth = 6;
					g.strokeStyle = "rgba(21,17,13,0.35)";
					g.beginPath();
					g.arc(p.x, p.y - 44, 16, 0, Math.PI * 2);
					g.stroke();
					g.strokeStyle = p.m > 0.86 ? "#7aa7c4" : p.m > 0.32 ? C.goldHi : C.red;
					g.beginPath();
					g.arc(p.x, p.y - 44, 16, -Math.PI / 2, -Math.PI / 2 + p.m * Math.PI * 2);
					g.stroke();
					if (p.m <= 0.86 && p.m > 0.32) label(g, "Sème !", p.x, p.y - 76, 20, C.goldHi);
				}
				if (p.s === "sown") {
					// Sorghum shoots coming up
					g.strokeStyle = "#4f9a35";
					g.lineWidth = 3;
					for (let s = -2; s <= 2; s++) {
						g.beginPath();
						g.moveTo(p.x + s * 9, p.y);
						g.lineTo(p.x + s * 11, p.y - 10 - p.grow * 34);
						g.stroke();
					}
					if (p.grow >= 1) {
						g.fillStyle = "#b8742c";
						for (let s = -2; s <= 2; s++) {
							g.beginPath();
							g.ellipse(p.x + s * 11, p.y - 48, 4, 8, 0, 0, Math.PI * 2);
							g.fill();
						}
					}
				}
				if (p.s === "dead") {
					g.strokeStyle = "#7d6a55";
					g.lineWidth = 2;
					for (let s = 0; s < 3; s++) {
						g.beginPath();
						g.moveTo(p.x - 24 + s * 18, p.y - 4);
						g.lineTo(p.x - 14 + s * 18, p.y + 6);
						g.stroke();
					}
				}
				label(g, String(i + 1), p.x, p.y + 30, 18, p.s === "under" ? "rgba(255,243,214,0.6)" : C.cream);
			}
			hud(g, "Champs semés", `${sown} / ${NEED}`);
			text(g, "Graines perdues", W - 30, 34, 15, C.ink, "right", BODY);
			pips(g, W - 34, 58, FAILS, fails, C.goldHi, "right");
			label(g, "Le fleuve se retire...", 480, 110, 26, C.cream);
		},
	};
}

// Exported for checks from the console, which can run a game without the panel
export const GAMES = { lutte, sel, pierres, digues, kora: koraTune, troupeau, or, photo, walo };

// =====================================================================================
// The shared panel
// =====================================================================================
export function createTrials({ onWin, onLose, onQuit, devSkip = false }) {
	const root = document.createElement("section");
	root.className = "trial";
	root.setAttribute("aria-label", "Défi du royaume");
	root.innerHTML = `
		<div class="trial-card">
			<header>
				<div><h2></h2><p class="trial-who"></p></div>
				<button class="close" type="button" aria-label="Quitter le défi">×</button>
			</header>
			<p class="trial-tip"></p>
			<canvas width="${W}" height="${H}"></canvas>
			<footer><div class="trial-bar"><i></i></div><span class="trial-keys"></span></footer>
		</div>`;
	document.body.appendChild(root);
	const canvas = root.querySelector("canvas");
	const g = canvas.getContext("2d");
	const bar = root.querySelector(".trial-bar i");

	let game = null, region = null, running = false, last = 0, ended = null, paint = 0, paintTo = 0, flashMsg = null;
	const held = new Set();
	const touches = new Map();

	const api = {
		held: (...codes) => (codes.some((c) => held.has(c)) ? 1 : 0),
		progress(p) {
			paintTo = clamp(p);
			bar.style.width = `${paintTo * 100}%`;
		},
		win(stats = "") {
			if (ended) return;
			ended = { win: true, t: 0, stats };
			api.progress(1);
			sound.good();
		},
		lose(textLine = "") {
			if (ended) return;
			ended = { win: false, t: 0, text: textLine };
			sound.bad();
		},
		flash(s, color = C.cream) {
			flashMsg = { s, color, t: 0 };
		},
	};

	function paintStatue(v) {
		const stages = region?.statue.userData.stages;
		if (!stages) return;
		stages.forEach((mats, i) => {
			const k = clamp(v * stages.length - i);
			for (const m of mats) if (m.userData.locked) setPaint(m, k);
		});
	}

	function layoutButtons() {
		const list = game.buttons || [];
		const widths = list.map((b) => (b.wide ? 200 : 90));
		let x = (W - widths.reduce((a, b) => a + b + 16, -16)) / 2;
		return list.map((b, i) => {
			const r = { ...b, x, y: H - 70, w: widths[i], h: 56 };
			x += widths[i] + 16;
			return r;
		});
	}
	let buttons = [];

	function draw() {
		g.save();
		game.draw(g);
		g.restore();
		for (const b of buttons) {
			rr(g, b.x, b.y, b.w, b.h, 16);
			g.fillStyle = held.has(b.code) ? "rgba(233,183,48,0.9)" : "rgba(21,17,13,0.55)";
			g.fill();
			g.lineWidth = 3;
			g.strokeStyle = C.gold;
			g.stroke();
			text(g, b.label, b.x + b.w / 2, b.y + b.h / 2 + 2, 26, held.has(b.code) ? C.ink : C.cream);
		}
		if (flashMsg && flashMsg.t < 1.8) {
			g.globalAlpha = clamp(2 - flashMsg.t * 1.1);
			label(g, flashMsg.s, W / 2, H / 2 - 150 - flashMsg.t * 10, 28, flashMsg.color);
			g.globalAlpha = 1;
		}
		if (ended) {
			const a = clamp(ended.t * 2);
			g.fillStyle = `rgba(29,27,74,${0.55 * a})`;
			g.fillRect(0, 0, W, H);
			g.globalAlpha = a;
			label(g, ended.win ? "Réveillé !" : "Le défi est perdu", W / 2, H / 2 - 20, 64, ended.win ? C.goldHi : C.cream);
			if (ended.win ? ended.stats : ended.text) text(g, ended.win ? ended.stats : ended.text, W / 2, H / 2 + 44, 22, C.cream, "center", BODY);
			g.globalAlpha = 1;
		}
	}

	function frame(now) {
		if (!running) return;
		const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
		last = now;
		if (!ended) game.update(dt);
		else {
			ended.t += dt;
			if (ended.t > 2.3) return finish();
		}
		if (flashMsg) flashMsg.t += dt;
		paint += (paintTo - paint) * Math.min(1, dt * 3);
		paintStatue(paint);
		draw();
		requestAnimationFrame(frame);
	}

	const BLOCK = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
	function onKey(e) {
		if (!running) return;
		// The scene behind the panel must not walk, open the map or skip another challenge
		e.stopPropagation();
		if (BLOCK.has(e.code)) e.preventDefault();
		if (e.code === "Escape") return quit();
		if (devSkip && e.code === "KeyN" && !ended) return api.win("Défi passé");
		if (!e.repeat) {
			held.add(e.code);
			if (!ended) game.key?.(e.code);
		}
	}
	function onKeyUp(e) {
		held.delete(e.code);
	}
	function at(e) {
		const r = canvas.getBoundingClientRect();
		return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
	}
	function onDown(e) {
		if (!running || ended) return;
		e.preventDefault();
		const [x, y] = at(e);
		try {
			canvas.setPointerCapture(e.pointerId);
		} catch {}
		const b = buttons.find((b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h);
		if (b) {
			touches.set(e.pointerId, b.code);
			held.add(b.code);
			game.key?.(b.code);
			return;
		}
		game.down?.(x, y);
	}
	function onMove(e) {
		if (!running || ended || touches.has(e.pointerId)) return;
		const [x, y] = at(e);
		game.move?.(x, y);
	}
	function onUp(e) {
		const code = touches.get(e.pointerId);
		if (code) {
			touches.delete(e.pointerId);
			held.delete(code);
			return;
		}
		if (!running) return;
		const [x, y] = at(e);
		game.up?.(x, y);
	}
	canvas.addEventListener("pointerdown", onDown);
	canvas.addEventListener("pointermove", onMove);
	canvas.addEventListener("pointerup", onUp);
	canvas.addEventListener("pointercancel", onUp);
	root.querySelector(".close").addEventListener("click", () => quit());

	function stop() {
		running = false;
		root.classList.remove("on");
		removeEventListener("keydown", onKey, true);
		removeEventListener("keyup", onKeyUp, true);
		held.clear();
		touches.clear();
	}
	function finish() {
		const result = ended;
		stop();
		if (result.win) {
			paintStatue(1);
			onWin(result.stats);
		} else {
			paintStatue(0);
			onLose(result.text);
		}
	}
	function quit() {
		if (!running || ended) return;
		stop();
		paintStatue(0);
		onQuit();
	}

	return {
		start(r, cfg) {
			region = r;
			game = GAMES[cfg.trial](api);
			buttons = layoutButtons();
			root.querySelector("h2").textContent = cfg.title;
			root.querySelector(".trial-who").textContent = cfg.speaker;
			root.querySelector(".trial-tip").textContent = cfg.tip;
			root.querySelector(".trial-keys").textContent = game.keys || "";
			ended = null;
			flashMsg = null;
			paint = paintTo = 0;
			bar.style.width = "0%";
			paintStatue(0);
			root.classList.add("on");
			addEventListener("keydown", onKey, true);
			addEventListener("keyup", onKeyUp, true);
			running = true;
			last = performance.now();
			requestAnimationFrame(frame);
		},
		get active() {
			return running;
		},
		// The developers' shortcut: the trial counts as won
		skip() {
			if (running && !ended) api.win("Défi passé");
		},
		// For checks from the console
		peek: () => ({ running, ended, paint }),
	};
}
