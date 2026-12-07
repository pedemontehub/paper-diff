// Revisa una página: errores de consola, desborde horizontal y capturas de la lámina.
//
// Uso:
//   CDN_CACHE=<carpeta> node check_page.js <pagina.html> <carpeta_capturas>
//   (CDN_CACHE: carpeta con tex-svg-full.js bajado con curl, para que MathJax cargue en la prueba)
//   node check_page.js --webp <imagen.webp> <salida.png>     (convierte una imagen de la galería para mirarla)
//
// Usa el Playwright y el Chromium que ya vienen instalados; no hace falta "playwright install".
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

(async () => {
  const b = await chromium.launch();
  if (process.argv[2] === "--webp") {
    const data = fs.readFileSync(process.argv[3]).toString("base64");
    const p = await b.newPage({ viewport: { width: 1600, height: 1200 } });
    await p.setContent(`<body style="margin:0;background:#fff"><img id="i" src="data:image/webp;base64,${data}"></body>`);
    await p.waitForTimeout(300);
    const [w, h] = await p.$eval("#i", (i) => [i.naturalWidth, i.naturalHeight]);
    await p.setViewportSize({ width: w, height: h });
    await (await p.$("#i")).screenshot({ path: process.argv[4] });
    console.log(`${w}x${h} → ${process.argv[4]}`);
    return b.close();
  }
  const [file, outDir] = process.argv.slice(2);
  fs.mkdirSync(outDir, { recursive: true });
  for (const [w, name] of [[1280, "escritorio"], [390, "celular"]]) {
    for (const scheme of ["light", "dark"]) {
      const p = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme });
      const errs = [];
      p.on("pageerror", (e) => errs.push(e.message));
      p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
      // El navegador de prueba no pasa por el proxy: sirve los scripts del CDN desde una copia local (CDN_CACHE).
      if (process.env.CDN_CACHE) {
        await p.route("https://cdnjs.cloudflare.com/**", (route) => {
          const local = path.join(process.env.CDN_CACHE, path.basename(new URL(route.request().url()).pathname));
          return fs.existsSync(local) ? route.fulfill({ path: local, contentType: "application/javascript" }) : route.abort();
        });
      }
      await p.goto("file://" + path.resolve(file) + "#metodologia");   // la lámina vive en la pestaña Metodología
      await p.waitForTimeout(process.env.CDN_CACHE ? 2500 : 0);
      await p.waitForTimeout(500);
      const overflow = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      console.log(`${name}/${scheme}: errores=${JSON.stringify(errs)} desborde=${overflow}px`);
      if (scheme === "light") {
        const plate = await p.$(".plate");
        if (plate) await plate.screenshot({ path: path.join(outDir, `lamina-${name}.png`) });
        await p.screenshot({ path: path.join(outDir, `pagina-${name}.png`), fullPage: true });
      }
      await p.close();
    }
  }
  await b.close();
})();
