// The Saint-Louis song: the sabar part the player hits, and the band that only plays while she does.
// A placeholder groove in D minor, to be checked with a real sabar player before calling it a bàkk.
import { shaker, lambe, bass, kora, voice, tama } from "./audio.js";

export const BPM = 108;
export const EIGHTH = 60 / BPM / 2;
export const BAR = EIGHTH * 8;
// A short breath before the count-in
export const START = 0.3;
const at = (bar, pos) => START + (bar * 8 + pos) * EIGHTH;

// One string per bar, one character per eighth: "." rest, "0" to "3" the lane to hit.
// Bar 0 is the count-in, so the chart starts at bar 1.
// About 30 seconds in all, and never two strokes closer than a beat apart: a first try can get through.
const CHART = [
	// The low open hand alone, then the high one answers, on the beat
	"0...0...", "0...1...", "0...1...", "0.1.0.1.",
	// The stick comes in
	"0.1.0.1.", "0.1.2...", "0.1.0.1.", "2...2...",
	// Slaps on the accents, then the call to end
	"3...0.1.", "3...0.1.", "3.0.3.0.", "3...3...",
	"3.......",
];

export function buildChart(chart = CHART) {
	const notes = [];
	chart.forEach((bar, i) => {
		[...bar].forEach((c, pos) => {
			if (c !== ".") notes.push({ t: at(i + 1, pos), lane: Number(c) });
		});
	});
	return notes;
}

// Notes of the band, in hertz
const N = { A1: 55, C2: 65.41, D2: 73.42, A2: 110, C3: 130.81, D3: 146.83, E3: 164.81, G3: 196, A3: 220, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C5: 523.25, D5: 587.33 };
// One chord per bar, looping: root for the bass, four tones for the kora
const CHORDS = [
	{ root: N.D2, tones: [N.D3, N.A3, N.D4, N.F4] },
	{ root: N.D2, tones: [N.D3, N.A3, N.D4, N.F4] },
	{ root: N.C2, tones: [N.C3, N.G3, N.C4, N.E4] },
	{ root: N.A1, tones: [N.A2, N.E3, N.A3, N.C4] },
];
const ARP = [0, 1, 2, 1, 3, 1, 2, 1];
// The singer's two answers, each two bars long: [eighth, note, length in eighths]
const PHRASES = [
	[[0, N.A4, 2], [2, N.A4, 1], [3, N.C5, 1], [4, N.A4, 2], [6, N.G4, 2], [8, N.F4, 2], [10, N.G4, 1], [11, N.A4, 1], [12, N.D4, 4]],
	[[0, N.D5, 2], [2, N.C5, 1], [3, N.A4, 1], [4, N.C5, 2], [6, N.A4, 2], [8, N.G4, 1], [9, N.A4, 1], [10, N.G4, 1], [11, N.F4, 1], [12, N.D4, 4]],
];
const SINGS = { 1: 0, 3: 1, 5: 0, 7: 1, 9: 0, 11: 1 };
export const LAST_BAR = 13;

// Every sound of the band, sorted by time: { t, play(engine, when) }
// key: a frequency ratio, so another kingdom's song sits in its own key (1 = D minor)
export function buildBacking(key = 1) {
	const ev = [];
	const add = (t, play) => ev.push({ t, play });

	// Count-in: four shaker clicks
	for (let b = 0; b < 4; b++) add(at(0, b * 2), (e, w) => shaker(e, w, true));

	for (let bar = 1; bar < LAST_BAR; bar++) {
		const chord = CHORDS[(bar - 1) % 4];
		for (let p = 0; p < 8; p++) add(at(bar, p), (e, w) => shaker(e, w, p % 2 === 0));
		if (bar >= 9) for (let p = 0; p < 8; p++) add(at(bar, p + 0.5), (e, w) => shaker(e, w, false));
		for (const p of [0, 3, 4]) add(at(bar, p), (e, w) => lambe(e, w, p === 0 ? 1 : 0.7));
		add(at(bar, 0), (e, w) => bass(e, chord.root * key, w, 0.9));
		add(at(bar, 4), (e, w) => bass(e, chord.root * key, w, 0.5));
		add(at(bar, 7), (e, w) => bass(e, chord.root * 2 * key, w, 0.25));
		if (bar >= 5) ARP.forEach((k, p) => add(at(bar, p), (e, w) => kora(e, chord.tones[k] * key, w, p % 2 ? 0.7 : 1)));
		if (bar >= 9 && bar % 2 === 0) {
			add(at(bar, 6), (e, w) => tama(e, 300, w, 0.7));
			add(at(bar, 7), (e, w) => tama(e, 380, w, 0.8));
		}
		if (bar in SINGS) {
			for (const [p, f, len] of PHRASES[SINGS[bar]]) add(at(bar, p), (e, w) => voice(e, f * key, w, len * EIGHTH * 0.92));
		}
	}

	// The last bar: everyone lands on D together
	const end = at(LAST_BAR, 0);
	add(end, (e, w) => {
		lambe(e, w, 1.1);
		bass(e, N.D2 * key, w, 2.2);
		CHORDS[0].tones.forEach((f, i) => kora(e, f * key, w + i * 0.035, 1));
		voice(e, N.D4 * key, w, 1.6);
	});

	return ev.sort((a, b) => a.t - b.t);
}
