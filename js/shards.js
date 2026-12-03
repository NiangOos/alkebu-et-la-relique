// The éclats de mémoire, as the player sees them win one: the shard of glass shows in the middle of the screen
// with its name, then flies to where it is kept (a diamond of the top bar). Shared by the game and the test zone.
// Its look is in css/style.css (.shard-fly).

export const SHARD_SVG = `<svg viewBox="0 0 64 80" aria-hidden="true"><defs><linearGradient id="shard-glow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c8"/><stop offset="0.45" stop-color="#f6cf4a"/><stop offset="1" stop-color="#b9781c"/></linearGradient></defs><path d="M30 2 L58 26 L44 78 L8 52 L4 20 Z" fill="url(#shard-glow)" stroke="#fff3c0" stroke-width="2" stroke-linejoin="round"/><path d="M30 2 L36 40 L44 78 M36 40 L4 20 M36 40 L58 26" fill="none" stroke="#fff8dc" stroke-opacity="0.55" stroke-width="1.5"/></svg>`;

// `target`: the element it flies into, which then pulses (class "gain"). A hidden target: it flies off to the top right.
// `landed` runs once it is there
export function flyShard({ name, target = null, landed = null }) {
	const el = document.createElement("div");
	el.className = "shard-fly";
	el.setAttribute("role", "status");
	el.innerHTML = `${SHARD_SVG}<p><small>Éclat de mémoire</small>${name}</p>`;
	document.body.append(el);
	requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
	setTimeout(() => {
		const to = target?.getBoundingClientRect();
		const from = el.querySelector("svg").getBoundingClientRect();
		const x = to?.width ? to.left + to.width / 2 : innerWidth - 40, y = to?.width ? to.top + to.height / 2 : 20;
		el.style.setProperty("--dx", `${(x - (from.left + from.width / 2)).toFixed(0)}px`);
		el.style.setProperty("--dy", `${(y - (from.top + from.height / 2)).toFixed(0)}px`);
		el.classList.add("go");
	}, 1300);
	setTimeout(() => {
		el.remove();
		landed?.();
		if (!target) return;
		target.classList.remove("gain");
		void target.offsetWidth;
		target.classList.add("gain");
	}, 1950);
}
