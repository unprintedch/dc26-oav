/*
 * Neige animée — présente si le bloc dc26/snow est sur la page.
 * Cible : la Couverture qui contient le bloc, sinon toute la page (fixe).
 * Désactivée si l'utilisateur préfère réduire les animations.
 */
function initSnow(marker) {
	const cover = marker.closest(".wp-block-cover");
	const host = cover || document.documentElement;
	const canvas = document.createElement("canvas");
	canvas.className = "dc26-snow__canvas" + (cover ? "" : " is-fixed");
	canvas.setAttribute("aria-hidden", "true");
	(cover || document.body).appendChild(canvas);
	const ctx = canvas.getContext("2d");
	let w = 0, h = 0, flakes = [], raf = 0;

	function resize() {
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		w = cover ? host.clientWidth : window.innerWidth;
		h = cover ? host.clientHeight : window.innerHeight;
		canvas.width = w * dpr;
		canvas.height = h * dpr;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const count = Math.round(Math.min(160, Math.max(40, (w * h) / 12000)));
		flakes = Array.from({ length: count }, () => makeFlake(true));
	}

	function makeFlake(anywhere) {
		return {
			x: Math.random() * w,
			y: anywhere ? Math.random() * h : -10,
			r: 1 + Math.random() * 3,
			vy: 0.4 + Math.random() * 1.1,
			amp: 8 + Math.random() * 22,
			ph: Math.random() * Math.PI * 2,
			sp: 0.003 + Math.random() * 0.01,
			a: 0.5 + Math.random() * 0.5,
		};
	}

	function frame(t) {
		ctx.clearRect(0, 0, w, h);
		ctx.fillStyle = "#fff";
		for (const f of flakes) {
			f.y += f.vy * (f.r / 2.5 + 0.4);
			const x = f.x + Math.sin(t * f.sp + f.ph) * f.amp;
			if (f.y > h + 10) Object.assign(f, makeFlake(false));
			ctx.globalAlpha = f.a;
			ctx.beginPath();
			ctx.arc(x, f.y, f.r, 0, Math.PI * 2);
			ctx.fill();
		}
		raf = requestAnimationFrame(frame);
	}

	function start() { if (!raf) raf = requestAnimationFrame(frame); }
	function stop() { cancelAnimationFrame(raf); raf = 0; }

	resize();
	if (cover) new ResizeObserver(resize).observe(host);
	else window.addEventListener("resize", resize);
	document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
	start();
}

const hosts = document.querySelectorAll(".dc26-snow");
if (hosts.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
	hosts.forEach(initSnow);
}
