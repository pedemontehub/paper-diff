// Prueba automática de una página de blueprint (mejora 40): recorre todas las pestañas y sub-pestañas, las fases de la
// lámina, los «+» de zoom y los botones de cada vista, y falla si hay errores de consola, desborde horizontal o cajas sin título.
//
// Uso:
//   CDN_CACHE=<carpeta> node test_blueprint.js <pagina.html> [más páginas…]
//   (CDN_CACHE: carpeta con tex-svg-full.js bajado con curl, para que MathJax cargue en la prueba)
//
// Corre a 1440 px en claro y a 390 px en oscuro. Sale con código 1 si algo falla.
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

let fallas = 0;
const falla = (msg, extra) => { fallas++; console.log("  FALLA:", msg, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); };

async function abrir(b, file, w, scheme) {
  const ctx = await b.newContext({ viewport: { width: w, height: 900 }, colorScheme: scheme });
  const p = await ctx.newPage();
  p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") p.errs.push(m.text()); });
  p.on("dialog", (d) => { p.errs.push("diálogo: " + d.type()); d.dismiss().catch(() => {}); });
  if (process.env.CDN_CACHE) {
    await p.route("https://cdnjs.cloudflare.com/**", (route) => {
      const local = path.join(process.env.CDN_CACHE, path.basename(new URL(route.request().url()).pathname));
      return fs.existsSync(local) ? route.fulfill({ path: local, contentType: "application/javascript" }) : route.abort();
    });
  }
  await p.goto("file://" + path.resolve(file));
  await p.waitForFunction(() => window.BPX && BPX.fig, null, { timeout: 10000 });
  await p.waitForTimeout(process.env.CDN_CACHE ? 2000 : 300);
  return p;
}

// Todas las vistas hoja: ["metodologia", "componentes", "rmsnorm"], ["abstract"], …
const vistas = (p) => p.evaluate(() => {
  const arbol = (group, pre) => {
    const bar = document.querySelector(`#page .tabbar[data-group="${group}"]`);
    if (!bar) return [pre];
    let out = [];
    [...bar.querySelectorAll(":scope > .tab[data-tab]")].filter((x) => !x.hidden).forEach((btn) => {
      const panel = document.getElementById(btn.getAttribute("aria-controls"));
      const sub = panel && panel.querySelector(':scope > .tabbar[data-group="met"], :scope > .tabbar[data-group="res"], :scope > .tabbar[data-group="comp"]');
      const cam = pre.concat([btn.dataset.tab]);
      out = out.concat(sub ? arbol(sub.dataset.group, cam) : [cam]);
    });
    return out;
  };
  return arbol("main", []);
});

(async () => {
  const files = process.argv.slice(2);
  if (!files.length) { console.log("Uso: CDN_CACHE=<carpeta> node test_blueprint.js <pagina.html>…"); process.exit(2); }
  const b = await chromium.launch();
  for (const file of files) for (const [w, scheme] of [[1440, "light"], [390, "dark"]]) {
    const nombre = `${path.basename(file)} ${w}px ${scheme}`;
    const p = await abrir(b, file, w, scheme);
    const vs = await vistas(p);
    let botones = 0;
    for (const v of vs) {
      if (!(await p.evaluate((v) => BPX.tabs.go(v), v))) falla(`${nombre}: no abre la vista ${v.join(" › ")}`);
      await p.waitForTimeout(120);
      const ov = await p.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);
      if (ov > 0) falla(`${nombre}: desborde horizontal de ${ov}px en ${v.join(" › ")}`);
      // Cada botón visible de la vista (salvo pestañas y los que cambian de vista o borran lo guardado) se puede tocar sin errores.
      const n = await p.evaluate(() => document.querySelectorAll("#page button:not(.tab)").length);
      for (let i = 0; i < n; i++) {
        const tocado = await p.evaluate(({ i, v }) => {
          const bt = document.querySelectorAll("#page button:not(.tab)")[i];
          if (!bt || !bt.getClientRects().length || bt.disabled || bt.closest("[hidden]")) return false;
          if (/reiniciar|deshacer|limpiar/i.test(bt.textContent)) return false;
          bt.click();
          if (BPX.tabs.path().join("/") !== v.join("/")) BPX.tabs.go(v);
          return true;
        }, { i, v });
        if (tocado) { botones++; await p.keyboard.press("Escape"); }
      }
    }
    // Fases de la lámina, «Ver todo» y cada «+» de zoom.
    await p.evaluate(() => BPX.tabs.go(["metodologia", "recorrido"]));
    const nf = await p.evaluate(() => BPX.fases.list.length);
    for (let i = 0; i < nf; i++) {
      const cur = await p.evaluate((i) => BPX.fases.go(i), i);
      if (cur !== i) falla(`${nombre}: la fase ${i + 1} no se abre`);
    }
    await p.evaluate(() => BPX.fases.all(true));
    const badges = await p.evaluate(() => [...document.querySelectorAll("#fig .zoom-badge")].map((g) => g.dataset.zoomId));
    for (const id of badges) {
      await p.evaluate(() => { BPX.tabs.go(["metodologia", "recorrido"]); BPX.fases.all(true); });
      await p.evaluate((id) => document.querySelector(`#fig .zoom-badge[data-zoom-id="${id}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true })), id);
      const cam = await p.evaluate(() => BPX.tabs.path());
      if (!cam.includes(id) && !cam.includes("hiperparametros")) falla(`${nombre}: el «+» de ${id} no abre su zoom`, cam);
    }
    // Cajas de todos los diagramas: con <title>.
    const sinTitulo = await p.evaluate(() => [...document.querySelectorAll("svg g[data-caja]")].filter((g) => !g.querySelector(":scope > title")).length);
    if (sinTitulo) falla(`${nombre}: ${sinTitulo} cajas sin <title>`);
    if (p.errs.length) falla(`${nombre}: errores de consola`, p.errs);
    console.log(`${nombre}: ${vs.length} vistas, ${nf} fases, ${badges.length} «+», ${botones} botones tocados`);
    await p.context().close();
  }
  await b.close();
  console.log(fallas ? `${fallas} fallas` : "OK, sin fallas");
  process.exit(fallas ? 1 : 0);
})();
