// Renderiza cada fixture con ELK y con la disposición propia, corre la revisión automática y guarda las capturas.
//
//   CDN_CACHE=<carpeta con elk.bundled.min.js> node harness-capturas.js <carpeta_salida> [fixture,fixture…] [elk|propio] [notacion] [tema]
//
// No usa red: el harness y los fixtures se sirven desde esta carpeta con page.route, y el script de cdnjs desde CDN_CACHE
// (sin CDN_CACHE, ELK no carga y se prueba la caída a la disposición propia).
// Sale con código 1 si algún fixture tiene defectos. Usa el Playwright ya instalado (no hace falta «playwright install»).
// Variables opcionales: DPR=2 (capturas al doble), FASE=<n> (muestra hasta esa fase), SUFIJO=-x (en el nombre del PNG),
// ELK_OPC='{"elk.…":"…"}' (opciones de ELK para experimentar).
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const TIPOS = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json" };
(async () => {
  const [salida, soloArg, motorArg, notacion, tema] = process.argv.slice(2);
  if (!salida) { console.error("uso: node harness-capturas.js <carpeta_salida> [fixtures] [motor] [notacion] [tema]"); process.exit(2); }
  fs.mkdirSync(salida, { recursive: true });
  const aqui = __dirname, cdn = process.env.CDN_CACHE || "";
  const nombres = soloArg && soloArg !== "todos" ? soloArg.split(",") : JSON.parse(fs.readFileSync(path.join(aqui, "fixtures/indice.json"), "utf8"));
  const motores = motorArg && motorArg !== "ambos" ? [motorArg] : ["elk", "propio"];
  const b = await chromium.launch();
  let defectos = 0;
  const resumen = [];
  for (const motor of motores) {
    for (const nombre of nombres) {
      const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: +(process.env.DPR || 1) });
      const errs = [];
      p.on("pageerror", (e) => errs.push(e.message));
      p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
      await p.route("http://bpgrafo.test/**", (route) => {
        const f = path.join(aqui, decodeURIComponent(new URL(route.request().url()).pathname));
        return fs.existsSync(f) ? route.fulfill({ path: f, contentType: TIPOS[path.extname(f)] || "text/plain" }) : route.fulfill({ status: 404, body: "" });
      });
      await p.route("https://cdnjs.cloudflare.com/**", (route) => {
        const f = path.join(cdn, path.basename(new URL(route.request().url()).pathname));
        return cdn && fs.existsSync(f) ? route.fulfill({ path: f, contentType: "application/javascript" }) : route.abort();
      });
      const q = new URLSearchParams({ solo: nombre, motor, notacion: notacion || "tipada", tema: tema || "claro" });
      if (process.env.ELK_OPC) q.set("elk", process.env.ELK_OPC);          // opciones de ELK para experimentar
      if (process.env.FASE) q.set("fase", process.env.FASE);
      await p.goto("http://bpgrafo.test/harness.html?" + q);
      await p.waitForFunction("window.__listo === true", null, { timeout: 120000 });
      const inf = (await p.evaluate("window.__informe"))[nombre] || { error: "sin informe" };
      const svg = await p.$("svg.bpg");
      if (svg) { const caja = await svg.boundingBox(); if (caja && caja.width + 120 > 1500) await p.setViewportSize({ width: Math.ceil(caja.width + 120), height: 1000 }); }
      const archivo = path.join(salida, `${nombre}-${motor}${notacion && notacion !== "tipada" ? "-" + notacion : ""}${tema && tema !== "claro" ? "-" + tema : ""}${process.env.SUFIJO || ""}.png`);
      if (svg) await svg.screenshot({ path: archivo });
      const n = inf.error ? 1 : inf.defectos;
      defectos += n + errs.length;
      resumen.push({ fixture: nombre, motor: inf.motor || motor, pedido: motor, nodos: inf.nodos, tam: inf.ancho + "×" + inf.alto, ms: inf.ms, fuenteMin: inf.fuenteMinima, cruces: inf.cruces, escalones: inf.escalones, defectos: n, errores: errs, avisos: inf.avisos });
      console.log(`${nombre.padEnd(26)} ${String(inf.motor || motor).padEnd(7)} ${String(inf.nodos).padStart(4)} nodos  ${(inf.ancho + "×" + inf.alto).padEnd(11)} disponer ${String(inf.ms ? inf.ms.disponer : "?").padStart(7)} ms  total ${String(inf.ms ? inf.ms.total : "?").padStart(7)} ms  fuente mín ${inf.fuenteMinima}  cruces ${inf.cruces}  escalones ${inf.escalones}  defectos ${n}${errs.length ? "  ERRORES " + JSON.stringify(errs) : ""}`);
      if (inf.error) console.log("   " + inf.error);
      for (const k of ["textoEncimado", "textoFueraDeSuCaja", "fueraDelLienzo", "nodosEncimados", "nodoFueraDeGrupo", "aristaSobreNodo", "aristaSobreTexto", "textoCrudo", "puntasEncimadas", "unionPegada", "lazoTapado", "barreraBajoPildora"]) if (inf[k] && inf[k].length) console.log(`   ${k}: ${inf[k].slice(0, 8).join(" | ")}${inf[k].length > 8 ? " … (" + inf[k].length + ")" : ""}`);
      if (inf.avisos && inf.avisos.length) console.log("   avisos: " + inf.avisos.join(" | "));
      await p.close();
    }
  }
  fs.writeFileSync(path.join(salida, "resumen.json"), JSON.stringify(resumen, null, 1));
  await b.close();
  process.exit(defectos ? 1 : 0);
})();
