// a fake Solana + DexScreener + Jupiter so noxa runs end to end offline
module.exports = function(opts){
  opts = opts || {};
  const S = require("../api/_sol"), L = require("../api/_lib"), kp = s => S.keypair(S.sha(s)).pub, now = Date.now();
  const PROGRAM = L.cfg().program, WHALE = kp("whale"), BUSY = kp("busy"), EMPTY = kp("empty"), FUNDER = kp("funder");
  const mints = { pep: kp("m-pep"), dog: kp("m-dog"), cat: kp("m-cat"), dead: kp("m-dead") };
  // the ring: a steady trickle over the last day, busier lately
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const ring = opts.quiet ? [] : Array.from({ length: 1400 }, (_, i) => ({ signature: "ring" + i, err: i % 50 === 7 ? { x: 1 } : null, blockTime: Math.floor((now - Math.pow(rnd(), 1.4) * 86400e3) / 1000), slot: 300000000 + i })).sort((a, b) => b.blockTime - a.blockTime);
  const tokAcc = (mint, ui, prog) => ({ pubkey: kp("acc" + mint + prog), account: { data: { parsed: { info: { mint, tokenAmount: { uiAmount: ui, uiAmountString: String(ui), decimals: 6 } } } } } });
  const wallets = {
    [WHALE]: { lamports: 42.5e9, t: [tokAcc(mints.pep, 1250000, 1), tokAcc(mints.dog, 88000, 1), tokAcc(mints.dead, 9e6, 1)], t22: [tokAcc(mints.cat, 31000, 2)],
      sigs: Array.from({ length: 140 }, (_, i) => ({ signature: "w" + i, err: null, blockTime: Math.floor((now - i * 3.1 * 3600e3) / 1000) })) },
    [BUSY]: { lamports: 1e9, t: [tokAcc(mints.dog, 10, 1)], t22: [], sigs: Array.from({ length: 1000 }, (_, i) => ({ signature: "b" + i, err: null, blockTime: Math.floor((now - i * 60e3) / 1000) })) },
    [EMPTY]: { lamports: 0, t: [], t22: [], sigs: [] },
  };
  const prices = { [mints.pep]: ["PEP", "pep", "0.0004"], [mints.dog]: ["DOG", "dog", "0.12"], [mints.cat]: ["CAT", "cat", "0.5"] };
  const sent = [];
  global.fetch = async (url, o) => {
    const ok = j => ({ ok: true, status: 200, json: async () => j });
    if (/jup\.ag/.test(url)) return ok({ So11111111111111111111111111111111111111112: { usdPrice: 141.37 } });
    if (/dexscreener/.test(url)) return ok(Object.keys(prices).filter(m => url.indexOf(m) >= 0).map(m => ({ baseToken: { address: m, symbol: prices[m][0], name: prices[m][1] }, priceUsd: prices[m][2], liquidity: { usd: 50000 }, url: "https://dexscreener.com/solana/" + m })));
    const b = JSON.parse(o.body), p = b.params; let r = null;
    switch (b.method) {
      case "getSignaturesForAddress": { if (p[0] === PROGRAM) { const i = p[1] && p[1].before ? ring.findIndex(x => x.signature === p[1].before) + 1 : 0; r = ring.slice(i, i + p[1].limit); }
        else r = (wallets[p[0]] || { sigs: [] }).sigs.slice(0, p[1].limit); break; }
      case "getSlot": r = 312345678; break;
      case "getBalance": r = { value: (wallets[p[0]] || { lamports: 0 }).lamports }; break;
      case "getTokenAccountsByOwner": { const w = wallets[p[0]] || { t: [], t22: [] }; r = { value: p[1].programId === L.TOKEN ? w.t : w.t22 }; break; }
      case "getTransaction": r = p[0] === "w139" ? { meta: { preBalances: [50e9, 0, 1], postBalances: [5e9, 45e9, 1] }, transaction: { message: { accountKeys: [FUNDER, WHALE, "11111111111111111111111111111111"] } } } : null; break;
      case "getLatestBlockhash": r = { value: { blockhash: "11111111111111111111111111111111", lastValidBlockHeight: 1 } }; break;
      case "sendTransaction": sent.push(p[0]); r = "5ig" + sent.length; break;
    }
    return ok({ result: r });
  };
  return { PROGRAM, WHALE, BUSY, EMPTY, FUNDER, mints, sent, kp, ring };
};
