// the api against the mock chain
const M = require("./mock")(); const H = require("../api/noxa");
let ok = 0, bad = 0; const t = (c, n) => { c ? ok++ : (bad++, console.log("FAIL", n)); };
const call = (qs, method, body) => new Promise(res => { const out = { statusCode: 0 }; const req = { url: "/api/noxa?" + qs, method: method || "GET", body };
  H(req, { set statusCode(v){ out.statusCode = v; }, get statusCode(){ return out.statusCode; }, setHeader(){}, end(b){ res({ code: out.statusCode, body: JSON.parse(b) }); } }); });
(async () => {
  let r = await call("action=config"); t(r.code === 200 && r.body.program === M.PROGRAM && r.body.sol === 141.37, "config");
  r = await call("action=pool"); const okRing = M.ring.filter(x => !x.err);
  t(r.code === 200 && r.body.day === okRing.filter(x => x.blockTime * 1000 > Date.now() - 86400e3).length, "pool: day count");
  t(r.body.perHour.length === 24 && r.body.perHour.reduce((a, b) => a + b, 0) === r.body.day, "pool: hourly buckets add up");
  t(r.body.hour > 0 && r.body.last.length === 12 && r.body.slot === 312345678 && !r.body.capped, "pool: last, slot");
  r = await call("action=scan&addr=" + M.WHALE); const s = r.body;
  t(r.code === 200 && s.sol === 42.5 && Math.abs(s.solUsd - 42.5 * 141.37) < 1e-6, "scan: sol");
  t(s.bagCount === 4 && s.pricedCount === 3 && s.bags[0].sym === "CAT" && s.bags[1].sym === "DOG", "scan: bags sorted by value");
  t(s.bags.some(b => b.mint === M.mints.dead && b.usd === null), "scan: unpriced bag kept, no made-up value");
  t(Math.abs(s.bagsUsd - (1250000 * 0.0004 + 88000 * 0.12 + 31000 * 0.5)) < 1e-6, "scan: bag total");
  t(s.funder === M.FUNDER && s.firstSeen > 0, "scan: first funder found");
  t(s.activity.d7 > 0 && s.score > 0 && ["dim", "visible", "lit up", "floodlit"].includes(s.level), "scan: score");
  r = await call("action=scan&addr=" + M.BUSY); t(r.body.activity.more && r.body.firstSeen === null && r.body.funder === null, "scan: busy wallet, origin unknown not guessed");
  r = await call("action=scan&addr=" + M.EMPTY); t(r.body.total === 0 && r.body.bags.length === 0 && r.body.level === "dim", "scan: empty wallet");
  r = await call("action=scan&addr=nope"); t(r.code === 400, "scan: bad address");
  r = await call("action=rpc", "POST", { method: "getSlot", params: [] }); t(r.body.result === 312345678, "rpc proxy");
  r = await call("action=rpc", "POST", { method: "requestAirdrop", params: [] }); t(r.code === 403, "rpc proxy refuses other methods");
  r = await call("action=rpc"); t(r.code === 405, "rpc needs POST");
  r = await call("action=nope"); t(r.code === 400, "unknown action");
  // a free rpc that refuses token lookups everywhere: the scan still answers, honestly blind on coins
  const real = global.fetch; let hits = [];
  global.fetch = async (url, o) => { if (o && o.body && /getTokenAccountsByOwner/.test(o.body)) { hits.push(url); return { ok: false, status: 403, json: async () => ({ error: { code: -32602, message: "Request blocked" } }) }; } return real(url, o); };
  r = await call("action=scan&addr=" + M.FUNDER); t(r.code === 200 && r.body.bagsBlind === true && r.body.bagCount === null && r.body.sol === 0 && r.body.bags.length === 0, "scan: blocked token lookups go blind, not broken");
  t(new Set(hits).size === 2, "rpc: a refusal moves on to the next endpoint");
  global.fetch = real;
  console.log(ok + " pass, " + bad + " fail"); process.exit(bad ? 1 : 0);
})();
