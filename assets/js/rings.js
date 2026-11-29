// noxa · the one file that talks to Solana Privacy Rings (Helius, program ring1GaLCuJnkUMVkX2JeZLTTX17wKsV4fZmPVzXANW).
// everything private goes through here. until the ring SDK (@heliuslabs/zolana) is bundled into this file, `installed` is false
// and every action stops before it reaches your wallet: nothing is signed, nothing is sent.
//
// to wire it: bundle the SDK as window.Zolana (see README), then each method below calls straight into it.
(function(){
const R = window.NoxaRings = {};
const SDK = () => window.Zolana || null;
R.PROGRAM = "ring1GaLCuJnkUMVkX2JeZLTTX17wKsV4fZmPVzXANW";
R.installed = !!SDK();
R.NOT_INSTALLED = "the ring connection isn't installed in this build yet. nothing was signed and nothing was sent.";
const need = () => { if (!SDK()) { const e = new Error(R.NOT_INSTALLED); e.code = "NOT_INSTALLED"; throw e; } return SDK(); };
// the message your wallet signs once. the dark wallet's keys come from this signature, in this tab, and are never stored or sent
R.MESSAGE = "noxa · make my dark wallet\n\nSigning this makes the keys for your private balance, in this browser tab only.\nIt costs nothing and moves nothing.\n\nprogram " + R.PROGRAM;
// derive: signature in, dark wallet out. the fingerprint is real (sha-256 of the signature) whether or not the SDK is in
R.derive = async (signature) => {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", signature)), view = new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array([...h, 0x76])));
  const fp = [...view.slice(0, 8)].map(x => x.toString(16).padStart(2, "0")).join("").replace(/(.{4})/g, "$1 ").trim();
  const out = { fingerprint: fp, seed: h, address: null, registered: null };
  if (SDK()) { const z = SDK(); const k = await z.deriveKeys(h); out.keys = k; out.address = k.address || null; try { out.registered = await z.isRegistered(k); } catch (e) {} }
  return out; };
// register: put the receive key on chain so others can send to this dark wallet
R.register = async (dark, ctx) => { const z = need(); return z.register(dark.keys, ctx); };
// hold dark (shield): coin goes from your public wallet into the pool. the deposit is public, the balance after is not
R.shield = async (dark, { mint, amount }, ctx) => { const z = need(); return z.shield(dark.keys, { mint, amount }, ctx); };
// move dark (seal): send inside the pool. the amount is hidden, a zero-knowledge proof says it adds up. the receiver must be registered
R.seal = async (dark, { mint, amount, to }, ctx) => { const z = need(); return z.seal(dark.keys, { mint, amount, to }, ctx); };
// step out (unshield): coin leaves the pool to a public wallet. the withdrawal is public
R.unshield = async (dark, { mint, amount, to }, ctx) => { const z = need(); return z.unshield(dark.keys, { mint, amount, to }, ctx); };
// sync: read your dark balances with the viewing key, in this tab
R.sync = async (dark) => { if (!SDK()) return null; return SDK().balances(dark.keys); };
})();
