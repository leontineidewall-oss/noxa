// noxa · the floodlight: everything anyone can read about a wallet, from chain, right now
(function(){
const N = NOXA, $ = N.$; N.boot("scan");
const W = NoxaPool.mount($("#world"), { shot: "low" });
const WHY = { floodlit: "Every bag, every size and where the money came from are on show. Anyone can copy you, front-run you, or wait for you to sell.", "lit up": "Most of what you hold and how you move can be read in a minute. Size is the part people copy.", visible: "Some of it is on show. Enough to follow you once you start moving size.", dim: "Not much on show right now. Holding through the pool keeps it that way as you grow." };
let cur = null;
async function run(addr){
  addr = (addr || "").trim(); if (!N.isAddr(addr)) { $("#st").textContent = "that isn't a Solana address"; return; }
  $("#addr").value = addr; history.replaceState(null, "", "/scan?addr=" + addr); $("#st").textContent = "lighting it up…"; $("#go").disabled = true; W.setShot("surface", 1400);
  const j = await N.api("scan", "addr=" + encodeURIComponent(addr)); $("#go").disabled = false;
  if (j.error) { $("#st").textContent = j.error; return; } cur = j; $("#st").textContent = "read " + new Date(j.t).toLocaleTimeString() + " · straight from chain"; paint(j);
  for (let i = 0; i < Math.min(6, 1 + Math.round(j.score / 20)); i++) setTimeout(() => { W.ripple(.5 + (Math.random() - .5) * .5, .4 + Math.random() * .4, 1.2); N.drop(.7); }, i * 260);
}
function paint(j){
  $("#res").classList.add("on"); $("#who").textContent = N.short(j.addr, 6);
  const L = $("#lvl"); L.textContent = j.level; L.className = "lvl " + j.level.replace(" ", "-"); $("#why").textContent = WHY[j.level] || "—";
  N.countTo($("#sc"), j.score, v => Math.round(v)); $("#arc").setAttribute("stroke-dasharray", (j.score / 100 * 326.7).toFixed(1) + " 400"); $("#arc").style.transition = "stroke-dasharray 1.2s cubic-bezier(.2,.8,.2,1)";
  N.countTo($("#c1"), j.total, N.usd); if (j.bagsBlind) $("#c1").parentNode.querySelector(".sub").textContent = "sol only"; $("#c2").textContent = N.sol(j.sol, 2); $("#c2s").textContent = j.solUsd != null ? N.usd(j.solUsd) : "—";
  $("#c3").textContent = j.bagsBlind ? "—" : N.num(j.bagCount, 0); $("#c3s").textContent = j.bagsBlind ? "can't read coins right now" : j.pricedCount + " with a price";
  $("#c4").textContent = j.biggest ? (j.biggest.sym || "?") : "—"; $("#c4s").textContent = j.biggest ? N.usd(j.biggest.usd) + (j.biggest.share != null ? " · " + Math.round(j.biggest.share * 100) + "% of it" : "") : "—";
  $("#c5").textContent = N.num(j.activity.d1, 0); $("#c6").textContent = N.num(j.activity.d7, 0) + (j.activity.more && j.activity.d7 >= j.activity.seen ? "+" : ""); $("#c6s").textContent = j.activity.more ? "1000+ in history" : j.activity.seen + " in history";
  $("#c7").textContent = j.firstSeen ? N.age(j.firstSeen) : "—"; $("#c7s").textContent = j.firstSeen ? new Date(j.firstSeen).toISOString().slice(0, 10) : (j.activity.more ? "too much history to reach" : "—");
  $("#c8").innerHTML = j.funder ? '<a href="' + N.scan("account", j.funder) + '" target="_blank" rel="noopener" style="text-decoration:none">' + N.short(j.funder, 4) + "</a>" : "—"; $("#c8s").textContent = j.funder ? "linked to you, on chain" : (j.activity.more ? "too much history to reach" : "who paid for it first");
  $("#bags").innerHTML = j.bags.length ? j.bags.map(b => { const nm = b.sym || N.short(b.mint, 4); const im = b.img ? '<img class="bagimg" src="' + N.esc(b.img) + '" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'">' : '<span class="bagimg" style="display:inline-block"></span>';
      return "<tr><td>" + im + (b.url ? '<a href="' + N.esc(b.url) + '" target="_blank" rel="noopener">' + N.esc(nm) + "</a>" : N.esc(nm)) + (b.name && b.name !== b.sym ? ' <span class="dim">' + N.esc(b.name).slice(0, 22) + "</span>" : "") + '</td><td class="r">' + N.big(b.amount) + '</td><td class="r">' + N.usd(b.usd) + '</td><td class="r hide-s"><span class="ct">sealed</span></td></tr>'; }).join("")
    : '<tr><td colspan="4"><div class="empty">' + (j.bagsBlind ? "can't read this wallet's coins right now. SOL, moves and funder above are live." : "no coins in this wallet right now.") + "</div></td></tr>";
}
// the share card: drawn from the real scan, saved as a png
async function card(){ if (!cur) return; await document.fonts.ready; const j = cur, c = document.createElement("canvas"); c.width = 1200; c.height = 630; const x = c.getContext("2d");
  x.fillStyle = "#040406"; x.fillRect(0, 0, 1200, 630); const g = x.createRadialGradient(930, 300, 0, 930, 300, 520); g.addColorStop(0, "rgba(157,148,255,.22)"); g.addColorStop(1, "rgba(157,148,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 1200, 630);
  x.fillStyle = "rgba(201,195,255,.5)"; x.fillRect(0, 470, 1200, 1.5);
  const R = 120, mx = 930, my = 290; x.lineWidth = 66; x.save(); x.beginPath(); x.rect(mx - 200, 0, 200, 630); x.clip(); x.shadowColor = "rgba(241,239,255,.5)"; x.shadowBlur = 50; x.strokeStyle = "#f1efff"; x.beginPath(); x.arc(mx, my, R, 0, Math.PI * 2); x.stroke(); x.restore();
  x.save(); x.beginPath(); x.rect(mx, 0, 220, 630); x.clip(); x.strokeStyle = "#1c1a2e"; x.beginPath(); x.arc(mx, my, R, 0, Math.PI * 2); x.stroke(); x.lineWidth = 2; x.strokeStyle = "rgba(157,148,255,.8)"; x.beginPath(); x.arc(mx, my, R + 38, -Math.PI / 2, Math.PI / 2); x.stroke(); x.restore();
  x.fillStyle = "#8d8aa0"; x.font = "500 20px MO, monospace"; x.fillText("NOXA · THE FLOODLIGHT · " + N.short(j.addr, 6), 70, 92);
  x.fillStyle = "#fff"; x.font = "800 118px MS, sans-serif"; x.fillText(j.level, 64, 238);
  x.font = "700 30px MO, monospace"; x.fillStyle = "#c9c3ff"; x.fillText(j.score + "/100 lit", 70, 296);
  const st = [["on show", N.usd(j.total)], ["bags", j.bagsBlind ? "—" : String(j.bagCount)], ["moves 7d", String(j.activity.d7)], ["first funder", j.funder ? "on show" : "—"]];
  st.forEach(([k, v], i) => { x.fillStyle = "#8d8aa0"; x.font = "500 17px MO, monospace"; x.fillText(k.toUpperCase(), 70 + i * 190, 376); x.fillStyle = "#eceaf4"; x.font = "700 30px MO, monospace"; x.fillText(v, 70 + i * 190, 414); });
  x.fillStyle = "#eceaf4"; x.font = "800 40px MS, sans-serif"; x.fillText("Trade in public.", 70, 545); x.fillStyle = "#9d94ff"; x.fillText("Hold in the dark.", 420, 545);
  x.fillStyle = "#56536a"; x.font = "500 17px MO, monospace"; x.fillText("read from chain " + new Date(j.t).toISOString().slice(0, 16).replace("T", " ") + " utc", 70, 590);
  const a = document.createElement("a"); a.download = "noxa-" + j.addr.slice(0, 6) + ".png"; a.href = c.toDataURL("image/png"); document.body.appendChild(a); a.click(); a.remove(); N.toast("card saved"); }
$("#f").addEventListener("submit", e => { e.preventDefault(); run($("#addr").value); });
$("#mine").onclick = async () => { try { run(await N.connect()); } catch (e) { if (e.message !== "cancelled") N.toast(e.message); } };
$("#card").onclick = card; $("#share").onclick = () => cur && N.copy(location.origin + "/scan?addr=" + cur.addr);
const a0 = new URLSearchParams(location.search).get("addr"); if (a0) run(a0);
})();
