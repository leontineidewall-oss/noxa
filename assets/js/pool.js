// noxa · the world: a dark pool at night. a lit trade tape on the far wall, darkness pouring over it from the right,
// a violet horizon, the half-dark O rising like a moon, and black water that ripples once for every private transaction.
(function(){
const P = window.NoxaPool = {};
const TAU = Math.PI * 2, lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
// a shot is where everything sits. the world eases between shots
const SHOTS = {
  black:  { hz: .62, moonY: 1.25, moonX: .5, moonR: .11, tape: 0, dark: 0, glow: 0, water: 0, dust: 0 },
  lit:    { hz: .62, moonY: 1.25, moonX: .5, moonR: .11, tape: 1, dark: 0, glow: .15, water: .5, dust: .4 },
  pour:   { hz: .62, moonY: 1.25, moonX: .5, moonR: .11, tape: 1, dark: .55, glow: .5, water: .8, dust: .6 },
  rise:   { hz: .62, moonY: .3, moonX: .5, moonR: .1, tape: .9, dark: .55, glow: 1, water: 1, dust: 1 },
  hero:   { hz: .66, moonY: .3, moonX: .83, moonR: .095, tape: .8, dark: .55, glow: 1, water: 1, dust: 1 },
  low:    { hz: .5, moonY: .2, moonX: .87, moonR: .062, tape: .45, dark: .7, glow: .7, water: 1, dust: .8 },
  deep:   { hz: .3, moonY: .14, moonX: .9, moonR: .048, tape: .2, dark: .85, glow: .45, water: 1, dust: .6 },
  surface:{ hz: .58, moonY: .22, moonX: .86, moonR: .07, tape: .5, dark: .62, glow: .9, water: 1, dust: 1 },
  pool:   { hz: .42, moonY: .2, moonX: .84, moonR: .065, tape: .3, dark: .7, glow: .8, water: 1, dust: .8 },
};
P.SHOTS = SHOTS;
P.mount = (canvas, opts) => {
  opts = opts || {}; const ctx = canvas.getContext("2d"), RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W = 0, H = 0, dpr = 1, t = 0, last = performance.now(), run = true, mx = .5, my = .5;
  const cur = Object.assign({}, SHOTS[opts.shot || "hero"]); let from = Object.assign({}, cur), to = cur, k = 1, dur = 1;
  const up = document.createElement("canvas"), uc = up.getContext("2d"), tape = document.createElement("canvas"), tc = tape.getContext("2d");
  const ripples = [], dust = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, s: Math.random() * TAU }));
  // the tape: rows of trades in the light. words and bars only: the sizes are bars on purpose
  let rows = [], tapeOff = 0; const SY = ["BUY", "SELL", "SWAP", "BUY", "SELL"];
  const mkRow = () => ({ side: SY[Math.random() * SY.length | 0], a: .25 + Math.random() * .75, b: .2 + Math.random() * .6, c: Math.random() < .4, w: 3 + (Math.random() * 6 | 0), wl: 4 + (Math.random() * 4 | 0) });
  function size(){ dpr = Math.min(opts.dpr || 1.5, devicePixelRatio || 1); W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; canvas.width = W * dpr | 0; canvas.height = H * dpr | 0; up.width = canvas.width; up.height = canvas.height; tape.width = Math.max(1, W * .62 * dpr | 0); tape.height = Math.max(1, H * dpr | 0);
    rows = Array.from({ length: Math.ceil(H / 26) + 3 }, mkRow); }
  size(); addEventListener("resize", size);
  addEventListener("pointermove", e => { mx = e.clientX / W; my = e.clientY / H; }, { passive: true });
  P.setShot = (name, ms) => { const s = SHOTS[name] || name; from = Object.assign({}, cur); to = s; k = 0; dur = RM ? 1 : (ms || 1600); };
  // a ring transaction lands in the water. x in 0..1 across, z in 0..1 from horizon to near
  P.ripple = (x, z, strength) => { ripples.push({ x: x == null ? .15 + Math.random() * .7 : x, z: z == null ? .25 + Math.random() * .6 : z, r: 0, a: strength || 1 }); if (ripples.length > 40) ripples.shift(); };
  P.pause = v => { run = !v; if (run) { last = performance.now(); requestAnimationFrame(frame); } };
  P.state = cur;
  canvas.addEventListener("pointerdown", e => { const hz = cur.hz * H; if (e.clientY > hz) { const z = (e.clientY - hz) / (H - hz); P.ripple(e.clientX / W, z, 1.2); window.NOXA && NOXA.drop && NOXA.drop(1.2 - z * .5); } });
  document.addEventListener("visibilitychange", () => { if (document.hidden) run = false; else if (!run) { run = true; last = performance.now(); requestAnimationFrame(frame); } });

  function drawTape(c, w, h, alpha, dark){
    c.clearRect(0, 0, w, h); if (alpha <= 0) return; const s = dpr, rh = 26 * s, x0 = 22 * s; c.save(); c.globalAlpha = alpha;
    c.font = 600 * 1 + " " + (10.5 * s) + "px MO, ui-monospace, monospace"; c.textBaseline = "middle";
    const off = (tapeOff * s) % rh;
    rows.forEach((r, i) => { const y = i * rh - off + rh * .5; if (y < -rh || y > h + rh) return; const depth = 1 - Math.abs(y / h - .45) * 1.1, a = clamp(depth, .12, 1);
      c.fillStyle = "rgba(236,234,244," + (.55 * a) + ")"; c.fillText(r.side, x0, y);
      c.fillStyle = "rgba(236,234,244," + (.22 * a) + ")"; for (let j = 0; j < r.wl; j++) c.fillRect(x0 + 48 * s + j * 7 * s, y - 3 * s, 5 * s, 6 * s);
      const bx = x0 + 48 * s + 9 * 7 * s; c.fillStyle = r.side === "SELL" ? "rgba(255,160,170," + (.62 * a) + ")" : "rgba(246,244,255," + (.7 * a) + ")"; c.fillRect(bx, y - 4 * s, r.a * (w * .34), 8 * s);
      c.fillStyle = "rgba(236,234,244," + (.3 * a) + ")"; c.fillRect(bx + w * .36, y - 3 * s, r.b * (w * .14), 6 * s);
      if (r.c) { c.strokeStyle = "rgba(236,234,244," + (.25 * a) + ")"; c.lineWidth = s; c.strokeRect(bx + w * .53, y - 5 * s, 34 * s, 10 * s); } });
    // the light over the tape: it's a lit room, so a warm-white wash from the left
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "rgba(255,255,255,.05)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // darkness pours in from the right. its edge is soft and moves like ink
    if (dark > 0) { c.globalCompositeOperation = "destination-out"; const edge = w * (1 - dark); c.beginPath(); c.moveTo(w, 0); c.lineTo(edge, 0);
      for (let y = 0; y <= h; y += 12 * s) c.lineTo(edge + Math.sin(y / (70 * s) + t * .7) * 26 * s + Math.sin(y / (23 * s) - t * 1.3) * 9 * s, y);
      c.lineTo(w, h); c.closePath(); const dg = c.createLinearGradient(edge - 90 * s, 0, edge + 60 * s, 0); dg.addColorStop(0, "rgba(0,0,0,0)"); dg.addColorStop(.6, "rgba(0,0,0,1)"); c.fillStyle = "#000"; c.fill();
      c.fillStyle = dg; c.fillRect(edge - 120 * s, 0, 200 * s, h); c.globalCompositeOperation = "source-over";
      // what goes into the dark is still there: outlines, violet, no sizes
      c.globalAlpha = alpha * .9; rows.forEach((r, i) => { const y = i * rh - off + rh * .5, bx = x0 + 48 * s + 9 * 7 * s, ex = bx + r.a * (w * .34); if (ex < edge + 30 * s) return;
        const sx = Math.max(bx, edge + 30 * s); c.strokeStyle = "rgba(157,148,255,.22)"; c.lineWidth = s; c.setLineDash([3 * s, 4 * s]); c.strokeRect(sx, y - 4 * s, ex - sx, 8 * s); c.setLineDash([]); }); }
    c.restore(); }

  function drawMoon(c, x, y, R, glow){
    const s = dpr, lw = R * .56; c.save();
    if (glow > 0) { const g = c.createRadialGradient(x, y, R * .4, x, y, R * 3.4); g.addColorStop(0, "rgba(157,148,255," + (.16 * glow) + ")"); g.addColorStop(1, "rgba(157,148,255,0)"); c.fillStyle = g; c.fillRect(x - R * 3.5, y - R * 3.5, R * 7, R * 7); }
    // the lit half
    c.save(); c.beginPath(); c.rect(x - R * 2, y - R * 2, R * 2, R * 4); c.clip(); c.shadowColor = "rgba(241,239,255,.55)"; c.shadowBlur = 40 * s; c.strokeStyle = "#f1efff"; c.lineWidth = lw; c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke(); c.restore();
    // the dark half, with a cold rim
    c.save(); c.beginPath(); c.rect(x, y - R * 2, R * 2, R * 4); c.clip(); c.strokeStyle = "#1c1a2e"; c.lineWidth = lw; c.beginPath(); c.arc(x, y, R, 0, TAU); c.stroke();
    c.strokeStyle = "rgba(157,148,255,.75)"; c.lineWidth = 1.3 * s; c.beginPath(); c.arc(x, y, R + lw / 2 + 4 * s, -Math.PI / 2, Math.PI / 2); c.stroke();
    c.strokeStyle = "rgba(157,148,255,.25)"; c.beginPath(); c.arc(x, y, R - lw / 2 - 2 * s, -Math.PI / 2, Math.PI / 2); c.stroke(); c.restore();
    // the seam
    const sg = c.createLinearGradient(x - 10 * s, 0, x + 10 * s, 0); sg.addColorStop(0, "rgba(241,239,255,0)"); sg.addColorStop(.5, "rgba(157,148,255,.5)"); sg.addColorStop(1, "rgba(28,26,46,0)"); c.fillStyle = sg; c.fillRect(x - 10 * s, y - R - lw / 2, 20 * s, lw); c.fillRect(x - 10 * s, y + R - lw / 2, 20 * s, lw);
    c.restore(); }

  function frame(now){
    if (!run) return; const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; t += RM ? dt * .2 : dt;
    if (k < 1) { k = Math.min(1, k + dt * 1000 / dur); const e = ease(k); for (const key in to) cur[key] = lerp(from[key], to[key], e); }
    const s = dpr, cw = canvas.width, ch = canvas.height, hz = cur.hz * ch;
    tapeOff += dt * (RM ? 3 : 14); const rh = 26; if (tapeOff > rh * 4) { tapeOff -= rh; rows.shift(); rows.push(mkRow()); }
    // ---------- the sky and the far wall, drawn to the "up" layer so the water can mirror it
    uc.setTransform(1, 0, 0, 1, 0, 0); uc.fillStyle = "#040406"; uc.fillRect(0, 0, cw, hz + 2);
    const px = (mx - .5) * 18 * s, py = (my - .5) * 10 * s;
    drawTape(tc, tape.width, tape.height, cur.tape, cur.dark);
    if (cur.tape > 0) { const th = hz * .92; uc.save(); uc.globalAlpha = 1; uc.drawImage(tape, 0, 0, tape.width, tape.height * (th / ch), px * .4, hz - th, tape.width, th); const fade = uc.createLinearGradient(0, hz - th, 0, hz); fade.addColorStop(0, "#040406"); fade.addColorStop(.35, "rgba(4,4,6,0)"); fade.addColorStop(1, "rgba(4,4,6,0)"); uc.fillStyle = fade; uc.fillRect(0, hz - th, cw, th); uc.restore(); }
    // the horizon: a cold violet line, brightest under the moon
    if (cur.glow > 0) { const mxp = cur.moonX * cw; uc.save(); uc.translate(mxp, hz); uc.scale(1, .32); const hg = uc.createRadialGradient(0, 0, 0, 0, 0, cw * .6); hg.addColorStop(0, "rgba(157,148,255," + (.24 * cur.glow) + ")"); hg.addColorStop(.5, "rgba(157,148,255," + (.07 * cur.glow) + ")"); hg.addColorStop(1, "rgba(157,148,255,0)"); uc.fillStyle = hg; uc.fillRect(-cw * 1.5, -cw * .62, cw * 3, cw * .62); uc.restore();
      uc.fillStyle = "rgba(201,195,255," + (.55 * cur.glow) + ")"; uc.fillRect(0, hz - 1 * s, cw, 1 * s); }
    // on a phone the moon sits up in the corner, clear of the words
    const mob = W < 700 && cur.moonX > .6, mX = mob ? .84 : cur.moonX, mY = mob ? Math.min(cur.moonY, .1) : cur.moonY;
    drawMoon(uc, mX * cw + px, mY * ch + py, cur.moonR * Math.min(cw, ch * 1.4) * (mob ? .8 : 1), cur.glow);
    // ---------- compose: the sky, then the water mirroring it
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = "#040406"; ctx.fillRect(0, 0, cw, ch); ctx.drawImage(up, 0, 0, cw, hz + 1, 0, 0, cw, hz + 1);
    const wh = ch - hz; if (cur.water > 0 && wh > 2) { ctx.save(); ctx.globalAlpha = .5 * cur.water; const step = 3 * s;
      for (let y = 0; y < wh; y += step) { const z = y / wh, src = hz - y * .9 - 1, amp = (2 + z * 26) * s, dx = Math.sin(y / (9 * s) * (1 - z * .6) + t * 1.4) * amp + Math.sin(y / (31 * s) - t * .8) * amp * .5; if (src < 0) break; ctx.drawImage(up, 0, src, cw, step, dx, hz + y, cw, step + 1); }
      ctx.restore();
      const wg = ctx.createLinearGradient(0, hz, 0, ch); wg.addColorStop(0, "rgba(4,4,6,.15)"); wg.addColorStop(.5, "rgba(4,4,6,.6)"); wg.addColorStop(1, "rgba(4,4,6,.95)"); ctx.fillStyle = wg; ctx.fillRect(0, hz, cw, wh);
      // perspective lines on the water, faint
      ctx.strokeStyle = "rgba(157,148,255,.05)"; ctx.lineWidth = s; for (let i = 1; i < 9; i++) { const z = Math.pow(i / 9, 1.8), y = hz + z * wh; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(cw, y); ctx.stroke(); }
      // ripples: one per private transaction, in perspective
      for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.r += dt * (RM ? 60 : 150) * s; r.a -= dt * .32; if (r.a <= 0) { ripples.splice(i, 1); continue; }
        const zz = Math.pow(r.z, 1.6), y = hz + zz * wh, sc = .25 + zz * 1.4, x = r.x * cw;
        for (let j = 0; j < 3; j++) { const rr = r.r * sc - j * 14 * s * sc; if (rr <= 0) continue; ctx.strokeStyle = "rgba(201,195,255," + (r.a * (.5 - j * .14)) + ")"; ctx.lineWidth = (1.4 - j * .3) * s; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * .22, 0, 0, TAU); ctx.stroke(); } } }
    // dust in the cold light
    if (cur.dust > 0) { for (const d of dust) { d.y -= dt * .006 * d.z; d.x += Math.sin(t * .3 + d.s) * dt * .002; if (d.y < -.02) { d.y = 1.02; d.x = Math.random(); } const a = (.18 + .3 * Math.sin(t * 1.3 + d.s) ** 2) * cur.dust * d.z; ctx.fillStyle = "rgba(201,195,255," + a + ")"; ctx.fillRect(d.x * cw + px * d.z, d.y * ch, 1.6 * s * d.z, 1.6 * s * d.z); } }
    // vignette
    const vg = ctx.createRadialGradient(cw / 2, ch * .45, Math.min(cw, ch) * .3, cw / 2, ch * .5, Math.max(cw, ch) * .8); vg.addColorStop(0, "rgba(4,4,6,0)"); vg.addColorStop(1, "rgba(4,4,6,.85)"); ctx.fillStyle = vg; ctx.fillRect(0, 0, cw, ch);
    if (opts.onFrame) opts.onFrame(cur, t);
    requestAnimationFrame(frame); }
  requestAnimationFrame(frame);
  return P; };
})();
