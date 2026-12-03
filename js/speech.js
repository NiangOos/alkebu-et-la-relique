// Plays the recorded voice of a line, for the dialogs and the car rapide bubble.
// One element is reused for every clip, so iOS keeps the permission the first tap gave it.
import { getEngine, SILENT } from "./audio.js";
import { VOICES } from "./voices.js";

const el = new Audio();
el.preload = "auto";
el.muted = SILENT;
let onDone = null;

export const voiceSrc = (text) => VOICES[text] && `assets/voice/${VOICES[text]}.mp3`;

// The game's own sounds step back while someone speaks
function duck(on) {
	const e = getEngine();
	e.bus.gain.setTargetAtTime(on ? 0.35 : 0.85, e.ctx.currentTime, on ? 0.12 : 0.5);
}

function finish() {
	duck(false);
	const done = onDone;
	onDone = null;
	if (done) done();
}
el.addEventListener("ended", finish);

// Speaks a line, cutting the one before. Returns false when the line has no recording.
// done runs once the clip ends (or fails to play), not when another line cuts it.
export function speak(text, done = null) {
	el.pause();
	onDone = null;
	const src = voiceSrc(text);
	if (!src) {
		duck(false);
		return false;
	}
	el.src = src;
	onDone = done;
	duck(true);
	el.play().catch(finish);
	return true;
}

export function hush() {
	el.pause();
	onDone = null;
	duck(false);
}

export const speaking = () => !el.paused && !el.ended;

// Warms the cache so a quick tap does not wait for the clip
export function prefetch(text) {
	const src = voiceSrc(text);
	if (src) fetch(src).catch(() => {});
}
