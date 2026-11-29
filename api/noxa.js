// one endpoint: /api/noxa?action=config|pool|price|scan, and POST action=rpc (an allow-listed rpc proxy so the key stays here)
const L = require("./_lib"), S = require("./_sol");
function send(res, code, body, age){ res.statusCode = code; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", age ? "public, s-maxage=" + age + ", stale-while-revalidate=" + age * 3 : "no-store"); res.end(JSON.stringify(body)); }
const q = (req, k) => { const u = new URL(req.url, "http://x"); return (u.searchParams.get(k) || "").trim(); };
function body(req){ return new Promise((ok, no) => { if (req.body) return ok(typeof req.body === "string" ? JSON.parse(req.body) : req.body); let d = ""; req.on("data", c => { d += c; if (d.length > 2e6) no(new Error("too big")); }); req.on("end", () => { try { ok(JSON.parse(d || "{}")); } catch (e) { no(new Error("bad json")); } }); req.on("error", no); }); }
const A = {
  async config(){ const c = L.cfg(); return [200, { program: c.program, network: c.network, sol: await L.sol(), t: Date.now() }, 60]; },
  async price(){ return [200, { sol: await L.sol(), t: Date.now() }, 30]; },
  async pool(){ return [200, await L.poolStats(), 20]; },
  async scan(req){ const a = q(req, "addr"); if (!S.isAddr(a)) return [400, { error: "that isn't a Solana address" }]; return [200, await L.scan(a), 30]; },
  async rpc(req){ if (req.method !== "POST") return [405, { error: "POST" }]; const b = await body(req);
    if (!b || !L.RPC_ALLOW.includes(b.method)) return [403, { error: "that rpc method isn't allowed here" }];
    try { return [200, { jsonrpc: "2.0", id: b.id || 1, result: await L.rpc(b.method, b.params || [], b.method === "sendTransaction" ? 1 : 2) }]; } catch (e) { return [200, { jsonrpc: "2.0", id: b.id || 1, error: { message: e.message } }]; } },
};
module.exports = async (req, res) => {
  const a = A[q(req, "action")]; if (!a) return send(res, 400, { error: "unknown action" });
  try { const [code, b, age] = await a(req); send(res, code, b, code === 200 ? age : 0); }
  catch (e) { send(res, 502, { error: (e && e.message) || "unavailable right now" }); }
};
