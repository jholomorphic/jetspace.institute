/**
 * Mandelbrotial sections of bundles in a jetspace
 * Dark field — clear Mandelbrot, local mouse time-acceleration (no glow),
 * global scroll / pinch zoom. WebGL1 / GLSL ES 1.00. One fractal pass.
 */
(function () {
  "use strict";

  const VOID = [8 / 255, 7 / 255, 6 / 255];

  const canvas = document.getElementById("field");
  if (!canvas) return;

  const reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch =
    window.matchMedia && window.matchMedia("(pointer: coarse)").matches;

  if (reduced) {
    canvas.style.display = "none";
    return;
  }

  const gl =
    canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    }) ||
    canvas.getContext("experimental-webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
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
    "uniform vec2 u_mouse;",
    "uniform float u_interact;",
    "uniform float u_scale;",
    "",
    "const vec3 VOIDC = vec3(0.031, 0.027, 0.024);",
    "const vec3 INSET = vec3(0.045, 0.038, 0.055);",
    "const vec3 PURP  = vec3(0.72, 0.58, 0.92);",
    "const vec3 PURP2 = vec3(0.40, 0.28, 0.64);",
    "const vec3 TERR  = vec3(0.88, 0.58, 0.38);",
    "const vec3 TERR2 = vec3(0.62, 0.36, 0.22);",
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
    "  float t0 = u_time * 0.009;",
    "",
    "  /* Soft radius around cursor — evolution faster here (no glow) */",
    "  vec2 mUV = (u_mouse - 0.5 * u_res) / min(u_res.x, u_res.y);",
    "  float md = length(uv - mUV);",
    "  float influence = u_interact * smoothstep(0.42, 0.0, md);",
    "  influence *= influence;",
    "  float t = t0 * (1.0 + 4.5 * influence);",
    "",
    "  /* Slow orbit: classic Mandelbrot → gentle filament approach */",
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
    "  /* Global user scale, pivoted on the mouse (local zoom) */",
    "  float scale = max(u_scale, 1.0);",
    "  vec2 pivot = mUV;",
    "  vec2 uvZ = pivot + (uv - pivot) / scale;",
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
    "  col = mix(col, PURP2, body * 0.80);",
    "  col = mix(col, PURP,  edge * 0.95 + body * 0.32);",
    "  col = mix(col, TERR2, far * 0.42);",
    "  col = mix(col, TERR,  edge * 0.55 + body * 0.16);",
    "",
    "  col = clamp(col, vec3(0.02), vec3(0.92));",
    "  gl_FragColor = vec4(col, 1.0);",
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
  const uMouse = gl.getUniformLocation(prog, "u_mouse");
  const uInteract = gl.getUniformLocation(prog, "u_interact");
  const uScale = gl.getUniformLocation(prog, "u_scale");

  /* Scroll / pinch zoom — 1 = initial view; hard max keeps float math clean */
  const SCALE_MIN = 1;
  const SCALE_MAX = 256;
  let scale = 1;
  let scaleTarget = 1;

  let w = 0;
  let h = 0;
  let mouseX = window.innerWidth * 0.5;
  let mouseY = window.innerHeight * 0.5;
  let interact = 0;
  let start = performance.now();
  let raf = 0;
  let visible = true;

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

  function applyZoomDelta(deltaY) {
    if (!isFinite(deltaY) || deltaY === 0) return;
    const factor = Math.exp(-deltaY * 0.0016);
    if (!isFinite(factor) || factor <= 0) return;
    scaleTarget = Math.min(
      SCALE_MAX,
      Math.max(SCALE_MIN, scaleTarget * factor)
    );
  }

  function frame(now) {
    if (!visible) {
      raf = 0;
      return;
    }
    const time = (now - start) / 1000;

    scale += (scaleTarget - scale) * 0.18;
    if (Math.abs(scaleTarget - scale) < 1e-6 * Math.max(scale, 1)) {
      scale = scaleTarget;
    }

    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uTime, time);
    gl.uniform2f(
      uMouse,
      mouseX * (w / Math.max(window.innerWidth, 1)),
      (1 - mouseY / Math.max(window.innerHeight, 1)) * h
    );
    gl.uniform1f(uInteract, interact);
    gl.uniform1f(uScale, scale);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    raf = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (!raf) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("resize", resize, { passive: true });

  if (!touch) {
    window.addEventListener(
      "pointermove",
      function (e) {
        mouseX = e.clientX;
        mouseY = e.clientY;
        interact = 1;
      },
      { passive: true }
    );
    window.addEventListener(
      "pointerleave",
      function () {
        interact = 0;
      },
      { passive: true }
    );
  }

  window.addEventListener(
    "wheel",
    function (e) {
      e.preventDefault();
      mouseX = e.clientX;
      mouseY = e.clientY;
      interact = 1;
      applyZoomDelta(e.deltaY);
    },
    { passive: false }
  );

  let pinchDist = 0;
  window.addEventListener(
    "touchstart",
    function (e) {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDist = Math.hypot(dx, dy) || 1;
        mouseX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
        mouseY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
        interact = 1;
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
      mouseX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
      mouseY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
      interact = 1;
      if (!isFinite(ratio) || ratio <= 0) return;
      scaleTarget = Math.min(
        SCALE_MAX,
        Math.max(SCALE_MIN, scaleTarget * ratio)
      );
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

  gl.clearColor(VOID[0], VOID[1], VOID[2], 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  startLoop();
})();
