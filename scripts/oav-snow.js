/*
 * Neige animée — présente si le bloc dc26/snow est sur la page.
 * Cible : la Couverture qui contient le bloc, sinon toute la page (fixe).
 * Si le bloc contient un logo SVG (et qu'il est dans une Couverture), la neige
 * s'y pose et s'y accumule (collision sur la forme réelle du logo).
 */
const PILE_MAX = 9; // épaisseur max du tas de neige (px)

function initSnow(marker) {
	const cover = marker.closest(".wp-block-cover");
	const logo = cover ? marker.querySelector(".dc26-snow__logo") : null;
	const host = cover || document.documentElement;

	const canvas = document.createElement("canvas");
	canvas.className = "dc26-snow__canvas" + (cover ? "" : " is-fixed");
	canvas.setAttribute("aria-hidden", "true");
	(cover || document.body).appendChild(canvas);
	const ctx = canvas.getContext("2d");
	const pile = document.createElement("canvas"); // neige posée (persistante)
	const pctx = pile.getContext("2d");

	let w = 0, h = 0, dpr = 1, flakes = [], raf = 0;

	// Flocon doux : sprite à bord dégradé, dessiné une seule fois
	const sprite = document.createElement("canvas");
	sprite.width = sprite.height = 32;
	const sctx = sprite.getContext("2d");
	const grad = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
	grad.addColorStop(0, "rgba(255,255,255,1)");
	grad.addColorStop(0.35, "rgba(255,255,255,0.7)");
	grad.addColorStop(1, "rgba(255,255,255,0)");
	sctx.fillStyle = grad;
	sctx.fillRect(0, 0, 32, 32);
	let mask = null, heap = null, box = null; // collision logo

	function buildMask() {
		mask = heap = box = null;
		if (!logo || !logo.complete || !logo.naturalWidth) return;
		const hr = host.getBoundingClientRect();
		const lr = logo.getBoundingClientRect();
		const lw = Math.round(lr.width), lh = Math.round(lr.height);
		if (lw < 2 || lh < 2) return;
		box = { x: Math.round(lr.left - hr.left), y: Math.round(lr.top - hr.top), w: lw, h: lh };
		const oc = document.createElement("canvas");
		oc.width = lw; oc.height = lh;
		const octx = oc.getContext("2d", { willReadFrequently: true });
		try {
			octx.drawImage(logo, 0, 0, lw, lh);
			const px = octx.getImageData(0, 0, lw, lh).data;
			mask = new Uint8Array(lw * lh);
			for (let i = 0; i < mask.length; i++) mask[i] = px[i * 4 + 3] > 110 ? 1 : 0;
			heap = new Uint8Array(lw); // épaisseur de neige par colonne
		} catch (e) {
			mask = heap = box = null;
		}
	}

	function resize() {
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		w = cover ? host.clientWidth : window.innerWidth;
		h = cover ? host.clientHeight : window.innerHeight;
		for (const c of [canvas, pile]) {
			c.width = w * dpr;
			c.height = h * dpr;
		}
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		pctx.clearRect(0, 0, w, h);
		buildMask();
		const count = Math.round(Math.min(160, Math.max(40, (w * h) / 12000)));
		flakes = Array.from({ length: count }, () => makeFlake(true));
	}

	function makeFlake(anywhere) {
		return {
			x: Math.random() * w,
			y: anywhere ? Math.random() * h : -10,
			r: 1 + Math.random() * 2.6,
			vy: 0.15 + Math.random() * 0.4,
			amp: 10 + Math.random() * 24,
			ph: Math.random() * Math.PI * 2,
			sp: 0.0008 + Math.random() * 0.0025,
			a: 0.4 + Math.random() * 0.45,
		};
	}

	// true si le flocon doit se poser en (x, y) ; le pose dans la couche « pile »
	function tryLand(x, y, r) {
		if (!mask) return false;
		const lx = Math.round(x - box.x), ly = Math.round(y - box.y);
		if (lx < 0 || lx >= box.w || ly < 0 || ly + 1 >= box.h) return false;
		if (!mask[(ly + 1) * box.w + lx]) return false; // rien sous le flocon
		if (mask[ly * box.w + lx]) return false; // déjà dans le logo
		if (heap[lx] >= PILE_MAX) return "melt";
		const size = Math.max(1, Math.round(r * 0.8));
		pctx.fillStyle = "rgba(235, 248, 250, 0.95)";
		pctx.beginPath();
		pctx.arc(x, y - size * 0.5, size, 0, Math.PI * 2);
		pctx.fill();
		// la neige posée devient un obstacle pour les suivantes
		for (let dx = -size; dx <= size; dx++) {
			const cx = lx + dx;
			if (cx < 0 || cx >= box.w) continue;
			for (let dy = -size; dy <= 0; dy++) {
				const cy = ly + dy;
				if (cy >= 0 && cy < box.h) mask[cy * box.w + cx] = 1;
			}
			heap[cx] = Math.min(255, heap[cx] + 1);
		}
		return true;
	}

	function frame(t) {
		ctx.clearRect(0, 0, w, h);
		ctx.drawImage(pile, 0, 0, w, h);
		for (const f of flakes) {
			const dy = f.vy * (f.r / 2.5 + 0.4);
			const x = f.x + Math.sin(t * f.sp + f.ph) * f.amp;
			let landed = false;
			if (mask) {
				const steps = Math.max(1, Math.ceil(dy));
				for (let i = 0; i < steps; i++) {
					f.y += dy / steps;
					const res = tryLand(x, f.y, f.r);
					if (res) { landed = true; break; }
				}
			} else {
				f.y += dy;
			}
			if (landed || f.y > h + 10) {
				Object.assign(f, makeFlake(false));
				continue;
			}
			ctx.globalAlpha = f.a;
			const d = f.r * 3.2; // le halo du sprite déborde du flocon
			ctx.drawImage(sprite, x - d / 2, f.y - d / 2, d, d);
		}
		ctx.globalAlpha = 1;
		raf = requestAnimationFrame(frame);
	}

	function start() { if (!raf) raf = requestAnimationFrame(frame); }
	function stop() { cancelAnimationFrame(raf); raf = 0; }

	resize();
	if (logo && !logo.complete) logo.addEventListener("load", resize, { once: true });
	if (cover) new ResizeObserver(resize).observe(host);
	else window.addEventListener("resize", resize);
	document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
	start();
}

const hosts = document.querySelectorAll(".dc26-snow");
if (hosts.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
	hosts.forEach(initSnow);
}
