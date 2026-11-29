// end to end in a real browser on the mock chain, with a fake wallet
const { chromium } = require("playwright"); const { srv, M } = require("./server");
let ok = 0, bad = 0; const t = (c, n) => { c ? ok++ : (bad++, console.log("FAIL", n)); };
const U = "http://localhost:4431";
srv.listen(4431, async () => {
  const b = await chromium.launch(), errs = [];
  const page = async (url, o) => { o = o || {}; const ctx = await b.newContext({ viewport: o.vp || { width: 1440, height: 900 }, acceptDownloads: true }); const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(url + " " + e.message)); p.on("console", m => { if (m.type() === "error" && !/404|Failed to load resource/.test(m.text())) errs.push(url + " console " + m.text()); });
    if (!o.intro) await p.addInitScript(() => sessionStorage.setItem("noxa:intro", "1"));
    await p.addInitScript(w => { window.phantom = { solana: { isPhantom: true, publicKey: null, async connect(){ this.publicKey = { toString: () => w }; return { publicKey: this.publicKey }; }, async disconnect(){}, async signMessage(b){ const s = new Uint8Array(64); for (let i = 0; i < 64; i++) s[i] = (b[i % b.length] * 7 + i) & 255; return { signature: s }; } } }; }, M.WHALE);
    await p.goto(U + url); await p.waitForTimeout(o.wait || 1500); return p; };
  const txt = (p, s) => p.textContent(s);
  // home: the intro film, then the live page
  let p = await page("/", { intro: 1, wait: 800 }); t(await p.evaluate(() => document.body.classList.contains("film")), "intro: film running"); await p.waitForTimeout(5600);
  t(await p.isVisible("#intro.title [data-enter]"), "intro: title and enter"); await p.click("[data-enter]"); await p.waitForTimeout(1500);
  t(!(await p.$("#intro")) && !(await p.evaluate(() => document.body.classList.contains("film"))), "intro: gone after enter");
  p = await page("/"); t(!(await p.$("#intro")), "intro plays once per tab");
  await p.waitForTimeout(1200); t(/^\d+$/.test(await txt(p, "#s1")) && /^[\d,]+$/.test(await txt(p, "#s2")) && (await txt(p, "#s3")) === "312,345,678" && (await txt(p, "#s4")) === "$141.37", "home: live stats");
  t(/private txs in the last hour/.test(await txt(p, "#hlive")), "home: live pill");
  t((await p.$$("#hbars i")).length === 24 && (await p.$$("#hfeed a")).length === 7, "home: bars and feed");
  t((await p.$$("#lrows > .row")).length === 3 && /my whole bag/.test(await txt(p, "#lrows .lay2")) && !/my whole bag/.test(await p.$eval("#lrows > .row", e => e.textContent)), "lantern: sealed for real, plaintext only under the lantern");
  await p.fill("#sealin", "4.2M of my coin"); await p.click("#sealbtn"); await p.waitForTimeout(200); t((await p.$$("#lrows > .row")).length === 4 && /4\.2M of my coin/.test(await txt(p, "#lrows .lay2")), "lantern: seal another");
  await p.click("[data-reveal]"); t(await p.evaluate(() => document.body.classList.contains("reveal")), "reveal switch on"); await p.click("[data-reveal]"); t(!(await p.evaluate(() => document.body.classList.contains("reveal"))), "reveal switch off");
  // terminal
  await p.keyboard.press("/"); await p.waitForTimeout(300); const run = async c => { await p.fill("#termpop input", c); await p.press("#termpop input", "Enter"); await p.waitForTimeout(700); return txt(p, "#termpop .tb"); };
  t(/scan/.test(await run("help")), "terminal: help"); t(/last hour/.test(await run("pool")), "terminal: pool"); t(/\$141\.37/.test(await run("price")), "terminal: price");
  t(/FLOODLIT|LIT UP|VISIBLE|DIM/.test(await run("scan " + M.WHALE)), "terminal: scan"); t(/not a command/.test(await run("rm -rf")), "terminal: unknown");
  await p.keyboard.press("Escape");
  await p.fill("#expin", "nope"); await p.click("#expf button"); await p.waitForTimeout(300); t(p.url() === U + "/", "home: bad address stays");
  await p.fill("#expin", M.WHALE); await p.click("#expf button"); await p.waitForTimeout(2500); t(p.url().includes("/scan?addr=" + M.WHALE), "home: scan form opens the floodlight");
  // scan
  t(/lit up|floodlit|visible|dim/.test(await txt(p, "#lvl")) && /\d+/.test(await txt(p, "#sc")), "scan: level and score");
  t((await txt(p, "#c2")) === "42.5 SOL" && (await txt(p, "#c3")) === "4" && (await txt(p, "#c4")) === "CAT", "scan: sol, bags, biggest");
  const rows = await p.$$eval("#bags tr", r => r.map(x => x.textContent)); t(rows.length === 4 && /CAT/.test(rows[0]) && rows.some(r => /—/.test(r)), "scan: bag table sorted, unpriced shows —");
  t(/days|months|years|under a day/.test(await txt(p, "#c7")) && /…/.test(await txt(p, "#c8")), "scan: first seen and funder");
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }).catch(() => null), p.click("#card")]); t(dl && /noxa-.*\.png/.test(dl.suggestedFilename()), "scan: share card downloads");
  p = await page("/scan?addr=" + M.BUSY); t(/too much history/.test(await txt(p, "#c7s")) && (await txt(p, "#c8")) === "—", "scan: busy wallet, honest dashes");
  p = await page("/scan?addr=" + M.EMPTY); t(/no coins/.test(await txt(p, "#bags")) && (await txt(p, "#lvl")) === "dim", "scan: empty wallet");
  p = await page("/scan"); await p.fill("#addr", "0xabc"); await p.click("#go"); await p.waitForTimeout(300); t(/isn't a Solana address/.test(await txt(p, "#st")), "scan: bad address");
  await p.click("#mine"); await p.waitForTimeout(300); await p.click("#wmodal button[data-i]"); await p.waitForTimeout(2000); t(p.url().includes(M.WHALE), "scan: mine connects and scans");
  // the dark wallet
  p = await page("/app"); t(/isn't installed in this build yet/.test(await txt(p, "#rtxt")), "app: honest ring status");
  t(await p.$eval("#send", e => e.disabled), "app: send needs a wallet");
  await p.click("#b1"); await p.waitForTimeout(200); await p.click("#wmodal button[data-i]"); await p.waitForTimeout(1800);
  t(await p.$eval("#q1", e => e.classList.contains("done")) && (await p.$$("#coin option")).length === 5, "app: connected, holdings in the coin list");
  t(/floodlit|lit up|visible|dim/.test(await txt(p, "#exp")), "app: exposure panel");
  await p.fill("#amt", "1"); await p.click("#send"); await p.waitForTimeout(200); t(/make your dark wallet first/.test(await txt(p, "#ast")), "app: needs the dark wallet");
  await p.click("#b2"); await p.waitForTimeout(500); const fp = await txt(p, "#d2"); t(/^[0-9a-f]{4}( [0-9a-f]{4}){3}$/.test(fp), "app: viewing key fingerprint " + fp);
  t((await txt(p, "#d3")) === "—" && (await txt(p, "#bal")).trim() === "—", "app: dark address and balances are — until the ring is wired");
  await p.fill("#amt", "999999999"); await p.click("#send"); await p.waitForTimeout(200); t(/more than your wallet holds/.test(await txt(p, "#ast")), "app: amount checked");
  await p.click("#max"); await p.click("#send"); await p.waitForTimeout(300); t(/nothing was signed and nothing was sent/.test(await txt(p, "#ast")), "app: hold dark stops honestly");
  await p.click('#tabs [data-m="seal"]'); await p.fill("#amt", "1"); await p.fill("#to", "x"); await p.click("#send"); await p.waitForTimeout(200); t(/isn't a Solana address/.test(await txt(p, "#ast")), "app: seal checks the receiver");
  await p.fill("#to", M.FUNDER); await p.click("#send"); await p.waitForTimeout(300); t(/nothing was sent/.test(await txt(p, "#ast")), "app: move dark stops honestly");
  await p.click('#tabs [data-m="unshield"]'); await p.fill("#to", ""); await p.fill("#amt", "1"); await p.click("#send"); await p.waitForTimeout(300); t(/nothing was sent/.test(await txt(p, "#ast")), "app: step out defaults to your wallet");
  const fp2 = await (async () => { const q = await page("/app"); await q.click("#b1"); await q.waitForTimeout(200); await q.click("#wmodal button[data-i]"); await q.waitForTimeout(1500); await q.click("#b2"); await q.waitForTimeout(500); return txt(q, "#d2"); })(); t(fp2 === fp, "app: same signature, same key");
  p = await page("/app?seal=" + M.FUNDER); t(await p.$eval('#tabs [data-m="seal"]', e => e.classList.contains("on")) && (await p.inputValue("#to")) === M.FUNDER, "app: seal link prefills");
  // the pool
  p = await page("/pool"); t(/^\d+$/.test(await txt(p, "#p1")) && (await p.$$("#feed a")).length === 12 && (await txt(p, "#prog")) === M.PROGRAM, "pool: live counts, feed, program");
  t((await p.$$("#bars i")).length === 24 && /ago|this hour/.test(await txt(p, "#p3s")), "pool: per hour");
  // docs, 404
  p = await page("/docs"); t(/not proven yet/.test(await txt(p, "body")) && /ring1GaLC/.test(await txt(p, "body")), "docs");
  p = await page("/nowhere"); t(/went dark/.test(await txt(p, "body")), "404 page");
  // mobile: nothing wider than the screen
  for (const u of ["/", "/scan?addr=" + M.WHALE, "/app", "/pool", "/docs"]) { const q = await page(u, { vp: { width: 390, height: 844 }, wait: 2200 }); const w = await q.evaluate(() => document.documentElement.scrollWidth); t(w <= 390, "mobile width " + u + " " + w); }
  t(errs.length === 0, "no page errors:\n" + errs.join("\n"));
  console.log(ok + " pass, " + bad + " fail"); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
});
