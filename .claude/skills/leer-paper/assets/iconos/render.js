// Dibuja cada opción de íconos sobre la lámina base y guarda un PNG por opción.
//
// Uso: [MONTAJE=esquina] node render.js <carpeta_iconos> <carpeta_salida> [escala=2] [archivo.js ...]
//   MONTAJE=esquina dibuja el ícono en la ficha de arriba a la izquierda (si base.js lo ofrece); sin eso, el montaje de la opción
//   carpeta_iconos: donde están base.js y los iconos-*.js
//   escala 2 para mirar el detalle; escala 1 es lo que ve un teléfono
//   si se pasan archivos, solo se cargan esos (además de base.js)
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

(async () => {
  const dir = process.argv[2];
  const out = process.argv[3];
  const escala = Number(process.argv[4] || 2);
  const solo = process.argv.slice(5);
  fs.mkdirSync(out, { recursive: true });
  const files = solo.length ? solo : fs.readdirSync(dir).filter((f) => /^iconos-.*\.js$/.test(f)).sort().map((f) => path.join(dir, f));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 360, height: 808 }, deviceScaleFactor: escala });
  const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
  await p.setContent('<body style="margin:0"><div id="h"></div></body>');
  await p.addScriptTag({ content: fs.readFileSync(path.join(dir, "base.js"), "utf8") });
  for (const f of files) await p.addScriptTag({ content: fs.readFileSync(f, "utf8") });
  const list = await p.evaluate(() => window.ICONOS.map((o) => ({ n: o.n, id: o.id, nombre: o.nombre, idea: o.idea })));
  for (const o of list) {
    const info = await p.evaluate(([n, montaje]) => {
      const h = document.getElementById("h");
      h.innerHTML = "";
      const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      s.setAttribute("width", 360);
      s.setAttribute("height", 808);
      s.style.display = "block";
      h.appendChild(s);
      const r = window.BASE.render(s, window.ICONOS.find((x) => x.n === n), { montaje });
      const alto = (r && r.alto) || 808;
      s.setAttribute("height", alto);
      // Texto que se sale del lienzo
      const fuera = [...s.querySelectorAll("text")].filter((t) => { const r = t.getBBox(); return r.x < 0 || r.y < 0 || r.x + r.width > 360 || r.y + r.height > alto; }).map((t) => t.textContent);
      const ids = [...s.querySelectorAll("[id]")].map((e) => e.id);
      return { fuera, ids: ids.length, alto };
    }, [o.n, process.env.MONTAJE || "propio"]);
    const name = String(o.n).padStart(2, "0") + "-" + o.id + (process.env.MONTAJE === "esquina" ? "-esquina" : "") + (escala === 1 ? "-1x" : "") + ".png";
    await (await p.$("svg")).screenshot({ path: path.join(out, name) });
    console.log(name, JSON.stringify(info));
  }
  console.log(JSON.stringify(list, null, 1));
  console.log("errores:", JSON.stringify(errs));
  await b.close();
})();
