// The game's background music and ambience, all synthesized like the rest of the sound.
// A small step sequencer plays a loop for each challenge that has no music of its own; the Dakar run gets an
// adaptive score that follows the boat (layers come in at the rocks, peak on the surf bar, resolve on the beach).
// Between challenges the relic is mostly quiet: birds, a gust of wind now and then, and the sea in Dakar only.
import { getEngine, sabar, lambe, bass, kora, shaker, tama, sea, wind, chirp, gull, splash, whoosh } from "./audio.js";

// Notes in hertz
const N = {
	A1: 55, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98, A2: 110, Bb2: 116.54, C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61,
	G3: 196, A3: 220, Bb3: 233.08, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88,
	C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880,
};

// ---------- Sequencer ----------

// Sixteen steps a bar. `play(band, bar, step, when, sixteenth)` schedules the sounds of one step;
// the band goes through its own volume and a low-pass filter, so the whole loop can be muffled or faded.
function sequencer(engine, { bpm, volume, play }) {
	const { ctx } = engine;
	const gain = ctx.createGain();
	gain.gain.value = 0;
	const filter = ctx.createBiquadFilter();
	filter.type = "lowpass";
	filter.frequency.value = 18000;
	gain.connect(filter).connect(engine.bus);
	const band = { ...engine, bus: gain };
	const sixteenth = 60 / bpm / 4;
	// Above 1 the loop plays faster (a clock running out), its notes shorter with it
	let rate = 1;
	let timer = 0;
	let next = 0;
	let step = 0;
	let bar = 0;

	function tick() {
		// Schedule a little ahead of the clock, so a late timer never leaves a gap
		while (next < ctx.currentTime + 0.18) {
			play(band, bar, step, next, sixteenth / rate);
			if (++step === 16) {
				step = 0;
				bar++;
			}
			next += sixteenth / rate;
		}
	}

	return {
		band,
		sixteenth,
		get bar() {
			return bar;
		},
		// The time of the next downbeat, to land an ending on it
		nextBar() {
			return next + ((16 - step) * sixteenth) / rate;
		},
		setRate(r) {
			rate = Math.max(0.25, r);
		},
		get rate() {
			return rate;
		},
		start(fade = 0.4) {
			clearInterval(timer);
			step = bar = 0;
			rate = 1;
			next = ctx.currentTime + 0.06;
			filter.frequency.cancelScheduledValues(ctx.currentTime);
			filter.frequency.setValueAtTime(18000, ctx.currentTime);
			gain.gain.cancelScheduledValues(ctx.currentTime);
			gain.gain.setTargetAtTime(volume, ctx.currentTime, fade / 3);
			timer = setInterval(tick, 25);
			tick();
		},
		stop(fade = 0.8) {
			clearInterval(timer);
			timer = 0;
			gain.gain.cancelScheduledValues(ctx.currentTime);
			gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
		},
		// Muffled for a moment, as if heard from under the water
		muffle(depth = 420, back = 0.9) {
			const t = ctx.currentTime;
			const f = filter.frequency;
			f.cancelScheduledValues(t);
			f.setValueAtTime(f.value, t);
			f.exponentialRampToValueAtTime(depth, t + 0.05);
			f.exponentialRampToValueAtTime(18000, t + back);
		},
		get running() {
			return !!timer;
		},
	};
}

// ---------- Dakar: "La barre de Yoff" ----------

// A bright coastal groove in C, 116 beats a minute, I I IV V like a highlife guitar loop.
// The kora pattern and the fish notes share C major pentatonic, so every catch lands in tune.
const DAKAR_CHORDS = [
	{ root: N.C2, fifth: N.G2, tones: [N.C4, N.E4, N.G4, N.C5] },
	{ root: N.C2, fifth: N.G2, tones: [N.C4, N.E4, N.G4, N.C5] },
	{ root: N.F2, fifth: N.C3, tones: [N.A3, N.C4, N.F4, N.A4] },
	{ root: N.G2, fifth: N.D3, tones: [N.B3, N.D4, N.G4, N.B4] },
];
const DAKAR_ARP = [0, 2, 1, 3, 2, 1, 3, 2];
// The kora's answer over the rocks, two bars long: [step in the two bars, note]
const DAKAR_TUNE = [[0, N.G5], [3, N.E5], [6, N.G5], [8, N.A5], [12, N.G5], [16, N.E5], [19, N.D5], [22, N.C5], [24, N.D5], [28, N.E5]];
// Levels: 0 out at sea, 1 the rocks, 2 the bar, 3 the beach
export function createDakarScore() {
	let engine = null;
	let seq = null;
	let surf = null;
	let level = 0;
	let gullAt = 0;

	function play(b, bar, step, w, s) {
		const chord = DAKAR_CHORDS[bar % 4];
		const even = step % 2 === 0;
		// Gulls over the beach, now and then
		if (step === 0 && bar >= gullAt) {
			gull(engine, w + Math.random() * 1.5, 0.8);
			gullAt = bar + 2 + Math.floor(Math.random() * 3);
		}
		if (level === 0) {
			// Waiting out at sea: the shaker counts in, the big drum breathes
			if (even) shaker(b, w, step % 8 === 4);
			if (step === 0) lambe(b, w, 0.6);
			return;
		}
		if (level === 3) {
			// The beach: the drums step back, the kora sings the tune down to rest
			if (step === 0) lambe(b, w, 0.8);
			if (step === 0) bass(b, chord.root, w, 1.2);
			if (even) kora(b, chord.tones[DAKAR_ARP[step / 2]], w, 0.6);
			return;
		}
		// The groove: offbeat shaker accents give the lilt, sixteenths on the bar
		if (even || level >= 2) shaker(b, w, step % 4 === 2);
		if (step === 0 || step === 6 || step === 8) lambe(b, w, step === 0 ? 1 : 0.75);
		// Sabar: open hands around the backbeat slaps
		if (step === 3 || step === 7 || step === 11) sabar(b, "main", w, 0.45, 1.1);
		if (step === 4 || step === 12) sabar(b, "claque", w, 0.5);
		// A bouncing bass
		if (step === 0) bass(b, chord.root, w, 0.4);
		if (step === 3) bass(b, chord.root, w, 0.2);
		if (step === 6) bass(b, chord.fifth, w, 0.3);
		if (step === 10) bass(b, chord.root, w, 0.25);
		if (step === 14) bass(b, chord.fifth, w, 0.2);
		// The kora arpeggio
		if (even) kora(b, chord.tones[DAKAR_ARP[step / 2]], w, step % 4 ? 0.45 : 0.65);
		if (level === 1 && bar >= 2) {
			const at = (bar % 2) * 16 + step;
			for (const [k, f] of DAKAR_TUNE) if (k === at) kora(b, f, w, 0.85);
		}
		if (level >= 2) {
			// The bar: the octave bass pumps, the stick cracks, the talking drum climbs into each new bar
			if (step === 8) bass(b, chord.root * 2, w, 0.2);
			if (step === 14 || step === 15) sabar(b, "baguette", w, 0.5);
			if (bar % 2 === 1 && step >= 12) tama(b, [300, 340, 400, 460][step - 12], w, 0.6);
		}
	}

	return {
		start() {
			engine = getEngine();
			if (!seq) seq = sequencer(engine, { bpm: 116, volume: 0.62, play });
			if (!surf) surf = sea(engine);
			level = 0;
			gullAt = 1;
			surf.set(1);
			seq.start(0.3);
		},
		setLevel(l) {
			if (!seq || level === l) return;
			level = l;
			// The surf grows louder over the bar, then calms on the beach
			surf.set(l === 2 ? 1.5 : l === 3 ? 0.8 : 1);
		},
		jump() {
			if (engine) whoosh(engine, engine.ctx.currentTime, { length: 0.38, from: 600, to: 2600, peak: 0.16 });
		},
		land() {
			if (engine) splash(engine, engine.ctx.currentTime, 0.55);
		},
		hit(big = false) {
			if (!engine) return;
			splash(engine, engine.ctx.currentTime, big ? 1.4 : 0.9);
			seq.muffle(big ? 300 : 500, 1);
		},
		// A wave rising ahead: a slow roar that swells toward the crest
		wave() {
			if (engine) whoosh(engine, engine.ctx.currentTime, { length: 1.1, from: 260, to: 900, peak: 0.2 });
		},
		// On the sand: everyone lands on C together on the next downbeat, then the sea alone
		win() {
			if (!seq?.running) return;
			const w = seq.nextBar();
			seq.stop(0.05);
			const e = { ...engine, bus: seq.band.bus };
			const g = seq.band.bus.gain;
			g.cancelScheduledValues(engine.ctx.currentTime);
			g.setValueAtTime(0.62, w - 0.01);
			g.setTargetAtTime(0, w + 2.4, 0.5);
			lambe(e, w, 1.1);
			bass(e, N.C2, w, 2.4);
			sabar(e, "claque", w, 0.8);
			DAKAR_CHORDS[0].tones.forEach((f, i) => kora(e, f, w + i * 0.04, 1));
			kora(e, N.C5 * 2, w + 0.2, 0.8);
			surf.set(0.6, 2);
		},
		// Not enough fish: the band runs out of steam
		fail() {
			if (!seq?.running) return;
			const t = engine.ctx.currentTime;
			seq.stop(1.4);
			[N.G4, N.E4, N.D4, N.C4].forEach((f, i) => kora({ ...engine }, f, t + i * 0.16, 0.6));
		},
		stop() {
			seq?.stop(0.6);
			surf?.set(0, 1.2);
		},
	};
}

// ---------- Calm loops for the puzzles ----------

// Louga, "Le chemin de Malaw": D minor, slow and watchful, the big drum like distant hooves
function louga(b, bar, step, w) {
	const minor = bar % 4 < 2;
	const tones = minor ? [N.D3, N.A3, N.D4, N.F4] : [N.C3, N.G3, N.C4, N.E4];
	if (step % 4 === 0) shaker(b, w, step === 0);
	if (step === 0 || step === 10) lambe(b, w, step ? 0.45 : 0.6);
	if (step === 0) bass(b, minor ? N.D2 : N.C2, w, 1.6);
	if (step % 4 === 2) kora(b, tones[[0, 2, 1, 3][(step - 2) / 4]], w, 0.5);
	if (bar % 4 === 3 && step >= 13) tama(b, [260, 300, 340][step - 13], w, 0.45);
}

// Diourbel, the poet's riddles: A minor pentatonic, a slow kora and long bass notes to think over
const POET_TONES = [[N.A3, N.C4, N.E4, N.A4], [N.G3, N.C4, N.D4, N.G4], [N.F3, N.A3, N.C4, N.E4], [N.G3, N.B3, N.D4, N.G4]];
function diourbel(b, bar, step, w) {
	const tones = POET_TONES[bar % 4];
	if (step === 0) bass(b, [N.A2, N.G2, N.F2, N.G2][bar % 4], w, 2.4);
	if (step % 4 === 0) kora(b, tones[[0, 2, 1, 3][step / 4]], w, step ? 0.4 : 0.55);
	if (step === 4 || step === 12) shaker(b, w, false);
	if (bar % 2 === 1 && step === 14) kora(b, tones[3] * 2, w, 0.3);
}

// Thiès, the tapestry: C major, the steady clack of the loom's shuttle under a weaving kora line
const THIES_CHORDS = [[N.C2, [N.C4, N.E4, N.G4, N.C5]], [N.F2, [N.A3, N.C4, N.F4, N.A4]], [N.A1 * 2, [N.A3, N.C4, N.E4, N.A4]], [N.G2, [N.B3, N.D4, N.G4, N.B4]]];
function thies(b, bar, step, w) {
	const [root, tones] = THIES_CHORDS[bar % 4];
	if (step === 0 || step === 6 || step === 8 || step === 14) sabar(b, "baguette", w, step % 8 ? 0.22 : 0.3, 0.8);
	if (step % 2 === 0) shaker(b, w, step % 4 === 0);
	if (step === 0) bass(b, root, w, 0.9);
	if (step === 8) bass(b, root, w, 0.6);
	if (step % 2 === 0) kora(b, tones[[0, 1, 2, 3, 2, 1, 2, 3][step / 2]], w, 0.4);
}

const LOOPS = {
	strategy: { bpm: 84, volume: 0.5, play: louga },
	puzzle: { bpm: 72, volume: 0.56, play: diourbel },
	weave: { bpm: 96, volume: 0.48, play: thies },
};

// ---------- The director ----------

// Told every mode change: plays the loop of the running puzzle, and the ambience between challenges
export function createSoundtrack() {
	let engine = null;
	const loops = {};
	let current = null;
	let air = null;
	let shore = null;
	let birds = 0;
	let outside = false;
	let nearSea = false;

	function wake() {
		if (engine) return;
		engine = getEngine();
		air = wind(engine);
		shore = sea(engine);
		// A bird now and then while she walks, and a gust of wind once in a while: a steady bed of noise
		// tires the ear, short gusts with quiet between them do not
		birds = setInterval(() => {
			const t = engine.ctx.currentTime;
			if (outside && Math.random() < 0.55) chirp(engine, t + Math.random(), 0.9);
			if (gustEnd && t > gustEnd) {
				air.set(0, 4);
				gustEnd = 0;
				nextGust = t + 15 + Math.random() * 20;
			} else if (outside && !gustEnd && t > nextGust) {
				air.set(0.7 + Math.random() * 0.3, 3);
				gustEnd = t + 4 + Math.random() * 3;
			}
		}, 1300);
	}
	let gustEnd = 0;
	let nextGust = 6;

	function ambience() {
		if (!outside && gustEnd) {
			air.set(0, 1);
			gustEnd = 0;
		}
		// The sea only while walking on the Lebu peninsula, and low: the Dakar run brings its own surf
		shore.set(outside && nearSea && current === null ? 0.3 : 0, 2);
	}

	return {
		mode(next) {
			if (next === "title" || next === "intro") return;
			wake();
			const loop = LOOPS[next];
			if (current && current !== next) loops[current].stop(1.2);
			if (loop && current !== next) {
				loops[next] ||= sequencer(engine, loop);
				loops[next].start(1.5);
			}
			current = loop ? next : null;
			// Birds and gusts while exploring or talking; the map is a still view, the challenges and the flight have their own sound
			outside = next === "play" || next === "dialog";
			ambience();
		},
		// A challenge's loop played faster or back to its pace: 1 is its own tempo
		tempo(mode, rate) {
			loops[mode]?.setRate(rate);
		},
		// For checks from the console: the pace a loop plays at now
		rateOf: (mode) => loops[mode]?.rate ?? null,
		// The sea is heard on the Lebu peninsula only
		region(id) {
			const coast = id === "dakar";
			if (coast === nearSea || !engine) return;
			nearSea = coast;
			ambience();
		},
		stopAll() {
			clearInterval(birds);
		},
	};
}
