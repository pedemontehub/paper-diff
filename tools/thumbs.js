// Genera docs/thumbs/<id>.png: la lámina principal (#fig) de cada blueprint, recortada a 16:10, para las tarjetas de la portada.
// Requiere Playwright (npm i -D playwright). Uso, desde la raíz: node tools/thumbs.js
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

(async () => {
  const raiz = path.resolve(__dirname, "..");
  const idx = JSON.parse(fs.readFileSync(path.join(raiz, "blueprints", "indice.json"), "utf8"));
  fs.mkdirSync(path.join(raiz, "docs", "thumbs"), { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2 });
  for (const { id } of idx.papers) {
    await p.goto("file://" + path.join(raiz, "docs", id + ".html"));
    await p.waitForTimeout(900);
    // Mostrar la lámina completa: todas las fases visibles, sin animación.
    await p.addStyleTag({ content: "*{animation:none!important;transition:none!important} #fig *{opacity:1!important}" });
    // La lámina vive en la pestaña Method.
    const tab = p.locator(".tab, [role=tab], button, a").filter({ hasText: /^\s*Method\s*$/ }).locator("visible=true").first();
    if (await tab.count()) { await tab.click(); await p.waitForTimeout(700); }
    const fig = await p.$("#fig:visible") || await p.$("#fig");
    if (!fig) { console.log("sin #fig:", id); continue; }
    await fig.scrollIntoViewIfNeeded();
    const caja = await fig.boundingBox();
    const w = caja.width, h = Math.min(caja.height, w * 10 / 16);
    await p.screenshot({ path: path.join(raiz, "docs", "thumbs", id + ".png"), clip: { x: caja.x, y: caja.y, width: w, height: h } });
    console.log("miniatura →", id);
  }
  await b.close();
})();
