// Keyboard and pointer, read once per frame.
// Keys use e.code, so ZQSD on an AZERTY keyboard and WASD on a QWERTY one are the same physical keys.

const BLOCK = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]);

export function createInput(target) {
	const held = new Set();
	let pressed = new Set();
	let dragX = 0;
	let dragY = 0;
	let wheel = 0;
	let click = null;
	let down = null;
	const pointer = { x: innerWidth / 2, y: innerHeight / 2, inside: false };

	addEventListener("keydown", (e) => {
		if (BLOCK.has(e.code)) e.preventDefault();
		if (!e.repeat) {
			pressed.add(e.code);
			// Shortcuts follow the letter printed on the key: M sits at a different place on AZERTY
			if (/^[a-z]$/i.test(e.key)) pressed.add("Key" + e.key.toUpperCase());
		}
		held.add(e.code);
	});
	addEventListener("keyup", (e) => held.delete(e.code));
	addEventListener("blur", () => held.clear());

	target.addEventListener("pointerdown", (e) => {
		down = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: 0 };
		if (e.isTrusted) target.setPointerCapture(e.pointerId);
	});
	target.addEventListener("pointermove", (e) => {
		pointer.x = e.clientX;
		pointer.y = e.clientY;
		pointer.inside = true;
		if (!down) return;
		dragX += e.clientX - down.lastX;
		dragY += e.clientY - down.lastY;
		down.moved += Math.abs(e.clientX - down.lastX) + Math.abs(e.clientY - down.lastY);
		down.lastX = e.clientX;
		down.lastY = e.clientY;
	});
	const up = (e) => {
		if (down && down.moved < 8) click = { x: e.clientX, y: e.clientY };
		down = null;
	};
	target.addEventListener("pointerup", up);
	target.addEventListener("pointercancel", () => (down = null));
	target.addEventListener("pointerleave", () => (pointer.inside = false));
	target.addEventListener("wheel", (e) => {
		e.preventDefault();
		wheel += e.deltaY;
	}, { passive: false });

	return {
		held,
		pointer,
		get dragging() {
			return !!down;
		},
		// Everything that happened since the last frame
		frame() {
			const out = { pressed, dragX, dragY, wheel, click };
			pressed = new Set();
			dragX = dragY = wheel = 0;
			click = null;
			return out;
		},
		axis() {
			const k = (...codes) => (codes.some((c) => held.has(c)) ? 1 : 0);
			return {
				x: k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft"),
				y: k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown"),
				run: k("ShiftLeft", "ShiftRight") === 1,
			};
		},
	};
}
