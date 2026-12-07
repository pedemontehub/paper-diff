/* Módulo b-resultados — mejoras 13 a 20: Resultados que se leen de un vistazo (y sin trampa) y listas que se filtran.
   13 gráfico antes → después · 14 columnas Δ y significancia · 15 conclusión · 16 gráfico estándar de ablación (v2,
   geometría y reglas de references/grafico-ablacion.html) · 17 lectura · 18 del número a su métrica · 19 resultado
   principal arriba de las sub-pestañas · 20 buscador y chips en Papers, Datasets y Benchmarks.
   Solo usa window.BPX, los slots resultados-top, exp-<id> y abl-<id>, y las tarjetas lista-*. Sin sus campos no dibuja nada.
   Los gráficos se dibujan a escala 1:1 con el ancho real de su contenedor (se redibujan al cambiar el ancho), así su letra
   mide lo mismo que la de la página; los colores salen de los tokens del núcleo por CSS. */
window.BPX && window.BPX.ready(function (X) {
  const BP = X.BP;
  if (!BP) return;
  const esc = X.esc, rich = X.rich;
  const att = (s) => esc(s).replace(/"/g, "&quot;");
  const paso = (n, fn) => { try { return fn(); } catch (e) { console.error("[BPX] módulo b-resultados, mejora " + n + ":", e); } };
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const sinAnimar = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const TAG = '<span class="mb-tag" title="Calculado por la página a partir de las cifras del paper; no figura en el paper.">cuenta</span>';
  const lista = (v) => (Array.isArray(v) ? v : v == null || v === "" ? [] : [v]);

  /* ================= números ================= */
  const MENOS = /[\u2212\u2012\u2013\uFE63\uFF0D]/g;          // − ‒ – ﹣ － se leen como signo menos; «—» solo es «sin dato»
  const SIN_DATO = /^[—–-]$/;
  // "1,234.5" → 1234.5 · "57,29" → 57.29 · "1.0e−3" · "1.0 × 10^−3" · NaN si no es un número
  function aNumero(t) {
    let s = String(t == null ? "" : t).trim().replace(MENOS, "-");
    s = s.replace(/(\d)[\u00a0\u2009\u202f ](?=\d{3}(?:\D|$))/g, "$1").replace(/,(?=\d{3}(?:\D|$))/g, "");
    if (/^[+-]?\d+,\d+$/.test(s)) s = s.replace(",", ".");
    const c = s.match(/^([+-]?(?:\d+\.?\d*|\.\d+))\s*[×x·*]\s*10\s*\^?\s*\{?\s*([+-]?\d+)\s*\}?$/i);
    if (c) return parseFloat(c[1]) * Math.pow(10, parseInt(c[2], 10));
    return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ? parseFloat(s) : NaN;
  }
  // decimales con que está escrita una cifra: «57.29» → 2; «57,29» → 2 (coma decimal); «2,004» → 0 (coma de miles)
  const decimales = (t) => {
    const s = String(t).trim();
    let m = s.match(/\.(\d+)$/);
    if (m) return m[1].length;
    m = s.match(/^[+\-\u2212]?\d+,(\d+)$/);
    return m && m[1].length !== 3 ? m[1].length : 0;
  };
  // Una celda: «57.29 ± 5.32», «2,004», «2.82×», «45%». Devuelve { v, sd, a, b, dec, miles } o null (también para «—»).
  function valor(t) {
    const s = String(t == null ? "" : t).trim();
    if (!s || SIN_DATO.test(s)) return null;
    const partes = s.split(/\s*(?:±|\+\/-|\+-)\s*/);
    if (partes.length > 2) return null;
    const limpio = (x) => x.trim().replace(/\s*[%×]$/, "");
    const a = limpio(partes[0]), b = partes.length === 2 ? limpio(partes[1]) : null;
    const v = aNumero(a), sd = b == null ? null : aNumero(b);
    if (!isFinite(v) || (b != null && !(isFinite(sd) && sd >= 0))) return null;
    return { v, sd, a, b, dec: /e/i.test(a) ? 0 : decimales(a), miles: /\d,\d{3}(?:\D|$)/.test(a) };
  }
  // «= 1.0e−3», «p < 0.001», «0.0352», «n.s.» → { op, v } | { ns: true } | null
  function pValor(t) {
    let s = String(t == null ? "" : t).trim();
    if (!s || SIN_DATO.test(s)) return null;
    if (/^n\.?\s*s\.?$/i.test(s)) return { ns: true };
    s = s.replace(/^p\s*/i, "");
    const m = s.match(/^([=<>≤≥]?)\s*(.+)$/);
    const v = m ? aNumero(m[2]) : NaN;
    return isFinite(v) && v >= 0 && v <= 1 ? { op: m[1] || "=", v } : null;
  }
  // true = significativo al 0.05, false = no, null = no se puede decir
  function significativo(p) {
    if (!p) return null;
    if (p.ns) return false;
    if (p.op === "<" || p.op === "≤") return p.v <= 0.05 ? true : null;
    if (p.op === ">" || p.op === "≥") return p.v >= 0.05 ? false : null;
    return p.v < 0.05;
  }
  // Formato viejo, todo en una celda: «57.29 ± 5.32 → 71.46 ± 1.34 (p = 1.0e−3)». Si no se puede leer, null.
  function par(t) {
    const m = String(t == null ? "" : t).match(/^\s*(.+?)\s*(?:→|⟶|➝|➔|⇒|->|=>)\s*(.+?)\s*$/);
    if (!m) return null;
    let der = m[2], p = null;
    const ip = der.search(/[\s(,;[]p\s*[=<>≤≥]/i);
    if (ip >= 0) {
      p = pValor(der.slice(ip).replace(/^[\s(,;[]+p\s*/i, "").replace(/[\s)\].;,]+$/, ""));
      der = der.slice(0, ip).replace(/[\s(,;[]+$/, "");
    }
    const a = valor(m[1]), d = valor(der);
    return a && d ? { a, d, p } : null;
  }
  const conMiles = (s) => { const q = s.split("."); q[0] = q[0].replace(/\B(?=(\d{3})+(?!\d))/g, ","); return q.join("."); };
  const fmt = (v, dec, miles) => { const s = Math.abs(v).toFixed(dec); return miles ? conMiles(s) : s; };
  const signo = (v, dec, miles) => { const cero = +Math.abs(v).toFixed(dec) === 0; return (cero ? "" : v < 0 ? "−" : "+") + fmt(v, dec, miles); };
  const pct0 = (x) => (x < 0 && Math.round(x) !== 0 ? "−" : "") + Math.abs(Math.round(x)) + " %";
  function pasoLindo(x) {
    if (!(x > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(x))), f = x / p;
    return (f <= 1.0001 ? 1 : f <= 2.0001 ? 2 : f <= 5.0001 ? 5 : 10) * p;
  }
  // decimales que hacen falta para escribir las marcas de un eje con ese paso (0.5 → 1; 2.5 → 1; 20 → 0)
  const decPaso = (p) => { for (let d = 0; d < 6; d++) { const q = p * Math.pow(10, d); if (Math.abs(q - Math.round(q)) < 1e-6 * Math.max(1, q)) return d; } return 6; };
  function marcas(d0, d1, p) {
    const out = [], dec = decPaso(p);
    for (let i = 0; d0 + i * p <= d1 + p * 1e-6 && i < 60; i++) out.push(+(d0 + i * p).toFixed(dec + 2));
    return out;
  }
  const fmtEje = (v, p, miles) => { const s = fmt(v, decPaso(p), miles || Math.abs(v) >= 10000); return (v < 0 ? "−" : "") + s; };

  /* ================= SVG a escala real ================= */
  const Z = { n: 0.9375, s: 0.8125, m: 0.875, h: 0.71875, t: 0.75 };   // tamaños de letra en rem; los mismos que en el .css
  const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const rd = (n) => Math.round(n * 10) / 10;
  const plano = (s) => String(s == null ? "" : s).replace(/[_^]\{([^}]*)\}/g, "$1").replace(/[_^]([A-Za-z0-9]+)/g, "$1");
  let CTX = null, FAM = null;
  // Ancho de un texto en px, con la letra de la página. o = { mono, peso, may, esp (em entre letras) }
  function medir(s, size, o) {
    o = o || {};
    const t = o.may ? plano(s).toUpperCase() : plano(s);
    if (!t) return 0;
    const px = size * remPx();
    if (CTX === null) { try { CTX = document.createElement("canvas").getContext("2d") || false; } catch (e) { CTX = false; } }
    if (!FAM) {
      const cs = getComputedStyle(document.documentElement);
      FAM = { sans: cs.getPropertyValue("--sans").trim() || "Helvetica, Arial, sans-serif", mono: cs.getPropertyValue("--mono").trim() || "monospace" };
    }
    let w;
    if (CTX) { CTX.font = (o.peso || 400) + " " + px + "px " + (o.mono ? FAM.mono : FAM.sans); w = CTX.measureText(t).width; }
    else w = t.length * px * (o.mono ? 0.6 : 0.54);
    return w + (o.esp ? t.length * o.esp * px : 0);
  }
  function recortar(s, maxW, size, o) {
    s = String(s == null ? "" : s);
    if (medir(s, size, o) <= maxW) return s;
    let lo = 0, hi = s.length;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (medir(s.slice(0, mid).trimEnd() + "…", size, o) <= maxW) lo = mid; else hi = mid - 1; }
    return lo > 0 ? s.slice(0, lo).trimEnd() + "…" : "…";
  }
  function partir(s, maxW, size, o, maxL) {
    const out = [];
    let cur = "";
    String(s == null ? "" : s).split(/\s+/).forEach((w) => {
      const t = cur ? cur + " " + w : w;
      if (cur && medir(t, size, o) > maxW) { out.push(cur); cur = w; } else cur = t;
    });
    if (cur) out.push(cur);
    if (out.length > maxL) { out[maxL - 1] = out.slice(maxL - 1).join(" "); out.length = maxL; }
    return out.map((l) => recortar(l, maxW, size, o));
  }
  // <text> con _sub y ^sup, como en la lámina. size = tamaño de la clase, en rem.
  function tsvg(p, x, y, s, cls, anchor, size) {
    const t = X.svg("text", { x: rd(x), y: rd(y), class: cls || null, "text-anchor": anchor || null }, p);
    const str = String(s == null ? "" : s);
    if (!/[_^]/.test(str)) { t.textContent = str; return t; }
    const px = (size || Z.n) * remPx();
    let shift = 0;
    str.split(/([_^](?:\{[^}]*\}|[A-Za-z0-9]+))/).forEach((part) => {
      if (!part) return;
      const ts = X.svg("tspan", {}, t);
      if (part[0] === "_" || part[0] === "^") {
        const d = (part[0] === "_" ? 0.25 : -0.38) * px;
        ts.setAttribute("dy", rd(d - shift)); shift = d;
        ts.setAttribute("font-size", rd(px * 0.7));
        ts.textContent = part.slice(1).replace(/[{}]/g, "");
      } else {
        if (shift) { ts.setAttribute("dy", rd(-shift)); shift = 0; }
        ts.textContent = part;
      }
    });
    return t;
  }
  const vaciar = (n) => { while (n.firstChild) n.removeChild(n.firstChild); };
  // Dibuja cuando el contenedor tiene ancho y cada vez que ese ancho cambia (también al abrir su pestaña).
  const VIVOS = [];
  function observar(host, dibujar) {
    let ultimo = 0;
    const pintar = (w) => { try { dibujar(w); } catch (e) { console.error("[BPX] módulo b-resultados, gráfico:", e); } };
    const ver = () => { const w = Math.floor(host.clientWidth); if (w > 0 && w !== ultimo) { ultimo = w; pintar(w); } };
    VIVOS.push(ver);
    if (window.ResizeObserver) { try { new ResizeObserver(ver).observe(host); } catch (e) { /* queda el aviso de pestañas */ } }
    ver();
    return () => { if (ultimo > 0) pintar(ultimo); };
  }
  const revisar = () => VIVOS.forEach((f) => f());
  X.tabs.on(revisar);
  addEventListener("resize", revisar);
  const muestra = (cls) => `<svg class="mb-svg mb-muestra" viewBox="0 0 38 16" aria-hidden="true" focusable="false">${cls}</svg>`;
  function segmento(nombre, opciones, actual, alElegir) {
    const c = el("div", "mb-ctl", `<span>${esc(nombre)}</span>`);
    const s = el("span", "mb-seg");
    s.setAttribute("role", "group"); s.setAttribute("aria-label", nombre);
    opciones.forEach(([v, texto]) => {
      const b = el("button", "btn");
      b.type = "button"; b.textContent = texto; b.setAttribute("data-v", v); b.setAttribute("aria-pressed", String(v === actual));
      b.addEventListener("click", () => { [...s.children].forEach((o) => o.setAttribute("aria-pressed", String(o === b))); alElegir(v); });
      s.appendChild(b);
    });
    c.appendChild(s);
    return c;
  }

  /* ================= 13 · gráfico antes → después ================= */
  // Eje honesto: los porcentajes arrancan en 0 salvo que todos los valores superen 50; el resto, en 0 salvo que el mínimo
  // supere la mitad del máximo. Si no arranca en 0, se dice en el pie y hay un botón para verlo completo.
  function dominio(pts, unidad) {
    const lo = Math.min.apply(null, pts.map((p) => p.v - (p.sd || 0))), hi = Math.max.apply(null, pts.map((p) => p.v + (p.sd || 0)));
    const pct = /%/.test(unidad) && lo >= 0 && hi <= 100;
    const puedeZoom = pct ? lo > 50 : lo > 0 && lo > 0.5 * hi;
    return {
      puedeZoom,
      calc(completa, n) {
        const zoom = puedeZoom && !completa;
        let a = zoom ? lo : Math.min(0, lo), b = zoom ? hi : Math.max(0, hi);
        if (b - a <= 0) b = a + 1;
        const p = pasoLindo((b - a) / Math.max(2, n));
        let d0 = Math.floor(a / p + 1e-9) * p, d1 = Math.ceil(b / p - 1e-9) * p;
        if (pct) { d0 = Math.max(zoom ? 50 : 0, d0); d1 = Math.min(100, d1); }
        if (d1 <= d0) d1 = d0 + p;
        return { d0, d1, p, zoom, ticks: marcas(d0, d1, p) };
      },
    };
  }
  // Nombre corto de la métrica para el eje: el del experimento o, si no, el que comparten sus benchmarks («Exactitud = …»).
  const nombreMetrica = (x, benchs) => {
    if (x.metrica) return String(x.metrica);
    const ns = benchs.map((b) => { const m = b && b.metrica ? String(b.metrica).match(/^([^=:,(]{3,28}?)\s*[=:]/) : null; return m ? m[1].trim() : ""; });
    return ns.length && ns[0] && ns.every((n) => n === ns[0]) ? ns[0] : "";
  };
  // Lee un experimento: con «columnas» + «comparar» (un valor por celda) o en el formato viejo de tres columnas.
  function leerExperimento(x) {
    const filas = Array.isArray(x.filas) ? x.filas : [];
    if (Array.isArray(x.columnas) && x.columnas.length) {
      const cols = x.columnas, n = cols.length;
      const pares = lista(x.comparar).filter((p) => Array.isArray(p) && p.length === 2 && p[0] !== p[1] && p.every((k) => Number.isInteger(k) && k > 0 && k < n));
      if (!pares.length) return null;
      const colsP = cols.map((h, j) => (/^\s*(p|p[\s-]*val(or|ue)?|valor[\s-]*p)(\s*\(.*\))?\s*$/i.test(String(h)) ? j : -1)).filter((j) => j >= 0);
      const usadas = new Set([].concat.apply([], pares));
      const numerica = (j) => filas.length > 0 && filas.every((r) => { const t = String((r && r[j]) == null ? "" : r[j]).trim(); return SIN_DATO.test(t) || !!valor(t); });
      const extra = cols.map((_, j) => j).filter((j) => j > 0 && !usadas.has(j) && colsP.indexOf(j) < 0 && !/^fuente$/i.test(String(cols[j]).trim()) && !numerica(j));
      const grupo = (b, m) => {
        let c = 0;
        for (const g of lista(x.grupos_columnas)) {
          const k = Math.max(1, Math.round(+(g && g[1])) || 1);
          if (b >= c && b < c + k && m >= c && m < c + k) return String((g && g[0]) || "");
          c += k;
        }
        return "";
      };
      return {
        tipo: "cols",
        pares: pares.map(([b, m], k) => {
          // la columna p de este par: la primera después de sus dos columnas y antes del par siguiente; o la única que hay
          const sig = pares.slice(k + 1).map((q) => Math.min(q[0], q[1])).filter((c) => c > Math.max(b, m));
          const tope = sig.length ? Math.min.apply(null, sig) : n;
          let pc = colsP.find((j) => j > Math.max(b, m) && j < tope);
          if (pc == null && colsP.length === 1 && pares.length === 1) pc = colsP[0];
          return {
            b, m, pc: pc == null ? null : pc, hb: String(cols[b]), hm: String(cols[m]), grupo: grupo(b, m),
            filas: filas.map((r) => (Array.isArray(r) ? {
              nombre: String(r[0] == null ? "" : r[0]), sub: extra.map((j) => r[j]).filter((v) => v != null && v !== "").join(" · "),
              a: valor(r[b]), d: valor(r[m]), p: pc == null ? null : pValor(r[pc]),
            } : null)),
          };
        }),
      };
    }
    const fl = filas.map((r) => { const q = par(Array.isArray(r) ? r[1] : null); return q ? { nombre: String(r[0] == null ? "" : r[0]), sub: "", a: q.a, d: q.d, p: q.p } : null; });
    return fl.some(Boolean) ? { tipo: "viejo", pares: [{ b: 1, m: 1, pc: null, hb: "antes", hm: "después", grupo: "", filas: fl }] } : null;
  }

  function graficoPares(x, M, metrica) {
    const P = M.pares, pts = [];
    P.forEach((p) => p.filas.forEach((f) => { if (f) { if (f.a) pts.push(f.a); if (f.d) pts.push(f.d); } }));
    if (!pts.length) return null;
    const n0 = Math.max.apply(null, P.map((p) => p.filas.length)), idx = [];
    for (let i = 0; i < n0; i++) if (P.some((p) => p.filas[i] && (p.filas[i].a || p.filas[i].d))) idx.push(i);
    const info = (i) => { for (let j = 0; j < P.length; j++) if (P[j].filas[i]) return P[j].filas[i]; return { nombre: "", sub: "" }; };
    const unidad = String(x.unidad || "").trim(), conSd = pts.some((p) => p.sd != null), miles = pts.some((p) => p.miles);
    const dom = dominio(pts, unidad), st = { completa: false };
    const mismos = P.every((p) => p.hb === P[0].hb && p.hm === P[0].hm);
    const nb = mismos ? P[0].hb : "referencia de cada par", nm = mismos ? P[0].hm : "método de cada par";
    P.forEach((p) => { p.titulo = p.grupo || (P.length > 1 || !mismos ? `${p.hb} → ${p.hm}` : ""); });
    const ejeTitulo = metrica ? (unidad ? `${metrica} (${unidad})` : metrica) : unidad;

    const fig = el("figure", "mb-fig");
    fig.setAttribute("data-mejora", "13");
    const top = el("div", "mb-fig-top", `<span class="mb-ley">${muestra('<path class="mb-wh mb-wh-a" d="M4,8H34M4,4V12M34,4V12"/><circle class="mb-pt mb-pt-a" cx="19" cy="8" r="4.5"/>')}<span>${rich(nb)}</span></span>
      <span class="mb-ley">${muestra('<path class="mb-wh mb-wh-d" d="M4,8H34M4,4V12M34,4V12"/><circle class="mb-pt mb-pt-d" cx="19" cy="8" r="5"/>')}<span>${rich(nm)}</span></span>`);
    const host = el("div", "mb-plot"), nota = el("figcaption", "mb-nota");
    const svg = X.svg("svg", { class: "mb-svg mb-pares", role: "img", width: "100%" }, host);
    X.svg("title", { text: `${plano(x.titulo || "Experimento")}: ${plano(nb)} frente a ${plano(nm)}, ${idx.length} filas. Los valores están en la tabla.` }, svg);
    fig.appendChild(top); fig.appendChild(host); fig.appendChild(nota);
    let redibujar = () => {};
    if (dom.puedeZoom) top.appendChild(segmento("Escala", [["zoom", "Zoom"], ["completa", "Desde 0"]], "zoom", (v) => { st.completa = v === "completa"; redibujar(); }));

    function dibujar(W) {
      const R = remPx(), r = (n) => n * R, k = P.length, gap = r(1), sepP = r(2.25);
      [...svg.childNodes].forEach((n) => { if (n.nodeName !== "title") svg.removeChild(n); });
      const angosto = W < r(34);
      const tv = (f) => [f && f.a ? f.a.a : "—", f && f.d ? f.d.a : "—"];
      const td = (f) => (f && f.a && f.d ? signo(f.d.v - f.a.v, Math.max(f.a.dec, f.d.dec), miles) : "");
      const wV = P.map((p) => Math.max.apply(null, idx.map((i) => medir(tv(p.filas[i]).join(" → "), Z.s, { mono: true }))));
      const wD = P.map((p) => Math.max.apply(null, idx.map((i) => medir(td(p.filas[i]), Z.s, { mono: true, peso: 700 }))));
      const der = P.map((_, j) => wV[j] + (wD[j] ? r(0.9) + wD[j] : 0)), derMax = Math.max.apply(null, der);
      const fs = idx.map(info);
      const natural = Math.max.apply(null, fs.map((f) => Math.max(medir(f.nombre, Z.n, { peso: 600 }), medir(f.sub, Z.s))));
      const LW = angosto ? 0 : Math.min(natural, r(17), W * 0.3);
      const libre = angosto ? W : W - LW - gap;
      const juntos = !angosto && k > 1 && (libre - (k - 1) * sepP) / k - derMax - gap >= r(11);
      const PW = juntos ? (libre - (k - 1) * sepP) / k : libre;
      const anchoPlot = angosto ? W : PW - derMax - gap;
      const E = dom.calc(st.completa, Math.max(2, Math.min(6, Math.floor(anchoPlot / r(3.6)))));
      const wDmax = Math.max.apply(null, wD);
      const etq = fs.map((f) => (angosto ? { l: partir(f.nombre, W - wDmax - (wDmax ? r(0.8) : 0), Z.n, { peso: 600 }, 2), sub: f.sub } : { l: partir(f.nombre, LW, Z.n, { peso: 600 }, 2), sub: f.sub ? recortar(f.sub, LW, Z.s) : "" }));
      // Angosto: la etiqueta «a → b» va al lado de la mancuerna, del lado donde entra; si no entra, en un renglón propio.
      const padX = r(0.75), sxA = (v) => padX + ((v - E.d0) / (E.d1 - E.d0)) * (W - 2 * padX);
      const lugar = (f) => {
        if (!f || !(f.a || f.d)) return null;
        const xs = [f.a, f.d].filter(Boolean), wl = medir(tv(f).join(" → "), Z.s, { mono: true });
        const xr = Math.max.apply(null, xs.map((q) => sxA(q.v + (q.sd || 0)))) + r(0.55), xl = Math.min.apply(null, xs.map((q) => sxA(q.v - (q.sd || 0)))) - r(0.55);
        return xr + wl <= W ? { x: xr, anchor: "start" } : xl - wl >= 0 ? { x: xl, anchor: "end" } : { renglon: true, wl };
      };
      const lugares = P.map((p) => idx.map((i) => (angosto ? lugar(p.filas[i]) : null)));
      const altosP = P.map((p, j) => etq.map((e, n) => (angosto
        ? r(1.55) + (e.l.length - 1) * r(1.2) + (e.sub || (lugares[j][n] && lugares[j][n].renglon) ? r(1.15) : 0) + r(2)
        : Math.max(r(2.5), (e.l.length + (e.sub ? 1 : 0)) * r(1.2) + r(0.95)))));
      const cuerpos = altosP.map((a) => a.reduce((q, b) => q + b, 0));
      const HT = (p) => (p.titulo ? r(1.75) : 0), AX = r(1.45), AXT = ejeTitulo ? r(1.4) : r(0.2);
      const hTit = juntos ? Math.max.apply(null, P.map(HT)) : 0;
      let y = 0;
      P.forEach((p, j) => {
        const left = angosto ? 0 : LW + gap + (juntos ? j * (PW + sepP) : 0);
        const altos = altosP[j], y0 = juntos ? hTit : y + HT(p), yb = y0 + cuerpos[j];
        const x0 = left, x1 = angosto ? W : left + PW - der[j] - gap, pad = padX;
        const sx = (v) => x0 + pad + ((v - E.d0) / (E.d1 - E.d0)) * (x1 - x0 - 2 * pad);
        const g = X.svg("g", { class: "mb-panel", "data-par": j }, svg);
        if (p.titulo) tsvg(g, x0, y0 - r(0.65), recortar(p.titulo, x1 - x0, Z.h, { may: true, peso: 700, esp: 0.08 }), "mb-h", null, Z.h);
        E.ticks.forEach((t) => {
          X.svg("path", { class: "mb-grid", d: `M${rd(sx(t))},${rd(y0)}V${rd(yb)}` }, g);
          tsvg(g, sx(t), yb + r(1.05), fmtEje(t, E.p, miles), "mb-t", "middle", Z.t);
        });
        X.svg("path", { class: "mb-axis", d: `M${rd(x0)},${rd(yb)}H${rd(x1)}` }, g);
        if (E.zoom) X.svg("path", { class: "mb-corte", d: `M${rd(x0 + r(0.12))},${rd(yb + r(0.3))}l${rd(r(0.22))},${rd(-r(0.6))}M${rd(x0 + r(0.42))},${rd(yb + r(0.3))}l${rd(r(0.22))},${rd(-r(0.6))}` }, g);
        if (ejeTitulo && (juntos || j === k - 1)) tsvg(g, (x0 + x1) / 2, yb + AX + r(0.85), recortar(ejeTitulo, Math.max(x1 - x0, r(8)), Z.s), "mb-s mb-mu", "middle", Z.s);
        let yy = y0;
        idx.forEach((i, n) => {
          const f = p.filas[i], h = altos[n], e = etq[n];
          const gf = X.svg("g", { class: "mb-fila", "data-fila": i }, g);
          const v = tv(f), d = td(f);
          X.svg("title", { text: `${plano(e.l.join(" "))}${e.sub ? " · " + plano(e.sub) : ""}: ${plano(p.hb)} ${f && f.a ? f.a.a + (f.a.b != null ? " ± " + f.a.b : "") : "—"}; ${plano(p.hm)} ${f && f.d ? f.d.a + (f.d.b != null ? " ± " + f.d.b : "") : "—"}${d ? "; Δ " + d : ""}` }, gf);
          if (n > 0) X.svg("path", { class: "mb-sep", d: `M${rd(angosto || !juntos || j === 0 ? 0 : x0)},${rd(yy)}H${rd(juntos && j < k - 1 ? left + PW + sepP : angosto ? W : left + PW)}` }, gf);
          let cy;
          if (angosto) {
            const yN = yy + r(1.2);
            cy = yy + h - r(1.05);
            const lu = lugares[j][n], yS = yN + (e.l.length - 1) * r(1.2) + r(1.15);
            if (lu) {
              const t = lu.renglon ? tsvg(gf, W, yS, "", "mb-m mb-s", "end") : tsvg(gf, lu.x, cy + r(0.28), "", "mb-m mb-s", lu.anchor);
              X.svg("tspan", { class: "mb-mu", text: v[0] + " → " }, t); X.svg("tspan", { text: v[1] }, t);
            }
            if (d) tsvg(gf, W - 1, yN, d, "mb-m mb-s mb-b", "end");
            e.l.forEach((l, q) => tsvg(gf, 0, yN + q * r(1.2), l, "mb-n6", null, Z.n));
            if (e.sub) tsvg(gf, 0, yS, recortar(e.sub, W - (lu && lu.renglon ? lu.wl + r(0.8) : 0), Z.s), "mb-s mb-mu", null, Z.s);
          } else {
            cy = yy + h / 2;
            if (!juntos || j === 0) {
              const nl = e.l.length + (e.sub ? 1 : 0), y1 = cy - ((nl - 1) * r(1.2)) / 2 + r(0.33);
              e.l.forEach((l, q) => tsvg(gf, 0, y1 + q * r(1.2), l, "mb-n6", null, Z.n));
              if (e.sub) tsvg(gf, 0, y1 + e.l.length * r(1.2), e.sub, "mb-s mb-mu", null, Z.s);
            }
            const t = tsvg(gf, x1 + gap, cy + r(0.28), "", "mb-m mb-s", "start");
            X.svg("tspan", { class: "mb-mu", text: v[0] + " → " }, t); X.svg("tspan", { text: v[1] }, t);
            if (d) tsvg(gf, left + PW, cy + r(0.28), d, "mb-m mb-s mb-b", "end");
          }
          const ya = cy - r(0.36), yd = cy + r(0.36), cap = r(0.26);
          const bigote = (q, yq, cls) => { if (q && q.sd) X.svg("path", { class: "mb-wh " + cls, d: `M${rd(sx(q.v - q.sd))},${rd(yq)}H${rd(sx(q.v + q.sd))}M${rd(sx(q.v - q.sd))},${rd(yq - cap)}v${rd(2 * cap)}M${rd(sx(q.v + q.sd))},${rd(yq - cap)}v${rd(2 * cap)}` }, gf); };
          if (f && f.a && f.d) X.svg("line", { class: "mb-con", x1: rd(sx(f.a.v)), y1: rd(ya), x2: rd(sx(f.d.v)), y2: rd(yd) }, gf);
          if (f) { bigote(f.a, ya, "mb-wh-a"); bigote(f.d, yd, "mb-wh-d"); }
          if (f && f.a) X.svg("circle", { class: "mb-pt mb-pt-a", cx: rd(sx(f.a.v)), cy: rd(ya), r: rd(r(0.34)), "data-v": f.a.v, "data-serie": "a" }, gf);
          if (f && f.d) X.svg("circle", { class: "mb-pt mb-pt-d", cx: rd(sx(f.d.v)), cy: rd(yd), r: rd(r(0.4)), "data-v": f.d.v, "data-serie": "d" }, gf);
          yy += h;
        });
        if (!juntos) y = yb + AX + (j === k - 1 ? AXT : r(1.2));
      });
      const H = juntos ? hTit + cuerpos[0] + AX + AXT : y;
      svg.setAttribute("viewBox", `0 0 ${W} ${rd(H)}`);
      svg.setAttribute("data-eje", `${E.d0},${E.d1}`);
      const rango = `de ${fmtEje(E.d0, E.p, miles)} a ${fmtEje(E.d1, E.p, miles)}${unidad ? " " + esc(unidad) : ""}`;
      nota.innerHTML = `Punto: media${conSd ? "; bigote: ± el desvío de la tabla" : ""}. Eje ${k > 1 ? "compartido por los paneles, " : ""}${rango}.`
        + (E.zoom ? ` <b>No arranca en 0</b>: todos los valores superan ${/%/.test(unidad) ? "50 %" : "la mitad del máximo"}, y así las diferencias se ven más grandes que sobre el eje completo («Desde 0»).` : "")
        + (idx.length < n0 ? ` ${n0 - idx.length === 1 ? "Una fila no tiene cifras legibles y queda" : "Las filas sin cifras legibles quedan"} solo en la tabla.` : "");
    }
    redibujar = observar(host, dibujar);
    return fig;
  }

  /* ================= 14 · columnas Δ y significancia en la tabla ================= */
  function columnasDelta(card, x, M) {
    const table = card.querySelector(":scope > .tbl > table.d");
    if (!table) return;
    const cols = M.tipo === "cols", pct = /%/.test(String(x.unidad || ""));
    const headRow = cols ? table.querySelector("thead tr:last-child") : table.querySelector("tr");
    if (!headRow) return;
    const rangos = [];
    const grp = cols ? table.querySelector("thead tr.grp") : null;
    if (grp) { let c = 0; [...grp.children].forEach((th) => { const n = th.colSpan || 1; rangos.push({ th, a: c, b: c + n }); c += n; }); }
    const crecer = (col, n) => { const g = rangos.find((q) => col >= q.a && col < q.b); if (g) g.th.colSpan += n; };
    const celda = (tr, col) => (cols ? tr.querySelector(`[data-col="${col}"]`) : tr.children[col]);
    const ancla = new WeakMap();   // por fila: último nodo insertado detrás de cada columna, para que el orden sea el de los pares
    const tras = (tr, col, nodo) => {
      const m = ancla.get(tr) || {}, ref = m[col] || celda(tr, col);
      if (!ref) return false;
      ref.insertAdjacentElement("afterend", nodo); m[col] = nodo; ancla.set(tr, m);
      return true;
    };
    const filasDom = [...table.querySelectorAll("tr[data-i]")];
    let primero = true, hayDelta = false, haySig = false;
    M.pares.forEach((p, k) => {
      if (!p.filas.some((f) => f && f.a && f.d)) return;
      const col = cols ? p.m : 1;
      const quien = cols ? `${plano(p.hm)} − ${plano(p.hb)}` : "después − antes";
      const th1 = el("th", "num mb-num mb-dth", `Δ${pct ? " puntos" : ""} ${TAG}`), th2 = el("th", "num mb-num mb-dth", `Δ relativa ${TAG}`);
      th1.setAttribute("data-mb-par", k); th2.setAttribute("data-mb-par", k);
      th1.setAttribute("aria-label", `Diferencia ${quien}${pct ? ", en puntos" : ""} (cuenta)`); th2.setAttribute("aria-label", `Diferencia relativa a ${cols ? plano(p.hb) : "antes"} (cuenta)`);
      if (primero) { th1.setAttribute("data-mejora", "14"); primero = false; }
      if (!tras(headRow, col, th1)) return;
      tras(headRow, col, th2); crecer(col, 2); hayDelta = true;
      filasDom.forEach((tr) => {
        const f = p.filas[+tr.getAttribute("data-i")];
        const td1 = el("td", "n num mb-num mb-delta"), td2 = el("td", "n num mb-num mb-delta mb-rel");
        td1.setAttribute("data-mb-par", k); td2.setAttribute("data-mb-par", k);
        if (f && f.a && f.d) {
          const d = f.d.v - f.a.v, dec = Math.max(f.a.dec, f.d.dec);
          td1.innerHTML = `${signo(d, dec, f.a.miles || f.d.miles)}${pct ? '<span class="sr-only"> puntos</span>' : ""}`;
          td1.setAttribute("data-delta", String(+d.toFixed(dec + 2)));
          td2.textContent = f.a.v ? signo((d / Math.abs(f.a.v)) * 100, 1) + " %" : "—";
          if (f.a.v) td2.setAttribute("data-rel", String(+((d / Math.abs(f.a.v)) * 100).toFixed(2)));
        } else { td1.textContent = "—"; td2.textContent = "—"; td1.classList.add("mb-nd"); td2.classList.add("mb-nd"); }
        tras(tr, col, td1); tras(tr, col, td2);
      });
      if (p.filas.some((f) => f && significativo(f.p) != null)) {
        const colS = cols ? p.pc : 1, ths = el("th", "mb-sth", "Significancia");
        if (colS == null || !tras(headRow, colS, ths)) return;
        crecer(colS, 1); haySig = true;
        filasDom.forEach((tr) => {
          const f = p.filas[+tr.getAttribute("data-i")], s = f ? significativo(f.p) : null, td = el("td", "mb-std");
          td.innerHTML = s == null ? '<span class="mb-nd">—</span>' : s ? '<span class="mb-sig mb-sig-si" data-sig="si">p &lt; 0.05</span>' : '<span class="mb-sig mb-sig-no" data-sig="no">n.s.</span>';
          tras(tr, colS, td);
        });
      }
    });
    if (!hayDelta) return;
    // el pie del núcleo sigue ocupando todo el ancho; la nota de las cuentas va fuera de la tabla, para que no haya que desplazarla
    const total = [...headRow.children].reduce((n, c) => n + (c.colSpan || 1), 0);
    if (table.tFoot) [...table.tFoot.querySelectorAll("td")].forEach((td) => { td.colSpan = total; });
    const p0 = M.pares[0], uno = M.pares.length === 1;
    const def = cols && uno ? `Δ = ${rich(p0.hm)} − ${rich(p0.hb)}${pct ? ", en puntos porcentuales" : ""}; Δ relativa = Δ / ${rich(p0.hb)}.`
      : cols ? `Δ = segunda columna − primera de cada par (${M.pares.map((p) => `${rich(p.hm)} − ${rich(p.hb)}${p.grupo ? ", " + rich(p.grupo) : ""}`).join("; ")})${pct ? ", en puntos porcentuales" : ""}; Δ relativa = Δ / primera.`
      : `Δ = después − antes${pct ? ", en puntos porcentuales" : ""}; Δ relativa = Δ / antes.`;
    const pie = el("p", "mb-nota mb-pie14", `${def} ${TAG} = calculado por la página; no figura en el paper.${haySig ? " Significancia: «p < 0.05» si el p que reporta el paper es menor que 0.05; «n.s.» si no lo es." : ""}`);
    (table.closest(".tbl") || table).insertAdjacentElement("afterend", pie);
  }

  /* ================= 18 · del número a su métrica ================= */
  const LISTAS = {};            // id de la tarjeta → { limpiar } (lo llena la mejora 20)
  const normal = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const benchDe = (nombre) => lista(BP.benchmarks).find((b) => b && b.nombre === nombre) || lista(BP.benchmarks).find((b) => b && normal(b.nombre) === normal(nombre)) || null;
  function filaBenchmark(nombre) {
    const filas = [...document.querySelectorAll("#lista-benchmarks tr[data-nombre]")];
    return filas.find((tr) => tr.getAttribute("data-nombre") === nombre) || filas.find((tr) => normal(tr.getAttribute("data-nombre")) === normal(nombre)) || null;
  }
  let vuelta = null;            // el aviso «Volver a Resultados» que queda en Benchmarks mientras estás ahí
  function quitarVuelta() { if (vuelta) { vuelta.remove(); vuelta = null; } }
  X.tabs.on((path) => { if (path[0] !== "benchmarks") quitarVuelta(); });
  function irABenchmark(nombre, btn, titulo) {
    const fila = filaBenchmark(nombre);
    if (!fila) return false;
    const desde = X.tabs.path();
    if (LISTAS["lista-benchmarks"]) LISTAS["lista-benchmarks"].limpiar();
    X.tabs.go(["benchmarks"]);
    quitarVuelta();
    const card = document.getElementById("lista-benchmarks"), tbl = card && card.querySelector(".tbl");
    if (tbl) {
      vuelta = el("p", "mb-vuelta");
      const b = el("button", "btn");
      b.type = "button"; b.textContent = `← Volver a Resultados${titulo ? " · " + plano(titulo) : ""}`;
      b.addEventListener("click", () => { X.tabs.go(desde); if (btn && btn.isConnected) { btn.focus({ preventScroll: true }); btn.scrollIntoView({ block: "center", behavior: "auto" }); } });
      vuelta.appendChild(b);
      tbl.insertAdjacentElement("beforebegin", vuelta);
    }
    document.querySelectorAll("tr.mb-flash").forEach((t) => t.classList.remove("mb-flash"));
    fila.classList.add("mb-flash");
    fila.setAttribute("tabindex", "-1");
    fila.scrollIntoView({ block: "center", behavior: sinAnimar() ? "auto" : "smooth" });
    try { fila.focus({ preventScroll: true }); } catch (e) { /* sin foco */ }
    clearTimeout(irABenchmark.t);
    irABenchmark.t = setTimeout(() => fila.classList.remove("mb-flash"), 2600);
    return true;
  }
  function lineaBenchmark(x) {
    const nombres = lista(x.benchmark).map(String).filter(Boolean);
    if (!nombres.length) return null;
    const box = el("div", "mb-bench");
    box.setAttribute("data-mejora", "18");
    const uno = (nombre) => {
      const b = benchDe(nombre), hayFila = !!filaBenchmark(nombre);
      const quien = hayFila ? `<button type="button" class="mb-link" data-bench="${att(nombre)}" title="Ver la métrica en la pestaña Benchmarks">${rich(nombre)}</button>` : `<b>${rich(nombre)}</b>`;
      return `${quien}${b && b.metrica ? ` <span class="mb-metrica">${rich(b.metrica)}</span>` : ""}`;
    };
    box.innerHTML = `<span class="mb-k">${nombres.length > 1 ? "Benchmarks" : "Benchmark"}</span>` + (nombres.length > 1 ? `<ul>${nombres.map((n) => `<li>${uno(n)}</li>`).join("")}</ul>` : `<p>${uno(nombres[0])}</p>`);
    box.addEventListener("click", (e) => { const b = e.target.closest(".mb-link[data-bench]"); if (b) irABenchmark(b.getAttribute("data-bench"), b, x.titulo); });
    return box;
  }

  /* ================= 15 y 17 · conclusión y lectura ================= */
  function conclusion(x) {
    if (!x.conclusion) return null;
    const p = el("p", "mb-conc", `<span class="kicker">Conclusión</span><span>${rich(x.conclusion)}</span>`);
    p.setAttribute("data-mejora", "15");
    return p;
  }
  function lectura(x) {
    const ls = lista(x.lectura).map(String).filter(Boolean);
    if (!ls.length) return null;
    const a = el("aside", "mb-lectura", `<span class="kicker">Lectura</span>${ls.length > 1 ? `<ul>${ls.map((t) => `<li>${rich(t)}</li>`).join("")}</ul>` : `<p>${rich(ls[0])}</p>`}`);
    a.setAttribute("data-mejora", "17"); a.setAttribute("aria-label", "Lectura del resultado");
    return a;
  }

  /* ================= 16 · gráfico estándar de ablación ================= */
  const ORDEN_V = ["mejor que el método", "dentro del ruido", "pierde parte", "sin ganancia", "peor que el baseline"];
  function graficoAblacion(A) {
    const todas = lista(A.filas).filter(Array.isArray).map((f) => ({ nombre: String(f[0] == null ? "" : f[0]), valor: String(f[1] == null ? "" : f[1]), fuente: f[2] || "", factor: f[3] ? String(f[3]) : "", nuevo: f[4] ? String(f[4]) : "", n: valor(f[1]) }));
    const ref = A.referencias || {};
    const M = todas.find((r) => r.n && r.nombre === ref.metodo), B = todas.find((r) => r.n && r.nombre === ref.baseline);
    if (!M || !B || M === B) return null;
    const rows = todas.filter((r) => r.n), sueltas = todas.filter((r) => !r.n);
    rows.forEach((r) => { r.v = r.n.v; r.sd = r.n.sd || 0; });
    const s = M.v < B.v ? -1 : 1, dif = M.v - B.v;      // s = −1: la métrica mejora al bajar (el método queda por debajo del baseline)
    const dec = Math.max.apply(null, rows.map((r) => r.n.dec)), miles = rows.some((r) => r.n.miles);
    rows.forEach((r) => {
      r.delta = r.v - M.v;
      r.gan = dif ? ((r.v - B.v) / dif) * 100 : null;
      const o = s * r.v, lo = o - r.sd, hi = o + r.sd, oM = s * M.v, oB = s * B.v;
      r.ver = r === M ? "método completo" : r === B ? "baseline"
        : lo > oM + M.sd ? "mejor que el método"
        : hi >= oM - M.sd ? "dentro del ruido"
        : o > oB ? "pierde parte"
        : hi >= oB - B.sd ? "sin ganancia" : "peor que el baseline";
      r.ref = r === M || r === B;
    });
    const vars = rows.filter((r) => !r.ref);
    const factores = lista(A.factores).filter((f) => f && f.nombre).map((f) => ({ nombre: String(f.nombre), defecto: f.defecto == null ? "" : String(f.defecto) }));
    vars.forEach((r) => { if (r.factor && !factores.some((f) => f.nombre === r.factor)) factores.push({ nombre: r.factor, defecto: "" }); });
    const defDe = (f) => (factores.find((q) => q.nombre === f) || {}).defecto || "";
    const nf = factores.length, unidad = String(A.unidad || "").trim(), metrica = String(A.metrica || "").trim();
    const U = unidad ? " " + unidad : "";
    const dTxt = (r) => (r === M ? "0" : signo(r.delta, dec, miles)), gTxt = (r) => (r.gan == null ? "—" : pct0(r.gan));
    const cambio = (r) => r.nuevo || r.nombre;
    const st = { orden: "impacto", escala: "foco" };

    const root = el("div", "mb-abl");
    root.setAttribute("data-mejora", "16");
    // resumen por veredicto, del mejor al peor
    const resumen = ORDEN_V.map((v) => {
      const g = vars.filter((r) => r.ver === v).sort((a, b) => s * (b.v - a.v));
      return g.length ? `<b>${v[0].toUpperCase() + v.slice(1)}:</b> ${g.map((r) => `${rich(cambio(r))} (${signo(r.delta, dec, miles)})`).join(", ")}.` : "";
    }).filter(Boolean).join(" ");
    if (resumen) root.appendChild(el("p", "mb-resumen", resumen));
    const barra = el("div", "mb-barra"), host = el("div", "mb-plot");
    const svg = X.svg("svg", { class: "mb-svg mb-ablsvg", role: "group", width: "100%", "aria-label": `Ablación${A.titulo ? " " + plano(A.titulo) : ""}: ${metrica || "valor"}${unidad ? " en " + unidad : ""} por variante, ${rows.length} filas` }, host);
    const eje = el("p", "mb-nota"), detalle = el("p", "mb-detalle");
    detalle.setAttribute("aria-live", "polite");
    const AYUDA = "Elegí una fila con el mouse, con un toque o con Tab para ver el detalle.";
    detalle.textContent = AYUDA;
    let redibujar = () => {};
    if (nf && vars.some((r) => r.factor)) barra.appendChild(segmento("Orden", [["impacto", "Por impacto"], ["factor", "Por factor"]], st.orden, (v) => { st.orden = v; redibujar(); }));
    // ejes: completo (desde 0) y foco (la franja entre el baseline y el método, con su ruido)
    const tope = Math.max.apply(null, rows.map((r) => r.v + r.sd)), piso = Math.min.apply(null, rows.map((r) => r.v - r.sd));
    const pF = pasoLindo((Math.max(tope, 0) - Math.min(piso, 0)) / 4);
    const full = /%/.test(unidad) && piso >= 0 && tope <= 100 ? [0, Math.min(100, Math.ceil(tope / 20 - 1e-9) * 20)] : [Math.min(0, Math.floor(piso / pF + 1e-9) * pF), Math.max(pF, Math.ceil(tope / pF - 1e-9) * pF)];
    const fLo = Math.min(B.v - B.sd, M.v - M.sd), fHi = Math.max(B.v + B.sd, M.v + M.sd), step = pasoLindo((fHi - fLo) / 5 || 1);
    const foco = [Math.max(full[0], Math.floor((fLo - (s > 0 ? 0.4 : 0.2) * step) / step + 1e-9) * step), Math.min(full[1], Math.ceil((fHi + (s > 0 ? 0.2 : 0.4) * step) / step - 1e-9) * step)];
    const hayFoco = (foco[1] - foco[0]) / (full[1] - full[0]) < 0.8;
    if (!hayFoco) st.escala = "completa";
    else barra.appendChild(segmento("Escala", [["foco", "Zoom en la franja"], ["completa", "Eje completo"]], st.escala, (v) => { st.escala = v; redibujar(); }));
    if (barra.childNodes.length) root.appendChild(barra);
    // En pantalla angosta la matriz no entra como columnas: los factores se nombran en una línea y cada fila dice cuál cambió.
    const factLinea = el("p", "mb-factores");
    factLinea.hidden = true;
    root.appendChild(factLinea);
    root.appendChild(host); root.appendChild(eje); root.appendChild(detalle);

    function mostrar(r) {
      detalle.textContent = r.ref
        ? `${r.nombre}: ${r.valor}${U}${r.fuente ? ` (${r.fuente})` : ""}. Referencia del gráfico${r === B && A.baseline_nota ? ": " + A.baseline_nota : ""}.`
        : `${r.nombre}${r.factor ? ` · ${r.factor}: de «${defDe(r.factor) || "el valor por defecto"}» a «${r.nuevo || r.nombre}»` : ""}. ${r.valor}${U}; Δ ${signo(r.delta, dec, miles)}${/%/.test(unidad) ? " puntos" : U} frente al método completo; ganancia conservada ${gTxt(r)}; veredicto: ${r.ver}.${r.fuente ? ` Fuente: ${r.fuente}.` : ""}`;
    }

    function dibujar(W0) {
      const R = remPx(), r = (n) => n * R;
      vaciar(svg);
      const esFoco = st.escala === "foco" && hayFoco;
      const dom = esFoco ? foco : full;
      const orderF = factores.map((f) => f.nombre);
      const list = vars.slice().sort(st.orden === "impacto" ? (a, b) => s * (b.v - a.v) : (a, b) => (orderF.indexOf(a.factor) + 999) % 999 - (orderF.indexOf(b.factor) + 999) % 999 || s * (b.v - a.v));
      const plan = [M].concat(list, [B]);
      const g = r(1.2), pad = r(0.6), HB = { may: true, peso: 700, esp: 0.08 };
      // anchos de columna, medidos sobre el contenido
      const nameW = Math.max(medir("Variante", Z.h, HB), Math.max.apply(null, plan.map((q) => medir(q.nombre, Z.n, { peso: q.ref ? 700 : 400 }))));
      const cab = (t, w) => partir(t, w, Z.h, HB, 2);
      const CW = factores.map((f) => {
        const cont = Math.max(medir(f.defecto, Z.n), Math.max.apply(null, [0].concat(vars.filter((q) => q.factor === f.nombre).map((q) => medir(q.nuevo || q.nombre, Z.n, { peso: 700 }) + r(1.5)))));
        const palabra = Math.max.apply(null, f.nombre.split(/\s+/).map((w) => medir(w, Z.h, HB)));
        return Math.max(cont, palabra, Math.min(medir(f.nombre, Z.h, HB), r(6.5)));
      });
      const wa = Math.max.apply(null, plan.map((q) => medir(q.n.a, Z.m, { mono: true }))), wb = Math.max.apply(null, plan.map((q) => (q.n.b == null ? 0 : medir(q.n.b, Z.m, { mono: true })))), wpm = wb ? medir(" ± ", Z.m, { mono: true }) : 0;
      const valW = Math.max(wa + wpm + wb, medir("desvío", Z.h, HB), medir("Media ±", Z.h, HB));
      const dW = Math.max(medir("método", Z.h, HB), Math.max.apply(null, plan.map((q) => medir(dTxt(q), Z.m, { mono: true }))));
      const GW = r(4.75), gpW = Math.max.apply(null, plan.map((q) => medir(gTxt(q), Z.m, { mono: true })));
      const ganW = Math.max(GW + r(0.6) + gpW, medir("conservada", Z.h, HB));
      const verW = Math.max(medir("Veredicto", Z.h, HB), Math.max.apply(null, plan.map((q) => medir(q.ver, Z.n, { peso: 700 }))));
      if (nf) {   // la nota del baseline ocupa el ancho de la matriz: si no entra, las columnas se ensanchan (hasta un tope)
        const falta = Math.min(medir(A.baseline_nota || "sin el método", Z.n), r(19)) - (CW.reduce((a, b) => a + b, 0) + (nf - 1) * g);
        if (falta > 0) CW.forEach((_, i) => { CW[i] += falta / nf; });
      }
      const matW = CW.reduce((a, b) => a + b + g, 0);
      const fijo = pad + nameW + g + matW + r(0.8) + r(0.8) + valW + g + dW + g + ganW + g + verW + pad;
      const Wmin = fijo + r(15);
      const ancho = W0 >= Wmin * 0.8;
      const W = ancho ? Math.max(Wmin, Math.min(W0, fijo + r(46))) : W0;
      svg.style.maxWidth = ancho && W0 > W ? rd(W) + "px" : "";
      svg.setAttribute("data-modo", ancho ? "ancho" : "compacto");
      factLinea.hidden = ancho || !nf;
      factLinea.innerHTML = ancho || !nf ? "" : `<span class="mb-k">${nf > 1 ? "Factores" : "Factor"}</span>` + factores.map((f) => `<span class="mb-abl-factor" data-factor="${att(f.nombre)}"><b>${rich(f.nombre)}</b>${f.defecto ? ` <span>${rich(f.defecto)}</span>` : ""}</span>`).join("");
      const T = (p, x, y, t, cls, anchor, size) => tsvg(p, x, y, t, cls, anchor, size);
      // escalas
      const Xof = (a, b, d) => (v) => a + ((v - d[0]) / (d[1] - d[0])) * (b - a);
      const tstep = esFoco ? step : pasoLindo((full[1] - full[0]) / 4);
      const tks = marcas(dom[0], dom[1], tstep);
      const clsDot = (q) => "mb-pt mb-dot" + (q === M ? " mb-dot-m" : q === B ? " mb-dot-b" : q.ver === "peor que el baseline" ? " mb-dot-h" : "");
      const fila = (q, y, h) => {
        const gq = X.svg("g", { class: "mb-fila mb-abl-fila", tabindex: "0", role: "listitem", "data-variante": q.nombre, "data-veredicto": q.ver, "data-ganancia": q.gan == null ? null : String(+q.gan.toFixed(2)), "data-delta": String(+q.delta.toFixed(dec + 2)),
          "aria-label": `${q.nombre}: ${q.valor}${U}, ${q.ver}` }, lista16);
        X.svg("rect", { class: "mb-hit", x: rd(r(0.2)), y: rd(y + r(0.12)), width: rd(W - r(0.4)), height: rd(h - r(0.24)), rx: rd(r(0.4)) }, gq);
        const on = (v) => { gq.classList.toggle("mb-on", v); if (ticksO[q.nombre]) ticksO[q.nombre].classList.toggle("mb-on", v); };
        gq.addEventListener("mouseenter", () => { on(true); mostrar(q); }); gq.addEventListener("focus", () => { on(true); mostrar(q); });
        gq.addEventListener("mouseleave", () => on(false)); gq.addEventListener("blur", () => on(false));
        return gq;
      };
      // el intervalo de una fila sobre el eje en foco: bigote y punto, o flecha con la media si queda fuera
      const intervalo = (gq, q, cy, X0, X1, Xs) => {
        const lo = q.v - q.sd, hi = q.v + q.sd, cl = (v) => Math.max(X0, Math.min(X1, Xs(v)));
        if (q.v < dom[0] || q.v > dom[1]) {      // la media queda fuera del tramo en foco
          const izq = q.v < dom[0], a = r(0.9), b = r(0.25), xa = izq ? X0 : X1, dir = izq ? 1 : -1;
          X.svg("path", { class: "mb-fuera", d: `M${rd(xa + dir * a)},${rd(cy - r(0.38))}L${rd(xa + dir * b)},${rd(cy)}L${rd(xa + dir * a)},${rd(cy + r(0.38))}z` }, gq);
          T(gq, xa + dir * (a + r(0.4)), cy + r(0.3), q.n.a, "mb-m mb-mu", izq ? "start" : "end", Z.m);
          return;
        }
        if (q.sd) {
          const cap = r(0.32);
          let d = `M${rd(cl(lo))},${rd(cy)}H${rd(cl(hi))}`;
          [lo, hi].forEach((v) => { if (v >= dom[0] && v <= dom[1]) d += `M${rd(Xs(v))},${rd(cy - cap)}v${rd(2 * cap)}`; });
          X.svg("path", { class: "mb-whisker", d }, gq);
        }
        if (q.v >= dom[0] && q.v <= dom[1]) X.svg("circle", { class: clsDot(q), cx: rd(Xs(q.v)), cy: rd(cy), r: rd(r(0.4)) }, gq);
      };
      const bandas = (p, X0, X1, Xs, y0, y1) => {
        const cl = (v) => Math.max(X0, Math.min(X1, Xs(v)));
        X.svg("rect", { class: "mb-band-b", x: rd(cl(B.v - B.sd)), y: rd(y0), width: rd(Math.max(0, cl(B.v + B.sd) - cl(B.v - B.sd))), height: rd(y1 - y0) }, p);
        X.svg("rect", { class: "mb-band-m", x: rd(cl(M.v - M.sd)), y: rd(y0), width: rd(Math.max(0, cl(M.v + M.sd) - cl(M.v - M.sd))), height: rd(y1 - y0) }, p);
      };
      const refs = (p, Xs, y0, y1) => {
        if (B.v >= dom[0] && B.v <= dom[1]) X.svg("path", { class: "mb-ref-b", d: `M${rd(Xs(B.v))},${rd(y0)}V${rd(y1)}` }, p);
        if (M.v >= dom[0] && M.v <= dom[1]) X.svg("path", { class: "mb-ref-m", d: `M${rd(Xs(M.v))},${rd(y0)}V${rd(y1)}` }, p);
      };
      // Rótulos de las dos referencias. Centrados en su línea si entran sin pisarse; si no, el de menor valor a la izquierda
      // de su línea y el otro a la derecha. Nunca salen de [minX, maxX].
      const rotulos = (p, Xs, y, minX, maxX, centrados) => {
        const rs = [[B, "baseline", "mb-ref-t mb-mu"], [M, "método", "mb-ref-t mb-ref-tm"]].filter(([q]) => q.v >= dom[0] && q.v <= dom[1])
          .map(([q, t, cls]) => ({ q, t, cls, x: Xs(q.v), w: medir(t, Z.t, { peso: 700 }) }));
        const sep = r(0.35), menor = M.v <= B.v ? M : B;
        const caja = (o) => (o.lado === 0 ? [o.x - o.w / 2, o.x + o.w / 2] : o.lado < 0 ? [o.x - sep - o.w, o.x - sep] : [o.x + sep, o.x + sep + o.w]);
        const chocan = () => rs.length === 2 && caja(rs[0])[0] < caja(rs[1])[1] + sep && caja(rs[1])[0] < caja(rs[0])[1] + sep;
        const afuera = (o) => caja(o)[0] < minX || caja(o)[1] > maxX;
        rs.forEach((o) => { o.lado = 0; });
        if (!centrados || chocan() || rs.some(afuera)) {
          rs.forEach((o) => { o.lado = o.q === menor ? -1 : 1; });
          rs.forEach((o) => { if (afuera(o)) { o.lado = -o.lado; if (chocan() || afuera(o)) o.lado = -o.lado; } });
        }
        rs.forEach((o) => T(p, o.lado === 0 ? o.x : o.x + o.lado * sep, y, o.t, o.cls, o.lado === 0 ? "middle" : o.lado < 0 ? "end" : "start", Z.t));
      };
      const ticksO = {};
      // tira de contexto: el eje completo, con la «lente» que marca el tramo en foco
      const tira = (X0, X1, sy, yPanel, etiquetaX, etiquetaAnchor) => {
        const Xo = Xof(X0, X1, full), gt = X.svg("g", { class: "mb-tira" }, svg);
        X.svg("path", { class: "mb-axis", d: `M${rd(X0)},${rd(sy)}H${rd(X1)}` }, gt);
        marcas(full[0], full[1], (full[1] - full[0]) / 4).forEach((v) => {
          X.svg("path", { class: "mb-axis", d: `M${rd(Xo(v))},${rd(sy - r(0.28))}v${rd(r(0.56))}` }, gt);
          T(gt, Xo(v), sy - r(0.7), fmtEje(v, (full[1] - full[0]) / 4, miles), "mb-t", "middle", Z.t);
        });
        X.svg("rect", { class: "mb-lens", x: rd(Xo(dom[0])), y: rd(sy - r(0.5)), width: rd(Xo(dom[1]) - Xo(dom[0])), height: rd(r(1)), rx: rd(r(0.2)) }, gt);
        X.svg("path", { class: "mb-lens", d: `M${rd(Xo(dom[0]))},${rd(sy + r(0.5))}L${rd(X0)},${rd(yPanel)}M${rd(Xo(dom[1]))},${rd(sy + r(0.5))}L${rd(X1)},${rd(yPanel)}` }, gt);
        plan.forEach((q) => { ticksO[q.nombre] = X.svg("path", { class: "mb-tick-o" + (q === M ? " mb-tick-m" : q === B ? " mb-tick-b" : ""), d: `M${rd(Xo(q.v))},${rd(sy - r(0.5))}v${rd(r(1))}` }, gt); });
        T(gt, etiquetaX, etiquetaAnchor === "end" ? sy + r(0.28) : sy - r(1.75), "eje completo", "mb-s mb-mu", etiquetaAnchor, Z.s);
      };
      let lista16, H;

      if (ancho) {
        /* ---- geometría de la referencia: matriz · intervalo · media ± desvío · Δ · ganancia conservada · veredicto ---- */
        const LX = pad, MX = LX + nameW + g;
        const colX = []; let cx0 = MX; CW.forEach((w) => { colX.push(cx0 + w / 2); cx0 += w + g; });
        const X0 = MX + matW + r(0.8), X1 = X0 + (W - fijo), PMX = X1 + r(0.8) + wa + wpm / 2 + Math.max(0, (valW - (wa + wpm + wb)) / 2);
        const VALX = X1 + r(0.8) + valW, DX = VALX + g + dW, GX = DX + g, GT = GX + ganW, VX = GT + g;
        const Xs = Xof(X0, X1, dom);
        const HEAD = r(2.5), STRIP = esFoco ? r(4.1) : 0, TOP = HEAD + STRIP + r(1.55), RH = r(2.65), BOT = TOP + plan.length * RH + r(0.4);
        H = BOT + r(1.5) + (metrica || unidad ? r(1.5) : 0.2 * R);
        const cabeza = (x, t, anchor, w) => { const ls = cab(t, w); ls.forEach((l, i) => T(svg, x, r(2.0) - (ls.length - 1 - i) * r(0.95), l, "mb-h", anchor, Z.h)); };
        cabeza(LX, "Variante", null, nameW + r(1));
        factores.forEach((f, i) => { const ls = cab(f.nombre, CW[i] + g * 0.6); ls.forEach((l, q) => { const t = T(svg, colX[i], r(2.0) - (ls.length - 1 - q) * r(0.95), l, "mb-h mb-abl-factor-l", "middle", Z.h); if (q === 0) { t.classList.add("mb-abl-factor"); t.setAttribute("data-factor", f.nombre); } }); });
        cabeza((X0 + X1) / 2, metrica ? (unidad ? `${metrica} (${unidad})` : metrica) : unidad || "Valor", "middle", X1 - X0);
        cabeza(VALX, "Media ± desvío", "end", valW + r(0.5));
        cabeza(DX, "Δ vs método", "end", dW + r(0.5));
        cabeza(GT, "Ganancia conservada", "end", ganW + r(0.5));
        cabeza(VX, "Veredicto", null, verW + r(1));
        const PT = TOP - r(1.15);      // borde de arriba de la franja: deja lugar para los rótulos de las referencias
        if (esFoco) tira(X0, X1, HEAD + r(2.2), PT, X0 - r(0.7), "end");
        const fondo = X.svg("g", { class: "mb-fondo" }, svg);
        bandas(fondo, X0, X1, Xs, PT, BOT);
        tks.forEach((v) => { X.svg("path", { class: "mb-grid", d: `M${rd(Xs(v))},${rd(PT)}V${rd(BOT)}` }, fondo); T(fondo, Xs(v), BOT + r(1.15), fmtEje(v, tstep, miles), "mb-t", "middle", Z.t); });
        X.svg("path", { class: "mb-axis", d: `M${rd(X0)},${rd(BOT)}H${rd(X1)}` }, fondo);
        refs(fondo, Xs, PT, BOT);
        rotulos(fondo, Xs, TOP - r(0.4), X0 + r(0.2), X1 - r(0.2), false);
        lista16 = X.svg("g", { role: "list", class: "mb-lista" }, svg);
        plan.forEach((q, i) => {
          const y = TOP + i * RH, cy = y + RH / 2, by = cy + r(0.32), gq = fila(q, y, RH);
          T(gq, LX, by, q.nombre, q.ref ? "mb-b" : "", null, Z.n);
          if (q === B) { if (nf) T(gq, MX + (matW - g) / 2, by, recortar(A.baseline_nota || "sin el método", matW - g, Z.n), "mb-mu", "middle", Z.n); }
          else factores.forEach((f, j) => {
            if (q === M) T(gq, colX[j], by, f.defecto || "—", "", "middle", Z.n);
            else if (q.factor === f.nombre) {
              const t = q.nuevo || q.nombre, w = Math.min(CW[j] + g * 0.6, medir(t, Z.n, { peso: 700 }) + r(1.5));
              X.svg("rect", { class: "mb-pill", x: rd(colX[j] - w / 2), y: rd(cy - r(0.85)), width: rd(w), height: rd(r(1.7)), rx: rd(r(0.85)) }, gq);
              T(gq, colX[j], by, t, "mb-pill-t", "middle", Z.n);
            } else T(gq, colX[j], by, "·", "mb-mu", "middle", Z.n);
          });
          intervalo(gq, q, cy, X0, X1, Xs);
          T(gq, PMX - wpm / 2, cy + r(0.3), q.n.a, "mb-m", "end", Z.m);
          if (q.n.b != null) { T(gq, PMX, cy + r(0.3), "±", "mb-m mb-mu", "middle", Z.m); T(gq, PMX + wpm / 2, cy + r(0.3), q.n.b, "mb-m", "start", Z.m); }
          T(gq, DX, cy + r(0.3), dTxt(q), "mb-m", "end", Z.m);
          X.svg("rect", { class: "mb-track", x: rd(GX), y: rd(cy - r(0.28)), width: rd(GW), height: rd(r(0.56)), rx: rd(r(0.28)) }, gq);
          const gw = q.gan == null ? 0 : (Math.max(0, Math.min(100, q.gan)) / 100) * GW;
          if (gw > 0) X.svg("rect", { class: "mb-fill" + (q === M ? " mb-fill-m" : ""), x: rd(GX), y: rd(cy - r(0.28)), width: rd(gw), height: rd(r(0.56)), rx: rd(r(0.28)) }, gq);
          T(gq, GT, cy + r(0.3), gTxt(q), "mb-m", "end", Z.m);
          T(gq, VX, by, q.ver, q.ref ? "mb-mu" : q.ver === "dentro del ruido" ? "" : "mb-b", null, Z.n);
        });
        if (metrica || unidad) T(svg, (X0 + X1) / 2, BOT + r(2.6), metrica ? (unidad ? `${metrica} (${unidad})` : metrica) : unidad, "mb-s mb-mu", "middle", Z.s);
      } else {
        /* ---- compacto (pantalla angosta): cada variante es un bloque: nombre y veredicto · qué cambió · intervalo y valor · cuentas ---- */
        const valC = wa + wpm + wb, X0 = r(0.55), X1 = W - valC - r(1.1), PMX = W - r(0.3) - wb - wpm / 2, Xs = Xof(X0, X1, dom);
        const STRIP = esFoco ? r(4.6) : r(0.4);
        if (esFoco) tira(X0, X1, r(2.9), STRIP - r(0.15), X0, "start");
        lista16 = X.svg("g", { role: "list", class: "mb-lista" }, svg);
        let y = STRIP;
        const bloques = plan.map((q) => {
          const cuentas = q === M ? "" : `Δ ${dTxt(q)} · conserva ${gTxt(q)}`, wC = medir(cuentas, Z.s, { mono: true });
          const desc = q === M ? factores.map((f) => f.defecto).filter(Boolean).join(" · ") : q === B ? A.baseline_nota || "sin el método" : "";
          const pill = !q.ref && q.factor ? `${q.factor}: ${q.nuevo || q.nombre}` : "";
          const wP = pill ? medir(pill, Z.s, { peso: 700 }) + r(1.3) : medir(desc, Z.s);
          return { cuentas, wC, desc, pill, entra: !cuentas || wP + r(0.8) + wC <= W - r(0.8) };
        });
        const juntoTodos = bloques.every((o) => o.entra);     // las cuentas van al lado de «qué cambió» solo si entran en todas las filas
        plan.forEach((q, qi) => {
          const { cuentas, wC, desc, pill } = bloques[qi], junto = !cuentas || juntoTodos;
          const hayL2 = !!(pill || desc || cuentas);
          const h = r(1.75) + (hayL2 ? r(1.75) : 0) + r(1.9) + (junto ? 0 : r(1.35)) + r(0.55);
          const gq = fila(q, y, h);
          if (qi > 0) X.svg("path", { class: "mb-sep", d: `M${rd(r(0.4))},${rd(y)}H${rd(W - r(0.4))}` }, gq);
          const wVer = medir(q.ver, Z.s, { peso: 700 });
          T(gq, W - r(0.4), y + r(1.4), q.ver, "mb-s " + (q.ref ? "mb-mu" : q.ver === "dentro del ruido" ? "" : "mb-b"), "end", Z.s);
          T(gq, r(0.4), y + r(1.4), recortar(q.nombre, W - wVer - r(1.6), Z.n, { peso: 700 }), "mb-b", null, Z.n);
          let yy = y + r(1.75);
          if (hayL2) {
            const cy2 = yy + r(0.8);
            if (pill) {
              const t = recortar(pill, (junto ? W - wC - r(1.6) : W - r(0.8)) - r(1.3), Z.s, { peso: 700 }), w = medir(t, Z.s, { peso: 700 }) + r(1.3);
              X.svg("rect", { class: "mb-pill", x: rd(r(0.4)), y: rd(cy2 - r(0.72)), width: rd(w), height: rd(r(1.44)), rx: rd(r(0.72)) }, gq);
              T(gq, r(0.4) + w / 2, cy2 + r(0.28), t, "mb-pill-t mb-s", "middle", Z.s);
            } else if (desc) T(gq, r(0.4), cy2 + r(0.28), recortar(desc, (junto ? W - wC - r(1.6) : W - r(0.8)), Z.s), "mb-s mb-mu", null, Z.s);
            if (cuentas && junto) T(gq, W - r(0.4), cy2 + r(0.28), cuentas, "mb-m mb-s mb-mu", "end", Z.s);
            yy += r(1.75);
          }
          const y0 = yy, y1 = yy + r(1.9), cy = (y0 + y1) / 2;
          const fondo = X.svg("g", { class: "mb-fondo" }, gq);
          X.svg("rect", { class: "mb-carril", x: rd(X0), y: rd(y0), width: rd(X1 - X0), height: rd(y1 - y0), rx: rd(r(0.25)) }, fondo);
          bandas(fondo, X0, X1, Xs, y0, y1);
          refs(fondo, Xs, y0, y1);
          intervalo(gq, q, cy, X0, X1, Xs);
          T(gq, PMX - wpm / 2, cy + r(0.3), q.n.a, "mb-m", "end", Z.m);
          if (q.n.b != null) { T(gq, PMX, cy + r(0.3), "±", "mb-m mb-mu", "middle", Z.m); T(gq, PMX + wpm / 2, cy + r(0.3), q.n.b, "mb-m", "start", Z.m); }
          if (cuentas && !junto) T(gq, r(0.4), y1 + r(1.1), cuentas, "mb-m mb-s mb-mu", null, Z.s);
          y += h;
        });
        const ejeG = X.svg("g", { class: "mb-fondo" }, svg);
        X.svg("path", { class: "mb-axis", d: `M${rd(X0)},${rd(y + r(0.2))}H${rd(X1)}` }, ejeG);
        tks.forEach((v) => { X.svg("path", { class: "mb-axis", d: `M${rd(Xs(v))},${rd(y + r(0.2))}v${rd(r(0.3))}` }, ejeG); T(ejeG, Xs(v), y + r(1.4), fmtEje(v, tstep, miles), "mb-t", "middle", Z.t); });
        // las dos referencias se marcan sobre el eje y se rotulan debajo de las marcas
        if (B.v >= dom[0] && B.v <= dom[1]) X.svg("path", { class: "mb-ref-b mb-ref-eje", d: `M${rd(Xs(B.v))},${rd(y - r(0.15))}V${rd(y + r(0.55))}` }, ejeG);
        if (M.v >= dom[0] && M.v <= dom[1]) X.svg("path", { class: "mb-ref-m mb-ref-eje", d: `M${rd(Xs(M.v))},${rd(y - r(0.15))}V${rd(y + r(0.55))}` }, ejeG);
        rotulos(ejeG, Xs, y + r(2.6), 0, W, true);
        if (metrica || unidad) T(ejeG, (X0 + X1) / 2, y + r(3.95), metrica ? (unidad ? `${metrica} (${unidad})` : metrica) : unidad, "mb-s mb-mu", "middle", Z.s);
        H = y + r(3) + (metrica || unidad ? r(1.4) : 0);
      }
      svg.setAttribute("viewBox", `0 0 ${rd(W)} ${rd(H)}`);
      svg.setAttribute("data-eje", dom.join(","));
      const rango = (d) => `${fmtEje(d[0], tstep, miles)} a ${fmtEje(d[1], tstep, miles)}${U}`;
      eje.innerHTML = `${A.contexto ? rich(A.contexto) + " · " : ""}` + (esFoco
        ? `<b>zoom de ${rango(dom)}</b>: el eje no arranca en ${fmtEje(full[0], tstep, miles)}; el eje completo (${rango(full)}) está en la tira de arriba, y lo que queda fuera se marca con una flecha y su media.`
        : `eje completo, de ${rango(dom)}.`);
    }

    // leyenda, tabla equivalente y pie
    root.appendChild(el("div", "mb-leyenda", `
      <span>${muestra('<path class="mb-whisker" d="M4,8H34M4,4V12M34,4V12"/><circle class="mb-pt mb-dot" cx="19" cy="8" r="5"/>')} media ± 1 desvío</span>
      <span>${muestra('<rect class="mb-band-m" x="6" y="0" width="26" height="16"/><path class="mb-ref-m" d="M19,0V16"/>')} método completo y su ruido</span>
      <span>${muestra('<rect class="mb-band-b" x="6" y="0" width="26" height="16"/><path class="mb-ref-b" d="M19,0V16"/>')} baseline y su ruido</span>
      <span>${muestra('<circle class="mb-pt mb-dot mb-dot-h" cx="19" cy="8" r="5"/>')} peor que el baseline</span>
      ${nf ? `<span>${muestra('<rect class="mb-pill" x="4" y="2" width="30" height="12" rx="6"/>')} lo que cambió</span>` : ""}`));
    const det = el("details", "mb-tabla");
    det.innerHTML = `<summary>Tabla</summary><div class="tbl"><table class="d"><thead><tr><th>Variante</th>${nf ? "<th>Factor</th><th>Por defecto</th><th>Valor nuevo</th>" : ""}<th class="mb-num">${esc(metrica || "Valor")}${unidad ? ` (${esc(unidad)})` : ""}</th><th class="mb-num">Δ vs método ${TAG}</th><th class="mb-num">Ganancia conservada ${TAG}</th><th>Veredicto ${TAG}</th><th>Fuente</th></tr></thead><tbody>`
      + [M].concat(vars, [B]).map((q) => `<tr data-variante="${att(q.nombre)}"><td>${q.ref ? "<b>" + rich(q.nombre) + "</b>" : rich(q.nombre)}${q === B && A.baseline_nota ? ` <span class="small">${rich(A.baseline_nota)}</span>` : ""}</td>${nf ? `<td>${q.factor ? rich(q.factor) : "—"}</td><td>${q.factor ? rich(defDe(q.factor) || "—") : "—"}</td><td>${q.factor ? rich(q.nuevo || q.nombre) : "—"}</td>` : ""}<td class="n mb-num">${esc(q.valor)}</td><td class="n mb-num">${dTxt(q)}</td><td class="n mb-num">${gTxt(q)}</td><td>${esc(q.ver)}</td><td class="small">${esc(q.fuente)}</td></tr>`).join("")
      + sueltas.map((q) => `<tr><td>${rich(q.nombre)}</td>${nf ? "<td>—</td><td>—</td><td>—</td>" : ""}<td class="n mb-num">${rich(q.valor)}</td><td class="n mb-num">—</td><td class="n mb-num">—</td><td>—</td><td class="small">${esc(q.fuente)}</td></tr>`).join("")
      + "</tbody></table></div>";
    root.appendChild(det);
    root.appendChild(el("p", "mb-pie16", `${A.pie ? rich(A.pie) + " · " : ""}Δ = variante − método${/%/.test(unidad) ? ", en puntos" : ""}. Ganancia conservada = (variante − baseline) / (método − baseline): 100 % es el método completo, 0 % el baseline, negativa es peor que el baseline. Veredicto: solapamiento de ± 1 desvío, una regla visual y no un test estadístico. Las tres son ${TAG} de la página.`
      + (s < 0 ? " En esta métrica menos es mejor: el método queda por debajo del baseline y los veredictos se leen en ese sentido." : "")
      + (sueltas.length ? ` ${sueltas.length === 1 ? "Una fila no tiene una cifra legible y queda" : "Las filas sin una cifra legible quedan"} solo en la tabla.` : "")));
    redibujar = observar(host, dibujar);
    return root;
  }

  /* ================= armado: experimentos y ablaciones ================= */
  const R0 = BP.resultados || {};
  const TARJ = { exp: [...document.querySelectorAll("[data-exp]")], abl: [...document.querySelectorAll("[data-abl]")] };   // en el orden del blueprint
  lista(R0.experimentos).forEach((x, i) => {
    if (!x || typeof x !== "object") return;
    const xid = String(x.id == null ? `e${i + 1}` : x.id);
    const card = TARJ.exp[i] || null, slot = (card && card.querySelector("[data-slot]")) || X.slot("exp-" + xid);
    if (!slot) return;
    const M = paso(13, () => leerExperimento(x)) || null;
    paso(15, () => { const n = conclusion(x); if (n) slot.appendChild(n); });
    paso(18, () => { const n = lineaBenchmark(x); if (n) slot.appendChild(n); });
    paso(13, () => { const n = M && graficoPares(x, M, nombreMetrica(x, lista(x.benchmark).map((n) => benchDe(String(n))))); if (n) slot.appendChild(n); });
    paso(17, () => { const n = lectura(x); if (n) slot.appendChild(n); });
    paso(14, () => { if (M && card) columnasDelta(card, x, M); });
  });
  lista(R0.ablaciones).forEach((x, i) => {
    if (!x || typeof x !== "object") return;
    const xid = String(x.id == null ? `a${i + 1}` : x.id);
    const card = TARJ.abl[i] || null, slot = (card && card.querySelector("[data-slot]")) || X.slot("abl-" + xid);
    if (!slot) return;
    paso(15, () => { const n = conclusion(x); if (n) slot.appendChild(n); });
    paso(16, () => { const n = graficoAblacion(x); if (n) { slot.appendChild(n); if (card) card.classList.add("mb-abl-on"); } });
    paso(17, () => { const n = lectura(x); if (n) slot.appendChild(n); });
  });

  /* ================= 19 · resultado principal, antes de las sub-pestañas ================= */
  paso(19, () => {
    const ev = BP.evaluacion || {}, res = ev.resultado, slot = X.slot("resultados-top");
    if (!res || !slot || (res.antes == null && res.despues == null)) return;
    const a = valor(res.antes), d = valor(res.despues), u = String(res.unidad || "").trim(), pct = /%/.test(u);
    const sec = el("section", "mb-top");
    sec.setAttribute("data-mejora", "19"); sec.setAttribute("aria-label", "Resultado principal");
    let delta = "";
    if (a && d) {
      const dd = d.v - a.v, dec = Math.max(a.dec, d.dec), miles = a.miles || d.miles;
      delta = `<p class="mb-top-delta"><b>${signo(dd, dec, miles)}${pct ? " puntos" : u ? " " + esc(u) : ""}</b>${a.v ? `<span>${signo((dd / Math.abs(a.v)) * 100, 1)} % relativo</span>` : ""}${TAG}</p>`;
    }
    const cifra = (v, t, cls) => `<span class="${cls}">${esc(v ? v.a : t == null || t === "" ? "—" : t)}</span>`;
    const pm = (v) => (v && v.b != null ? ` <span class="mb-pm">± ${esc(v.b)}</span>` : "");
    sec.innerHTML = `<div class="mb-top-num"><span class="kicker">Resultado principal</span>
        <p class="mb-top-cifra">${cifra(a, res.antes, "mb-antes")}<span class="mb-flecha" aria-hidden="true">→</span><span class="sr-only"> a </span>${cifra(d, res.despues, "mb-despues")}${u ? `<span class="mb-unidad">${esc(u)}</span>` : ""}</p>${delta}</div>
      <div class="mb-top-ctx">${res.texto ? `<p class="mb-top-texto">${rich(res.texto)}</p>` : ""}
        <dl><dt>Baseline</dt><dd><b>${esc(a ? a.a : res.antes == null ? "—" : res.antes)}</b>${pm(a)}${ev.baseline ? ` · ${rich(ev.baseline)}` : ""}</dd>
          <dt>Con el paper</dt><dd><b>${esc(d ? d.a : res.despues == null ? "—" : res.despues)}</b>${pm(d)}</dd>
          ${res.ref ? `<dt>Fuente</dt><dd>${esc(res.ref)}</dd>` : ""}</dl></div>`;
    slot.appendChild(sec);
    // Esta tarjeta reemplaza a la «Resultado principal» del núcleo: se oculta su sub-pestaña (o la tarjeta, si no hay sub-pestañas).
    const hecho = X.tabs.hide && X.tabs.hide("res", "principal", true);
    if (!hecho) document.querySelectorAll("[data-principal]").forEach((n) => { n.hidden = true; });
    if (!(a && d)) return;
    // tira a escala: dónde caen las dos cifras sobre el eje (desde 0), con su ± si lo hay
    const host = el("div", "mb-plot mb-top-plot");
    sec.querySelector(".mb-top-num").appendChild(host);
    const svg = X.svg("svg", { class: "mb-svg mb-tira19", role: "img", width: "100%", "aria-label": `Sobre el eje: ${a.a} y ${d.a}${u ? " " + u : ""}` }, host);
    const dom = dominio([a, d], u), miles = a.miles || d.miles;
    observar(host, (W) => {
      const R = remPx(), r = (n) => n * R, pad = r(0.6), yb = r(0.95), H = r(2.75);
      const E = pct && a.v >= 0 && d.v >= 0 && Math.max(a.v + (a.sd || 0), d.v + (d.sd || 0)) <= 100 ? { d0: 0, d1: 100, p: 50 } : dom.calc(true, 4);
      vaciar(svg);
      const sx = (v) => pad + ((v - E.d0) / (E.d1 - E.d0)) * (W - 2 * pad);
      X.svg("path", { class: "mb-axis", d: `M${rd(pad)},${rd(yb)}H${rd(W - pad)}` }, svg);
      [E.d0, E.d1].forEach((t, i) => { X.svg("path", { class: "mb-axis", d: `M${rd(sx(t))},${rd(yb - r(0.3))}v${rd(r(0.6))}` }, svg); tsvg(svg, sx(t), yb + r(1.6), fmtEje(t, E.p, miles) + (i && pct ? " %" : ""), "mb-t", i ? "end" : "start", Z.t); });
      const cap = r(0.24);
      [[a, yb - r(0.34), "a"], [d, yb + r(0.34), "d"]].forEach(([q, y, c]) => { if (q.sd) X.svg("path", { class: "mb-wh mb-wh-" + c, d: `M${rd(sx(q.v - q.sd))},${rd(y)}H${rd(sx(q.v + q.sd))}M${rd(sx(q.v - q.sd))},${rd(y - cap)}v${rd(2 * cap)}M${rd(sx(q.v + q.sd))},${rd(y - cap)}v${rd(2 * cap)}` }, svg); });
      X.svg("line", { class: "mb-con", x1: rd(sx(a.v)), y1: rd(yb - r(0.34)), x2: rd(sx(d.v)), y2: rd(yb + r(0.34)) }, svg);
      X.svg("circle", { class: "mb-pt mb-pt-a", cx: rd(sx(a.v)), cy: rd(yb - r(0.34)), r: rd(r(0.3)) }, svg);
      X.svg("circle", { class: "mb-pt mb-pt-d", cx: rd(sx(d.v)), cy: rd(yb + r(0.34)), r: rd(r(0.34)) }, svg);
      svg.setAttribute("viewBox", `0 0 ${W} ${rd(H)}`);
    });
  });

  /* ================= 20 · buscador y chips en las tres listas ================= */
  [["lista-papers", "Papers"], ["lista-datasets", "Datasets"], ["lista-benchmarks", "Benchmarks"]].forEach(([id, nombre]) => paso(20, () => {
    const card = document.getElementById(id), tbl = card && card.querySelector(".tbl");
    const filas = tbl ? [...tbl.querySelectorAll("tr[data-i]")] : [];
    if (!filas.length) return;
    const textos = filas.map((tr) => normal(tr.textContent));
    const roles = [];
    filas.forEach((tr) => { const rol = tr.getAttribute("data-rol"); if (rol) { const q = roles.find((o) => o.rol === rol); if (q) q.n++; else roles.push({ rol, n: 1 }); } });
    const conChips = roles.length >= 2 && roles.length <= 8;
    const st = { q: "", rol: "" };
    const bar = el("div", "mb-filtro");
    bar.setAttribute("data-mejora", "20"); bar.setAttribute("role", "search"); bar.setAttribute("aria-label", `Filtrar ${nombre}`);
    bar.innerHTML = `<input type="search" class="mb-q" placeholder="Buscar en ${att(nombre)}" aria-label="Buscar en ${att(nombre)}" autocomplete="off" spellcheck="false" enterkeyhint="search">
      ${conChips ? `<div class="mb-chips" role="group" aria-label="Rol"><button type="button" class="mb-chip" data-rol="" aria-pressed="true">Todos</button>${roles.map((o) => `<button type="button" class="mb-chip" data-rol="${att(o.rol)}" aria-pressed="false" title="${att(o.rol)}"><span>${esc(o.rol)}</span><b>${o.n}</b></button>`).join("")}</div>` : ""}
      <span class="mb-n" role="status" aria-live="polite"></span>`;
    const vacio = el("p", "mb-vacio");
    vacio.hidden = true;
    tbl.insertAdjacentElement("beforebegin", bar);
    tbl.insertAdjacentElement("afterend", vacio);
    const input = bar.querySelector(".mb-q"), cuenta = bar.querySelector(".mb-n");
    function aplicar() {
      const terms = normal(st.q).split(" ").filter(Boolean);
      let n = 0;
      filas.forEach((tr, i) => {
        const ok = (!st.rol || tr.getAttribute("data-rol") === st.rol) && terms.every((t) => textos[i].indexOf(t) >= 0);
        tr.hidden = !ok;
        if (ok) n++;
      });
      cuenta.textContent = `${n} de ${filas.length}`;
      cuenta.setAttribute("data-n", n);
      tbl.hidden = n === 0;
      vacio.hidden = n !== 0;
      if (n === 0) {
        vacio.innerHTML = `Ninguna fila de ${esc(nombre)} coincide${st.q.trim() ? ` con «${esc(st.q.trim())}»` : ""}${st.rol ? `${st.q.trim() ? " y" : " con"} el rol «${esc(st.rol)}»` : ""}. <button type="button" class="btn mb-limpiar">Limpiar filtros</button>`;
      }
      bar.classList.toggle("mb-activo", !!(st.q.trim() || st.rol));
    }
    function limpiar(foco) {
      st.q = ""; st.rol = ""; input.value = "";
      bar.querySelectorAll(".mb-chip").forEach((c) => c.setAttribute("aria-pressed", String(c.getAttribute("data-rol") === "")));
      aplicar();
      if (foco) input.focus();
    }
    input.addEventListener("input", () => { st.q = input.value; aplicar(); });
    input.addEventListener("keydown", (e) => { if (e.key === "Escape" && input.value) { e.preventDefault(); st.q = ""; input.value = ""; aplicar(); } });
    bar.addEventListener("click", (e) => {
      const c = e.target.closest(".mb-chip");
      if (!c) return;
      st.rol = c.getAttribute("data-rol") === st.rol ? "" : c.getAttribute("data-rol");
      bar.querySelectorAll(".mb-chip").forEach((o) => o.setAttribute("aria-pressed", String(o.getAttribute("data-rol") === st.rol)));
      aplicar();
    });
    vacio.addEventListener("click", (e) => { if (e.target.closest(".mb-limpiar")) limpiar(true); });
    LISTAS[id] = { limpiar: () => limpiar(false) };
    aplicar();
  }));
});
