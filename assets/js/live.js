// noxa · the pool, live. one ripple per real ring transaction
(function(){
const N = NOXA, $ = N.$; N.boot("pool");
const W = NoxaPool.mount($("#world"), { shot: "pool" });
let last = null, first = true;
async function read(){
  const p = await N.api("pool");
  if (p.error) { $("#ldot").className = "dot red"; $("#ltxt").textContent = "can't read the ring right now · trying again in 30s"; if (first) $("#feed").innerHTML = '<div class="empty">' + N.esc(p.error) + "</div>"; return; }
  $("#ldot").className = "dot"; $("#ltxt").textContent = "live · read " + new Date(p.t).toLocaleTimeString();
  $("#p1").textContent = N.num(p.hour, 0); $("#p2").textContent = N.num(p.day, 0) + (p.capped ? "+" : ""); $("#p2s").textContent = p.capped ? "more than we count" : "read from chain";
  const mx = Math.max(...p.perHour), hi = p.perHour.indexOf(mx); $("#p3").textContent = mx ? N.num(mx, 0) : "—"; $("#p3s").textContent = mx ? (23 - hi === 0 ? "this hour" : (23 - hi) + "h ago") : "—";
  $("#p4").textContent = p.slot ? N.num(p.slot, 0) : "—"; $("#p4s").textContent = "solana mainnet";
  $("#bars").innerHTML = p.perHour.map((v, i) => '<i style="height:' + Math.max(1.5, v / Math.max(1, mx) * 100) + '%" title="' + v + " txs, " + (23 - i) + 'h ago"></i>').join("");
  const fresh = []; for (const x of p.last) { if (x.sig === last) break; fresh.push(x.sig); }
  $("#feed").innerHTML = p.last.length ? p.last.map(x => '<a href="' + N.scan("tx", x.sig) + '" target="_blank" rel="noopener" class="' + (!first && fresh.includes(x.sig) ? "new" : "") + '"><span class="t">' + N.ago(x.t) + "</span><span>" + N.short(x.sig, 10) + '</span><span class="ct">sealed</span></a>').join("") : '<div class="empty">no private transactions in the last day.</div>';
  $("#prog").textContent = p.program; $("#sol").href = N.scan("account", p.program); $("#cp").onclick = () => N.copy(p.program);
  const n = first ? Math.min(8, p.last.length) : Math.min(10, fresh.length); for (let i = 0; i < n; i++) setTimeout(() => { W.ripple(); N.drop(); }, 200 + i * 520);
  if (p.last[0]) last = p.last[0].sig; first = false;
}
read(); setInterval(() => { if (!document.hidden) read(); }, 30000);
})();
