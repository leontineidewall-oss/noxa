// noxa · the dark wallet. connect, sign once, then hold dark, move dark, step out. every private action goes through rings.js
(function(){
const N = NOXA, R = NoxaRings, $ = N.$, $$ = N.$$; N.boot("app");
const W = NoxaPool.mount($("#world"), { shot: "deep" });
const q = new URLSearchParams(location.search), sealTo = q.get("seal");
let mode = sealTo ? "seal" : "shield", hold = null, dark = null;
const MODES = {
  shield: { btn: "hold dark", d: "From your public wallet into the pool. The deposit is public. What you hold after is sealed.", to: null, pa: "this deposit: wallet, coin, amount", pb: "your balance inside, from here on" },
  seal: { btn: "move dark", d: "Inside the pool, to another dark wallet. A zero-knowledge proof says it adds up. Nobody sees how much, or which coin.", to: ["to (their wallet)", "they must have opened their receive door"], pa: "that the pool was used", pb: "the amount, the coin, the receiver" },
  unshield: { btn: "step out", d: "Out of the pool to any public wallet. Coming out is public, like going in.", to: ["to (a public wallet)", "your own wallet by default"], pa: "this withdrawal: wallet, coin, amount", pb: "whatever you leave inside" },
};
// ---------------------------------------------------------------- the ring status, honest
function ringStatus(){ if (R.installed) { $("#rdot").className = "dot"; $("#rtxt").textContent = "connected to Solana Privacy Rings · " + N.short(R.PROGRAM, 6); }
  else { $("#rdot").className = "dot off"; $("#rtxt").innerHTML = "the ring connection isn't installed in this build yet · program <u data-copy=\"" + R.PROGRAM + "\">" + N.short(R.PROGRAM, 6) + "</u>"; } }
ringStatus();
const say = (el, msg, kind) => { el.className = "status on " + (kind || ""); el.textContent = msg; };
// ---------------------------------------------------------------- setup steps
function paint(){
  const w = N.wallet; $("#q1").classList.toggle("done", !!w); $("#b1").textContent = w ? N.short(w, 4) : "connect"; $("#q1s").textContent = w ? "connected" : "Phantom, Solflare or Backpack";
  $("#b2").disabled = !w || !!dark; $("#q2").classList.toggle("done", !!dark); $("#q2s").textContent = dark ? "made in this tab · never stored" : "sign one message. free, moves nothing";
  $("#b3").disabled = !dark || dark.registered === true; $("#q3").classList.toggle("done", dark && dark.registered === true); $("#q3s").textContent = dark && dark.registered === true ? "open" : "so others can send to you in the dark";
  $("#d1").textContent = w ? N.short(w, 6) : "—"; $("#d2").textContent = dark ? dark.fingerprint : "—"; $("#d3").textContent = dark && dark.address ? N.short(dark.address, 6) : "—";
  $("#d4").textContent = dark ? (dark.registered === true ? "open" : dark.registered === false ? "closed" : "—") : "—";
  $("#reclink").disabled = !(dark && dark.address); $("#sync").disabled = !dark; $("#send").disabled = !w;
  if (!w) { $("#coin").innerHTML = '<option value="">connect a wallet first</option>'; $("#avail").textContent = "—"; $("#exp").innerHTML = '<div class="empty">connect to see what trackers read about this wallet.</div>'; }
}
document.addEventListener("noxa:wallet", () => { if (!N.wallet) { dark = null; hold = null; } paint(); if (N.wallet) loadHoldings(); });
$("#b1").onclick = async () => { if (N.wallet) return; try { await N.connect(); } catch (e) { if (e.message !== "cancelled") say($("#sst"), e.message, "warn"); } };
$("#b2").onclick = async () => { try { say($("#sst"), "check your wallet: it's asking you to sign one message. it moves nothing."); const sig = await N.signMessage(R.MESSAGE); dark = await R.derive(sig); N.dark = dark; paint(); syncBal();
    say($("#sst"), "your dark wallet exists, in this tab. viewing key " + dark.fingerprint + ". close the tab and it's gone; sign again to bring it back.", "ok"); W.ripple(.5, .5, 1.4); N.drop(1); }
  catch (e) { say($("#sst"), /reject|cancel|denied/i.test(e.message || "") ? "you cancelled it in your wallet. nothing happened." : (e.message || "your wallet couldn't sign"), "warn"); } };
$("#b3").onclick = async () => { try { await R.register(dark, ctx()); dark.registered = true; paint(); say($("#sst"), "your receive door is open.", "ok"); } catch (e) { say($("#sst"), e.message, "warn"); } };
$("#reclink").onclick = () => dark && dark.address && N.copy(location.origin + "/app?seal=" + dark.address);
$("#sync").onclick = syncBal;
async function syncBal(){ const b = $("#bal"); if (!dark) return; const r = await R.sync(dark).catch(() => null);
  if (!r) { b.innerHTML = '<div class="empty">—</div>'; return; }
  b.innerHTML = r.length ? r.map(x => '<div class="kv"><span>' + N.esc(x.sym || N.short(x.mint, 4)) + '</span><span class="rd">' + N.big(x.amount) + "</span></div>").join("") : '<div class="empty">nothing held dark yet.</div>'; }
// what the rings sdk needs from the page: the wallet, and an rpc that keeps the key on the server
function ctx(){ return { wallet: N.wallet, provider: N.provider, rpc: "/api/noxa?action=rpc", signTransaction: tx => N.provider.signTransaction(tx) }; }
// ---------------------------------------------------------------- holdings: the coins in the public wallet, from the same read as /scan
async function loadHoldings(){ const sel = $("#coin"); sel.innerHTML = '<option value="">reading your wallet…</option>'; const j = await N.api("scan", "addr=" + N.wallet);
  if (j.error) { sel.innerHTML = '<option value="">couldn\'t read your wallet</option>'; return; } hold = [{ mint: "SOL", sym: "SOL", amount: Math.max(0, j.sol - .01) }].concat(j.bags.map(b => ({ mint: b.mint, sym: b.sym || N.short(b.mint, 4), amount: b.amount, usd: b.usd })));
  sel.innerHTML = hold.map((h, i) => '<option value="' + i + '">' + N.esc(h.sym) + " · " + N.big(h.amount) + "</option>").join(""); onCoin();
  $("#exp").innerHTML = '<div class="kv"><span>level</span><span>' + N.esc(j.level) + " · " + j.score + '/100</span></div><div class="kv"><span>on show</span><span class="rd">' + N.usd(j.total) + '</span></div><div class="kv"><span>bags</span><span>' + (j.bagsBlind ? "—" : j.bagCount) + '</span></div><div class="kv"><span>first funder</span><span>' + (j.funder ? N.short(j.funder, 4) : "—") + '</span></div><a class="btn sm" style="margin-top:12px" href="/scan?addr=' + N.wallet + '">the full floodlight →</a>'; }
function onCoin(){ const h = hold && hold[+$("#coin").value]; $("#avail").textContent = !h ? "—" : mode === "shield" ? "in wallet: " + N.big(h.amount) : "in the pool: " + (h.dark != null ? N.big(h.dark) : "—"); }
$("#coin").onchange = onCoin; $("#max").onclick = () => { const h = hold && hold[+$("#coin").value]; const v = !h ? null : mode === "shield" ? h.amount : h.dark; if (v != null) $("#amt").value = String(+v.toFixed(6)); else N.toast("—"); };
// ---------------------------------------------------------------- the three moves
function setMode(m){ mode = m; const M = MODES[m]; $$("#tabs button").forEach(b => b.classList.toggle("on", b.dataset.m === m)); $("#mdesc").textContent = M.d; $("#send").textContent = M.btn; $("#pa").textContent = M.pa; $("#pb").textContent = M.pb;
  $("#tof").style.display = M.to ? "" : "none"; if (M.to) { $("#tol").textContent = M.to[0]; $("#tohint").textContent = M.to[1]; $("#to").placeholder = m === "unshield" ? (N.wallet ? N.short(N.wallet, 6) + " (you)" : "wallet address") : "their wallet address"; }
  $("#ast").className = "status"; onCoin(); }
$$("#tabs button").forEach(b => b.onclick = () => { setMode(b.dataset.m); N.click(); });
setMode(mode); if (sealTo) { $("#to").value = sealTo; }
$("#send").onclick = async () => { const st = $("#ast"); const h = hold && hold[+$("#coin").value], amt = parseFloat(($("#amt").value || "").replace(",", "."));
  if (!N.wallet) return say(st, "connect a wallet first", "warn"); if (!h) return say(st, "pick a coin", "warn");
  if (!(amt > 0)) return say(st, "type an amount", "warn"); if (mode === "shield" && amt > h.amount + 1e-9) return say(st, "that's more than your wallet holds", "warn");
  let to = $("#to").value.trim(); if (mode === "unshield" && !to) to = N.wallet; if (MODES[mode].to && !N.isAddr(to)) return say(st, "that 'to' isn't a Solana address", "warn");
  if (!dark) return say(st, "make your dark wallet first: step 2 on the left", "warn");
  try { say(st, "building the transaction… your wallet will ask you to approve it."); const fn = { shield: R.shield, seal: R.seal, unshield: R.unshield }[mode];
    const r = await fn(dark, { mint: h.mint, amount: amt, to }, ctx()); const sig = r && (r.signature || r);
    st.className = "status on ok"; st.innerHTML = "done. " + (sig ? '<a href="' + N.scan("tx", sig) + '" target="_blank" rel="noopener">view the transaction</a>' : ""); W.ripple(.5, .55, 1.5); N.drop(1); syncBal(); setTimeout(loadHoldings, 3000); }
  catch (e) { say(st, e.code === "NOT_INSTALLED" ? R.NOT_INSTALLED : /reject|cancel|denied/i.test(e.message || "") ? "you cancelled it in your wallet. nothing happened." : (e.message || "it didn't go through"), "warn"); } };
paint();
})();
