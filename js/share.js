// Playing together: the title screen shows a QR code to join the game online,
// and with serve.py every player is told when a new version of the game has been saved.
const QR_LIB = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
const POLL = 3000;
// Where the game is deployed (deploy/README.md): the stable Brev link, which survives restarts
const PUBLIC_URL = "https://alkebulan-app-23my3p4my.gobrev.dev/";

// Only serve.py, on the computer the game is edited on, answers /__info
const isHost = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

async function fetchInfo() {
	if (!isHost) return null;
	try {
		const res = await fetch("/__info", { cache: "no-store" });
		return res.ok ? await res.json() : null;
	} catch {
		return null;
	}
}

function loadScript(src) {
	return new Promise((resolve, reject) => {
		const s = document.createElement("script");
		s.src = src;
		s.onload = resolve;
		s.onerror = reject;
		document.head.appendChild(s);
	});
}

const INK = "#2a1a11";
const RED = "#b3261e";
const SUN = "#f2b52c";

// The QR drawn in the game's ink on cream: rounded dots, rounded eyes, and Alkebu's sun in the middle
// (a strong error correction keeps it readable under the sun)
function qrSvg(url) {
	const qr = window.qrcode(0, "Q");
	qr.addData(url);
	qr.make();
	const n = qr.getModuleCount();
	const m = 2;
	const size = n + m * 2;
	const eyes = [[0, 0], [n - 7, 0], [0, n - 7]];
	const inEye = (r, c) => eyes.some(([er, ec]) => r >= er && r < er + 7 && c >= ec && c < ec + 7);
	// The square left clear for the sun, about a fifth of the code across
	const hole = Math.round(n * 0.22) | 1;
	const h0 = (n - hole) / 2;
	const inHole = (r, c) => r >= h0 - 0.5 && r < h0 + hole - 0.5 && c >= h0 - 0.5 && c < h0 + hole - 0.5;
	let dots = "";
	for (let r = 0; r < n; r++)
		for (let c = 0; c < n; c++)
			if (qr.isDark(r, c) && !inEye(r, c) && !inHole(r, c)) dots += `<rect x="${c + m + 0.04}" y="${r + m + 0.04}" width="0.92" height="0.92" rx="0.3"/>`;
	let eyeSvg = "";
	for (const [er, ec] of eyes) {
		const x = ec + m;
		const y = er + m;
		eyeSvg += `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.9" fill="none" stroke="${INK}" stroke-width="1"/>`;
		eyeSvg += `<rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="0.9" fill="${RED}"/>`;
	}
	// The sun: a disc with twelve rays, outlined in ink like the rest of the game
	const cx = size / 2;
	const R = hole * 0.22;
	let rays = "";
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		const p = (rad, da) => `${(cx + Math.cos(a + da) * rad).toFixed(3)},${(cx + Math.sin(a + da) * rad).toFixed(3)}`;
		rays += `<polygon points="${p(R * 1.05, -0.2)} ${p(hole * 0.46, 0)} ${p(R * 1.05, 0.2)}"/>`;
	}
	const sun = `<g fill="${SUN}" stroke="${INK}" stroke-width="0.32" stroke-linejoin="round">${rays}<circle cx="${cx}" cy="${cx}" r="${R * 1.25}"/></g><circle cx="${cx}" cy="${cx}" r="${R * 0.62}" fill="#ffd86b"/>`;
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="QR code vers ${url}"><rect width="${size}" height="${size}" rx="2.2" fill="#fff3d6"/><g fill="${INK}">${dots}</g>${eyeSvg}${sun}</svg>`;
}

// The card on the title screen, on computers only: a phone has nobody to show it to
async function showJoinCard(url, hint, target) {
	const card = document.createElement("aside");
	card.className = "join";
	card.innerHTML = `<div class="qr"></div><div><b>Monte à bord !</b><p></p><code></code></div>`;
	card.querySelector("p").textContent = hint;
	card.querySelector("code").textContent = url.replace(/^https?:\/\//, "").replace(/\/$/, "");
	target.appendChild(card);
	try {
		await loadScript(QR_LIB);
		card.querySelector(".qr").innerHTML = qrSvg(url);
	} catch {
		// Offline: the address alone is enough to join
		card.querySelector(".qr").remove();
	}
}

function watchVersion(first) {
	const banner = document.createElement("div");
	banner.className = "update";
	banner.innerHTML = `<b>Nouvelle version du jeu</b><button type="button">Recharger</button>`;
	banner.querySelector("button").addEventListener("click", () => location.reload());
	document.body.appendChild(banner);
	const timer = setInterval(async () => {
		const info = await fetchInfo();
		if (!info || info.version === first) return;
		banner.classList.add("on");
		clearInterval(timer);
	}, POLL);
}

export async function startSharing(titleScreen) {
	// Always the site's own address: it does not change
	if (matchMedia("(hover: hover) and (pointer: fine)").matches)
		showJoinCard(PUBLIC_URL, "Scanne avec ton téléphone pour rejoindre la relique, ou tape cette adresse :", titleScreen);
	// Served by serve.py: tell everyone when a new version is saved
	const info = await fetchInfo();
	if (info) watchVersion(info.version);
}
