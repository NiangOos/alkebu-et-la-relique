// Keyboard, pointer and touch, read once per frame.
// Keys use e.code, so ZQSD on an AZERTY keyboard and WASD on a QWERTY one are the same physical keys.
// On a phone, on-screen buttons send the same key codes and a thumb stick stands in for the arrows.
// With a mouse, exploring locks the pointer to the game: moving the mouse turns the camera, no button held.
// Holding Alt gives the cursor back for as long as it is held.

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
	// How long the stick has been held against its rim, in seconds: a held push runs
	let rim = 0;
	let rimAt = 0;

	// ---------- Mouse look ----------
	let look = false;
	let alt = false;
	const locked = () => document.pointerLockElement === target;
	let onLockChange = () => {};
	function lock() {
		if (!look || alt || locked()) return;
		try {
			// Without a recent key press or click the browser may refuse: the next click on the game locks it
			const p = target.requestPointerLock();
			if (p && p.catch) p.catch(() => {});
		} catch {}
	}
	function unlock() {
		if (locked()) document.exitPointerLock();
	}
	document.addEventListener("pointerlockchange", () => onLockChange(locked()));
	// A free mouse sweeps wider than a drag: turn much slower per pixel
	const LOOK_SPEED = 0.35;
	addEventListener("mousemove", (e) => {
		if (!locked()) return;
		dragX += e.movementX * LOOK_SPEED;
		dragY += e.movementY * LOOK_SPEED;
	});

	addEventListener("keydown", (e) => {
		if (e.key === "Alt") {
			// Alone, Alt would move the focus to the browser menu
			e.preventDefault();
			alt = true;
			unlock();
		}
		if (BLOCK.has(e.code)) e.preventDefault();
		if (!e.repeat) {
			pressed.add(e.code);
			// Shortcuts follow the letter printed on the key: M sits at a different place on AZERTY
			if (/^[a-z]$/i.test(e.key)) pressed.add("Key" + e.key.toUpperCase());
		}
		held.add(e.code);
	});
	addEventListener("keyup", (e) => {
		held.delete(e.code);
		if (e.key === "Alt") {
			e.preventDefault();
			alt = false;
			lock();
		}
	});
	addEventListener("blur", () => {
		held.clear();
		alt = false;
	});

	// Every finger on the screen, so two of them can pinch the map
	const fingers = new Map();
	let pinch = 1;
	let spread = 0;
	const gap = () => {
		const [a, b] = [...fingers.values()];
		return Math.hypot(a.x - b.x, a.y - b.y);
	};
	target.addEventListener("pointerdown", (e) => {
		// A click on the game takes the mouse back after Échap or Alt+Tab
		if (e.pointerType === "mouse" && look && !alt && !locked()) lock();
		fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (fingers.size === 1) down = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: 0, t: performance.now(), swiped: false };
		else if (fingers.size === 2) {
			// A pinch is never a tap
			spread = gap();
			if (down) down.moved = Infinity;
		}
		// The pointer can already be gone (pen lifted, pane refocused): capture is only a nicety
		if (e.isTrusted) try { target.setPointerCapture(e.pointerId); } catch {}
	});
	target.addEventListener("pointermove", (e) => {
		pointer.x = e.clientX;
		pointer.y = e.clientY;
		pointer.inside = true;
		const f = fingers.get(e.pointerId);
		if (f) {
			f.x = e.clientX;
			f.y = e.clientY;
		}
		if (fingers.size >= 2) {
			const g = gap();
			if (spread > 0 && g > 0) pinch *= g / spread;
			spread = g;
			return;
		}
		if (!down) return;
		dragX += e.clientX - down.lastX;
		dragY += e.clientY - down.lastY;
		down.moved += Math.abs(e.clientX - down.lastX) + Math.abs(e.clientY - down.lastY);
		down.lastX = e.clientX;
		down.lastY = e.clientY;
		// A quick flick of one finger reads as a swipe, once per touch, as soon as it is long enough
		const sx = e.clientX - down.x;
		const sy = e.clientY - down.y;
		if (!down.swiped && Math.hypot(sx, sy) > 34 && performance.now() - down.t < 450) {
			down.swiped = true;
			down.moved = Infinity;
			pressed.add(Math.abs(sx) > Math.abs(sy) ? (sx > 0 ? "SwipeRight" : "SwipeLeft") : sy < 0 ? "SwipeUp" : "SwipeDown");
		}
	});
	const up = (e) => {
		fingers.delete(e.pointerId);
		spread = 0;
		if (fingers.size === 1) {
			// Back to one finger after a pinch: it drags on from where it is, without a jump
			const [f] = fingers.values();
			down = { x: f.x, y: f.y, lastX: f.x, lastY: f.y, moved: Infinity };
			return;
		}
		if (fingers.size) return;
		if (down && down.moved < 8) click = { x: e.clientX, y: e.clientY };
		down = null;
	};
	target.addEventListener("pointerup", up);
	target.addEventListener("pointercancel", (e) => {
		fingers.delete(e.pointerId);
		spread = 0;
		if (!fingers.size) down = null;
	});
	target.addEventListener("pointerleave", () => (pointer.inside = false));
	target.addEventListener("wheel", (e) => {
		e.preventDefault();
		wheel += e.deltaY;
	}, { passive: false });

	return {
		held,
		pointer,
		// Exploring: lock the mouse to the camera. Challenges and the map keep the cursor.
		mouseLook(on) {
			look = on;
			if (on) lock();
			else unlock();
		},
		get mouseLocked() {
			return locked();
		},
		set onMouseLock(fn) {
			onLockChange = fn;
		},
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
			// pinch: how much two fingers spread apart since the last frame (2 = twice as far)
			const out = { pressed, dragX, dragY, wheel, click, pinch };
			pinch = 1;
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
			const keys = k("KeyD", "ArrowRight", "KeyA", "ArrowLeft", "KeyW", "ArrowUp", "KeyS", "ArrowDown");
			// The stick walks as far as it is pushed: a nudge is a slow step, three quarters of the way a full walk
			const push = Math.hypot(stick.x, stick.y);
			const amount = keys ? 1 : Math.min(1, Math.max(0, (push - 0.15) / 0.6));
			// Running on a phone takes the stick held against its rim for a moment, not just a thumb at the edge
			const now = performance.now() / 1000;
			rim = push > 0.95 ? rim + Math.min(0.1, now - rimAt) : 0;
			rimAt = now;
			return {
				x: clamp(k("KeyD", "ArrowRight") - k("KeyA", "ArrowLeft") + sx),
				y: clamp(k("KeyW", "ArrowUp") - k("KeyS", "ArrowDown") + sy),
				amount,
				run: k("ShiftLeft", "ShiftRight") === 1 || rim > 1,
			};
		},
	};
}
