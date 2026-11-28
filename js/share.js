// Playing together: the title screen shows a QR code to join the game online,
// and with serve.py every player is told when a new version of the game has been saved.
const QR_LIB = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
const POLL = 3000;
// Where the game is deployed (deploy/README.md). A quick Cloudflare tunnel changes address on each restart: update it here.
const PUBLIC_URL = "https://newspapers-junior-libs-chances.trycloudflare.com/";

const isHost = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

async function fetchInfo() {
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

// The card on the title screen, on computers only: a phone has nobody to show it to
async function showJoinCard(url, hint, target) {
	const card = document.createElement("aside");
	card.className = "join";
	card.innerHTML = `<div class="qr"></div><div><b>Jouer avec nous</b><p></p><code></code></div>`;
	card.querySelector("p").textContent = hint;
	card.querySelector("code").textContent = url;
	target.appendChild(card);
	try {
		await loadScript(QR_LIB);
		const qr = window.qrcode(0, "M");
		qr.addData(url);
		qr.make();
		card.querySelector(".qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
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
	const info = await fetchInfo();
	const computer = matchMedia("(hover: hover) and (pointer: fine)").matches;
	// #lan on the host: teammates on the same wifi join the code being edited, with the dev shortcuts
	if (computer && info && isHost && location.hash.includes("lan") && info.ip !== "127.0.0.1") {
		showJoinCard(`http://${info.ip}:${info.port}/#dev`, "Scanne ou tape cette adresse, sur le même wifi :", titleScreen);
	} else if (computer) {
		showJoinCard(PUBLIC_URL, "Scanne avec ton téléphone, ou tape cette adresse :", titleScreen);
	}
	// Served by something other than serve.py: no version to watch
	if (info) watchVersion(info.version);
}
