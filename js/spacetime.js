/**
 * Subtle spacetime fabric — warped differential-geometric lattice + faint stars.
 * Canvas 2D (safe alongside the Mandelbrot WebGL layer). Global site background.
 */
(function () {
  "use strict";

  const canvas = document.getElementById("cosmos");
  if (!canvas) return;

  const reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    canvas.style.display = "none";
    return;
  }

  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    canvas.style.display = "none";
    return;
  }

  const VOID = "#050403";
  const PURP = "rgba(107, 78, 174,";
  const TERR = "rgba(184, 110, 64,";
  const STAR = "rgba(232, 228, 220,";

  let w = 0;
  let h = 0;
  let dpr = 1;
  let stars = [];
  let start = performance.now();
  let raf = 0;
  let visible = true;

  function seedStars() {
    const count = Math.min(90, Math.floor((w * h) / 18000) + 40);
    stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random(),
        r: 0.4 + Math.random() * 1.1,
        phase: Math.random() * Math.PI * 2,
        speed: 0.15 + Math.random() * 0.35,
        bright: 0.08 + Math.random() * 0.18,
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = Math.max(1, Math.floor(window.innerWidth * dpr));
    h = Math.max(1, Math.floor(window.innerHeight * dpr));
    const maxDim = 1400;
    if (w > maxDim || h > maxDim) {
      const s = maxDim / Math.max(w, h);
      w = Math.floor(w * s);
      h = Math.floor(h * s);
    }
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    seedStars();
  }

  /** Soft warp — projection of a curved 4D chart into the plane */
  function warp(x, y, t) {
    const nx = x / w - 0.5;
    const ny = y / h - 0.5;
    const r2 = nx * nx + ny * ny;
    const bend = 0.045 * Math.sin(t * 0.11 + r2 * 6.0);
    const shear = 0.03 * Math.sin(t * 0.07 + ny * 4.0);
    const wx = x + (ny * shear + nx * bend) * w;
    const wy = y + (nx * bend * 0.8 - ny * shear * 0.5) * h;
    return [wx, wy];
  }

  function drawFabric(t) {
    const step = Math.max(28, Math.floor(Math.min(w, h) / 22));
    ctx.lineWidth = Math.max(0.6, dpr * 0.55);

    // Spatial slices (bundle base)
    for (let x = -step; x < w + step; x += step) {
      ctx.beginPath();
      for (let y = 0; y <= h; y += 6) {
        const p = warp(x + 4 * Math.sin(t * 0.05 + y * 0.008), y, t);
        if (y === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.strokeStyle = PURP + (0.045 + 0.02 * Math.sin(t * 0.08 + x * 0.01)) + ")";
      ctx.stroke();
    }

    // Temporal fibers (transverse sections)
    for (let y = -step; y < h + step; y += step) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 6) {
        const p = warp(x, y + 3 * Math.cos(t * 0.06 + x * 0.007), t);
        if (x === 0) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.strokeStyle = TERR + (0.035 + 0.015 * Math.cos(t * 0.09 + y * 0.01)) + ")";
      ctx.stroke();
    }

    // Diagonal jet sections — very faint
    ctx.lineWidth = Math.max(0.5, dpr * 0.4);
    for (let i = -8; i < 16; i++) {
      const o = i * step * 1.35;
      ctx.beginPath();
      for (let s = -h; s < w + h; s += 8) {
        const p = warp(s + o, s * 0.55 + h * 0.2, t * 0.9);
        if (s === -h) ctx.moveTo(p[0], p[1]);
        else ctx.lineTo(p[0], p[1]);
      }
      ctx.strokeStyle = PURP + "0.025)";
      ctx.stroke();
    }
  }

  function drawStars(t) {
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const tw =
        s.bright *
        (0.55 + 0.45 * Math.sin(t * s.speed + s.phase));
      const x = s.x * w;
      const y = s.y * h;
      const p = warp(x, y, t * 0.6);
      ctx.beginPath();
      ctx.arc(p[0], p[1], s.r * dpr, 0, Math.PI * 2);
      ctx.fillStyle = STAR + tw + ")";
      ctx.fill();
    }
  }

  function frame(now) {
    if (!visible) {
      raf = 0;
      return;
    }
    const t = (now - start) / 1000;

    ctx.fillStyle = VOID;
    ctx.fillRect(0, 0, w, h);

    drawFabric(t);
    drawStars(t);

    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", function () {
    visible = document.visibilityState === "visible";
    if (visible) startLoop();
  });
  startLoop();
})();
