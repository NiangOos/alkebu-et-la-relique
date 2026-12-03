// The player's progress, kept in the browser, and a short code to carry it to another device.
// What is kept: the kingdoms woken, the episodes won (js/episodes.js), the library pages already read,
// and the best result of each challenge.
// Nothing about the player (no name, no account): the code only says which kingdoms are woken and which pages read.
//
// The code is the progress itself, not a key to a server: 10 letters, e.g. "3KQ7M-3XPAB".
//   - a version digit, then two bit masks over the kingdoms in REGIONS order (woken, read),
//   - and a check letter, so a mistyped code is refused rather than read wrong.
// New kingdoms are added at the end of REGIONS, so old codes stay valid.
import { REGIONS } from "./regions.js";

const KEY = "alkebu-save-v1";
const VERSION = 1;
// No 0/O, 1/I/L: a code read aloud or copied from a board in class is not misread
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const IDS = REGIONS.map((r) => r.id);

const empty = () => ({ done: [], episodes: [], seen: [], best: {} });

export function loadSave() {
	try {
		const raw = JSON.parse(localStorage.getItem(KEY) || "null");
		if (!raw || raw.v !== VERSION) return empty();
		return {
			done: (raw.done || []).filter((id) => IDS.includes(id)),
			// Unknown ids are kept: they may be episodes of a newer version of the game
			episodes: (raw.episodes || []).filter((id) => typeof id === "string"),
			seen: (raw.seen || []).filter((id) => IDS.includes(id)),
			best: raw.best && typeof raw.best === "object" ? raw.best : {},
		};
	} catch {
		return empty();
	}
}

export function writeSave(state) {
	try {
		localStorage.setItem(KEY, JSON.stringify({ v: VERSION, done: [...state.done], episodes: [...(state.episodes || [])], seen: [...state.seen], best: state.best || {}, at: Date.now() }));
		return true;
	} catch {
		// Private browsing or storage full: the game goes on, only without remembering
		return false;
	}
}

export function clearSave() {
	try {
		localStorage.removeItem(KEY);
	} catch {}
}

const mask = (list) => IDS.reduce((m, id, i) => (list.includes(id) ? m + 2 ** i : m), 0);
const unmask = (m) => IDS.filter((_, i) => Math.floor(m / 2 ** i) % 2 === 1);

// Writes a number in the code's alphabet, `n` letters long
function letters(value, n) {
	let s = "";
	for (let i = 0; i < n; i++) {
		s = ALPHABET[value % ALPHABET.length] + s;
		value = Math.floor(value / ALPHABET.length);
	}
	return s;
}
function number(s) {
	let v = 0;
	for (const c of s) {
		const k = ALPHABET.indexOf(c);
		if (k < 0) return NaN;
		v = v * ALPHABET.length + k;
	}
	return v;
}
const check = (s) => ALPHABET[[...s].reduce((h, c, i) => (h + ALPHABET.indexOf(c) * (i + 3)) % ALPHABET.length, 7)];

// 14 kingdoms fit in 4 letters per mask (31^4 is more than 2^14), with room for up to 19 kingdoms
const PER_MASK = 4;
export function progressCode(state) {
	const body = letters(VERSION, 1) + letters(mask(state.done), PER_MASK) + letters(mask(state.seen.filter((id) => state.done.includes(id))), PER_MASK);
	const full = body + check(body);
	return `${full.slice(0, 5)}-${full.slice(5)}`;
}

// The progress a code holds, or null if it is not one (mistyped, or from a newer version of the game)
export function readCode(text) {
	const s = String(text || "")
		.toUpperCase()
		.replace(/[^0-9A-Z]/g, "");
	if (s.length !== 2 + PER_MASK * 2) return null;
	const body = s.slice(0, -1);
	if (check(body) !== s.at(-1)) return null;
	if (number(body[0]) !== VERSION) return null;
	const done = number(body.slice(1, 1 + PER_MASK)), seen = number(body.slice(1 + PER_MASK));
	if (!Number.isFinite(done) || !Number.isFinite(seen) || done >= 2 ** IDS.length || seen >= 2 ** IDS.length) return null;
	const doneIds = unmask(done);
	// The code holds the kingdoms only: their episodes count as won when the game starts
	return { done: doneIds, episodes: [], seen: unmask(seen).filter((id) => doneIds.includes(id)), best: {} };
}
