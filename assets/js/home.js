// noxa · home: the intro film, the scroll shots, the live ring, the lantern
(function(){
const N = NOXA, $ = N.$, $$ = N.$$;
N.boot("home");
const W = NoxaPool.mount($("#world"), { shot: "black" });
const intro = $("#intro"), q = new URLSearchParams(location.search);
let seen = false; try { seen = sessionStorage.getItem("noxa:intro") === "1"; } catch (e) {}
const timers = []; let ended = false;
function end(){ if (ended) return; ended = true; timers.forEach(clearTimeout); try { sessionStorage.setItem("noxa:intro", "1"); } catch (e) {} document.body.classList.remove("film"); intro.classList.add("gone"); setTimeout(() => intro.remove(), 900); W.setShot("hero", 1800); setTimeout(liveOnce, 400); }
if (seen || N.RM || q.has("nointro")) { W.setShot("hero", 1); intro.remove(); document.body.classList.remove("film"); ended = true; }
else {
  // the film, no words until the end: a lit tape, darkness pours over it, the horizon wakes, the O rises half dark, the name
  const at = (ms, f) => timers.push(setTimeout(f, ms));
  at(200, () => W.setShot("lit", 1400)); at(2000, () => { W.setShot("pour", 2200); }); at(3900, () => W.setShot("rise", 2600));
  at(4600, () => { for (let i = 0; i < 4; i++) setTimeout(() => { W.ripple(.5 + (Math.random() - .5) * .3, .3 + Math.random() * .4, 1); N.drop(.8 + i * .1); }, i * 380); });
  at(5900, () => intro.classList.add("title")); at(11000, end);
  $("[data-skip]", intro).onclick = end; $("[data-enter]", intro).onclick = () => { N.audio(); N.ambience(true); end(); };
  addEventListener("keydown", e => { if (!ended && (e.key === "Escape" || e.key === "Enter")) end(); });
}
// scroll shots: each section moves the camera
const shotOf = new Map(); $$("[data-shot]").forEach(s => shotOf.set(s, s.dataset.shot));
if ("IntersectionObserver" in window) { const io = new IntersectionObserver(es => { if (!ended) return; es.forEach(e => { if (e.isIntersecting) W.setShot(shotOf.get(e.target), 1800); }); }, { rootMargin: "-45% 0px -45% 0px" }); shotOf.forEach((v, el) => io.observe(el));
  const hero = $(".hero"); new IntersectionObserver(es => { if (ended && es[0].isIntersecting) W.setShot("hero", 1600); }, { rootMargin: "-45% 0px -45% 0px" }).observe(hero); }

// ---------------------------------------------------------------- the live ring
let lastSig = null, firstRead = true;
async function liveOnce(){
  const [p, pr] = await Promise.all([N.api("pool"), N.api("price")]);
  if (p.error) { $("#hlive").textContent = "can't read the ring right now"; $("#hdot").className = "dot red"; $("#hfeed").innerHTML = '<div class="empty">' + N.esc(p.error) + "</div>"; }
  else {
    $("#hdot").className = "dot"; $("#hlive").textContent = "live · " + p.hour + " private txs in the last hour";
    if (firstRead) { N.countTo($("#s1"), p.hour, v => N.num(Math.round(v), 0)); N.countTo($("#s2"), p.day, v => N.num(Math.round(v), 0) + (p.capped ? "+" : "")); } else { $("#s1").textContent = N.num(p.hour, 0); $("#s2").textContent = N.num(p.day, 0) + (p.capped ? "+" : ""); }
    $("#s3").textContent = p.slot ? N.num(p.slot, 0) : "—";
    const max = Math.max(1, ...p.perHour); $("#hbars").innerHTML = p.perHour.map((v, i) => '<i style="height:' + Math.max(1.5, v / max * 100) + '%" title="' + v + " txs, " + (23 - i) + 'h ago"></i>').join("");
    const fresh = []; for (const x of p.last) { if (x.sig === lastSig) break; fresh.push(x.sig); }
    $("#hfeed").innerHTML = p.last.length ? p.last.slice(0, 7).map(x => '<a href="' + N.scan("tx", x.sig) + '" target="_blank" rel="noopener" class="' + (!firstRead && fresh.includes(x.sig) ? "new" : "") + '"><span class="t">' + N.ago(x.t) + "</span><span>" + N.short(x.sig, 8) + '</span><span class="ct">sealed</span></a>').join("") : '<div class="empty">no private transactions in the last day.</div>';
    // a ripple for each transaction we haven't seen yet. the first read lights a few of the latest
    const n = firstRead ? Math.min(5, p.last.length) : Math.min(8, fresh.length);
    for (let i = 0; i < n; i++) setTimeout(() => { W.ripple(); N.drop(); }, 300 + i * 650);
    if (p.last[0]) lastSig = p.last[0].sig; firstRead = false;
  }
  if (pr && pr.sol) $("#s4").textContent = N.usd(pr.sol); else $("#s4").textContent = "—";
}
if (ended) liveOnce(); setInterval(() => { if (!document.hidden && ended) liveOnce(); }, 30000);

// ---------------------------------------------------------------- the lantern: real encryption, in this tab
const sealed = []; let key = null;
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
async function seal(text){ text = String(text || "").trim().slice(0, 40); if (!text) return N.toast("type something to seal");
  key = key || await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt"]); const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  sealed.unshift({ t: new Date(), text, ct: b64([...iv, ...new Uint8Array(ct)]) }); if (sealed.length > 5) sealed.pop(); paint(); N.drop(1.3); }
const hh = d => d.toTimeString().slice(0, 8);
function rowsHTML(plain){ return sealed.map((s, i) => '<div class="row"><span class="dim">' + hh(s.t) + '</span><span class="dim">note ' + (sealed.length - i) + "</span>" + (plain ? '<span class="plain">' + N.esc(s.text) + "</span>" : '<span class="ctr">' + s.ct.slice(0, 34) + "…</span>") + "</div>").join(""); }
function paint(){ const r = $("#lrows"); r.innerHTML = rowsHTML(false) + '<div class="lay2">' + rowsHTML(true) + "</div>"; }
$("#lrows2") && $("#lrows2").remove();
$("#sealbtn").onclick = () => { seal($("#sealin").value); $("#sealin").value = ""; };
$("#sealin").addEventListener("keydown", e => { if (e.key === "Enter") $("#sealbtn").click(); });
seal("my next buy").then(() => seal("where I'm selling")).then(() => seal("my whole bag"));
const lan = $("#lan"); const move = e => { const a = lan.getBoundingClientRect(), r = $("#lrows").getBoundingClientRect(); lan.style.setProperty("--x", (e.clientX - a.left) + "px"); lan.style.setProperty("--y", (e.clientY - a.top) + "px"); const l2 = $(".lay2", lan); if (l2) { l2.style.setProperty("--x", (e.clientX - r.left) + "px"); l2.style.setProperty("--y", (e.clientY - r.top) + "px"); } };
lan.addEventListener("pointermove", move); lan.addEventListener("pointerdown", move); lan.addEventListener("pointerleave", () => { lan.style.setProperty("--x", "-300px"); const l2 = $(".lay2", lan); if (l2) l2.style.setProperty("--x", "-300px"); });

// ---------------------------------------------------------------- the floodlight form
$("#expf").addEventListener("submit", e => { e.preventDefault(); const v = $("#expin").value.trim(); if (!N.isAddr(v)) return N.toast("that isn't a Solana address"); location.href = "/scan?addr=" + encodeURIComponent(v); });
$("[data-use-mine]").onclick = async () => { try { const w = await N.connect(); $("#expin").value = w; } catch (e) { if (e.message !== "cancelled") N.toast(e.message); } };
})();
