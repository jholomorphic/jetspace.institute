/**
 * Starscape on a jet-bundle / spacetime chart.
 * No grid — stars drift as sections of fibers, coupled to the Mandelbrot view
 * when present (window.__jetspaceField).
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
  const STAR_W = "rgba(240, 235, 225,";
  const STAR_P = "rgba(180, 155, 220,";
  const STAR_T = "rgba(210, 150, 110,";

  let w = 0;
  let h = 0;
  let dpr = 1;
  let stars = [];
  let start = performance.now();
  let raf = 0;
  let visible = true;

  function seedStars() {
    const count = Math.min(160, Math.floor((w * h) / 10000) + 70);
    stars = [];
    for (let i = 0; i < count; i++) {
      const kind = Math.random();
      stars.push({
        // Chart coordinates on the base manifold (stable IDs)
        u: Math.random() * 2 - 1,
        v: Math.random() * 2 - 1,
        // Fiber section parameter along a jet direction
        s: Math.random() * Math.PI * 2,
        fiber: Math.floor(Math.random() * 5),
        r: 0.5 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.1 + Math.random() * 0.45,
        bright: 0.25 + Math.random() * 0.4,
        tint: kind < 0.55 ? 0 : kind < 0.8 ? 1 : 2,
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

  /**
   * Section of a fiber over the base: (u,v,s) → plane point.
   * Mirrors the Mandelbrot chart drift / jet shear language.
   */
  function sectionPoint(star, t, field) {
    const ft = field && typeof field.time === "number" ? field.time : t;
    const phase = ft * 0.55;
    const ang = ft * 0.12 + star.fiber * 0.7;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);

    // Slow orbit of the chart (same spirit as the fractal field)
    const cx = -0.15 + 0.08 * Math.sin(phase * 0.4 + star.fiber);
    const cy = 0.05 * Math.cos(phase * 0.33 + star.fiber * 0.5);

    let u = star.u;
    let v = star.v;

    // Advance along the fiber section
    const s = star.s + t * (0.08 + star.speed * 0.06);
    const amp = 0.04 + 0.03 * Math.sin(star.phase);
    u += amp * Math.cos(s) * ca - amp * 0.6 * Math.sin(s * 1.3) * sa;
    v += amp * Math.sin(s) * sa + amp * 0.6 * Math.cos(s * 1.3) * ca;

    // Jet shear / bundle twist
    const shear = 0.12 * Math.sin(ft * 0.28 + v * 2.0 + star.fiber);
    u += shear * v * 0.35;

    // Couple to Mandelbrot view transform when available
    const scale = field && field.scale > 0 ? field.scale : 1;
    const ox = field && field.offsetX != null ? field.offsetX : 0;
    const oy = field && field.offsetY != null ? field.offsetY : 0;

    // world chart → screen (inverse of field: uvZ = offset + uv/scale)
    // Place star in the same chart, then project with current view
    let sx = (u - ox) * scale;
    let sy = (v - oy) * scale;

    // Mild spacetime curvature of the projection
    const r2 = sx * sx + sy * sy;
    const bend = 0.05 * Math.sin(ft * 0.11 + r2 * 4.0);
    sx += sy * bend * 0.5 + cx * 0.15;
    sy += sx * bend * 0.35 + cy * 0.15;

    const minSide = Math.min(w, h);
    return [
      w * 0.5 + sx * minSide,
      h * 0.5 - sy * minSide,
    ];
  }

  function drawStars(t) {
    const field = window.__jetspaceField || null;

    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      const p = sectionPoint(s, t, field);
      if (p[0] < -20 || p[1] < -20 || p[0] > w + 20 || p[1] > h + 20) continue;

      const tw = s.bright * (0.45 + 0.55 * Math.sin(t * s.speed + s.phase));
      // Soft coupling: brighter near fractal edges when field reports activity
      let boost = 1;
      if (field && field.scale > 1.05) {
        boost = 1 + Math.min(0.45, (field.scale - 1) * 0.08);
      }

      const tint =
        s.tint === 1 ? STAR_P : s.tint === 2 ? STAR_T : STAR_W;
      const r = s.r * dpr * (0.85 + 0.2 * Math.sin(t * 0.2 + s.phase));

      ctx.beginPath();
      ctx.arc(p[0], p[1], r, 0, Math.PI * 2);
      ctx.fillStyle = tint + Math.min(0.85, tw * boost) + ")";
      ctx.fill();

      // Tiny fiber glint
      if (tw > 0.35) {
        ctx.beginPath();
        ctx.arc(p[0], p[1], r * 0.35, 0, Math.PI * 2);
        ctx.fillStyle = STAR_W + tw * 0.35 * boost + ")";
        ctx.fill();
      }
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
