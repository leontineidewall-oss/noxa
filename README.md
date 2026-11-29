# NOXA · the dark pool for Solana

Trade in public. Hold in the dark. Wallets stay public, sizes don't.

## Pages
- `/` the story, with the intro film (once per tab), live ring stats, the lantern (real AES-GCM in the tab)
- `/app` the dark wallet: connect, sign once (viewing key derived in the tab), hold dark / move dark / step out
- `/scan` the floodlight: what anyone can read about a wallet, from chain, plus a share card PNG
- `/pool` the ring program live: a ripple per real transaction
- `/docs` the manual
- press `/` anywhere for the terminal

## API (`api/noxa.js`)
`config`, `price`, `pool`, `scan&addr=`, and `POST rpc` (allow-listed rpc proxy). No keys, no server wallet.

## Env (optional)
- `RPC_URL` a Solana RPC (Helius recommended). Default: publicnode.
- `RING_PROGRAM` defaults to `ring1GaLCuJnkUMVkX2JeZLTTX17wKsV4fZmPVzXANW`.

## Wiring the ring SDK
Every private action goes through `assets/js/rings.js`, which checks for `window.Zolana`. Until it's there the app says nothing was signed or sent.

What `@heliuslabs/zolana` (0.5.0-alpha) needs:
- a browser bundle of the SDK plus `@solana/kit` exposing `window.Zolana`
- a Helius API key for its Solana RPC (the owner adds this; keep it behind `/api/noxa?action=rpc`)
- the RPC, Photon indexer and prover on the same network. The published endpoints are devnet.

Mapping (SDK name → rings.js):
- keys: `LocalKeys.fromDerivationSeed` from the wallet's signature over the derivation message → `derive`
- `buildRegistrationTransaction` → `register`
- `buildDepositTransaction` → `shield`
- `buildTransferTransaction` (recipient = a registered Solana address) → `seal`
- `buildWithdrawalTransaction` → `unshield`
- `syncWallet` + `wallet.balance(mint)` / `getPrivateTokenBalances` → `sync`
Each builder returns a version 1 transaction; the wallet signs it and the app sends it.

## Tests
```
cd test && node api.test.js && node sol.test.js && node site.js
```
`site.js` runs every page in Chromium against a mock chain with a fake wallet.
