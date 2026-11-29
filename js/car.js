// The flying car rapide: the Dakar minibus built on an old Renault Saviem van, in yellow and blue,
// painted by hand all over (the eyes and the star on the front, the big diamond on the side, the names
// and the blessings), with its white lattice roof rack. This one is open at the top: Alkebu drives,
// the apprenti hangs off the back step. For the relic it grew two wings that fold flat against its
// sides and a small thruster under the back, painted like the rest of the bodywork.
//
// Car space: +z forward, +x is the car's left (the driver's side in Senegal), y up, the ground at 0.
import * as THREE from "three";
import { toon, noOutline, rng } from "./toon.js";

const C = {
	yellow: "#f2bf2a",
	blue: "#2747a8",
	deep: "#1d3480",
	white: "#f4efe4",
	red: "#c8322a",
	green: "#2f9e55",
	dark: "#2a2320",
	tyre: "#1e1a18",
	chrome: "#c9c4bb",
	seat: "#b3262c",
	floor: "#5a4a3c",
	cream: "#e6dcc4",
	skin: "#4a2c1c",
	shirt: "#f1ece2",
	trousers: "#3a3f5c",
	scarf: "#2f6fc4",
	cap: "#c8322a",
};

// The body's side outline, its length and height
const FRONT = 1.95;
const REAR = -2.15;
const SILL = 1.32;
const FLOOR = 0.45;
const WHEEL_R = 0.36;
const WHEELS_Z = [1.3, -1.45];
const ARCH = 0.46;
const LENGTH = FRONT - REAR;
// The driver's door on the left, above the front wheel: front edge, back edge, bottom
const DOOR_Z = [1.0, 1.82];
const DOOR_Y = 0.86;
// The car is drawn in these units and scaled up as a whole to match Alkebu: she is a girl of about
// ten, 2.2 tall in the game, and a real Saviem car rapide stands well above her head
export const CAR_SCALE = 1.5;
const FONT = "'Lilita One', 'Arial Black', sans-serif";

// ------------------------------ Hand painting ------------------------------

function canvas(w, h) {
	const c = document.createElement("canvas");
	c.width = w;
	c.height = h;
	return [c, c.getContext("2d")];
}
function texture(c) {
	const t = new THREE.CanvasTexture(c);
	t.colorSpace = THREE.SRGBColorSpace;
	t.anisotropy = 8;
	return t;
}

// Letters painted one by one: each leans a little and sits a little off the line, as a brush leaves them
function paintText(g, text, x, y, size, { fill = C.dark, stroke = null, shadow = null, maxW = Infinity, seed = 1, jitter = 0.05 } = {}) {
	const rand = rng(seed);
	g.save();
	g.font = `${size}px ${FONT}`;
	g.textBaseline = "middle";
	g.textAlign = "left";
	const widths = [...text].map((ch) => g.measureText(ch).width);
	const total = widths.reduce((a, b) => a + b, 0);
	const k = Math.min(1, maxW / total);
	g.translate(x - (total * k) / 2, y);
	g.scale(k, 1);
	let at = 0;
	for (let i = 0; i < text.length; i++) {
		const ch = text[i];
		g.save();
		g.translate(at + widths[i] / 2, (rand() - 0.5) * size * jitter * 2);
		g.rotate((rand() - 0.5) * jitter * 2);
		if (shadow) {
			g.fillStyle = shadow;
			g.fillText(ch, -widths[i] / 2 + size * 0.07, size * 0.07);
		}
		if (stroke) {
			g.lineWidth = size * 0.14;
			g.lineJoin = "round";
			g.strokeStyle = stroke;
			g.strokeText(ch, -widths[i] / 2, 0);
		}
		g.fillStyle = fill;
		g.fillText(ch, -widths[i] / 2, 0);
		g.restore();
		at += widths[i];
	}
	g.restore();
}

// The painted eye that watches the road (and the one at the back that watches who follows)
function eye(g, cx, cy, w) {
	const h = w * 0.42;
	g.save();
	g.beginPath();
	g.moveTo(cx - w / 2, cy);
	g.quadraticCurveTo(cx, cy - h * 1.25, cx + w / 2, cy);
	g.quadraticCurveTo(cx, cy + h * 1.15, cx - w / 2, cy);
	g.closePath();
	g.fillStyle = "#fbf8ef";
	g.fill();
	g.save();
	g.clip();
	g.fillStyle = "#5a3418";
	g.beginPath();
	g.arc(cx + w * 0.04, cy, h * 0.62, 0, Math.PI * 2);
	g.fill();
	g.fillStyle = "#111";
	g.beginPath();
	g.arc(cx + w * 0.04, cy, h * 0.32, 0, Math.PI * 2);
	g.fill();
	g.fillStyle = "#fff";
	g.beginPath();
	g.arc(cx + w * 0.1, cy - h * 0.2, h * 0.12, 0, Math.PI * 2);
	g.fill();
	g.restore();
	g.lineWidth = w * 0.06;
	g.strokeStyle = "#111";
	g.stroke();
	// Lashes
	g.lineWidth = w * 0.035;
	g.lineCap = "round";
	for (let i = 0; i < 5; i++) {
		const t = 0.2 + i * 0.15;
		const px = cx - w / 2 + w * t;
		const py = cy - h * 1.25 * 2 * t * (1 - t) * 1.0;
		g.beginPath();
		g.moveTo(px, py);
		g.lineTo(px + (t - 0.5) * w * 0.25, py - h * 0.45);
		g.stroke();
	}
	g.restore();
}

function star(g, cx, cy, r, fill, stroke = null) {
	g.save();
	g.beginPath();
	for (let i = 0; i < 10; i++) {
		const a = -Math.PI / 2 + (i * Math.PI) / 5;
		const rr = i % 2 ? r * 0.42 : r;
		g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
	}
	g.closePath();
	g.fillStyle = fill;
	g.fill();
	if (stroke) {
		g.lineWidth = r * 0.12;
		g.strokeStyle = stroke;
		g.stroke();
	}
	g.restore();
}

// A spray of leaves on a curved stem, with beads of colour: the painters' favourite filler
function spray(g, x, y, s, dir = 1, seed = 3) {
	const rand = rng(seed);
	g.save();
	g.translate(x, y);
	g.scale(dir * s, s);
	g.strokeStyle = "#1f7a3a";
	g.lineWidth = 3;
	g.beginPath();
	g.moveTo(0, 0);
	g.quadraticCurveTo(30, -30, 70, -20);
	g.stroke();
	for (let i = 0; i < 4; i++) {
		const t = 0.2 + i * 0.22;
		const px = 70 * t;
		const py = -30 * 2 * t * (1 - t) - 20 * t * t;
		g.save();
		g.translate(px, py);
		g.rotate(-0.6 + (i % 2) * 1.3);
		g.fillStyle = i % 2 ? "#2f9e55" : "#3fb865";
		g.beginPath();
		g.ellipse(0, -9, 5, 11, 0, 0, Math.PI * 2);
		g.fill();
		g.restore();
	}
	const beads = ["#c8322a", "#fbf8ef", "#f2bf2a", "#c8322a"];
	for (let i = 0; i < 5; i++) {
		g.fillStyle = beads[i % beads.length];
		g.beginPath();
		g.arc(10 + i * 14 + rand() * 4, 12 + Math.sin(i) * 5, 4.5, 0, Math.PI * 2);
		g.fill();
		g.strokeStyle = "#111";
		g.lineWidth = 1;
		g.stroke();
	}
	g.restore();
}

// The big diamond of the side panels: four coloured quarters inside a dotted white frame
function diamond(g, cx, cy, w, h) {
	g.save();
	g.translate(cx, cy);
	const quarter = (sx, sy, col) => {
		g.fillStyle = col;
		g.beginPath();
		g.moveTo(0, 0);
		g.lineTo(0, (sy * h) / 2);
		g.lineTo((sx * w) / 2, 0);
		g.closePath();
		g.fill();
	};
	quarter(-1, -1, "#d23a2e");
	quarter(1, -1, "#3f74d6");
	quarter(-1, 1, "#3f74d6");
	quarter(1, 1, "#d23a2e");
	g.beginPath();
	g.moveTo(0, -h / 2);
	g.lineTo(w / 2, 0);
	g.lineTo(0, h / 2);
	g.lineTo(-w / 2, 0);
	g.closePath();
	g.lineWidth = w * 0.09;
	g.strokeStyle = "#fbf8ef";
	g.stroke();
	g.lineWidth = w * 0.02;
	g.strokeStyle = "#111";
	g.stroke();
	// Dots around the frame
	const pts = [[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0], [0, -h / 2]];
	for (let s = 0; s < 4; s++) {
		for (let i = 1; i < 6; i++) {
			const t = i / 6;
			const x = pts[s][0] + (pts[s + 1][0] - pts[s][0]) * t;
			const y = pts[s][1] + (pts[s + 1][1] - pts[s][1]) * t;
			g.fillStyle = (s + i) % 2 ? C.red : C.green;
			g.beginPath();
			g.arc(x, y, w * 0.022, 0, Math.PI * 2);
			g.fill();
		}
	}
	g.restore();
	spray(g, cx - w * 0.45, cy + h * 0.42, w / 260, 1, 7);
	spray(g, cx + w * 0.45, cy + h * 0.42, w / 260, -1, 8);
}

// A horse's head in profile, as painted by the door (horses for strength and speed)
function horse(g, x, y, s, dir) {
	g.save();
	g.translate(x, y);
	g.scale(dir * s, s);
	g.fillStyle = "#6b3c1e";
	g.strokeStyle = "#111";
	g.lineWidth = 3;
	g.beginPath();
	g.moveTo(-20, 60);
	g.bezierCurveTo(-24, 20, -10, -20, 10, -38);
	g.lineTo(18, -52);
	g.lineTo(22, -36);
	g.bezierCurveTo(40, -26, 58, -2, 62, 14);
	g.bezierCurveTo(64, 24, 52, 28, 44, 22);
	g.bezierCurveTo(34, 16, 26, 14, 20, 24);
	g.bezierCurveTo(14, 36, 16, 50, 20, 60);
	g.closePath();
	g.fill();
	g.stroke();
	// Mane in blue and white
	g.fillStyle = C.blue;
	g.beginPath();
	g.moveTo(-20, 58);
	g.bezierCurveTo(-34, 30, -26, -10, 6, -36);
	g.bezierCurveTo(-8, -10, -10, 20, -6, 58);
	g.closePath();
	g.fill();
	g.stroke();
	g.fillStyle = "#fbf8ef";
	g.beginPath();
	g.arc(28, -16, 5, 0, Math.PI * 2);
	g.fill();
	g.fillStyle = "#111";
	g.beginPath();
	g.arc(29, -16, 2.5, 0, Math.PI * 2);
	g.fill();
	// Bridle in red
	g.strokeStyle = C.red;
	g.lineWidth = 4;
	g.beginPath();
	g.moveTo(14, -24);
	g.lineTo(50, 10);
	g.stroke();
	g.restore();
}

// Scratches, chips and dust where the bodywork takes the most: low down, round the wheels, on the corners
function wear(g, w, h, seed, { dirt = true, arches = [], edges = true } = {}) {
	const rand = rng(seed);
	g.save();
	if (dirt) {
		const grad = g.createLinearGradient(0, h * 0.55, 0, h);
		grad.addColorStop(0, "rgba(110, 80, 50, 0)");
		grad.addColorStop(1, "rgba(110, 80, 50, 0.38)");
		g.fillStyle = grad;
		g.fillRect(0, 0, w, h);
	}
	// Dust thrown up by the wheels
	for (const [ax, ay, ar] of arches) {
		const grad = g.createRadialGradient(ax, ay, ar * 0.9, ax, ay, ar * 1.6);
		grad.addColorStop(0, "rgba(120, 85, 50, 0.45)");
		grad.addColorStop(1, "rgba(120, 85, 50, 0)");
		g.fillStyle = grad;
		g.fillRect(ax - ar * 1.7, ay - ar * 1.7, ar * 3.4, ar * 3.4);
		// Rust blooms on the arch lips
		for (let i = 0; i < 6; i++) {
			const a = Math.PI + rand() * Math.PI;
			g.fillStyle = `rgba(${130 + rand() * 30}, ${60 + rand() * 20}, 30, ${0.35 + rand() * 0.3})`;
			g.beginPath();
			g.ellipse(ax + Math.cos(a) * ar * 1.08, ay + Math.sin(a) * ar * 1.08, 3 + rand() * 7, 2 + rand() * 4, rand() * 3, 0, Math.PI * 2);
			g.fill();
		}
	}
	// Scratches
	g.lineCap = "round";
	for (let i = 0; i < 70; i++) {
		const x = rand() * w;
		const y = h * (0.25 + rand() * 0.75);
		const len = 6 + rand() * 40;
		const a = (rand() - 0.5) * 0.6;
		g.strokeStyle = `rgba(240, 235, 225, ${0.18 + rand() * 0.3})`;
		g.lineWidth = 0.8 + rand() * 1.2;
		g.beginPath();
		g.moveTo(x, y);
		g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
		g.stroke();
	}
	// Chipped paint showing the grey metal, mostly near the edges
	if (edges) {
		for (let i = 0; i < 60; i++) {
			const nearEdge = rand() < 0.7;
			const x = nearEdge ? (rand() < 0.5 ? rand() * w * 0.06 : w - rand() * w * 0.06) : rand() * w;
			const y = nearEdge && rand() < 0.5 ? rand() * h * 0.08 : rand() * h;
			g.fillStyle = `rgba(${150 + rand() * 40}, ${150 + rand() * 30}, ${140 + rand() * 30}, ${0.5 + rand() * 0.4})`;
			g.beginPath();
			g.ellipse(x, y, 1.5 + rand() * 5, 1 + rand() * 3, rand() * 3, 0, Math.PI * 2);
			g.fill();
		}
	}
	g.restore();
}

// A row of little coloured triangles, the trim the painters run along the bottom
function triangles(g, x0, x1, y, size, seed) {
	const cols = [C.red, C.yellow, C.green, C.blue];
	const rand = rng(seed);
	for (let x = x0, i = 0; x < x1; x += size * 1.1, i++) {
		g.fillStyle = cols[(i + Math.floor(rand() * 1.2)) % 4];
		g.beginPath();
		g.moveTo(x, y + size / 2);
		g.lineTo(x + size / 2, y - size / 2);
		g.lineTo(x + size, y + size / 2);
		g.closePath();
		g.fill();
	}
}

// The side of the van, from the front to the back. frontLeft: the front end is on the left of the picture
function sideTexture(frontLeft) {
	const W = 2048;
	const H = Math.round((W * (SILL - FLOOR)) / LENGTH);
	const [c, g] = canvas(W, H);
	const X = (z) => (frontLeft ? (FRONT - z) / LENGTH : (z - REAR) / LENGTH) * W;
	const Y = (y) => ((SILL - y) / (SILL - FLOOR)) * H;
	const dir = frontLeft ? 1 : -1;
	const seed = frontLeft ? 11 : 23;
	function paint() {
		g.clearRect(0, 0, W, H);
		// Blue below, the white band, yellow above
		g.fillStyle = C.blue;
		g.fillRect(0, 0, W, H);
		g.fillStyle = C.yellow;
		g.fillRect(0, 0, W, Y(1.12));
		g.fillStyle = C.red;
		g.fillRect(0, Y(1.12) - 4, W, 8);
		g.fillStyle = "#f6f1e6";
		g.fillRect(0, Y(1.12) + 4, W, Y(0.98) - Y(1.12) - 4);
		g.fillStyle = C.red;
		g.fillRect(0, Y(0.98), W, 5);
		// The blessing strip low down, between the wheels, and the coloured trim under it
		const z0 = WHEELS_Z[1] + ARCH + 0.02;
		const z1 = WHEELS_Z[0] - ARCH - 0.02;
		const sx0 = Math.min(X(z0), X(z1));
		const sx1 = Math.max(X(z0), X(z1));
		g.fillStyle = "#f6f1e6";
		g.fillRect(sx0, Y(0.62), sx1 - sx0, Y(0.52) - Y(0.62));
		paintText(g, "★ SUNU COSAAN ★ SUNU DOOLE ★", (sx0 + sx1) / 2, (Y(0.62) + Y(0.52)) / 2 + 1, 34, { fill: C.dark, maxW: sx1 - sx0 - 20, seed: seed + 1, jitter: 0.03 });
		triangles(g, 0, W, Y(0.48), 18, seed);
		// TRANSPORT EN COMMUN on the white band, behind the front door
		const bandY = (Y(1.12) + Y(0.98)) / 2 + 2;
		paintText(g, "TRANSPORT EN COMMUN", (X(0.95) + X(-1.95)) / 2, bandY, 50, { fill: C.dark, shadow: C.red, maxW: Math.abs(X(0.95) - X(-1.95)), seed: seed + 2 });
		// The company letters and the red roundel on the door
		paintText(g, "R.T", X(1.62), bandY, 52, { fill: C.red, stroke: C.dark, seed: seed + 3 });
		g.fillStyle = C.red;
		g.beginPath();
		g.arc(X(1.32), bandY, 24, 0, Math.PI * 2);
		g.fill();
		star(g, X(1.32), bandY, 16, C.dark);
		// The horse by the door and the car's number
		horse(g, X(1.05), Y(1.22), 0.85, dir);
		paintText(g, "14", X(0.84), Y(1.2), 46, { fill: C.dark, seed: seed + 4 });
		// The front door: its seam and its handle
		g.strokeStyle = "rgba(20, 20, 30, 0.7)";
		g.lineWidth = 3;
		g.beginPath();
		g.moveTo(X(1.12), 0);
		g.lineTo(X(1.12), Y(0.62));
		g.stroke();
		g.fillStyle = C.chrome;
		g.fillRect(X(1.2) - 18, Y(1.05) - 5, 36, 10);
		// A dotted ribbon running down the door
		for (let y = Y(0.96) + 14; y < Y(0.66); y += 18) {
			g.fillStyle = Math.round(y / 18) % 2 ? C.red : "#fbf8ef";
			g.beginPath();
			g.arc(X(1.72), y, 6, 0, Math.PI * 2);
			g.fill();
		}
		// The big diamond between the wheels
		diamond(g, X(-0.06), Y(0.79), 190, Y(0.64) - Y(0.95));
		// The owner's dedication over the back wheel
		paintText(g, "WAKEUR BAYE", X(-1.45), Y(0.9), 40, { fill: C.yellow, stroke: C.dark, seed: seed + 5 });
		// The fuel cap, padlocked and painted with a flourish
		g.fillStyle = C.yellow;
		g.beginPath();
		g.arc(X(-0.78), Y(0.72), 16, 0, Math.PI * 2);
		g.fill();
		g.strokeStyle = C.red;
		g.lineWidth = 4;
		g.stroke();
		g.fillStyle = C.chrome;
		g.fillRect(X(-0.78) - 7, Y(0.72) + 10, 14, 12);
		g.strokeStyle = C.chrome;
		g.lineWidth = 3;
		g.beginPath();
		g.arc(X(-0.78), Y(0.72) + 10, 6, Math.PI, 0);
		g.stroke();
		// Leaf sprays along the yellow band
		for (const z of [0.3, -0.5, -1.3]) spray(g, X(z), Y(1.18), 0.9, dir, Math.round(z * 10) + 40);
		// White and red lips round the wheel arches
		const arches = [];
		for (const zw of WHEELS_Z) {
			const ax = X(zw);
			const ay = Y(WHEEL_R);
			const ar = (ARCH / (SILL - FLOOR)) * H;
			arches.push([ax, ay, ar]);
			g.lineWidth = 14;
			g.strokeStyle = "#f6f1e6";
			g.beginPath();
			g.arc(ax, ay, ar + 2, Math.PI, 0);
			g.stroke();
			g.lineWidth = 4;
			g.strokeStyle = C.red;
			g.beginPath();
			g.arc(ax, ay, ar + 11, Math.PI, 0);
			g.stroke();
		}
		wear(g, W, H, seed + 9, { arches });
	}
	paint();
	const tex = texture(c);
	document.fonts?.load(`40px ${FONT}`).then(() => {
		paint();
		tex.needsUpdate = true;
	});
	return tex;
}

// The front, under the windscreen: the blessing, the eyes around the star, then the grilles
function frontTexture() {
	const W = 1024;
	const H = 400;
	const [c, g] = canvas(W, H);
	const Y = (y) => ((1.15 - y) / 0.7) * H;
	const X = (x) => ((x + 0.9) / 1.8) * W;
	function paint() {
		g.fillStyle = "#e9e4d8";
		g.fillRect(0, 0, W, H);
		g.fillStyle = "#f6f1e6";
		g.fillRect(0, 0, W, Y(0.98));
		paintText(g, "ALHAMDOULILAHI", W / 2, Y(1.065), 82, { fill: "#141414", shadow: C.red, maxW: W * 0.86, seed: 5 });
		for (const s of [-1, 1]) {
			g.fillStyle = C.red;
			g.beginPath();
			g.arc(X(0.84 * s), Y(1.065), 12, 0, Math.PI * 2);
			g.fill();
			g.fillStyle = C.green;
			g.beginPath();
			g.arc(X(0.84 * s), Y(1.065) - 22, 8, 0, Math.PI * 2);
			g.fill();
		}
		g.fillStyle = C.blue;
		g.fillRect(0, Y(0.98), W, Y(0.8) - Y(0.98));
		const mid = (Y(0.98) + Y(0.8)) / 2;
		star(g, W / 2, mid, 46, "#fbf8ef", "#111");
		eye(g, X(-0.6), mid, 150);
		eye(g, X(0.6), mid, 150);
		spray(g, X(-0.32), mid + 10, 0.9, 1, 51);
		spray(g, X(0.32), mid + 10, 0.9, -1, 52);
		// The grilles: two framed squares at the corners and the cross in the middle
		for (const s of [-1, 1]) {
			const cx = X(0.62 * s);
			const top = Y(0.76);
			const bot = Y(0.5);
			const hw = (bot - top) * 0.62;
			g.fillStyle = C.yellow;
			g.fillRect(cx - hw, top, hw * 2, bot - top);
			g.fillStyle = C.red;
			g.fillRect(cx - hw + 10, top + 10, hw * 2 - 20, bot - top - 20);
			g.fillStyle = "#2b2622";
			g.fillRect(cx - hw + 18, top + 18, hw * 2 - 36, bot - top - 36);
			g.strokeStyle = "#8d8780";
			g.lineWidth = 2;
			for (let k = -8; k < 16; k++) {
				g.beginPath();
				g.moveTo(cx - hw + 18 + k * 12, top + 18);
				g.lineTo(cx - hw + 18 + k * 12 + (bot - top - 36), bot - 18);
				g.stroke();
				g.beginPath();
				g.moveTo(cx + hw - 18 - k * 12, top + 18);
				g.lineTo(cx + hw - 18 - k * 12 - (bot - top - 36), bot - 18);
				g.stroke();
			}
		}
		g.save();
		g.beginPath();
		g.rect(X(-0.6) + 120, Y(0.76), X(0.6) - X(-0.6) - 240, Y(0.5) - Y(0.76));
		g.clip();
		g.fillStyle = "#2b2622";
		g.fill();
		g.strokeStyle = "#cfcac2";
		g.lineWidth = 10;
		g.beginPath();
		g.moveTo(X(-0.6) + 120, Y(0.76));
		g.lineTo(X(0.6) - 120, Y(0.5));
		g.moveTo(X(0.6) - 120, Y(0.76));
		g.lineTo(X(-0.6) + 120, Y(0.5));
		g.stroke();
		g.restore();
		wear(g, W, H, 77, { dirt: true });
	}
	paint();
	const tex = texture(c);
	document.fonts?.load(`40px ${FONT}`).then(() => {
		paint();
		tex.needsUpdate = true;
	});
	return tex;
}

// The rounded cap over the windscreen, in yellow with the jam's words and climbing leaves
function capTexture() {
	const [c, g] = canvas(1024, 112);
	function paint() {
		g.fillStyle = C.yellow;
		g.fillRect(0, 0, 1024, 112);
		for (const s of [-1, 1]) {
			for (let i = 0; i < 6; i++) {
				const x = 512 + s * (330 + i * 30);
				g.fillStyle = i % 2 ? "#2f9e55" : "#3fb865";
				g.beginPath();
				g.ellipse(x, 56 + Math.sin(i) * 18, 9, 16, s * 0.7, 0, Math.PI * 2);
				g.fill();
				g.fillStyle = C.red;
				g.beginPath();
				g.arc(x + s * 14, 34 + Math.cos(i) * 20, 5, 0, Math.PI * 2);
				g.fill();
			}
		}
		paintText(g, "SUNU COSAAN", 512, 60, 70, { fill: C.blue, stroke: "#fbf8ef", maxW: 560, seed: 9 });
		wear(g, 1024, 112, 31, { dirt: false });
	}
	paint();
	const tex = texture(c);
	document.fonts?.load(`40px ${FONT}`).then(() => {
		paint();
		tex.needsUpdate = true;
	});
	return tex;
}

// The strip across the top of the windscreen
function stripTexture() {
	const [c, g] = canvas(512, 56);
	function paint() {
		g.clearRect(0, 0, 512, 56);
		g.fillStyle = "rgba(20, 30, 70, 0.85)";
		g.fillRect(0, 0, 512, 56);
		paintText(g, "DIEUREUDIEUF", 256, 30, 40, { fill: "#f6f1e6", maxW: 460, seed: 13 });
	}
	paint();
	const tex = texture(c);
	document.fonts?.load(`40px ${FONT}`).then(() => {
		paint();
		tex.needsUpdate = true;
	});
	return tex;
}

// The back: a pair of eyes either side of the open door, and BAKH YAYE (a mother's kindness) split across it
function rearTexture(door) {
	const W = 1024;
	const H = Math.round((W * (SILL - FLOOR)) / 1.8);
	const [c, g] = canvas(W, H);
	const X = (x) => ((0.9 - x) / 1.8) * W;
	const Y = (y) => ((SILL - y) / (SILL - FLOOR)) * H;
	function paint() {
		g.clearRect(0, 0, W, H);
		g.fillStyle = C.blue;
		g.fillRect(0, 0, W, H);
		g.fillStyle = C.yellow;
		g.fillRect(0, 0, W, Y(1.12));
		g.fillStyle = "#f6f1e6";
		g.fillRect(0, Y(1.12), W, Y(0.98) - Y(1.12));
		const bandY = (Y(1.12) + Y(0.98)) / 2 + 2;
		paintText(g, "BAKH", (X(0.9) + X(door)) / 2, bandY, 46, { fill: C.dark, shadow: C.red, seed: 17 });
		paintText(g, "YAYE", (X(-door) + X(-0.9)) / 2, bandY, 46, { fill: C.dark, shadow: C.red, seed: 18 });
		eye(g, (X(0.9) + X(door)) / 2, Y(0.8), 120);
		eye(g, (X(-door) + X(-0.9)) / 2, Y(0.8), 120);
		triangles(g, 0, W, Y(0.5), 16, 19);
		wear(g, W, H, 61, {});
		// The doorway itself stays open
		g.clearRect(X(door), 0, X(-door) - X(door), H);
	}
	paint();
	const tex = texture(c);
	document.fonts?.load(`40px ${FONT}`).then(() => {
		paint();
		tex.needsUpdate = true;
	});
	return tex;
}

// The white lattice of the roof rack: diamonds cut out, every other one painted green, red above, blue below
function latticeTexture() {
	const [c, g] = canvas(256, 64);
	g.fillStyle = "#f3eee3";
	g.fillRect(0, 0, 256, 64);
	g.fillStyle = C.red;
	g.fillRect(0, 0, 256, 7);
	g.fillStyle = C.blue;
	g.fillRect(0, 57, 256, 7);
	for (let i = 0; i < 4; i++) {
		const cx = 32 + i * 64;
		g.beginPath();
		g.moveTo(cx, 14);
		g.lineTo(cx + 20, 32);
		g.lineTo(cx, 50);
		g.lineTo(cx - 20, 32);
		g.closePath();
		if (i % 2) {
			g.fillStyle = C.green;
			g.fill();
		} else {
			g.save();
			g.globalCompositeOperation = "destination-out";
			g.fill();
			g.restore();
		}
	}
	const tex = texture(c);
	tex.wrapS = THREE.RepeatWrapping;
	return tex;
}

// Candy stripes for the bumpers and the posts
function stripeTexture(a, b) {
	const [c, g] = canvas(64, 16);
	g.fillStyle = a;
	g.fillRect(0, 0, 64, 16);
	g.fillStyle = b;
	for (let x = -16; x < 64; x += 16) {
		g.beginPath();
		g.moveTo(x, 16);
		g.lineTo(x + 8, 16);
		g.lineTo(x + 16, 0);
		g.lineTo(x + 8, 0);
		g.closePath();
		g.fill();
	}
	const tex = texture(c);
	tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
	return tex;
}

// The wings are painted like the body: yellow, a blue leading edge with white beads, the diamond, candy tips
function wingTexture() {
	const W = 1024;
	const H = 480;
	const [c, g] = canvas(W, H);
	g.fillStyle = C.yellow;
	g.fillRect(0, 0, W, H);
	g.fillStyle = C.blue;
	g.fillRect(0, 0, W, H * 0.22);
	for (let x = 30; x < W * 0.84; x += 46) {
		g.fillStyle = "#fbf8ef";
		g.beginPath();
		g.arc(x, H * 0.11, 9, 0, Math.PI * 2);
		g.fill();
	}
	g.fillStyle = C.red;
	g.fillRect(0, H * 0.22, W, 8);
	// Candy stripes towards the tip, then the blue tip
	g.save();
	g.beginPath();
	g.rect(W * 0.8, 0, W * 0.12, H);
	g.clip();
	g.fillStyle = "#fbf8ef";
	g.fillRect(W * 0.8, 0, W * 0.12, H);
	g.fillStyle = C.red;
	for (let y = -W; y < H + W; y += 60) {
		g.beginPath();
		g.moveTo(W * 0.8, y);
		g.lineTo(W * 0.92, y + 70);
		g.lineTo(W * 0.92, y + 100);
		g.lineTo(W * 0.8, y + 30);
		g.closePath();
		g.fill();
	}
	g.restore();
	g.fillStyle = C.blue;
	g.fillRect(W * 0.92, 0, W * 0.08, H);
	diamond(g, W * 0.45, H * 0.58, 230, H * 0.56);
	star(g, W * 0.18, H * 0.6, 44, "#fbf8ef", "#111");
	triangles(g, 0, W * 0.8, H * 0.94, 22, 71);
	wear(g, W, H, 73, { dirt: false });
	return texture(c);
}

function plateTexture() {
	const [c, g] = canvas(256, 72);
	g.fillStyle = "#f6f1e6";
	g.fillRect(0, 0, 256, 72);
	g.fillStyle = C.blue;
	g.fillRect(0, 0, 30, 72);
	g.strokeStyle = "#111";
	g.lineWidth = 4;
	g.strokeRect(2, 2, 252, 68);
	g.font = "bold 40px 'Arial Black', sans-serif";
	g.fillStyle = "#111";
	g.textAlign = "center";
	g.textBaseline = "middle";
	g.fillText("DK-2026-A", 143, 38);
	return texture(c);
}

function flagTexture() {
	const [c, g] = canvas(96, 64);
	[C.green, "#f4d03a", C.red].forEach((col, i) => {
		g.fillStyle = col;
		g.fillRect(i * 32, 0, 32, 64);
	});
	star(g, 48, 33, 13, C.green);
	return texture(c);
}

// ------------------------------ Shapes ------------------------------

// The side outline in (s, y), s running along the car: notched over both wheels, and on the
// driver's side (door) cut where the door hangs
function sideShape(sign, door = false) {
	const pts = [];
	const a0 = Math.asin((FLOOR - WHEEL_R) / ARCH);
	pts.push([REAR, FLOOR]);
	for (const zw of [...WHEELS_Z].sort((a, b) => a - b)) {
		const steps = 14;
		for (let i = 0; i <= steps; i++) {
			const t = Math.PI - a0 - ((Math.PI - 2 * a0) * i) / steps;
			pts.push([zw + Math.cos(t) * ARCH, WHEEL_R + Math.sin(t) * ARCH]);
		}
	}
	pts.push([FRONT, FLOOR], [FRONT, SILL]);
	if (door) pts.push([DOOR_Z[1], SILL], [DOOR_Z[1], DOOR_Y], [DOOR_Z[0], DOOR_Y], [DOOR_Z[0], SILL]);
	pts.push([REAR, SILL]);
	return new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z * sign, y)));
}

// The wing seen from above: root at x = 0, chord running back (+v), swept and tapered, rounded tip
const SPAN = 1.85;
function wingShape(s) {
	const pts = [
		[0, -0.05],
		[SPAN * 0.55, 0.12],
		[SPAN - 0.08, 0.3],
		[SPAN, 0.38],
		[SPAN, 0.7],
		[SPAN - 0.1, 0.78],
		[SPAN * 0.5, 0.78],
		[0, 0.8],
	];
	return new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u * s, v)));
}

// ------------------------------ The car ------------------------------

export function createCarRapide() {
	const M = Object.fromEntries(Object.entries(C).map(([k, v]) => [k, toon(v)]));
	const group = new THREE.Group();
	// The body rides on its springs above the wheels: it squats, pitches, sways and shakes on its own
	const body = new THREE.Group();
	group.add(body);
	group.scale.setScalar(CAR_SCALE);
	const door = new THREE.Group();
	const doorSpring = { x: 0, v: 0 };
	let doorOpen = false;

	const add = (geo, mat, x, y, z, parent = body) => {
		const m = new THREE.Mesh(geo, typeof mat === "string" ? M[mat] : mat);
		m.position.set(x, y, z);
		m.castShadow = true;
		parent.add(m);
		return m;
	};
	const box = (w, h, d, mat, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent);
	const cyl = (rt, rb, h, seg = 12) => new THREE.CylinderGeometry(rt, rb, h, seg);
	// A tube between two points
	const tube = (a, b, r, mat, parent = body, seg = 8) => {
		const A = new THREE.Vector3(...a);
		const B = new THREE.Vector3(...b);
		const m = add(cyl(r, r, A.distanceTo(B), seg), mat, 0, 0, 0, parent);
		m.position.copy(A).add(B).multiplyScalar(0.5);
		m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
		return m;
	};
	const decal = (map, extra = {}) =>
		noOutline(new THREE.MeshToonMaterial({ map, gradientMap: M.yellow.gradientMap, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra }));

	// ---- Bodywork ----
	// The two side walls, cut round the wheels, and their painted skins
	for (const s of [1, -1]) {
		const wall = new THREE.ExtrudeGeometry(sideShape(1, s > 0), { depth: 0.05, bevelEnabled: false });
		wall.rotateY(-Math.PI / 2);
		add(wall, [M.cream, M.blue], s > 0 ? 0.9 : -0.85, 0, 0);
		// Facing out: on the left side (+x) the front is on the left of the picture, on the right side it is on the right
		const skinMat = decal(sideTexture(s > 0));
		const skinOf = (shape) => {
			const geo = new THREE.ShapeGeometry(shape);
			const pos = geo.attributes.position;
			const uv = geo.attributes.uv;
			for (let i = 0; i < pos.count; i++) {
				const sx = pos.getX(i) * (s > 0 ? -1 : 1);
				uv.setXY(i, s > 0 ? (FRONT - sx) / LENGTH : (sx - REAR) / LENGTH, (pos.getY(i) - FLOOR) / (SILL - FLOOR));
			}
			return geo.rotateY((Math.PI / 2) * s);
		};
		const skin = add(skinOf(sideShape(s > 0 ? -1 : 1, s > 0)), skinMat, 0.908 * s, 0, 0);
		skin.castShadow = false;
		if (s < 0) continue;
		// The driver's door, hinged at its front edge, painted with the piece of the side it was cut from
		door.position.set(0.9, 0, DOOR_Z[1]);
		body.add(door);
		const dl = DOOR_Z[1] - DOOR_Z[0];
		box(0.05, SILL - DOOR_Y, dl, "cream", -0.025, (SILL + DOOR_Y) / 2, -dl / 2, door);
		const rect = new THREE.Shape([[DOOR_Z[0], DOOR_Y], [DOOR_Z[1], DOOR_Y], [DOOR_Z[1], SILL], [DOOR_Z[0], SILL]].map(([z, y]) => new THREE.Vector2(-z, y)));
		const panel = add(skinOf(rect).translate(0.008, 0, -DOOR_Z[1]), skinMat, 0, 0, 0, door);
		panel.castShadow = false;
		tube([0.012, SILL + 0.02, 0], [0.012, SILL + 0.02, -dl], 0.04, "blue", door);
	}
	// Floor, front wall and its painted face
	box(1.72, 0.06, LENGTH - 0.1, "floor", 0, 0.62, (FRONT + REAR) / 2);
	box(1.8, 0.12, LENGTH, "deep", 0, 0.5, (FRONT + REAR) / 2);
	box(1.76, 0.72, 0.06, "cream", 0, 0.8, FRONT - 0.03);
	const face = add(new THREE.PlaneGeometry(1.8, 0.7), decal(frontTexture()), 0, 0.8, FRONT + 0.004);
	face.castShadow = false;
	// The rounded blue tube along the top of both walls
	for (const s of [-1, 1]) tube([0.9 * s, SILL + 0.02, REAR], [0.9 * s, SILL + 0.02, FRONT], 0.045, "blue");

	// The back wall either side of the open door, painted, and the step the apprenti stands on
	const DOOR = 0.34;
	for (const s of [-1, 1]) box(0.9 - DOOR, SILL - FLOOR, 0.05, "cream", ((0.9 + DOOR) / 2) * s, (SILL + FLOOR) / 2, REAR + 0.03);
	const rear = add(new THREE.PlaneGeometry(1.8, SILL - FLOOR), decal(rearTexture(DOOR), { alphaTest: 0.5, transparent: false }), 0, (SILL + FLOOR) / 2, REAR - 0.004);
	rear.rotation.y = Math.PI;
	rear.castShadow = false;
	box(0.78, 0.06, 0.32, "chrome", 0, 0.55, REAR - 0.14);
	for (const s of [-1, 1]) {
		const light = add(new THREE.BoxGeometry(0.16, 0.12, 0.04), noOutline(toon("#ff3b2f", { emissive: new THREE.Color("#a01010"), emissiveIntensity: 0.6 })), 0.74 * s, 0.62, REAR - 0.02);
		light.castShadow = false;
	}

	// ---- Front ----
	// Windscreen, raked back, framed in blue, with its strip of words at the top
	const glassMat = noOutline(new THREE.MeshBasicMaterial({ color: "#bfe3ff", transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
	const rake = Math.atan2(0.17, 0.62);
	const shieldH = Math.hypot(0.17, 0.62);
	const shield = add(new THREE.PlaneGeometry(1.7, shieldH), glassMat, 0, 1.15 + 0.31, FRONT - 0.085);
	shield.rotation.x = -rake;
	shield.castShadow = false;
	const strip = add(new THREE.PlaneGeometry(1.6, 0.11), noOutline(new THREE.MeshBasicMaterial({ map: stripTexture(), transparent: true, side: THREE.DoubleSide })), 0, 1.72, FRONT - 0.158);
	strip.rotation.x = -rake;
	strip.castShadow = false;
	for (const s of [-1, 1]) tube([0.87 * s, 1.15, FRONT], [0.87 * s, 1.77, FRONT - 0.17], 0.04, "blue");
	tube([-0.87, 1.15, FRONT], [0.87, 1.15, FRONT], 0.035, "blue");
	// The rounded yellow cap over the windscreen, painted on its front
	box(1.8, 0.2, 0.62, "yellow", 0, 1.87, FRONT - 0.48);
	const capFront = add(new THREE.CylinderGeometry(0.1, 0.1, 1.8, 12, 1, false, 0, Math.PI), "yellow", 0, 1.87, FRONT - 0.17);
	capFront.rotation.z = Math.PI / 2;
	const capFace = add(new THREE.PlaneGeometry(1.7, 0.17), decal(capTexture()), 0, 1.87, FRONT - 0.065);
	capFace.castShadow = false;
	// Dashboard and the wheel she holds, on the left as in Senegal
	box(1.7, 0.2, 0.32, "dark", 0, 1.1, FRONT - 0.26);
	const steer = new THREE.Group();
	steer.position.set(0.45, 1.4, FRONT - 0.52);
	steer.rotation.x = -0.9;
	body.add(steer);
	add(new THREE.TorusGeometry(0.17, 0.028, 8, 22), "dark", 0, 0, 0, steer);
	box(0.3, 0.03, 0.03, "dark", 0, 0, 0, steer);
	tube([0.45, 1.4, FRONT - 0.52], [0.45, 1.18, FRONT - 0.3], 0.025, "dark");

	// Headlights in the painted frames, the indicators that blink, the striped bumpers, the bull bar
	const lamp = noOutline(toon("#fff6d8", { emissive: new THREE.Color("#ffe9a8"), emissiveIntensity: 0.7 }));
	for (const s of [-1, 1]) {
		const l = add(cyl(0.1, 0.1, 0.05, 16), lamp, 0.62 * s, 0.63, FRONT + 0.03);
		l.rotation.x = Math.PI / 2;
		const ring = add(new THREE.TorusGeometry(0.105, 0.022, 6, 16), "chrome", 0.62 * s, 0.63, FRONT + 0.05);
		ring.castShadow = false;
	}
	const blinkMat = noOutline(toon("#ffb12a", { emissive: new THREE.Color("#ff8a00"), emissiveIntensity: 0 }));
	for (const s of [-1, 1]) {
		box(0.12, 0.08, 0.05, blinkMat, 0.83 * s, 0.93, FRONT + 0.02);
		box(0.08, 0.12, 0.05, blinkMat, 0.83 * s, 0.62, REAR - 0.02);
	}
	const candy = new THREE.MeshToonMaterial({ map: stripeTexture("#f6f1e6", C.red), gradientMap: M.yellow.gradientMap });
	candy.map.repeat.set(10, 1);
	const candyBlue = new THREE.MeshToonMaterial({ map: stripeTexture("#f6f1e6", C.blue), gradientMap: M.yellow.gradientMap });
	candyBlue.map.repeat.set(10, 1);
	const rail = add(cyl(0.035, 0.035, 1.8, 10), candy, 0, 0.8, FRONT + 0.05);
	rail.rotation.z = Math.PI / 2;
	box(1.86, 0.11, 0.14, candyBlue, 0, 0.45, FRONT + 0.06);
	box(1.86, 0.11, 0.14, candyBlue, 0, 0.45, REAR - 0.06);
	for (const s of [-1, 1]) {
		tube([0.34 * s, 0.42, FRONT + 0.18], [0.34 * s, 1.0, FRONT + 0.16], 0.035, "white");
		add(new THREE.SphereGeometry(0.055, 12, 8), "chrome", 0.34 * s, 1.04, FRONT + 0.16);
		tube([0.34 * s, 0.86, FRONT + 0.17], [0.34 * s, 0.86, FRONT + 0.02], 0.03, "white");
		const aux = add(new THREE.BoxGeometry(0.12, 0.1, 0.07), lamp, 0.16 * s, 0.97, FRONT + 0.17);
		aux.castShadow = false;
	}
	tube([-0.34, 0.92, FRONT + 0.17], [0.34, 0.92, FRONT + 0.17], 0.03, "white");
	tube([-0.25, 0.6, FRONT + 0.19], [0.25, 0.6, FRONT + 0.19], 0.025, "white");
	const plate = add(new THREE.PlaneGeometry(0.42, 0.12), noOutline(new THREE.MeshToonMaterial({ map: plateTexture(), gradientMap: M.yellow.gradientMap })), 0, 0.45, FRONT + 0.135);
	plate.castShadow = false;
	// Mud flaps under the front
	for (const s of [-1, 1]) box(0.24, 0.3, 0.02, "red", 0.62 * s, 0.24, FRONT - 0.32);

	// Mirrors on long arms, striped, with a black ribbon hanging from each
	const ribbons = [];
	for (const s of [-1, 1]) {
		tube([0.88 * s, 1.2, FRONT - 0.05], [1.12 * s, 1.35, FRONT + 0.05], 0.02, "chrome");
		const mirror = add(new THREE.BoxGeometry(0.1, 0.26, 0.05), candy, 1.14 * s, 1.36, FRONT + 0.05);
		mirror.castShadow = false;
		const rib = add(new THREE.PlaneGeometry(0.05, 0.42).translate(0, -0.21, 0), noOutline(toon("#1b1b1b", { side: THREE.DoubleSide })), 1.0 * s, 1.27, FRONT);
		rib.castShadow = false;
		ribbons.push(rib);
	}

	// The flag of Senegal on its pole at the front corner, a chrome ball on the other
	add(cyl(0.015, 0.015, 0.75, 5), "chrome", 0.82, 1.7, FRONT - 0.12);
	add(new THREE.SphereGeometry(0.04, 10, 8), "chrome", 0.82, 2.08, FRONT - 0.12);
	const flagMat = noOutline(new THREE.MeshToonMaterial({ map: flagTexture(), side: THREE.DoubleSide, gradientMap: M.yellow.gradientMap }));
	const flag = add(new THREE.PlaneGeometry(0.42, 0.28).translate(-0.21, 0, 0), flagMat, 0.82, 1.9, FRONT - 0.12);
	flag.rotation.y = Math.PI / 2;
	flag.castShadow = false;
	add(cyl(0.015, 0.015, 0.4, 5), "chrome", -0.82, 1.55, FRONT - 0.12);
	add(new THREE.SphereGeometry(0.045, 10, 8), "chrome", -0.82, 1.77, FRONT - 0.12);

	// ---- The open top: posts, and the lattice rack running round where the roof was ----
	for (const s of [-1, 1]) {
		for (const z of [FRONT - 0.78, 0.5, -0.3, -1.1, -1.85, REAR + 0.03]) box(0.06, 0.48, 0.06, "yellow", 0.875 * s, SILL + 0.24, z);
	}
	const lattice = latticeTexture();
	const rackLen = FRONT - 0.78 - REAR;
	const latMat = noOutline(new THREE.MeshToonMaterial({ map: lattice, gradientMap: M.yellow.gradientMap, alphaTest: 0.5, side: THREE.DoubleSide }));
	const sideLattice = lattice.clone();
	sideLattice.repeat.set(rackLen / 0.6, 1);
	const sideLat = latMat.clone();
	sideLat.map = sideLattice;
	for (const s of [-1, 1]) {
		const p = add(new THREE.PlaneGeometry(rackLen, 0.2), sideLat, 0.9 * s, 1.88, REAR + rackLen / 2);
		p.rotation.y = Math.PI / 2;
		p.castShadow = false;
		tube([0.9 * s, 1.98, REAR], [0.9 * s, 1.98, FRONT - 0.78], 0.025, "white");
		tube([0.9 * s, 1.78, REAR], [0.9 * s, 1.78, FRONT - 0.78], 0.025, "white");
	}
	const backLattice = lattice.clone();
	backLattice.repeat.set(1.8 / 0.6, 1);
	const backLat = latMat.clone();
	backLat.map = backLattice;
	const bl = add(new THREE.PlaneGeometry(1.8, 0.2), backLat, 0, 1.88, REAR);
	bl.castShadow = false;
	tube([-0.9, 1.98, REAR], [0.9, 1.98, REAR], 0.025, "white");
	// The luggage deck over the last row, with the travellers' bags tied on
	box(1.76, 0.05, 0.62, "floor", 0, 1.8, REAR + 0.33);
	box(0.6, 0.34, 0.45, "red", -0.4, 2.0, REAR + 0.3);
	box(0.5, 0.3, 0.5, "green", 0.32, 1.98, REAR + 0.34);
	box(0.36, 0.26, 0.34, "blue", 0.0, 2.2, REAR + 0.3);
	add(cyl(0.16, 0.16, 0.7, 10).rotateZ(Math.PI / 2), "cream", 0.05, 1.98, REAR + 0.52);
	// The ladder up the back, on the right
	for (const s of [-1, 1]) tube([-0.62 + 0.13 * s, 0.6, REAR - 0.06], [-0.62 + 0.13 * s, 1.98, REAR - 0.06], 0.02, "chrome");
	for (let i = 0; i < 5; i++) tube([-0.75, 0.75 + i * 0.27, REAR - 0.06], [-0.49, 0.75 + i * 0.27, REAR - 0.06], 0.015, "chrome");

	// ---- Inside: red benches ----
	const bench = (w, z, x = 0) => {
		box(w, 0.1, 0.42, "seat", x, 1.0, z);
		box(w, 0.36, 0.08, "seat", x, 1.23, z - 0.2);
		box(w, 0.33, 0.3, "dark", x, 0.79, z);
	};
	bench(1.6, FRONT - 0.95);
	bench(1.6, -0.15);
	for (const s of [-1, 1]) box(0.36, 0.1, 1.15, "seat", 0.62 * s, 1.0, -1.35);

	// ---- Wings: hinged on the sills. On the ground they stand folded in the window band, like the
	// closed upper side of an ordinary car rapide; to fly they swing out and lay down level ----
	const wingTex = wingTexture();
	const wingMat = new THREE.MeshToonMaterial({ map: wingTex, gradientMap: M.yellow.gradientMap });
	const wings = [-1, 1].map((s) => {
		const pivot = new THREE.Group();
		pivot.position.set(0.96 * s, SILL + 0.03, 0.12);
		body.add(pivot);
		const hinge = new THREE.Group();
		pivot.add(hinge);
		const geo = new THREE.ExtrudeGeometry(wingShape(s), { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
		geo.rotateX(-Math.PI / 2);
		const p = geo.attributes.position;
		const uv = geo.attributes.uv;
		for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(p.getX(i)) / SPAN, 1 - (-p.getZ(i) + 0.05) / 0.85);
		add(geo, wingMat, 0, -0.03, 0, hinge);
		// The hinge housing, painted like the band it sits in
		box(0.1, 0.16, 0.36, "blue", 0, 0, -0.1, pivot);
		// Lights at the tips: red on the left, green on the right
		const tipLight = noOutline(toon(s > 0 ? "#ff4030" : "#3cff6a", { emissive: new THREE.Color(s > 0 ? "#ff2010" : "#20ff50"), emissiveIntensity: 0.8 }));
		add(new THREE.SphereGeometry(0.055, 10, 8), tipLight, SPAN * s, 0.0, -0.52, hinge).castShadow = false;
		add(new THREE.SphereGeometry(0.04, 8, 6), "chrome", SPAN * s, 0.0, -0.75, hinge);
		return { pivot, hinge, side: s, sweep: { x: (Math.PI / 2) * s, v: 0 }, roll: { x: Math.PI / 2, v: 0 } };
	});

	// ---- The thruster slung under the back, below the step, its cowling painted in the car's colours ----
	const thruster = new THREE.Group();
	thruster.position.set(0, 0.29, REAR + 0.05);
	thruster.scale.setScalar(0.8);
	body.add(thruster);
	const cowl = add(cyl(0.22, 0.25, 0.62, 18), "blue", 0, 0, 0, thruster);
	cowl.rotation.x = Math.PI / 2;
	const band = add(cyl(0.255, 0.255, 0.1, 18), "yellow", 0, 0, 0.12, thruster);
	band.rotation.x = Math.PI / 2;
	const nozzle = add(cyl(0.2, 0.15, 0.2, 18), candy, 0, 0, -0.38, thruster);
	nozzle.rotation.x = Math.PI / 2;
	box(0.12, 0.12, 0.4, "dark", 0, 0.16, 0.12, thruster);
	const coreMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd27a" }));
	const core = add(new THREE.CircleGeometry(0.14, 18), coreMat, 0, 0, -0.49, thruster);
	core.rotation.y = Math.PI;
	core.castShadow = false;
	const flameMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffb347", transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
	const flame = new THREE.Mesh(new THREE.ConeGeometry(0.15, 1.4, 14).rotateX(-Math.PI / 2).translate(0, 0, -0.7), flameMat);
	flame.position.set(0, 0, -0.48);
	thruster.add(flame);
	const innerMat = noOutline(new THREE.MeshBasicMaterial({ color: "#fff3c4", transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
	const inner = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.7, 10).rotateX(-Math.PI / 2).translate(0, 0, -0.35), innerMat);
	inner.position.set(0, 0, -0.48);
	thruster.add(inner);

	// ---- Wheels: on the chassis, under the springs; they turn flat to hover ----
	const glowMat = noOutline(new THREE.MeshBasicMaterial({ color: "#ffd36a", transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
	const wheels = [];
	for (const z of WHEELS_Z) {
		for (const s of [-1, 1]) {
			const pivot = new THREE.Group();
			pivot.position.set(0.8 * s, WHEEL_R, z);
			group.add(pivot);
			add(cyl(WHEEL_R, WHEEL_R, 0.24, 20).rotateZ(Math.PI / 2), "tyre", 0, 0, 0, pivot);
			add(cyl(0.2, 0.2, 0.25, 16).rotateZ(Math.PI / 2), "white", 0, 0, 0, pivot);
			add(cyl(0.07, 0.07, 0.27, 10).rotateZ(Math.PI / 2), "chrome", 0, 0, 0, pivot);
			const glow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 20).rotateX(-Math.PI / 2), glowMat);
			glow.position.set(0.8 * s, 0.1, z);
			group.add(glow);
			wheels.push({ pivot, side: s });
		}
	}

	// ---- The apprenti on the back step, one hand on the post, the other waving, his scarf in the wind ----
	const apprenti = new THREE.Group();
	apprenti.position.set(-0.12, 0.58, REAR - 0.2);
	apprenti.rotation.y = Math.PI - 0.5;
	// A grown man: a head taller than Alkebu once the car is scaled
	apprenti.scale.setScalar(1.2);
	body.add(apprenti);
	const lean = new THREE.Group();
	lean.rotation.z = 0.18;
	apprenti.add(lean);
	for (const s of [-1, 1]) add(cyl(0.065, 0.055, 0.62, 8), "trousers", 0.09 * s, 0.31, 0, lean);
	add(cyl(0.16, 0.19, 0.52, 10), "shirt", 0, 0.88, 0, lean);
	add(new THREE.SphereGeometry(0.15, 14, 10), "skin", 0, 1.3, 0.02, lean);
	add(cyl(0.155, 0.155, 0.08, 14), "cap", 0, 1.42, 0.02, lean);
	box(0.18, 0.025, 0.16, "cap", 0, 1.39, 0.16, lean);
	for (const s of [-1, 1]) {
		const e = add(new THREE.SphereGeometry(0.02, 6, 5), "dark", 0.05 * s, 1.32, 0.15, lean);
		e.castShadow = false;
	}
	const scarfMat = noOutline(toon(C.scarf, { side: THREE.DoubleSide }));
	add(new THREE.TorusGeometry(0.12, 0.04, 6, 14).rotateX(Math.PI / 2), scarfMat, 0, 1.13, 0, lean);
	const scarf = add(new THREE.PlaneGeometry(0.5, 0.12).translate(-0.25, 0, 0), scarfMat, -0.08, 1.1, -0.1, lean);
	scarf.castShadow = false;
	// The holding arm up to the post, the waving one out to the side
	const hold = new THREE.Group();
	hold.position.set(-0.18, 1.08, 0);
	lean.add(hold);
	add(cyl(0.045, 0.04, 0.55, 6).translate(0, 0.27, 0), "skin", 0, 0, 0, hold);
	hold.rotation.z = 0.25;
	const wave = new THREE.Group();
	wave.position.set(0.18, 1.08, 0);
	lean.add(wave);
	add(cyl(0.045, 0.04, 0.52, 6).translate(0, 0.26, 0), "skin", 0, 0, 0, wave);
	add(new THREE.SphereGeometry(0.05, 8, 6), "skin", 0, 0.55, 0, wave);

	// ---- Smoke at the start: the old engine coughs before the thruster lights ----
	const fx = new THREE.Group();
	const smokeMat = noOutline(new THREE.MeshBasicMaterial({ color: "#b9b1a6", transparent: true, opacity: 0, depthWrite: false }));
	const puffs = Array.from({ length: 9 }, () => {
		const m = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), smokeMat.clone());
		m.visible = false;
		fx.add(m);
		return { m, age: 9, vel: new THREE.Vector3() };
	});

	// Where Alkebu sits, at the wheel, in car space: her hips on the front bench (its top at 1.05)
	const seat = new THREE.Vector3(0.45, 1.05 - 0.33 / CAR_SCALE, FRONT - 0.95);
	// Where she stands to climb in, on the ground outside the open door
	const doorstep = new THREE.Vector3(0.9 + 0.75, 0, (DOOR_Z[0] + DOOR_Z[1]) / 2);

	// ---- Motion ----
	let time = 0;
	let shake = 0;
	let started = false;
	const prev = new THREE.Vector3();
	const vel = new THREE.Vector3();
	const prevVel = new THREE.Vector3();
	const acc = new THREE.Vector3();
	const inv = new THREE.Quaternion();
	const world = new THREE.Vector3();
	const springs = { pitch: { x: 0, v: 0 }, roll: { x: 0, v: 0 }, heave: { x: 0, v: 0 } };
	const spring = (sp, target, k, c, dt) => {
		sp.v += (k * (target - sp.x) - c * sp.v) * dt;
		sp.x += sp.v * dt;
	};
	const clamp = THREE.MathUtils.clamp;
	const smooth = (t) => {
		t = clamp(t, 0, 1);
		return t * t * (3 - 2 * t);
	};

	// The engine turns over: a hard shake, a cough of smoke from under the back
	function ignite() {
		shake = 1;
		if (!group.parent) return;
		group.updateMatrixWorld(true);
		const at = thruster.getWorldPosition(new THREE.Vector3());
		const back = new THREE.Vector3(0, 0, -1).applyQuaternion(group.quaternion);
		puffs.forEach((p, i) => {
			p.age = -i * 0.06;
			p.m.position.copy(at).addScaledVector(back, 0.5);
			p.vel.copy(back).multiplyScalar(1.2 + Math.random()).add(new THREE.Vector3((Math.random() - 0.5) * 0.8, 0.6 + Math.random() * 0.5, (Math.random() - 0.5) * 0.8));
		});
	}

	// fly: wheels down (0) to turned flat and glowing (1). thrust: the flame, 0 to 1.
	// wingsOut: folded (0) to spread (1). rumble: the engine running on the ground. blink: indicators on.
	function update(dt, fly, thrust, wingsOut = fly, rumble = 0, blink = false) {
		time += dt;
		dt = Math.min(dt, 0.05);
		if (group.parent && !fx.parent) group.parent.add(fx);

		// How the car is pushed about, in its own frame: the body leans against it on its springs
		group.updateMatrixWorld(true);
		group.getWorldPosition(world);
		if (started && dt > 0) {
			vel.copy(world).sub(prev).divideScalar(dt);
			// A jump (a new trip) is not a push
			if (vel.lengthSq() > 120 * 120) vel.copy(prevVel);
			acc.copy(vel).sub(prevVel).divideScalar(dt);
		} else acc.set(0, 0, 0);
		started = true;
		prev.copy(world);
		prevVel.copy(vel);
		inv.copy(group.quaternion).invert();
		acc.applyQuaternion(inv);
		acc.clampScalar(-40, 40);
		spring(springs.pitch, clamp(-acc.z * 0.006, -0.12, 0.12), 80, 8, dt);
		spring(springs.heave, clamp(-acc.y * 0.004, -0.09, 0.06), 90, 9, dt);
		spring(springs.roll, clamp(acc.x * 0.005, -0.1, 0.1), 70, 7, dt);

		// The engine's rattle: steady while it idles, hard when it starts
		shake *= Math.exp(-dt * 2.6);
		const vib = 0.008 * rumble + 0.04 * shake;
		const n1 = Math.sin(time * 53) + Math.sin(time * 71.3) * 0.6;
		const n2 = Math.sin(time * 47.1 + 1.3) + Math.sin(time * 89.7) * 0.5;
		const bob = fly * Math.sin(time * 2.2) * 0.07;
		body.position.set(n2 * vib * 0.35, springs.heave.x + bob + n1 * vib, 0);
		body.rotation.set(springs.pitch.x + n2 * vib * 0.25 + fly * Math.sin(time * 1.7) * 0.015, 0, springs.roll.x + n1 * vib * 0.4);

		// The door swings open outward and bangs shut with a little bounce
		spring(doorSpring, doorOpen ? 1.25 : 0, 70, doorOpen ? 12 : 6, dt);
		door.rotation.y = -Math.max(-0.05, doorSpring.x);

		// Wings: they swing out first, still upright, then lay down level; springs give them a little overshoot
		for (const w of wings) {
			const sweepT = (1 - smooth(wingsOut / 0.6)) * (Math.PI / 2) * w.side;
			const rollT = (1 - smooth((wingsOut - 0.4) / 0.6)) * (Math.PI / 2);
			spring(w.sweep, sweepT, 60, 7, dt);
			spring(w.roll, rollT, 60, 7, dt);
			w.pivot.rotation.y = w.sweep.x;
			// Spread wings flex a touch in the air
			w.hinge.rotation.x = w.roll.x + fly * Math.sin(time * 3.1 + w.side) * 0.015;
		}

		for (const w of wheels) w.pivot.rotation.z = (Math.PI / 2) * fly * w.side;
		glowMat.opacity = 0.7 * fly;

		// The flame sputters as it lights, then roars
		const sputter = shake > 0.3 ? (Math.sin(time * 40) > 0.2 ? 1 : 0.3) : 1;
		const flick = (0.85 + Math.sin(time * 60) * 0.1 + Math.sin(time * 37) * 0.05) * sputter;
		flame.scale.set(1, 1, Math.max(0.01, thrust * flick * 1.5));
		inner.scale.set(1, 1, Math.max(0.01, thrust * flick * 1.3));
		flame.visible = inner.visible = thrust > 0.02;
		coreMat.color.setRGB(1, 0.6 + 0.35 * thrust, 0.3 + 0.4 * thrust);

		// Flag, ribbons and scarf beat faster the faster it goes
		const speed = vel.length();
		const wind = Math.min(1, speed / 25);
		flag.rotation.y = Math.PI / 2 + Math.sin(time * (6 + wind * 14)) * (0.15 + wind * 0.35);
		for (const r of ribbons) r.rotation.x = -wind * 1.1 + Math.sin(time * (5 + wind * 12) + r.position.x) * (0.1 + wind * 0.2);
		scarf.rotation.y = Math.sin(time * (6 + wind * 10)) * (0.3 + wind * 0.3) - wind * 0.4;
		wave.rotation.z = -2.3 + Math.sin(time * 7) * 0.35;
		wave.rotation.x = Math.sin(time * 3.5) * 0.15;

		blinkMat.emissiveIntensity = blink && Math.sin(time * 9) > 0 ? 1.6 : 0;

		for (const p of puffs) {
			p.age += dt;
			p.m.visible = p.age > 0 && p.age < 1.6;
			if (!p.m.visible) continue;
			p.m.position.addScaledVector(p.vel, dt);
			p.vel.multiplyScalar(Math.exp(-dt * 1.5));
			const k = p.age / 1.6;
			p.m.scale.setScalar(0.4 + k * 1.8);
			p.m.material.opacity = 0.4 * (1 - k) * (1 - k);
		}
	}

	return {
		group, body, update, ignite, seat, doorstep, apprenti,
		setDoor(open) {
			doorOpen = open;
		},
	};
}
