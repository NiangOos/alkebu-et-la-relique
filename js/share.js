// Playing together on the local network: the host computer shows a QR code to join,
// and every player is told when a new version of the game has been saved.
const QR_LIB = "https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";
const POLL = 3000;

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

// The card on the title screen, only on the computer that runs the server
async function showJoinCard(info, target) {
	const url = `http://${info.ip}:${info.port}/#dev`;
	const card = document.createElement("aside");
	card.className = "join";
	card.innerHTML = `<div class="qr"></div><div><b>Jouer avec nous</b><p>Scanne ou tape cette adresse, sur le même wifi :</p><code></code></div>`;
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
	// Served by something other than serve.py: nothing to share or to watch
	if (!info) return;
	if (isHost && info.ip !== "127.0.0.1") showJoinCard(info, titleScreen);
	watchVersion(info.version);
}
