// Sound engine, taken from the SUWER prototype: every instrument is synthesized live with Web Audio, no audio files.
// Voices take an engine argument so they can also render into an OfflineAudioContext.

let live = null;
// ?muet in the address: the game makes no sound at all (for test windows); everything else runs as usual
export const SILENT = typeof location !== "undefined" && new URLSearchParams(location.search).has("muet");

// Created on the first touch: browsers refuse to start audio before a user gesture
export function getEngine() {
	if (!live) {
		// iOS: lets the sound play even when the silent switch is on, where supported
		if (navigator.audioSession) navigator.audioSession.type = "playback";
		live = createEngine(new AudioContext({ latencyHint: "interactive" }));
	}
	if (live.ctx.state === "suspended") live.ctx.resume();
	return live;
}

// Seconds between scheduling a sound and hearing it
export const latency = (e) => (e.ctx.outputLatency || 0) + (e.ctx.baseLatency || 0);

export function createEngine(ctx) {
	// The compressor keeps fast multi-finger hits from clipping
	const comp = ctx.createDynamicsCompressor();
	comp.threshold.value = -14;
	comp.knee.value = 8;
	comp.ratio.value = 4;
	comp.attack.value = 0.002;
	comp.release.value = 0.2;
	if (SILENT) {
		const off = ctx.createGain();
		off.gain.value = 0;
		comp.connect(off).connect(ctx.destination);
	} else comp.connect(ctx.destination);

	// A small open-air courtyard so the instruments do not sound dry
	const reverb = ctx.createConvolver();
	reverb.buffer = impulse(ctx, 1.6, 3.2);
	const wet = ctx.createGain();
	wet.gain.value = 0.22;
	reverb.connect(wet).connect(comp);

	const bus = ctx.createGain();
	bus.gain.value = 0.85;
	bus.connect(comp);
	bus.connect(reverb);

	return { ctx, bus, noise: noiseBuffer(ctx), bodies: {}, buffers: {}, ringing: {} };
}

function impulse(ctx, seconds, decay) {
	const length = Math.floor(ctx.sampleRate * seconds);
	const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
	for (let c = 0; c < 2; c++) {
		const data = buffer.getChannelData(c);
		for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
	}
	return buffer;
}

function noiseBuffer(ctx) {
	const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
	return buffer;
}

function envelope(ctx, when, peak, attack, decay) {
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(0.0001, when);
	gain.gain.exponentialRampToValueAtTime(peak, when + attack);
	gain.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
	return gain;
}

// A pitched membrane tone that drops in pitch right after the hit
function tone(e, when, { from, to, glide, peak, decay, attack = 0.002, type = "sine" }) {
	const osc = e.ctx.createOscillator();
	osc.type = type;
	osc.frequency.setValueAtTime(from, when);
	osc.frequency.exponentialRampToValueAtTime(to, when + glide);
	osc.connect(envelope(e.ctx, when, peak, attack, decay)).connect(e.bus);
	osc.start(when);
	osc.stop(when + attack + decay + 0.05);
}

// A filtered noise burst: the slap of a hand, the crack of a stick, a nail on a string
function noise(e, when, { type, freq, q = 0.7, peak, decay }) {
	const src = e.ctx.createBufferSource();
	src.buffer = e.noise;
	const filter = e.ctx.createBiquadFilter();
	filter.type = type;
	filter.frequency.value = freq;
	filter.Q.value = q;
	src.connect(filter).connect(envelope(e.ctx, when, peak, 0.001, decay)).connect(e.bus);
	src.start(when, Math.random() * 0.5);
	src.stop(when + decay + 0.05);
}

// ----------------------------------- Sabar -----------------------------------

const SABAR = {
	// Open hand: a round tone that sings, then settles
	main(e, t, v, h) {
		tone(e, t, { from: 310 * h, to: 196 * h, glide: 0.07, peak: 0.85 * v, decay: 0.42 });
		tone(e, t, { from: 520 * h, to: 350 * h, glide: 0.05, peak: 0.22 * v, decay: 0.16, type: "triangle" });
		noise(e, t, { type: "lowpass", freq: 1400, peak: 0.3 * v, decay: 0.035 });
	},
	// Thin stick: the dry, bright crack that cuts through the circle
	// Flat hand slapped near the rim: short, sharp, almost no tone
	claque(e, t, v, h) {
		noise(e, t, { type: "bandpass", freq: 1700 * h, q: 0.9, peak: 1.0 * v, decay: 0.07 });
		noise(e, t, { type: "highpass", freq: 4500, peak: 0.35 * v, decay: 0.03 });
		tone(e, t, { from: 420 * h, to: 300 * h, glide: 0.03, peak: 0.35 * v, decay: 0.09, type: "triangle" });
	},
	baguette(e, t, v, h) {
		noise(e, t, { type: "bandpass", freq: 3800 * h, q: 1.1, peak: 0.9 * v, decay: 0.05 });
		noise(e, t, { type: "highpass", freq: 6000, peak: 0.25 * v, decay: 0.02 });
		tone(e, t, { from: 620 * h, to: 430 * h, glide: 0.03, peak: 0.45 * v, decay: 0.12 });
		tone(e, t, { from: 260 * h, to: 210 * h, glide: 0.04, peak: 0.25 * v, decay: 0.2 });
	},
};

export function sabar(e, stroke, when = e.ctx.currentTime, velocity = 1, pitch = 1) {
	// Tiny random variations so repeated hits never sound like a machine
	const h = pitch * (1 + (Math.random() - 0.5) * 0.05);
	SABAR[stroke](e, when, velocity * (0.92 + Math.random() * 0.08), h);
}

// ------------------------------------ Tama ------------------------------------

export const TAMA_LOW = 150;
export const TAMA_HIGH = 440;
export const tamaFreq = (tension) => TAMA_LOW * (TAMA_HIGH / TAMA_LOW) ** tension;

// Returns the ringing voice so its pitch can still be bent while the skin vibrates
export function tama(e, freq, when = e.ctx.currentTime, velocity = 1) {
	const { ctx } = e;
	const body = ctx.createOscillator();
	const over = ctx.createOscillator();
	body.frequency.setValueAtTime(freq * 1.12, when);
	body.frequency.exponentialRampToValueAtTime(freq, when + 0.05);
	// Drum skins have inharmonic overtones, 1.59 is the first one of a membrane
	over.frequency.setValueAtTime(freq * 1.59 * 1.12, when);
	over.frequency.exponentialRampToValueAtTime(freq * 1.59, when + 0.05);
	body.connect(envelope(ctx, when, 0.8 * velocity, 0.003, 1.1)).connect(e.bus);
	over.connect(envelope(ctx, when, 0.18 * velocity, 0.002, 0.35)).connect(e.bus);
	const end = when + 1.2;
	body.start(when);
	over.start(when);
	body.stop(end);
	over.stop(end);
	// The curved stick
	noise(e, when, { type: "bandpass", freq: 2600, q: 1, peak: 0.35 * velocity, decay: 0.025 });

	return {
		bend(f) {
			const t = ctx.currentTime;
			for (const [osc, ratio] of [
				[body, 1],
				[over, 1.59],
			]) {
				const p = osc.frequency;
				if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
				else p.cancelScheduledValues(t);
				p.setTargetAtTime(f * ratio, t, 0.03);
			}
		},
	};
}

// A sung note for the griot singer: a soft tone with a little vibrato
export function voice(e, freq, when = e.ctx.currentTime, duration = 0.32) {
	const { ctx } = e;
	const osc = ctx.createOscillator();
	osc.type = "triangle";
	osc.frequency.setValueAtTime(freq * 0.97, when);
	osc.frequency.exponentialRampToValueAtTime(freq, when + 0.06);
	const vibrato = ctx.createOscillator();
	vibrato.frequency.value = 5.5;
	const depth = ctx.createGain();
	depth.gain.value = freq * 0.012;
	vibrato.connect(depth).connect(osc.frequency);
	const filter = ctx.createBiquadFilter();
	filter.type = "lowpass";
	filter.frequency.value = 1800;
	const gain = ctx.createGain();
	gain.gain.setValueAtTime(0.0001, when);
	gain.gain.exponentialRampToValueAtTime(0.32, when + 0.05);
	gain.gain.setValueAtTime(0.32, when + duration - 0.06);
	gain.gain.exponentialRampToValueAtTime(0.0001, when + duration + 0.12);
	osc.connect(filter).connect(gain).connect(e.bus);
	const end = when + duration + 0.15;
	osc.start(when);
	vibrato.start(when);
	osc.stop(end);
	vibrato.stop(end);
}

// A light shaker tick to keep the pulse
export function shaker(e, when = e.ctx.currentTime, accent = false) {
	noise(e, when, { type: "highpass", freq: 5200, peak: accent ? 0.22 : 0.12, decay: 0.045 });
}

// ------------------------------ Band for the songs ------------------------------

// A copy of the engine whose sounds go through their own volume, so the band can be faded alone
export function subEngine(e, volume = 1) {
	const gain = e.ctx.createGain();
	gain.gain.value = volume;
	gain.connect(e.bus);
	return { ...e, bus: gain, gain };
}

// The big bass drum that holds the floor
export function lambe(e, when, velocity = 1) {
	tone(e, when, { from: 120, to: 48, glide: 0.09, peak: 0.95 * velocity, decay: 0.32 });
	noise(e, when, { type: "lowpass", freq: 600, peak: 0.25 * velocity, decay: 0.03 });
}

export function bass(e, freq, when, duration = 0.5) {
	tone(e, when, { from: freq * 1.02, to: freq, glide: 0.03, peak: 0.42, decay: duration, attack: 0.006 });
	tone(e, when, { from: freq * 2.02, to: freq * 2, glide: 0.03, peak: 0.1, decay: duration * 0.6, attack: 0.006, type: "triangle" });
}

// A harp-like pluck for the kora line
export function kora(e, freq, when, velocity = 1) {
	tone(e, when, { from: freq * 1.004, to: freq, glide: 0.02, peak: 0.24 * velocity, decay: 0.9, type: "triangle" });
	tone(e, when, { from: freq * 2.01, to: freq * 2, glide: 0.02, peak: 0.07 * velocity, decay: 0.45 });
	noise(e, when, { type: "bandpass", freq: 3200, q: 1.4, peak: 0.06 * velocity, decay: 0.012 });
}

// ------------------------------ The car rapide ------------------------------

// A low engine and the wind; set(level, rush) moves both, stop() fades them out
export function engineHum(e) {
	const { ctx } = e;
	const a = ctx.createOscillator();
	a.type = "sawtooth";
	a.frequency.value = 50;
	const b = ctx.createOscillator();
	b.type = "square";
	b.frequency.value = 76;
	const lp = ctx.createBiquadFilter();
	lp.type = "lowpass";
	lp.frequency.value = 400;
	const gain = ctx.createGain();
	gain.gain.value = 0;
	a.connect(lp);
	b.connect(lp);
	lp.connect(gain).connect(e.bus);
	const wind = ctx.createBufferSource();
	wind.buffer = e.noise;
	wind.loop = true;
	const bp = ctx.createBiquadFilter();
	bp.type = "bandpass";
	bp.Q.value = 0.6;
	bp.frequency.value = 600;
	const windGain = ctx.createGain();
	windGain.gain.value = 0;
	wind.connect(bp).connect(windGain).connect(e.bus);
	a.start();
	b.start();
	wind.start();
	return {
		set(level, rush) {
			const t = ctx.currentTime;
			gain.gain.setTargetAtTime(level * 0.1, t, 0.15);
			a.frequency.setTargetAtTime(48 + rush * 38, t, 0.25);
			b.frequency.setTargetAtTime(73 + rush * 57, t, 0.25);
			lp.frequency.setTargetAtTime(380 + rush * 900, t, 0.25);
			windGain.gain.setTargetAtTime(rush * 0.07, t, 0.3);
			bp.frequency.setTargetAtTime(500 + rush * 1000, t, 0.3);
		},
		stop() {
			const t = ctx.currentTime;
			gain.gain.setTargetAtTime(0, t, 0.2);
			windGain.gain.setTargetAtTime(0, t, 0.2);
			for (const s of [a, b, wind]) s.stop(t + 1.2);
		},
	};
}

// The two-tone horn every car rapide plays before leaving
export function horn(e, when = e.ctx.currentTime) {
	const { ctx } = e;
	for (const [f, at] of [[392, 0], [494, 0.2], [392, 0.4]]) {
		const t = when + at;
		const o = ctx.createOscillator();
		o.type = "square";
		o.frequency.value = f;
		const o2 = ctx.createOscillator();
		o2.type = "square";
		o2.frequency.value = f * 1.26;
		const lp = ctx.createBiquadFilter();
		lp.type = "lowpass";
		lp.frequency.value = 1600;
		const g = ctx.createGain();
		g.gain.setValueAtTime(0.0001, t);
		g.gain.exponentialRampToValueAtTime(0.12, t + 0.01);
		g.gain.setValueAtTime(0.12, t + 0.15);
		g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
		o.connect(lp);
		o2.connect(lp);
		lp.connect(g).connect(e.bus);
		for (const x of [o, o2]) {
			x.start(t);
			x.stop(t + 0.22);
		}
	}
}

// ------------------------------ The Louga board ------------------------------

// Two quick hoof knocks on the sand
export function hooves(e, when = e.ctx.currentTime) {
	for (const at of [0, 0.09]) {
		noise(e, when + at, { type: "bandpass", freq: 900, q: 2, peak: 0.4, decay: 0.04 });
		tone(e, when + at, { from: 240, to: 170, glide: 0.04, peak: 0.25, decay: 0.07 });
	}
}

export function whistle(e, when = e.ctx.currentTime) {
	for (const f of [880, 1110]) tone(e, when, { from: f * 0.98, to: f, glide: 0.05, peak: 0.07, decay: 0.45, attack: 0.03 });
	noise(e, when, { type: "highpass", freq: 3000, peak: 0.05, decay: 0.3 });
}

// A small rising phrase when it goes well, a drop when it does not
export function sting(e, good, when = e.ctx.currentTime) {
	if (good) [293.66, 349.23, 440, 587.33].forEach((f, i) => tone(e, when + i * 0.09, { from: f * 1.004, to: f, glide: 0.02, peak: 0.22, decay: 0.6, type: "triangle" }));
	else tone(e, when, { from: 240, to: 140, glide: 0.3, peak: 0.3, decay: 0.45, type: "triangle" });
}

// ------------------------------ Sea, wind and birds ------------------------------

// A looping noise through a filter, its volume breathing with a slow wave: the bed of surf and wind
function bed(e, { type, freq, q = 0.7, period, depth }) {
	const { ctx } = e;
	const src = ctx.createBufferSource();
	src.buffer = e.noise;
	src.loop = true;
	src.playbackRate.value = 0.5 + Math.random() * 0.1;
	const filter = ctx.createBiquadFilter();
	filter.type = type;
	filter.frequency.value = freq;
	filter.Q.value = q;
	const swell = ctx.createGain();
	swell.gain.value = 1 - depth;
	const lfo = ctx.createOscillator();
	lfo.frequency.value = 1 / period;
	const amount = ctx.createGain();
	amount.gain.value = depth;
	lfo.connect(amount).connect(swell.gain);
	src.connect(filter).connect(swell);
	src.start(ctx.currentTime, Math.random());
	lfo.start();
	return { out: swell, filter, stop: (t) => [src, lfo].forEach((s) => s.stop(t)) };
}

// The sea: a low roll of surf, a hiss of foam, set(level) from 0 to about 1.5
export function sea(e) {
	const { ctx } = e;
	const gain = ctx.createGain();
	gain.gain.value = 0;
	gain.connect(e.bus);
	const surf = bed(e, { type: "lowpass", freq: 420, period: 7, depth: 0.55 });
	const foam = bed(e, { type: "highpass", freq: 2600, period: 7, depth: 0.7 });
	const foamGain = ctx.createGain();
	foamGain.gain.value = 0.25;
	surf.out.connect(gain);
	foam.out.connect(foamGain).connect(gain);
	return {
		set(level, time = 0.8) {
			gain.gain.setTargetAtTime(level * 0.22, ctx.currentTime, time / 3);
		},
		stop() {
			const t = ctx.currentTime;
			gain.gain.setTargetAtTime(0, t, 0.4);
			surf.stop(t + 2);
			foam.stop(t + 2);
		},
	};
}

// Wind over the dunes: a dark, soft rush of air. It barely breathes on its own (a strong swell sounds like surf):
// the gusts come from set(), raised for a few seconds and let go again
export function wind(e) {
	const { ctx } = e;
	const gain = ctx.createGain();
	gain.gain.value = 0;
	gain.connect(e.bus);
	const air = bed(e, { type: "lowpass", freq: 340, q: 0.4, period: 9, depth: 0.2 });
	const drift = ctx.createOscillator();
	drift.frequency.value = 1 / 17;
	const drawn = ctx.createGain();
	drawn.gain.value = 90;
	drift.connect(drawn).connect(air.filter.frequency);
	drift.start();
	air.out.connect(gain);
	return {
		set(level, time = 1.2) {
			gain.gain.setTargetAtTime(level * 0.06, ctx.currentTime, time / 3);
		},
		stop() {
			const t = ctx.currentTime;
			gain.gain.setTargetAtTime(0, t, 0.4);
			air.stop(t + 2);
			drift.stop(t + 2);
		},
	};
}

// A small bird: two or three quick rising chirps
export function chirp(e, when = e.ctx.currentTime, volume = 1) {
	const base = 2400 + Math.random() * 1400;
	const n = 2 + Math.floor(Math.random() * 2);
	for (let i = 0; i < n; i++) {
		const t = when + i * (0.09 + Math.random() * 0.04);
		tone(e, t, { from: base * 0.82, to: base * (1.05 + Math.random() * 0.1), glide: 0.05, peak: 0.035 * volume, decay: 0.06, attack: 0.008 });
	}
}

// A gull over the beach: a falling cry with a little crack in it
export function gull(e, when = e.ctx.currentTime, volume = 1) {
	const { ctx } = e;
	for (const [at, f] of [[0, 1500], [0.22, 1380]]) {
		const t = when + at;
		const o = ctx.createOscillator();
		o.type = "sawtooth";
		o.frequency.setValueAtTime(f, t);
		o.frequency.exponentialRampToValueAtTime(f * 0.68, t + 0.18);
		const bp = ctx.createBiquadFilter();
		bp.type = "bandpass";
		bp.frequency.value = 1700;
		bp.Q.value = 3;
		const g = envelope(ctx, t, 0.03 * volume, 0.02, 0.2);
		o.connect(bp).connect(g).connect(e.bus);
		o.start(t);
		o.stop(t + 0.3);
	}
}

// ------------------------------ The pirogue ------------------------------

// Water thrown up: a burst of noise falling from bright to dull
export function splash(e, when = e.ctx.currentTime, power = 1) {
	const { ctx } = e;
	const src = ctx.createBufferSource();
	src.buffer = e.noise;
	const filter = ctx.createBiquadFilter();
	filter.type = "bandpass";
	filter.Q.value = 0.8;
	filter.frequency.setValueAtTime(2600, when);
	filter.frequency.exponentialRampToValueAtTime(380, when + 0.45 * power);
	src.connect(filter).connect(envelope(ctx, when, 0.5 * Math.min(1.4, power), 0.006, 0.5 * power)).connect(e.bus);
	src.start(when, Math.random() * 0.4);
	src.stop(when + 0.6 * power + 0.1);
	tone(e, when, { from: 160, to: 70, glide: 0.12, peak: 0.25 * power, decay: 0.18 });
}

// Air rushing past: a jump up, or a wave rising ahead when `up` is false and the sweep is slow
export function whoosh(e, when = e.ctx.currentTime, { length = 0.45, from = 500, to = 2200, peak = 0.22 } = {}) {
	const { ctx } = e;
	const src = ctx.createBufferSource();
	src.buffer = e.noise;
	const filter = ctx.createBiquadFilter();
	filter.type = "bandpass";
	filter.Q.value = 1.2;
	filter.frequency.setValueAtTime(from, when);
	filter.frequency.exponentialRampToValueAtTime(to, when + length);
	const g = ctx.createGain();
	g.gain.setValueAtTime(0.0001, when);
	g.gain.exponentialRampToValueAtTime(peak, when + length * 0.6);
	g.gain.exponentialRampToValueAtTime(0.0001, when + length);
	src.connect(filter).connect(g).connect(e.bus);
	src.start(when, Math.random() * 0.4);
	src.stop(when + length + 0.05);
}

// ------------------------------ Sous-verres ------------------------------

// Glass touched: bright inharmonic partials ringing out, rolled up a C major chord
export function chime(e, when = e.ctx.currentTime, volume = 1) {
	[1046.5, 1318.5, 1568, 2093].forEach((f, i) => {
		const t = when + i * 0.07;
		tone(e, t, { from: f, to: f, glide: 0.01, peak: 0.07 * volume, decay: 1.4 });
		tone(e, t, { from: f * 2.76, to: f * 2.76, glide: 0.01, peak: 0.018 * volume, decay: 0.5 });
	});
}
