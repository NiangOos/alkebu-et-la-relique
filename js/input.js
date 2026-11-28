// Keyboard, pointer and touch, read once per frame.
// Keys use e.code, so ZQSD on an AZERTY keyboard and WASD on a QWERTY one are the same physical keys.
// On a phone, on-screen buttons send the same key codes and a thumb stick stands in for the arrows.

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
	const stick = { x: 0, y: 0 };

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
		// An on-screen button acts like a key press
		press(code) {
			pressed.add(code);
		},
		// The thumb stick: drag inside the base, the knob follows up to its rim
		attachStick(base) {
			const knob = base.firstElementChild;
			let id = null;
			const move = (e) => {
				const r = base.getBoundingClientRect();
				const max = r.width / 2;
				let dx = e.clientX - (r.left + max);
				let dy = e.clientY - (r.top + max);
				const len = Math.hypot(dx, dy);
				if (len > max) {
					dx *= max / len;
					dy *= max / len;
				}
				stick.x = dx / max;
				stick.y = -dy / max;
				knob.style.transform = `translate(${dx}px, ${dy}px)`;
			};
			const end = () => {
				id = null;
				stick.x = stick.y = 0;
				knob.style.transform = "";
				base.classList.remove("on");
			};
			base.addEventListener("pointerdown", (e) => {
				id = e.pointerId;
				base.setPointerCapture(id);
				base.classList.add("on");
				move(e);
			});
			base.addEventListener("pointermove", (e) => e.pointerId === id && move(e));
			base.addEventListener("pointerup", end);
			base.addEventListener("pointercancel", end);
		},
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
			const clamp = (v) => Math.max(-1, Math.min(1, v));
			// A small dead zone, so a resting thumb does not drift
			const sx = Math.abs(stick.x) > 0.15 ? stick.x : 0;
			const sy = Math.abs(stick.y) > 0.15 ? stick.y : 0;
			return {
				x: clamp(k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft") + sx),
				y: clamp(k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown") + sy),
				// Pushing the stick to the rim runs
				run: k("ShiftLeft", "ShiftRight") === 1 || Math.hypot(stick.x, stick.y) > 0.92,
			};
		},
	};
}
