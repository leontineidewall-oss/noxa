// screenshots for a look: desktop and mobile
const { chromium } = require("playwright"); const { srv, M } = require("./server"); const OUT = process.argv[2] || "/tmp";
srv.listen(4432, async () => { const b = await chromium.launch();
  const shot = async (url, name, o) => { o = o || {}; const p = await b.newPage({ viewport: o.vp || { width: 1440, height: 900 } }); if (!o.intro) await p.addInitScript(() => sessionStorage.setItem("noxa:intro", "1"));
    await p.addInitScript(w => { window.phantom = { solana: { async connect(){ return { publicKey: { toString: () => w } }; }, async signMessage(b){ return { signature: new Uint8Array(64).fill(3) }; } } }; }, M.WHALE);
    await p.goto("http://localhost:4432" + url); await p.waitForTimeout(o.wait || 2600);
    if (o.act) await o.act(p);
    if (o.at) for (const [ms, n] of o.at) { await p.waitForTimeout(ms); await p.screenshot({ path: OUT + "/" + n + ".png" }); }
    else await p.screenshot({ path: OUT + "/" + name + ".png", fullPage: !!o.full }); await p.close(); };
  await shot("/", "intro", { intro: 1, wait: 100, at: [[1500, "i1"], [2200, "i2"], [2500, "i3"], [1600, "i4"]] });
  await shot("/", "hero", { wait: 3500 });
  for (const [id, n] of [["#lit", "s1"], ["#how", "s2"], ["#lantern", "s3"], ["#live", "s5"], ["#limits", "s7"]]) await shot("/", n, { wait: 1500, act: async p => { await p.evaluate(i => document.querySelector(i).scrollIntoView(), id); await p.waitForTimeout(2600); if (id === "#lantern") { const r = await p.$eval("#lrows", e => { const b = e.getBoundingClientRect(); return [b.left + 120, b.top + 22]; }); await p.mouse.move(r[0] + 200, r[1]); await p.mouse.move(r[0] + 300, r[1], { steps: 4 }); await p.waitForTimeout(300); } } });
  await shot("/scan?addr=" + M.WHALE, "scan", { wait: 3500, full: true });
  await shot("/app", "app", { wait: 1500, act: async p => { await p.click("#b1"); await p.waitForTimeout(200); await p.click("#wmodal button[data-i]"); await p.waitForTimeout(1500); await p.click("#b2"); await p.waitForTimeout(500); await p.click("#max"); await p.click("#send"); await p.waitForTimeout(500); }, full: true });
  await shot("/pool", "pool", { wait: 4500 });
  await shot("/docs", "docs", { wait: 2000 });
  await shot("/", "m-hero", { vp: { width: 390, height: 844 }, wait: 3500 });
  await shot("/app", "m-app", { vp: { width: 390, height: 844 }, wait: 2500, full: true });
  await b.close(); srv.close(); });
