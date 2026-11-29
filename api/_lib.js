// noxa core: the rpc, prices, the live pool (the ring program, read from chain) and the floodlight (what anyone can read about a wallet)
const S = require("./_sol");
const TOKEN = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", TOKEN22 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
const WSOL = "So11111111111111111111111111111111111111112";
const RPC_ALLOW = ["getLatestBlockhash", "sendTransaction", "simulateTransaction", "getSignatureStatuses", "getAccountInfo", "getMultipleAccounts", "getBalance", "getTokenAccountsByOwner", "getSlot", "getFeeForMessage", "getMinimumBalanceForRentExemption"];

function cfg(){ return { rpc: process.env.RPC_URL || "https://solana-rpc.publicnode.com", program: S.isAddr(process.env.RING_PROGRAM || "") ? process.env.RING_PROGRAM : "ring1GaLCuJnkUMVkX2JeZLTTX17wKsV4fZmPVzXANW", network: "solana mainnet" }; }
async function get(url, ms){ const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 8000);
  try { const r = await fetch(url, { signal: ctl.signal, headers: { accept: "application/json" } }); if (!r.ok) throw new Error("http " + r.status); return await r.json(); } finally { clearTimeout(to); } }
let rid = 0;
// endpoints in order. a free endpoint may refuse some methods (token lookups need a keyed rpc), so a refusal moves on to the next one
function endpoints(){ return process.env.RPC_URL ? [process.env.RPC_URL] : ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"]; }
const refused = (status, msg) => status === 401 || status === 403 || /blocked|personal token|forbidden|not available on free/i.test(msg || "");
async function rpc(method, params, tries){
  let last; for (const url of endpoints()) {
    for (let i = 0; i < (tries || 3); i++) {
      try { const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rid, method, params }) });
        const j = await r.json().catch(() => ({}));
        if (refused(r.status, j.error && j.error.message)) { last = new Error("this rpc won't answer " + method); last.refused = 1; break; }
        if (r.status === 429 || r.status >= 500) throw new Error("the rpc is busy");
        if (j.error) { const e = new Error(j.error.message || "rpc error"); e.rpc = 1; throw e; } return j.result;
      } catch (e) { last = e; if (e.rpc) throw e; await new Promise(r => setTimeout(r, 300 * (i + 1))); } } }
  throw last;
}
async function pool(items, n, fn){ const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; try { out[k] = await fn(items[k]); } catch (e) { out[k] = { error: e.message }; } } })); return out; }
const memo = new Map();
async function cached(key, ms, fn){ const m = memo.get(key); if (m && Date.now() - m.t < ms) return m.v; const v = await fn(); memo.set(key, { t: Date.now(), v }); if (memo.size > 500) memo.clear(); return v; }

async function sol(){ return cached("sol", 30000, async () => {
  try { const j = await get("https://lite-api.jup.ag/price/v3?ids=" + WSOL, 5000); const v = j && j[WSOL]; if (v && v.usdPrice) return +v.usdPrice; } catch (e) {}
  try { const j = await get("https://api.dexscreener.com/tokens/v1/solana/" + WSOL, 5000); const p = (j || []).find(x => x.quoteToken && /USD/.test(x.quoteToken.symbol)); if (p) return +p.priceUsd; } catch (e) {} return null; }); }
// coin info for many mints at once: the most liquid pair wins
async function prices(mints){
  const out = {}; for (let i = 0; i < mints.length; i += 30) {
    try { const j = await get("https://api.dexscreener.com/tokens/v1/solana/" + mints.slice(i, i + 30).join(","), 7000);
      (j || []).forEach(p => { const m = p.baseToken && p.baseToken.address; if (!m) return; const liq = (p.liquidity && p.liquidity.usd) || 0; if (out[m] && out[m].liq >= liq) return;
        out[m] = { sym: p.baseToken.symbol, name: p.baseToken.name, price: +p.priceUsd || null, liq, img: (p.info && p.info.imageUrl) || null, url: p.url }; });
    } catch (e) {} }
  return out;
}

// ---------------------------------------------------------------- the pool: every transaction that touched the ring program, counted
async function poolStats(){ const c = cfg(); return cached("pool", 30000, async () => {
  const now = Date.now(), day = now - 86400e3; let sigs = [], before, capped = false;
  for (let p = 0; p < 4; p++) { const r = await rpc("getSignaturesForAddress", [c.program, Object.assign({ limit: 1000 }, before ? { before } : {})]); sigs = sigs.concat(r);
    if (r.length < 1000) break; const oldest = (r[r.length - 1].blockTime || 0) * 1000; if (oldest < day) break; before = r[r.length - 1].signature; if (p === 3) capped = true; }
  const ok = sigs.filter(s => !s.err), t = s => (s.blockTime || 0) * 1000;
  const perHour = Array(24).fill(0); ok.forEach(s => { const h = Math.floor((now - t(s)) / 3600e3); if (h >= 0 && h < 24) perHour[23 - h]++; });
  let slot = null; try { slot = await rpc("getSlot", [{ commitment: "confirmed" }]); } catch (e) {}
  return { program: c.program, hour: ok.filter(s => t(s) > now - 3600e3).length, day: ok.filter(s => t(s) > day).length, capped, perHour, slot,
    last: ok.slice(0, 12).map(s => ({ sig: s.signature, t: t(s), slot: s.slot })), t: now };
}); }

// ---------------------------------------------------------------- the floodlight: everything a tracker can read about one wallet, right now
async function holdings(addr){
  const tok = p => rpc("getTokenAccountsByOwner", [addr, { programId: p }, { encoding: "jsonParsed" }]);
  const [bal, a, b] = await Promise.all([rpc("getBalance", [addr]), tok(TOKEN).catch(() => null), tok(TOKEN22).catch(() => null)]);
  if (!a) return { lamports: bal.value || 0, tokens: null };
  const by = new Map();
  for (const acc of [...(a.value || []), ...((b && b.value) || [])]) { const i = acc.account && acc.account.data && acc.account.data.parsed && acc.account.data.parsed.info; if (!i || !i.tokenAmount) continue;
    const amt = +i.tokenAmount.uiAmountString || +i.tokenAmount.uiAmount || 0; if (!(amt > 0)) continue; by.set(i.mint, (by.get(i.mint) || 0) + amt); }
  return { lamports: bal.value || 0, tokens: [...by.entries()].map(([mint, amount]) => ({ mint, amount })) };
}
// who first paid for this wallet: the account that sent it SOL in its oldest transaction we can see
function funderOf(tx, addr){ if (!tx || !tx.meta || !tx.transaction) return null; const keys = tx.transaction.message.accountKeys.map(k => typeof k === "string" ? k : k.pubkey);
  const me = keys.indexOf(addr); if (me < 0) return null; if (me !== 0 && keys[0]) return keys[0];
  let best = null, drop = 0; keys.forEach((k, i) => { if (k === addr) return; const d = tx.meta.preBalances[i] - tx.meta.postBalances[i]; if (d > drop) { drop = d; best = k; } }); return best; }
async function scan(addr){ return cached("scan:" + addr, 60000, async () => {
  const now = Date.now(), [h, solUsd, sigs] = await Promise.all([holdings(addr), sol(), rpc("getSignaturesForAddress", [addr, { limit: 1000 }]).catch(() => [])]);
  const blind = h.tokens === null, toks = h.tokens || [];
  const p = toks.length ? await prices(toks.map(t => t.mint)) : {};
  const bags = toks.map(t => { const m = p[t.mint] || {}; return { mint: t.mint, amount: t.amount, sym: m.sym || null, name: m.name || null, img: m.img || null, price: m.price || null, usd: m.price ? m.price * t.amount : null, url: m.url || null }; })
    .sort((x, y) => (y.usd || 0) - (x.usd || 0) || y.amount - x.amount).slice(0, 60);
  const solAmt = h.lamports / 1e9, solVal = solUsd ? solAmt * solUsd : null;
  const priced = bags.filter(x => x.usd != null), bagsUsd = priced.reduce((s, x) => s + x.usd, 0), total = (solVal || 0) + bagsUsd;
  const ok = (sigs || []).filter(s => !s.err), t = s => (s.blockTime || 0) * 1000;
  const act = { d1: ok.filter(s => t(s) > now - 86400e3).length, d7: ok.filter(s => t(s) > now - 7 * 86400e3).length, seen: ok.length, more: (sigs || []).length >= 1000, newest: ok.length ? t(ok[0]) : null };
  let firstSeen = null, funder = null;
  if (ok.length && !act.more) { const oldest = ok[ok.length - 1]; firstSeen = t(oldest); try { funder = funderOf(await rpc("getTransaction", [oldest.signature, { encoding: "json", maxSupportedTransactionVersion: 1 }]), addr); } catch (e) {} }
  // how lit is this wallet: money on show, bags on show, how often it moves, and whether its origin is on show
  const score = Math.round(Math.min(40, total > 0 ? Math.log10(total + 1) * 8 : 0) + Math.min(20, priced.length * 2) + Math.min(25, act.d7 * .5) + (funder ? 10 : 0) + (firstSeen ? 5 : 0));
  const level = score >= 70 ? "floodlit" : score >= 45 ? "lit up" : score >= 20 ? "visible" : "dim";
  return { addr, t: now, sol: solAmt, solUsd: solVal, solPrice: solUsd, bags, bagCount: blind ? null : toks.length, pricedCount: blind ? null : priced.length, bagsBlind: blind, bagsUsd, total, activity: act, firstSeen, funder, score: Math.min(100, score), level,
    biggest: priced[0] ? { sym: priced[0].sym, usd: priced[0].usd, share: total ? priced[0].usd / total : null } : null };
}); }
module.exports = { cfg, rpc, get, pool, sol, prices, poolStats, holdings, scan, funderOf, RPC_ALLOW, TOKEN, TOKEN22 };
