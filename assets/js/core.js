// noxa · shared: helpers, the api, the reveal switch, wallets (connect and sign a message, nothing else), the sound, the nav and the terminal
(function(){
const N = window.NOXA = {};
const $ = N.$ = (s, r) => (r || document).querySelector(s), $$ = N.$$ = (s, r) => [...(r || document).querySelectorAll(s)];
N.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
N.short = (a, n) => a ? a.slice(0, n || 4) + "…" + a.slice(-(n || 4)) : "—";
N.num = (v, d) => v == null || isNaN(v) ? "—" : Number(v).toLocaleString("en-US", { maximumFractionDigits: d == null ? 2 : d });
N.big = v => v == null || isNaN(v) ? "—" : v >= 1e9 ? (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? (v / 1e6).toFixed(2) + "M" : v >= 1e3 ? (v / 1e3).toFixed(1) + "K" : N.num(v, v < 1 ? 4 : 2);
N.usd = v => v == null || isNaN(v) ? "—" : "$" + (v >= 1000 ? N.big(v) : v >= 1 ? N.num(v, 2) : Number(v).toPrecision(2));
N.sol = (v, d) => v == null || isNaN(v) ? "—" : N.num(v, d == null ? 3 : d) + " SOL";
N.ago = t => { if (!t) return "—"; const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? Math.floor(s) + "s ago" : s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"; };
N.age = t => { if (!t) return "—"; const d = (Date.now() - t) / 86400e3; return d < 1 ? "under a day" : d < 60 ? Math.floor(d) + " days" : d < 730 ? Math.floor(d / 30) + " months" : (d / 365).toFixed(1) + " years"; };
N.isAddr = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || "");
N.scan = (k, v) => "https://solscan.io/" + k + "/" + v;
N.RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
N.api = async (action, qs, opt) => { try { const r = await fetch("/api/noxa?action=" + action + (qs ? "&" + qs : ""), Object.assign({ headers: { accept: "application/json" }, signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined }, opt || {})); const j = await r.json().catch(() => ({ error: "the server sent something unreadable" })); if (!r.ok && !j.error) j.error = "unavailable right now"; return j; } catch (e) { return { error: "can't reach noxa right now" }; } };
N.copy = (txt, el) => { try { navigator.clipboard.writeText(txt); } catch (e) {} N.toast("copied " + (txt.length > 20 ? N.short(txt, 6) : txt)); if (el) { el.classList.add("ok"); setTimeout(() => el.classList.remove("ok"), 900); } };
N.toast = msg => { let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); } t.textContent = msg; t.classList.add("on"); clearTimeout(N._t); N._t = setTimeout(() => t.classList.remove("on"), 2600); };
// the mark: an O, its left half in the light, its right half in the dark
N.MARK = '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="ml"><rect width="32" height="64"/></clipPath><clipPath id="mr"><rect x="32" width="32" height="64"/></clipPath></defs><circle cx="32" cy="32" r="21" fill="none" stroke="#f1efff" stroke-width="13" clip-path="url(#ml)"/><circle cx="32" cy="32" r="21" fill="none" stroke="#24213a" stroke-width="13" clip-path="url(#mr)"/><circle cx="32" cy="32" r="27.5" fill="none" stroke="#9d94ff" stroke-width="1.2" clip-path="url(#mr)" opacity=".8"/></svg>';
N.store = { get: k => { try { return localStorage.getItem("noxa:" + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem("noxa:" + k, v); } catch (e) {} } };

// ---------------------------------------------------------------- the reveal switch: every amount is redacted until you show it
N.setReveal = v => { document.body.classList.toggle("reveal", v); N.store.set("reveal", v ? "1" : "0"); $$("[data-reveal]").forEach(b => { b.classList.toggle("on", v); const s = $("span", b); if (s) s.textContent = v ? "revealed" : "reveal"; }); };

// ---------------------------------------------------------------- wallets: connect and sign one message. noxa never asks for a key, and never moves funds on its own
const PROV = [["Phantom", () => window.phantom && window.phantom.solana, "https://phantom.com/download"], ["Solflare", () => window.solflare && window.solflare.isSolflare ? window.solflare : null, "https://solflare.com/download"], ["Backpack", () => (window.backpack && window.backpack.solana) || null, "https://backpack.app/download"]];
N.wallet = null; N.provider = null;
N.pickWallet = () => new Promise((ok, no) => { let m = $("#wmodal"); if (!m) { m = document.createElement("div"); m.id = "wmodal"; m.className = "modal"; document.body.appendChild(m); }
  m.innerHTML = '<div class="box"><h3>Connect a wallet</h3><p>It signs one message to make your dark wallet. noxa never sees a key.</p><div class="wl">' + PROV.map(([n, f, url], i) => f() ? '<button data-i="' + i + '">' + n + "<small>detected</small></button>" : '<a href="' + url + '" target="_blank" rel="noopener">' + n + "<small>install ↗</small></a>").join("") + '</div><button class="btn sm" style="margin-top:14px;width:100%" data-x>cancel</button></div>';
  m.classList.add("on"); const close = () => m.classList.remove("on");
  m.onclick = async e => { if (e.target === m || e.target.closest("[data-x]")) { close(); return no(new Error("cancelled")); } const b = e.target.closest("button[data-i]"); if (!b) return;
    const [name, f] = PROV[+b.dataset.i], p = f(); try { const r = await p.connect(); const pk = (r && r.publicKey) || p.publicKey; N.provider = p; N.wallet = pk.toString(); N.store.set("w", name); close(); document.dispatchEvent(new CustomEvent("noxa:wallet")); ok(N.wallet); } catch (err) { close(); no(new Error("you cancelled it in your wallet. nothing happened.")); } }; });
N.connect = async () => N.wallet || N.pickWallet();
N.disconnect = () => { try { N.provider && N.provider.disconnect && N.provider.disconnect(); } catch (e) {} N.wallet = null; N.provider = null; N.dark = null; document.dispatchEvent(new CustomEvent("noxa:wallet")); };
N.signMessage = async text => { if (!N.provider) throw new Error("connect a wallet first"); const bytes = new TextEncoder().encode(text); const r = await N.provider.signMessage(bytes, "utf8"); const sig = r && r.signature ? r.signature : r; return new Uint8Array(sig); };
N.hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
N.sha = async (bytes) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));

// ---------------------------------------------------------------- sound: water at night, written in code. no files
N.sound = { on: N.store.get("sound") !== "off", ctx: null };
N.audio = () => { const S = N.sound; if (!S.on) return null; if (!S.ctx) { try { S.ctx = new (window.AudioContext || window.webkitAudioContext)(); S.out = S.ctx.createGain(); S.out.gain.value = .6; S.out.connect(S.ctx.destination); } catch (e) { return null; } } if (S.ctx.state === "suspended") S.ctx.resume(); return S.ctx; };
function noise(a, sec, brown){ const b = a.createBuffer(1, a.sampleRate * sec, a.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; } return b; }
N.ambience = on => { const a = N.audio(), S = N.sound; if (!a) return; if (on && !S.amb) {
    const g = a.createGain(); g.gain.value = 0; g.connect(S.out);
    const src = a.createBufferSource(); src.buffer = noise(a, 8, true); src.loop = true; const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420; src.connect(lp); lp.connect(g); src.start();
    const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = .07; lg.gain.value = 160; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    const hum = a.createOscillator(), hg = a.createGain(); hum.frequency.value = 55; hum.type = "sine"; hg.gain.value = .05; hum.connect(hg); hg.connect(g); hum.start();
    g.gain.linearRampToValueAtTime(.55, a.currentTime + 3); S.amb = { g, nodes: [src, lfo, hum] };
  } else if (!on && S.amb) { const x = S.amb; x.g.gain.linearRampToValueAtTime(0, a.currentTime + .5); setTimeout(() => x.nodes.forEach(n => { try { n.stop(); } catch (e) {} }), 700); S.amb = null; } };
// a drop into the pool: a soft pitched ping with a little tail
N.drop = (pitch) => { const a = N.audio(); if (!a || !N.sound.amb) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain(), f = (pitch || 1) * (520 + Math.random() * 260);
  o.type = "sine"; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + .08); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1);
  const d = a.createDelay(); d.delayTime.value = .23; const fb = a.createGain(); fb.gain.value = .3; o.connect(g); g.connect(N.sound.out); g.connect(d); d.connect(fb); fb.connect(d); d.connect(N.sound.out); o.start(t); o.stop(t + 1.3); };
N.click = () => { const a = N.audio(); if (!a) return; const t = a.currentTime, o = a.createOscillator(), g = a.createGain(); o.type = "triangle"; o.frequency.value = 1900; g.gain.setValueAtTime(.02, t); g.gain.exponentialRampToValueAtTime(.0001, t + .04); o.connect(g); g.connect(N.sound.out); o.start(t); o.stop(t + .05); };
N.setSound = v => { N.sound.on = v; N.store.set("sound", v ? "on" : "off"); $$("[data-sound]").forEach(b => b.classList.toggle("off", !v)); if (v) { N.audio(); N.ambience(true); } else N.ambience(false); };

// ---------------------------------------------------------------- the terminal
N.cmds = {}; N.def = (name, help, fn) => { N.cmds[name] = { help, fn }; };
N.termHTML = () => '<div class="term"><div class="bar"><i></i><i></i><i></i><span>noxa@dark:~</span><button class="x" aria-label="close">✕</button></div><div class="tb"></div><label class="ln"><span>noxa:~$</span><input spellcheck="false" autocomplete="off" aria-label="terminal"></label></div>';
N.term = root => { const tb = $(".tb", root), inp = $("input", root), hist = []; let hi = 0;
  const T = { print(h, cls){ const d = document.createElement("div"); d.className = "tl " + (cls || ""); d.innerHTML = h; tb.appendChild(d); tb.scrollTop = tb.scrollHeight; return d; }, clear(){ tb.innerHTML = ""; },
    async run(line){ line = String(line || "").trim(); if (!line) return; T.print('<span class="v">noxa:~$</span> ' + N.esc(line)); hist.push(line); hi = hist.length;
      const [c, ...a] = line.split(/\s+/), k = N.cmds[c.toLowerCase()]; if (!k) return T.print("not a command: " + N.esc(c) + '. try <u data-run="help">help</u>', "dim"); try { await k.fn(a, T); } catch (e) { T.print(N.esc(e.message || "failed"), "err"); } } };
  inp.addEventListener("keydown", e => { if (e.key === "Enter") { const v = inp.value; inp.value = ""; T.run(v); } else if (e.key === "ArrowUp") { hi = Math.max(0, hi - 1); inp.value = hist[hi] || ""; e.preventDefault(); } else if (e.key === "ArrowDown") { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ""; e.preventDefault(); }
    else if (e.key === "Tab") { e.preventDefault(); const v = inp.value.toLowerCase(), m = Object.keys(N.cmds).filter(k => k.startsWith(v)); if (m.length === 1) inp.value = m[0] + " "; else if (m.length) T.print(m.join("  "), "dim"); } else if (e.key === "Escape") { N.termOpen(false); } });
  tb.addEventListener("click", e => { const u = e.target.closest("[data-run]"); if (u) T.run(u.dataset.run); else if (!getSelection().toString()) inp.focus(); });
  root.T = T; return T; };
const kv = (k, v) => '<span class="k2">' + k.padEnd(15, ".") + "</span> " + v;
N.def("help", "this list", (a, T) => T.print(Object.entries(N.cmds).map(([k, v]) => '<u data-run="' + k + '">' + k.padEnd(9) + "</u> " + N.esc(v.help)).join("\n"), "pre"));
N.def("clear", "clear the screen", (a, T) => T.clear());
N.def("scan", "scan <wallet>: everything the market can read about it", async (a, T) => { const w = a[0] || N.wallet; if (!N.isAddr(w)) return T.print("scan <wallet address>", "dim"); T.print("lighting it up…", "dim"); const j = await N.api("scan", "addr=" + w); if (j.error) return T.print(N.esc(j.error), "err");
  T.print([kv("wallet", N.short(w, 6)), kv("level", j.level.toUpperCase() + " · " + j.score + "/100"), kv("on show", N.usd(j.total)), kv("bags", (j.bagsBlind ? "—" : j.bagCount) + (j.biggest ? " · biggest " + N.esc(j.biggest.sym || "?") + " " + N.usd(j.biggest.usd) : "")), kv("moves, 7d", String(j.activity.d7)), kv("first funder", j.funder ? N.short(j.funder, 5) : "—"), '<u data-run="open scan ' + w + '">open the full floodlight</u>'].join("\n"), "pre"); });
N.def("pool", "the ring, live: private transactions in the last hour and day", async (a, T) => { const j = await N.api("pool"); if (j.error) return T.print(N.esc(j.error), "err"); T.print([kv("last hour", String(j.hour)), kv("last 24h", j.day + (j.capped ? "+" : "")), kv("slot", N.num(j.slot, 0)), kv("program", N.short(j.program, 6))].join("\n"), "pre"); });
N.def("price", "SOL right now", async (a, T) => { const j = await N.api("price"); T.print(kv("SOL", N.usd(j.sol)), "pre"); });
N.def("open", "open home|app|scan|pool|docs", (a) => { const p = (a[0] || "").toLowerCase(), map = { home: "/", app: "/app", scan: "/scan", pool: "/pool", docs: "/docs" }; if (!map[p]) throw new Error("open home, app, scan, pool or docs"); location.href = map[p] + (p === "scan" && a[1] ? "?addr=" + encodeURIComponent(a[1]) : ""); });
N.def("connect", "connect a wallet", async (a, T) => { const w = await N.connect(); T.print("connected " + N.short(w, 6), "ok"); });
N.def("whoami", "the wallet this tab is using", (a, T) => T.print(N.wallet ? kv("wallet", N.wallet) + "\n" + kv("dark wallet", N.dark ? "made in this tab" : "not made yet") : "nobody yet. <u data-run=\"connect\">connect</u>", "pre"));
N.def("reveal", "show or hide the amounts on this page", (a, T) => { const v = !document.body.classList.contains("reveal"); N.setReveal(v); T.print(v ? "revealed: this is what your viewing key sees" : "redacted again", "dim"); });
N.def("sound", "sound on|off", (a, T) => { const v = a[0] ? a[0] !== "off" : !N.sound.on; N.setSound(v); T.print("sound " + (v ? "on" : "off"), "dim"); });
N.def("ls", "list files", (a, T) => T.print("manifesto.txt  lit.txt  dark.txt", "pre"));
N.def("cat", "read a file", (a, T) => { const f = { "manifesto.txt": "everyone on solana trades in the light.\nwall street moves size in the dark.\nnoxa: trade in public, hold in the dark.", "lit.txt": "lit: your wallet, the coin going in, the coin coming out.", "dark.txt": "dark: your size, your bags, what you send to whom inside the pool." }[a[0]]; T.print(f ? N.esc(f) : "cat: no such file", f ? "pre" : "err"); });
N.def("date", "the time, in utc", (a, T) => T.print(new Date().toUTCString()));
N.def("about", "what noxa is", (a, T) => T.print("noxa is the dark pool for Solana. your wallet still trades in public, but your size goes dark: bags held inside Solana Privacy Rings, readable only with a viewing key made in your own tab."));
N.def("intro", "play the intro again", () => { try { sessionStorage.removeItem("noxa:intro"); } catch (e) {} location.href = "/"; });
N.termOpen = (v) => { const p = $("#termpop"); if (!p) return; p.classList.toggle("on", v); if (v) setTimeout(() => $("input", p).focus(), 60); };

// ---------------------------------------------------------------- page chrome
N.boot = (page) => {
  document.body.dataset.page = page; $$("[data-mark]").forEach(el => { el.innerHTML = N.MARK; });
  N.setReveal(N.store.get("reveal") === "1");
  $$("[data-reveal]").forEach(b => b.addEventListener("click", () => { const v = !document.body.classList.contains("reveal"); N.setReveal(v); N.click(); N.toast(v ? "revealed: this is what your viewing key sees" : "redacted again"); }));
  $$("[data-sound]").forEach(b => { b.classList.toggle("off", !N.sound.on); b.addEventListener("click", () => N.setSound(!N.sound.on)); });
  // the first tap anywhere lets the sound in (browsers need one)
  const wake = () => { removeEventListener("pointerdown", wake); removeEventListener("keydown", wake); if (N.sound.on) { N.audio(); N.ambience(true); } }; addEventListener("pointerdown", wake); addEventListener("keydown", wake);
  // nav: solid on scroll, a progress line, the current link
  const top = $(".top"); if (top) { const sc = () => { top.classList.toggle("solid", scrollY > 30); const h = document.documentElement.scrollHeight - innerHeight; top.style.setProperty("--p", (h > 0 ? scrollY / h * 100 : 0) + "%"); }; addEventListener("scroll", sc, { passive: true }); sc();
    $$(".top .links a").forEach(a => { if (a.getAttribute("href") === location.pathname) a.classList.add("on"); }); }
  // wallet button: connect, or tap twice to disconnect
  $$("[data-wallet]").forEach(b => { const paint = () => { b.textContent = N.wallet ? N.short(N.wallet, 4) : "connect"; }; paint(); document.addEventListener("noxa:wallet", paint);
    b.addEventListener("click", async () => { if (N.wallet) { if (b._arm) { N.disconnect(); N.toast("disconnected"); } else { b._arm = 1; N.toast("tap again to disconnect"); setTimeout(() => { b._arm = 0; }, 3000); } return; } try { await N.connect(); } catch (e) { if (e.message !== "cancelled") N.toast(e.message); } }); });
  // reveal on scroll
  if ("IntersectionObserver" in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }); $$(".rv").forEach(el => io.observe(el)); } else $$(".rv").forEach(el => el.classList.add("in"));
  // film grain, drawn once
  const g = document.createElement("canvas"); g.className = "grain"; g.width = g.height = 220; const gc = g.getContext("2d"), im = gc.createImageData(220, 220); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } gc.putImageData(im, 0, 0); document.body.appendChild(g);
  // the terminal: press / anywhere
  const fab = document.createElement("button"); fab.id = "termfab"; fab.setAttribute("aria-label", "terminal"); fab.textContent = ">_"; const pop = document.createElement("div"); pop.id = "termpop"; pop.innerHTML = N.termHTML(); document.body.append(fab, pop);
  const T = N.term(pop); T.print('the dark pool for Solana. type <u data-run="help">help</u>, or <u data-run="scan">scan &lt;wallet&gt;</u>', "dim");
  fab.onclick = () => N.termOpen(!pop.classList.contains("on")); $(".x", pop).onclick = () => N.termOpen(false);
  addEventListener("keydown", e => { if (e.key === "/" && !e.target.closest("input,textarea,select")) { e.preventDefault(); N.termOpen(true); } });
  document.addEventListener("click", e => { const c = e.target.closest("[data-copy]"); if (c) { e.preventDefault(); N.copy(c.dataset.copy, c); } });
  // count-ups
  N.countTo = (el, to, fmt, ms) => { if (to == null || isNaN(to)) { el.textContent = "—"; return; } if (N.RM) { el.textContent = fmt(to); return; } const t0 = performance.now(), from = 0; const f = now => { const k = Math.min(1, (now - t0) / (ms || 1200)), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
};
})();
