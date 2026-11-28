// The sous-verres of the relic: every region woken gives its painted backdrop, hung on a wall like
// the reverse glass paintings of Dakar. Locked ones are blank frosted glass until their story wakes.
// Progress lives in main.js (the `done` set): the gallery only reads it, and remembers which paintings
// have not been looked at yet.

const PAINTINGS = {
	saintlouis: {
		src: "assets/backdrop-saintlouis.webp",
		place: "Saint-Louis",
		text: "Saint-Louis au bord du fleuve : les maisons à balcons, le pont Faidherbe et les pirogues peintes. Tout autour s'étendait le Waalo, le royaume de la linguère Ndaté Yalla Mbodj.",
	},
	louga: {
		src: "assets/backdrop-louga.webp",
		place: "Louga",
		text: "Les baobabs, les cases et les champs du Cayor. Au loin passe le train de Dakar à Saint-Louis, et sur la dune, Lat Dior et Malaw le regardent passer.",
	},
	diourbel: {
		src: "assets/backdrop-diourbel.webp",
		place: "Diourbel",
		text: "Le Baol, au cœur du bassin arachidier : les sacs et les pyramides d'arachides, la charrette et les champs en rangs. Une terre de cultivateurs et de poètes du wolofal.",
	},
	thies: {
		src: "assets/backdrop-thies.webp",
		place: "Thiès",
		text: "Les métiers à tisser de la manufacture de Thiès et leurs tapisseries. Au fond, la gare : Thiès est une grande ville du rail.",
	},
	dakar: {
		src: "assets/backdrop-dakar.webp",
		place: "Dakar",
		text: "Les pirogues lébou alignées sur la plage, la barre où se brisent les vagues, et sur la colline, le phare des Mamelles.",
	},
};

import { getEngine, chime } from "./audio.js";

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The nail and the wire the glass hangs from
const WIRE = `<svg class="wire" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M8 40 L50 7 L92 40" /><circle cx="50" cy="7" r="5" /></svg>`;

export function createGallery({ order, regions, isDone, sleeping, onOpen, onClose }) {
	const ids = order.filter((id) => PAINTINGS[id]);
	const seen = new Set();
	let isOpen = false;
	let lastFocus = null;

	const button = document.createElement("button");
	button.type = "button";
	button.className = "gallery-btn";
	button.innerHTML = `<i class="mini" aria-hidden="true"></i><span>Sous-verres</span><b></b><kbd>V</kbd>`;
	document.body.append(button);

	const wall = document.createElement("section");
	wall.className = "gallery";
	wall.setAttribute("role", "dialog");
	wall.setAttribute("aria-modal", "true");
	wall.setAttribute("aria-label", "Les sous-verres de la relique");
	wall.innerHTML = `
		<div class="gallery-scroll">
			<header>
				<h2>Les sous-verres de la relique</h2>
				<p>Chaque royaume réveillé te donne son sous-verre.</p>
				<button class="gallery-close" type="button" aria-label="Fermer les sous-verres">×</button>
			</header>
			<ul class="gallery-wall"></ul>
			<p class="gallery-more"></p>
		</div>
		<div class="gallery-zoom" hidden>
			<figure>
				<div class="glass"><span class="frieze"><img alt=""></span></div>
				<figcaption><h3></h3><p></p><small></small></figcaption>
			</figure>
			<button class="gallery-close" type="button" aria-label="Fermer le sous-verre">×</button>
		</div>`;
	document.body.append(wall);
	const list = wall.querySelector(".gallery-wall");
	const zoom = wall.querySelector(".gallery-zoom");

	const count = () => ids.filter(isDone).length;

	function refresh() {
		const n = count();
		button.querySelector("b").textContent = `${n}/${ids.length}`;
		button.classList.toggle("fresh", ids.some((id) => isDone(id) && !seen.has(id)));
		button.setAttribute("aria-label", `Sous-verres : ${n} sur ${ids.length}`);
	}

	function draw() {
		list.innerHTML = ids
			.map((id) => {
				const def = regions.get(id).def;
				const p = PAINTINGS[id];
				if (!isDone(id)) {
					return `<li class="locked">${WIRE}
						<div class="glass"><span class="frieze"><span class="blank">?</span></span></div>
						<h3>${def.name}</h3><small>Réveille ${def.the}</small></li>`;
				}
				const fresh = !seen.has(id);
				return `<li class="${fresh ? "fresh" : ""}">${WIRE}
					<button type="button" class="glass" data-id="${id}" aria-label="Voir le sous-verre ${def.the}, ${p.place}">
						<span class="frieze"><img src="${p.src}" alt=""></span>${fresh ? `<em>Nouveau</em>` : ""}
					</button>
					<h3>${def.name}</h3><small>${p.place}</small></li>`;
			})
			.join("");
		const left = sleeping();
		wall.querySelector(".gallery-more").textContent = left ? `${left} autres royaumes dorment encore : leurs sous-verres restent à peindre.` : "";
		const n = count();
		wall.querySelector("header p").textContent = n === ids.length ? `Tu as réveillé les ${n} sous-verres de la démo. Touche-en un pour l'agrandir.` : `Chaque royaume réveillé te donne son sous-verre. ${n} sur ${ids.length}.`;
	}

	function show(id) {
		const def = regions.get(id).def;
		const p = PAINTINGS[id];
		zoom.querySelector("img").src = p.src;
		zoom.querySelector("h3").textContent = `${cap(def.the)}, ${p.place}`;
		zoom.querySelector("p").textContent = p.text;
		zoom.querySelector("small").textContent = `La statue : ${def.figure}`;
		zoom.hidden = false;
		zoom.querySelector(".gallery-close").focus();
	}
	const hide = () => {
		if (zoom.hidden) return false;
		zoom.hidden = true;
		list.querySelector(".glass:focus-visible, button.glass")?.focus();
		return true;
	};

	function open() {
		if (isOpen) return;
		isOpen = true;
		lastFocus = document.activeElement;
		draw();
		wall.classList.add("on");
		chime(getEngine(), getEngine().ctx.currentTime, 0.6);
		onOpen();
		wall.querySelector(".gallery-close").focus();
		// Looked at once: no longer new, but the frames that were new keep their reveal for this visit
		for (const id of ids) if (isDone(id)) seen.add(id);
		refresh();
	}
	function close() {
		if (!isOpen) return;
		isOpen = false;
		zoom.hidden = true;
		wall.classList.remove("on");
		lastFocus?.focus?.();
		onClose();
	}

	list.addEventListener("click", (e) => {
		const glass = e.target.closest("button.glass");
		if (glass) show(glass.dataset.id);
	});
	zoom.addEventListener("click", (e) => {
		if (!e.target.closest("figcaption")) hide();
	});
	wall.querySelector("header .gallery-close").addEventListener("click", close);
	addEventListener("keydown", (e) => {
		if (!isOpen || e.code !== "Escape") return;
		e.preventDefault();
		if (!hide()) close();
	});

	// A painting won: a small copy of it flies from the middle of the screen into the button
	function unlock(id) {
		refresh();
		// The glass rings as the painting is won, again as it lands in the button
		const e = getEngine();
		chime(e, e.ctx.currentTime + 0.5, 1);
		const p = PAINTINGS[id];
		if (!p || reduced()) return;
		const img = new Image();
		img.src = p.src;
		img.className = "gallery-fly";
		img.alt = "";
		document.body.append(img);
		const to = button.getBoundingClientRect();
		const w = Math.min(360, innerWidth * 0.7);
		const dx = to.left + to.width / 2 - innerWidth / 2;
		const dy = to.top + to.height / 2 - innerHeight * 0.45;
		img.style.width = `${w}px`;
		const anim = img.animate(
			[
				{ transform: "translate(-50%, -50%) scale(0.6) rotate(-4deg)", opacity: 0 },
				{ transform: "translate(-50%, -50%) scale(1) rotate(2deg)", opacity: 1, offset: 0.25 },
				{ transform: "translate(-50%, -50%) scale(1) rotate(0deg)", opacity: 1, offset: 0.6 },
				{ transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.08)`, opacity: 0.4 },
			],
			{ duration: 2200, delay: 500, easing: "cubic-bezier(.55,0,.3,1)", fill: "backwards" },
		);
		anim.onfinish = () => {
			chime(e, e.ctx.currentTime, 0.45);
			img.remove();
			button.classList.remove("bump");
			void button.offsetWidth;
			button.classList.add("bump");
		};
	}

	refresh();
	return {
		button,
		open,
		close,
		toggle: () => (isOpen ? close() : open()),
		get isOpen() {
			return isOpen;
		},
		refresh,
		unlock,
	};
}
