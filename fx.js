/* Snow for the page and the snow globe. Drawing only: no network, no storage.
   The globe "shakes" when you check, then settles and the result shows. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var hidden = false;
  document.addEventListener("visibilitychange", function () { hidden = document.hidden; });
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---- page snow (soft flakes on the light background) ---- */
  var pc = document.getElementById("pageSnow"), pctx = pc && pc.getContext("2d"), pflakes = [], pw = 0, ph = 0;
  function sizePage() {
    pw = window.innerWidth; ph = window.innerHeight;
    pc.width = pw * dpr; pc.height = ph * dpr; pc.style.width = pw + "px"; pc.style.height = ph + "px";
    pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(Math.min(90, pw / 14));
    while (pflakes.length < n) pflakes.push({ x: rnd(0, pw), y: rnd(0, ph), r: rnd(1.4, 4), v: rnd(14, 38), p: rnd(0, 6.3) });
    pflakes.length = n;
  }
  function drawPage(t, dt) {
    pctx.clearRect(0, 0, pw, ph);
    pctx.fillStyle = "rgba(255,255,255,.95)"; pctx.strokeStyle = "rgba(120,160,205,.45)"; pctx.lineWidth = 1;
    pflakes.forEach(function (f) {
      if (!reduce) { f.y += f.v * dt; f.x += Math.sin(t * 0.0006 + f.p) * 8 * dt; }
      if (f.y > ph + 6) { f.y = -6; f.x = rnd(0, pw); }
      pctx.beginPath(); pctx.arc(f.x, f.y, f.r, 0, 6.2832); pctx.fill(); pctx.stroke();
    });
  }

  /* ---- globe flakes ---- */
  var gl = document.getElementById("globe"), gc = document.getElementById("globeFlakes"), gctx = gc && gc.getContext("2d");
  var gflakes = [], gw = 0, gh = 0, sc = 1, CX, CY, R, GROUND;
  var shakeStart = 0, shakeDur = 0, token = 0;
  function sizeGlobe() {
    var r = gl.getBoundingClientRect();
    if (!r.width) return;
    gw = r.width; gh = r.height; sc = gw / 440;
    gc.width = gw * dpr; gc.height = gh * dpr; gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    CX = gw * 0.5; CY = gh * 0.4775; R = gw * 0.4977 * 0.96; GROUND = gh * 0.66;
    if (!gflakes.length) for (var i = 0; i < 110; i++) gflakes.push(spawn(true));
  }
  function spawn(anywhere) {
    var y = anywhere ? rnd(CY - R, GROUND) : CY - R * 0.9;
    var half = Math.sqrt(Math.max(0, R * R - (y - CY) * (y - CY))) * 0.92;
    return { x: CX + rnd(-half, half), y: y, vx: 0, vy: 0, r: rnd(1.3, 3.3), fall: rnd(10, 26), p: rnd(0, 6.3) };
  }
  function drawGlobe(t, dt, now) {
    if (!gw) return;
    var T = 0;
    if (shakeDur && now - shakeStart < shakeDur) { var u = (now - shakeStart) / shakeDur; T = Math.pow(1 - u, 1.4); }
    gctx.clearRect(0, 0, gw, gh);
    gctx.save(); gctx.beginPath(); gctx.arc(CX, CY, R, 0, 6.2832); gctx.clip();
    gctx.fillStyle = "rgba(255,255,255,.92)";
    gflakes.forEach(function (f) {
      if (!reduce) {
        var k = Math.min(1, dt * 1.2);
        f.vx += (Math.sin(t * 0.0007 + f.p) * 5 * sc - f.vx) * k;
        f.vy += (f.fall * sc - f.vy) * k;
        if (T > 0) {
          var dx = f.x - CX, dy = f.y - CY, len = Math.hypot(dx, dy) || 1;
          f.vx += (-dy / len * 520 * sc + rnd(-260, 260) * sc) * T * dt * 3;
          f.vy += (dx / len * 520 * sc - rnd(80, 520) * sc) * T * dt * 3;
        }
        f.x += f.vx * dt; f.y += f.vy * dt;
        var ox = f.x - CX, oy = f.y - CY, d = Math.hypot(ox, oy);
        if (d > R * 0.97) { f.x = CX + ox / d * R * 0.96; f.y = CY + oy / d * R * 0.96; f.vx *= -0.3; f.vy *= -0.3; }
        if (f.y > GROUND) { var s = spawn(false); f.x = s.x; f.y = s.y; f.vx = 0; f.vy = 0; }
      }
      gctx.beginPath(); gctx.arc(f.x, f.y, f.r * sc, 0, 6.2832); gctx.fill();
    });
    gctx.restore();
  }

  var last = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!hidden) { if (pctx) drawPage(now, dt); if (gctx) drawGlobe(now, dt, now); }
    if (!reduce || !drawnOnce) requestAnimationFrame(frame);
  }
  var drawnOnce = false;
  function start() {
    if (pc) sizePage();
    if (gc) sizeGlobe();
    window.addEventListener("resize", function () { if (pc) sizePage(); if (gc) sizeGlobe(); });
    requestAnimationFrame(function (n) { last = n; frame(n); drawnOnce = true; });
  }

  /* shake the globe, then call done() once it has settled. Only the latest shake finishes. */
  function shake(done, ms) {
    var my = ++token;
    if (reduce || !gl) { done(); return; }
    ms = ms || 1700;
    if (gc && !gw) sizeGlobe();
    shakeStart = performance.now(); shakeDur = ms;
    gl.classList.remove("shaking"); void gl.offsetWidth;
    gl.style.setProperty("--shake-ms", ms + "ms");
    gl.classList.add("shaking");
    window.setTimeout(function () {
      if (my !== token) return;
      gl.classList.remove("shaking");
      done();
    }, ms);
  }
  window.HGFX = { shake: shake, reduced: reduce };
  start();
})();
