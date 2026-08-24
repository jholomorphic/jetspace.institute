/**
 * Mandelbrotial sections of bundles in a jetspace
 * Dark field — scroll/pinch zoom under cursor; drag to pan when zoomed.
 * View stays fixed between interactions. WebGL1 / GLSL ES 1.00.
 */
(function () {
  "use strict";

  const canvas = document.getElementById("field");
  if (!canvas) return;

  const reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (reduced) {
    canvas.style.display = "none";
    return;
  }

  const gl =
    canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    }) ||
    canvas.getContext("experimental-webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
    });

  if (!gl) {
    canvas.style.display = "none";
    return;
  }

  const vsSrc = [
    "attribute vec2 a_pos;",
    "void main() {",
    "  gl_Position = vec4(a_pos, 0.0, 1.0);",
    "}",
  ].join("\n");

  const fsSrc = [
    "precision highp float;",
    "",
    "uniform vec2 u_res;",
    "uniform float u_time;",
    "uniform vec2 u_offset;",
    "uniform float u_scale;",
    "",
    "const vec3 VOIDC = vec3(0.020, 0.016, 0.012);",
    "const vec3 INSET = vec3(0.028, 0.024, 0.032);",
    "const vec3 PURP  = vec3(0.55, 0.42, 0.72);",
    "const vec3 PURP2 = vec3(0.28, 0.18, 0.42);",
    "const vec3 TERR  = vec3(0.62, 0.38, 0.24);",
    "const vec3 TERR2 = vec3(0.40, 0.24, 0.14);",
    "",
    "vec2 mandel(vec2 c) {",
    "  vec2 z = vec2(0.0);",
    "  int iter = 0;",
    "  for (int i = 0; i < 96; i++) {",
    "    float r2 = dot(z, z);",
    "    if (r2 > 256.0) break;",
    "    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;",
    "    iter = i;",
    "  }",
    "  float r2 = dot(z, z);",
    "  if (r2 <= 256.0) return vec2(0.0, 0.0);",
    "  float fi = float(iter);",
    "  float nu = log(log(max(r2, 1.0001))) / log(2.0);",
    "  return vec2(clamp((fi + 1.0 - nu) / 96.0, 0.0, 1.0), 1.0);",
    "}",
    "",
    "void main() {",
    "  vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / min(u_res.x, u_res.y);",
    "  float t = u_time * 0.009;",
    "",
    "  float phase = t * 0.55;",
    "  float zoom = mix(0.95, 2.6, 0.5 + 0.5 * sin(phase * 0.65));",
    "  float ang = t * 0.12;",
    "  float ca = cos(ang);",
    "  float sa = sin(ang);",
    "  mat2 R = mat2(ca, -sa, sa, ca);",
    "",
    "  vec2 center = vec2(",
    "    -0.55 + 0.18 * sin(phase * 0.40),",
    "     0.0  + 0.22 * cos(phase * 0.33)",
    "  );",
    "  vec2 deep = vec2(-0.7435, 0.1314);",
    "  float deepen = smoothstep(1.2, 2.4, zoom);",
    "  center = mix(center, deep, deepen * 0.85);",
    "",
    "  float scale = max(u_scale, 1.0);",
    "  vec2 uvZ = u_offset + uv / scale;",
    "  vec2 base = R * (uvZ * (1.35 / zoom));",
    "  base.x += 0.10 * sin(t * 0.28 + uvZ.y * 1.2) * base.y;",
    "",
    "  vec2 c = center + base;",
    "  vec2 mOut = mandel(c);",
    "  float m = mOut.x;",
    "  float outside = mOut.y;",
    "  float interior = 1.0 - outside;",
    "",
    "  float edge = 0.0;",
    "  if (outside > 0.5) {",
    "    edge = smoothstep(0.0, 0.10, m) * smoothstep(0.42, 0.06, m);",
    "  }",
    "  float body = outside * m / (m + 0.18);",
    "  float far  = outside * m / (m + 0.55);",
    "",
    "  vec3 col = VOIDC;",
    "  col = mix(col, INSET, interior);",
    "  /* Dimmer field so white type stays readable */",
    "  col = mix(col, PURP2, body * 0.48);",
    "  col = mix(col, PURP,  edge * 0.55 + body * 0.18);",
    "  col = mix(col, TERR2, far * 0.28);",
    "  col = mix(col, TERR,  edge * 0.32 + body * 0.10);",
    "",
    "  col = clamp(col, vec3(0.012), vec3(0.55));",
    "  /* Let spacetime fabric show through the void */",
    "  float alpha = clamp(interior * 0.08 + body * 0.45 + edge * 0.75, 0.0, 0.72);",
    "  gl_FragColor = vec4(col * alpha, alpha);",
    "}",
  ].join("\n");

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn("[jetspace field]", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    canvas.style.display = "none";
    return;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn("[jetspace field]", gl.getProgramInfoLog(prog));
    canvas.style.display = "none";
    return;
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  const aPos = gl.getAttribLocation(prog, "a_pos");
  const uRes = gl.getUniformLocation(prog, "u_res");
  const uTime = gl.getUniformLocation(prog, "u_time");
  const uOffset = gl.getUniformLocation(prog, "u_offset");
  const uScale = gl.getUniformLocation(prog, "u_scale");

  const SCALE_MIN = 1;
  const SCALE_MAX = 256;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  let w = 0;
  let h = 0;
  let start = performance.now();
  let raf = 0;
  let visible = true;

  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    w = Math.max(1, Math.floor(window.innerWidth * dpr));
    h = Math.max(1, Math.floor(window.innerHeight * dpr));
    const maxDim = 1600;
    if (w > maxDim || h > maxDim) {
      const s = maxDim / Math.max(w, h);
      w = Math.floor(w * s);
      h = Math.floor(h * s);
    }
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    gl.viewport(0, 0, w, h);
  }

  function clientToUV(cx, cy) {
    const minSide = Math.min(window.innerWidth, window.innerHeight);
    return [
      (cx - window.innerWidth * 0.5) / minSide,
      -(cy - window.innerHeight * 0.5) / minSide,
    ];
  }

  function zoomAt(cx, cy, factor) {
    if (!isFinite(factor) || factor <= 0) return;
    const newScale = Math.min(
      SCALE_MAX,
      Math.max(SCALE_MIN, scale * factor)
    );
    if (newScale === scale) return;

    const uv = clientToUV(cx, cy);
    offsetX = offsetX + uv[0] * (1 / scale - 1 / newScale);
    offsetY = offsetY + uv[1] * (1 / scale - 1 / newScale);
    scale = newScale;

    if (scale <= SCALE_MIN + 1e-9) {
      scale = SCALE_MIN;
      offsetX = 0;
      offsetY = 0;
    }
  }

  function isInteractiveTarget(el) {
    return !!(el && el.closest && el.closest("a, button, input, textarea, select, label"));
  }

  function frame(now) {
    if (!visible) {
      raf = 0;
      return;
    }
    const time = (now - start) / 1000;

    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uTime, time);
    gl.uniform2f(uOffset, offsetX, offsetY);
    gl.uniform1f(uScale, scale);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    /* Publish chart state for the starscape fiber coupling */
    window.__jetspaceField = {
      time: time,
      scale: scale,
      offsetX: offsetX,
      offsetY: offsetY,
    };

    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });

  window.addEventListener(
    "wheel",
    function (e) {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0016);
      zoomAt(e.clientX, e.clientY, factor);
    },
    { passive: false }
  );

  window.addEventListener(
    "pointerdown",
    function (e) {
      if (scale <= 1.01) return;
      if (e.button !== 0) return;
      if (isInteractiveTarget(e.target)) return;
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      document.body.classList.add("is-panning");
      try {
        e.target.setPointerCapture && e.target.setPointerCapture(e.pointerId);
      } catch (_) {}
    },
    { passive: true }
  );

  window.addEventListener(
    "pointermove",
    function (e) {
      if (!dragging) return;
      const prev = clientToUV(lastX, lastY);
      const curr = clientToUV(e.clientX, e.clientY);
      offsetX += (prev[0] - curr[0]) / scale;
      offsetY += (prev[1] - curr[1]) / scale;
      lastX = e.clientX;
      lastY = e.clientY;
    },
    { passive: true }
  );

  function endDrag() {
    if (!dragging) return;
    dragging = false;
    document.body.classList.remove("is-panning");
  }

  window.addEventListener("pointerup", endDrag, { passive: true });
  window.addEventListener("pointercancel", endDrag, { passive: true });
  window.addEventListener("pointerleave", endDrag, { passive: true });

  let pinchDist = 0;
  window.addEventListener(
    "touchstart",
    function (e) {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDist = Math.hypot(dx, dy) || 1;
        dragging = false;
      }
    },
    { passive: true }
  );
  window.addEventListener(
    "touchmove",
    function (e) {
      if (e.touches.length !== 2 || pinchDist <= 0) return;
      e.preventDefault();
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const d = Math.hypot(dx, dy) || 1;
      const ratio = d / pinchDist;
      pinchDist = d;
      if (!isFinite(ratio) || ratio <= 0) return;
      const mx = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
      const my = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
      zoomAt(mx, my, ratio);
    },
    { passive: false }
  );
  window.addEventListener(
    "touchend",
    function () {
      pinchDist = 0;
    },
    { passive: true }
  );

  document.addEventListener("visibilitychange", function () {
    visible = document.visibilityState === "visible";
    if (visible) startLoop();
  });

  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  startLoop();
})();
