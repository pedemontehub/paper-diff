/* Módulo a-lamina (prefijo CSS ma-): entender la arquitectura sobre la lámina. Mejoras 1 a 10 de references/mejoras-40.md.
   Solo usa window.BPX y los slots del núcleo. Lo que depende de un campo opcional (modelo.formas, info, pieza de un término)
   no se dibuja si el campo falta. La lámina siempre es clara: sobre ella se usan los colores fijos BPX.C.

   Ganchos para pruebas (data-mejora = número de la mejora):
     1  cada caja de la lámina: #fig g[data-caja][data-mejora="1"] (clic, Enter o Espacio) → ficha .ma-ficha en #f-custom; caja elegida: g.ma-sel
     2  botón [data-mejora="2"] (aria-pressed) → #fig.ma-dims muestra g.ma-forma[data-forma="entrada|embedding|bloque|final|salida"]
     3  botón [data-mejora="3"] → #fig.ma-walk, una sola g.ma-on, controles .ma-camino [data-c="ant|play|sig|lento"], texto .ma-camino-x
     4  tira .ma-terminos[data-mejora="4"] con .ma-term[data-i]; filas #eq-terminos tr[data-pieza]; resaltado: clase ma-hl (pieza, chip y fila)
     5  dentro de la ficha: dd[data-mejora="5"] (número, marca .ma-cuenta y origen .ma-origen)
     6  línea .ma-nuevo[data-mejora="6"] dentro de #f-std, con chips button.ma-chip
     7  grupo [data-mejora="7"] con button[data-vista="base"|"paper"] → #fig.ma-base (lo del paper lleva la clase ma-delta)
     8  leyenda .ma-leyenda[data-mejora="8"] en el slot recorrido-below
     9  botón [data-mejora="9"] → .recorrido.ma-amp (role="dialog"); zoom .ma-amp-ctl [data-z="+|-|0"], cierre .ma-amp-cerrar
     10 botón [data-mejora="10"] en el slot header-tools → #ma-atajos-pop; teclas en document (keydown) */
BPX.ready(function (X) {
  const BP = X.BP, fig = X.fig();
  if (!BP || !fig) return;

  /* ================= utilidades ================= */
  const C = X.C, esc = X.esc, rich = X.rich, svg = X.svg, F = X.fases;
  const M = BP.modelo || null;                                  // null en una tubería
  const SANS = "Helvetica Neue, Helvetica, Arial, sans-serif", MONO = "SF Mono, Menlo, Consolas, monospace";
  const att = (s) => esc(s).replace(/"/g, "&quot;");
  const limpio = (s) => String(s == null ? "" : s).replace(/[{}]/g, "");
  const lista = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const una = (s) => lista(s).join(" ");                        // etiqueta de varias líneas → una sola
  const nodo = (html) => { const t = document.createElement("template"); t.innerHTML = String(html).trim(); return t.content.firstElementChild; };
  const sinMov = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const idxFase = (k) => F.list.findIndex((f) => f.k === k);
  const revelada = (k) => { const i = idxFase(k); return i >= 0 && (F.all() || i <= F.cur()); };
  const enVista = () => fig.getClientRects().length > 0;        // la lámina está en la pestaña que se ve
  const rec = fig.closest(".recorrido"), plate = fig.closest(".plate"), panelFases = document.querySelector(".fases");
  const E = { base: false, dims: false, sel: null, walk: null, amp: null };

  function partir(s, max) {                                     // corta un texto en líneas de hasta max caracteres
    const out = [];
    let cur = "";
    String(s).split(" ").forEach((w) => { if ((cur + " " + w).trim().length > max && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); });
    if (cur) out.push(cur);
    return out;
  }

  /* ================= registro de cajas ================= */
  const CAJAS = X.boxes.slice();                                // las del núcleo + las cajas originales de los reemplazos
  const nombre = (b) => (b.kind === "plus" ? "Suma residual" : limpio(b.label));

  // El camino del dato en un modelo, de abajo hacia arriba: capas de entrada, [norm, operador, «+»] por subcapa, capas de salida.
  const EJE = [];
  const nAbajo = M ? lista(M.abajo).length : 0, nSub = M ? lista(M.subcapas).length : 0;
  if (M && X.pts && X.pts.salida) {
    const cx = X.pts.salida.x;
    const eje = X.boxes.filter((b) => (b.fase === "base" || b.reemplaza != null) && Math.abs(b.x + b.w / 2 - cx) < 1.5).sort((p, q) => q.y - p.y);
    let ok = eje.length === nAbajo + 3 * nSub + lista(M.arriba).length;
    eje.forEach((b, i) => {
      let rol = "caja", sub = -1;
      if (i < nAbajo) rol = "abajo";
      else if (i < nAbajo + 3 * nSub) { const k = i - nAbajo; sub = Math.floor(k / 3); rol = ["norm", "op", "plus"][k % 3]; }
      else rol = "arriba";
      if ((rol === "plus") !== (b.kind === "plus")) ok = false;
      EJE.push({ b, rol, sub });
    });
    if (!ok) EJE.forEach((e) => { e.rol = "caja"; e.sub = -1; });
  }
  const conRoles = EJE.length > 0 && EJE[0].rol !== "caja";
  const rolDe = (b) => EJE.find((e) => e.b === b || (b.orig && e.b === b.de)) || null;
  const subcapa = (e) => (e && e.sub >= 0 ? lista(M.subcapas)[e.sub] || {} : {});

  // Cajas originales de los reemplazos: el núcleo solo dibuja la caja nueva; el modo base (mejora 7) repone la original.
  let gOrig = null;
  const capaBase = fig.querySelector(':scope > g[data-fase="base"]');
  if (M && capaBase) {
    X.boxes.filter((b) => b.reemplaza != null).forEach((b) => {
      const sc = lista(M.subcapas).find((s) => una(s.op) === b.reemplaza) || {};
      const etiqueta = sc.op != null ? sc.op : b.reemplaza;
      const lineas = Array.isArray(etiqueta) ? etiqueta : partir(etiqueta, 22);
      const esAtt = sc.clase === "atencion";
      const w = Math.max(240, Math.min(320, una(etiqueta).length * 23 * 0.52 + 30)), x = b.x + b.w / 2 - w / 2;
      if (!gOrig) {
        gOrig = svg("g", { "data-fase": "base", class: "ma-origs" });
        capaBase.parentNode.insertBefore(gOrig, capaBase.nextSibling);
        gOrig.style.opacity = capaBase.style.opacity;
      }
      const g = svg("g", { class: "ma-orig", "data-caja": una(etiqueta), "data-ma-orig": "1" }, gOrig);
      svg("title", { text: limpio(una(etiqueta)) }, g);
      svg("rect", { x, y: b.y, width: w, height: b.h, rx: 14, fill: esAtt ? C.dark : sc.clase === "ffn" ? C.ff : C.white, stroke: C.ink, "stroke-width": 3 }, g);
      const size = (lineas.length > 1 && b.h < 80 ? 18 : 23) * 1.08, lh = size * 1.2, y0 = b.y + b.h / 2 - ((lineas.length - 1) * lh) / 2 + size * 0.36;
      lineas.forEach((l, i) => svg("text", { x: b.x + b.w / 2, y: y0 + i * lh, "font-size": size, "text-anchor": "middle", fill: esAtt ? C.white : C.ink, "font-family": SANS, text: limpio(l).replace(/[_^]/g, "") }, g));
      b.maOrig = { label: una(etiqueta), x, y: b.y, w, h: b.h, g, fase: "base", kind: "box", orig: true, de: b };   // orig: es una caja original; de: la caja que la reemplaza
      CAJAS.push(b.maOrig);
    });
  }
  const DE_G = new Map();
  CAJAS.forEach((b) => DE_G.set(b.g, b));

  // Zooms de cada caja, con la misma regla que el núcleo: etiqueta o id exactos; si ninguno coincide, las que empiezan igual.
  const ZOOMS = new Map();
  lista(BP.zooms).forEach((z) => {
    const out = [];
    lista(z.de).forEach((d) => {
      d = String(d);
      let hit = d === "+" ? CAJAS.filter((b) => b.kind === "plus") : CAJAS.filter((b) => b.kind === "box" && (b.label === d || (b.id != null && b.id === d)));
      if (!hit.length && d && d !== "+") hit = CAJAS.filter((b) => b.kind === "box" && b.label.startsWith(d));
      hit.forEach((b) => { if (!out.includes(b)) out.push(b); });
    });
    out.forEach((b) => { if (!ZOOMS.has(b)) ZOOMS.set(b, []); ZOOMS.get(b).push(z); });
  });

  const PIEZAS = {}, ETAPAS = {};
  lista(BP.piezas).forEach((p) => { if (p && p.id != null) PIEZAS[p.id] = p; });
  const carriles = M ? [] : Array.isArray(BP.tuberia) ? [{ nombre: "", etapas: BP.tuberia }] : lista(BP.tuberia && BP.tuberia.carriles);
  carriles.forEach((c) => lista(c.etapas).forEach((e) => { if (e && e.id != null) ETAPAS[e.id] = { etapa: e, carril: c }; }));

  // Cada caja de las filas de entrada → su fila y su parte (si la cuenta coincide con lo dibujado).
  const PARTES = new Map();
  if (M) {
    const cajasE = X.boxes.filter((b) => b.fase === "entradas"), partes = [];
    lista(BP.entradas).forEach((fila) => lista(fila.partes).forEach((p) => { if (p && p.t !== "‖") partes.push({ fila, parte: p }); }));
    if (partes.length === cajasE.length) cajasE.forEach((b, i) => PARTES.set(b, partes[i]));
  }

  // Cifras del modelo base (columna izquierda) → la caja a la que apuntan.
  const CIFRAS = new Map();
  if (conRoles) {
    const op = (clase) => { const e = EJE.find((x) => x.rol === "op" && subcapa(x).clase === clase); return e ? e.b : null; };
    const por = { embedding: nAbajo ? EJE[nAbajo - 1].b : null, salida: EJE[EJE.length - 1].rol === "arriba" ? EJE[EJE.length - 1].b : null, atencion: op("atencion"), ffn: op("ffn") };
    lista(M.cifras).forEach((c) => { const b = c && por[c.donde]; if (b) { if (!CIFRAS.has(b)) CIFRAS.set(b, []); CIFRAS.get(b).push(c); } });
  }

  // ¿Se ve la caja? Por lógica de fases y de vista (no por layout: la lámina puede estar en una pestaña oculta).
  function visible(b) {
    if (b.orig) return revelada("base") && (E.base || !revelada("nuevo"));
    if (!revelada(b.fase)) return false;
    return !(E.base && b.g.closest(".ma-delta"));
  }

  /* ================= capa de marcas (anillos) ================= */
  // La capa de marcas va encima de las cajas y debajo de los «+» de zoom, que así no quedan tapados por un anillo.
  const capa = svg("g", { class: "ma-capa", "aria-hidden": "true" });
  fig.insertBefore(capa, fig.querySelector(":scope > .zoom-badge"));
  const MARCAS = { sel: [], hl: [], on: [], foco: [] };
  function marcar(tipo, cajas) {
    MARCAS[tipo].forEach((m) => { m.b.g.classList.remove("ma-" + tipo); if (m.r) m.r.remove(); });
    MARCAS[tipo] = lista(cajas).filter(Boolean).map((b) => {
      b.g.classList.add("ma-" + tipo);
      const r = visible(b) ? svg("rect", { class: "ma-anillo ma-anillo-" + tipo, x: b.x - 8, y: b.y - 8, width: b.w + 16, height: b.h + 16, rx: b.kind === "plus" ? 28 : 21, fill: "none", stroke: C.ink, "stroke-width": tipo === "foco" ? 5 : 4 }, capa) : null;
      return { b, r };
    });
  }
  const remarcar = () => Object.keys(MARCAS).forEach((t) => marcar(t, MARCAS[t].map((m) => m.b)));

  // Trae una caja a la vista: la lámina se desplaza sola (tiene scroll propio) y la página solo lo justo.
  function aLaVista(b) {
    if (!enVista()) return;
    const suave = sinMov() ? "auto" : "smooth";
    let r = b.g.getBoundingClientRect();
    if (plate) {
      const pr = plate.getBoundingClientRect();
      const dx = r.left < pr.left + 8 || r.right > pr.right - 8 ? r.left + r.width / 2 - (pr.left + pr.width / 2) : 0;
      const dy = E.amp && (r.top < pr.top + 8 || r.bottom > pr.bottom - 8) ? r.top + r.height / 2 - (pr.top + pr.height / 2) : 0;
      if (dx || dy) { plate.scrollBy({ left: dx, top: dy, behavior: "auto" }); r = b.g.getBoundingClientRect(); }
    }
    if (E.amp) return;
    const fr = panelFases ? panelFases.getBoundingClientRect() : null;
    const arriba = fr && fr.bottom > 0 && fr.top < 40 && fr.left < r.right && fr.right > r.left ? fr.bottom + 12 : 12;   // el panel pegado arriba tapa
    if (r.top < arriba) scrollBy({ top: r.top - arriba, behavior: suave });
    else if (r.bottom > innerHeight - 12) scrollBy({ top: Math.min(r.bottom - innerHeight + 12, r.top - arriba), behavior: suave });
  }

  /* ================= 1 y 5. Ficha del componente (en el panel lateral) ================= */
  const ENGANCHE = { entrada: "la entrada, debajo del embedding", bloque: "el costado del bloque repetido", atencion: "el operador de atención", ffn: "la feed forward",
    final: "el estado oculto de la última capa, antes de la capa de salida", salida: "la salida del modelo (logits)" };
  function tipoDe(b) {
    if (b.kind === "plus") return "Suma residual del bloque repetido";
    if (!M) {
      const et = b.id != null && ETAPAS[b.id] ? ETAPAS[b.id].etapa : {};
      return et.color === "azul" ? "Etapa confiable: lo que propone el paper" : et.color === "magenta" ? "Dato no confiable o del atacante" : "Etapa de la tubería";
    }
    if (b.orig) return "Componente original del modelo base; el paper lo reemplaza";
    if (b.reemplaza != null) return "Reemplazo que propone el paper";
    const e = rolDe(b);
    if (e && e.rol === "op") return subcapa(e).clase === "atencion" ? "Operador central del bloque repetido" : "Operador del bloque repetido";
    if (e && e.rol === "norm") return "Normalización del bloque repetido";
    if (e && e.rol === "abajo") return "Capa de entrada del modelo base";
    if (e && e.rol === "arriba") return "Capa de salida del modelo base";
    if (b.fase === "nuevo") return "Pieza que agrega el paper";
    if (b.fase === "perdida") return "Pérdida";
    if (b.fase === "entradas") return "Parte de la entrada";
    return b.fase === "base" ? "Componente del modelo base" : "Componente";
  }
  const faseTexto = (b) => { const i = idxFase(b.fase); return i < 0 ? "" : `${i + 1} · ${F.list[i].t}`; };

  function ficha(b) {
    const zs = ZOOMS.get(b) || [], z = zs[0] || null;
    const pieza = b.id != null ? PIEZAS[b.id] : null, et = !M && b.id != null && ETAPAS[b.id] ? ETAPAS[b.id] : null;
    const info = (z && z.info) || (pieza && pieza.info) || (et && et.etapa.info) || {};
    const filas = [];
    const fila = (k, v, extra) => { if (v != null && v !== "") filas.push(`<dt>${k}</dt><dd${extra || ""}>${v}</dd>`); };
    const txt = (v) => (v == null || v === "" ? "" : rich(v));
    fila("Tipo", esc(tipoDe(b)));
    if (z && limpio(z.titulo) !== nombre(b)) fila("Componente", txt(z.titulo));
    fila("Entra", txt(info.entra));
    fila("Sale", txt(info.sale));
    fila("Dimensiones", txt(info.dims));
    const par = info.parametros != null ? info.parametros : z ? z.parametros : null;
    if (par != null && par !== "") {                           // mejora 5: conteo de parámetros con su origen
      const nota = String(info.parametros_nota || (z && z.parametros_nota) || ""), m = nota.match(/^\s*cuenta\s*:?\s*(.*)$/i);
      const origen = m ? m[1] : nota;
      fila("Parámetros", `<b class="ma-num">${rich(par)}</b>${m ? ' <span class="ma-cuenta" title="Derivado: es una cuenta, no una cifra del paper">cuenta</span>' : ""}${origen ? ` <span class="ma-origen">${rich(origen)}</span>` : ""}`, ' class="ma-param" data-mejora="5"');
    }
    if (b.reemplaza != null) fila("Reemplaza a", esc(b.reemplaza));
    if (b.orig) fila("Reemplazado por", txt(b.de.label));
    if (pieza && pieza.desde) fila("Se engancha en", esc(ENGANCHE[pieza.desde] || pieza.desde) + (pieza.enganche ? ` <span class="ma-origen">${rich(pieza.enganche)}</span>` : ""));
    const perd = b.fase === "perdida" ? lista(BP.perdidas).find((p) => p && p.label != null && una(p.label) === b.label) : null;
    if (perd) {
      if (perd.entre) fila("Compara", lista(perd.entre).map((id) => txt(PIEZAS[id] ? PIEZAS[id].label : id)).join(" y ") + (perd.op ? ` <span class="ma-origen">con ${rich(perd.op)}</span>` : ""));
      else if (perd.desde && PIEZAS[perd.desde]) fila("Se calcula sobre", txt(PIEZAS[perd.desde].label));
      fila("Qué es", txt(perd.sub));
    }
    const parte = PARTES.get(b);
    if (parte) {
      fila("Fila", txt(parte.fila.nombre) + (parte.fila.sub ? ` <span class="ma-origen">${rich(parte.fila.sub)}</span>` : ""));
      fila("Marca", txt(parte.parte.marca));
    }
    if (et) { fila("Carril", txt(et.carril.nombre)); fila("Nota", txt(et.etapa.nota)); }
    const repl = b.reemplaza != null ? lista(BP.reemplazos).find((r) => r && una(r.por) === b.label) : null;
    if (repl) fila("Nota", txt(repl.nota));
    const cif = CIFRAS.get(b.orig ? b.de : b);
    if (cif) fila("Cifras", cif.map((c) => `${rich(c.texto)} <b class="ma-num">${rich(c.valor)}</b>${c.sufijo ? " " + rich(c.sufijo) : ""}`).join("<br>"));
    fila("Fase", esc(faseTexto(b)));
    const el = nodo(`<div class="ma-ficha" data-ma="ficha" data-caja="${att(b.label)}"${z ? ` data-zoom-id="${att(z.id)}"` : ""}>
      ${z && z.pregunta ? `<p class="ma-ficha-q">${rich(z.pregunta)}</p>` : ""}
      <dl>${filas.join("")}</dl>
      ${z && lista(z.texto).length ? `<ul>${lista(z.texto).map((t) => `<li>${rich(t)}</li>`).join("")}</ul>` : ""}
      ${zs.length ? `<div class="ma-acc">${zs.map((q) => `<button type="button" class="btn ma-abrir-zoom" data-zoom-id="${att(q.id)}">${zs.length > 1 ? "Abrir zoom: " + rich(q.titulo) : "Abrir zoom"}</button>`).join("")}</div>`
        : '<p class="small">Este componente no tiene zoom en el blueprint.</p>'}
    </div>`);
    el.addEventListener("click", (e) => { const bt = e.target.closest(".ma-abrir-zoom"); if (bt) X.zoom.open(bt.getAttribute("data-zoom-id")); });
    return el;
  }
  function abrirFicha(b) {
    const turno = (E.turno = (E.turno || 0) + 1);              // el cierre de una ficha anterior no borra la selección de la nueva
    E.sel = b;
    marcar("sel", [b]);
    const cuerpo = X.panel.show({ kicker: `Componente · fase ${faseTexto(b)}`, titulo: b.kind === "plus" ? "Suma residual" : b.label, html: ficha(b),
      onClose: () => { if (E.turno === turno) { E.sel = null; marcar("sel", []); } } });
    if (cuerpo) cuerpo.classList.add("ma-panel");
  }
  // Va a una caja desde afuera de la lámina (un término, un chip): abre Recorrido, revela su fase y muestra la ficha.
  function irACaja(b) {
    if (!enVista()) X.tabs.go(["metodologia", "recorrido"]);
    if (E.base && b.g.closest(".ma-delta")) setBase(false);
    if (b.orig && !visible(b)) b = b.de;
    if (!revelada(b.fase)) F.go(idxFase(b.fase));
    abrirFicha(b);
    aLaVista(b);
    // Si quien lo pidió quedó oculto (un chip del texto de la fase), el foco pasa a la caja.
    const a = document.activeElement;
    if (!a || a === document.body || !a.getClientRects().length) { try { b.g.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
  }

  CAJAS.forEach((b) => { b.g.setAttribute("role", "button"); b.g.setAttribute("aria-label", `Ficha de ${nombre(b)}`); b.g.setAttribute("data-mejora", "1"); });
  fig.addEventListener("click", (e) => {
    if (e.target.closest(".zoom-badge")) return;
    const g = e.target.closest("g[data-caja]"), b = g && DE_G.get(g);
    if (b) abrirFicha(b);
  });
  fig.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const b = DE_G.get(e.target);
    if (!b) return;
    e.preventDefault();
    abrirFicha(b);
  });
  // Foco visible sobre la caja: un anillo propio (el contorno por defecto de un <g> es un rectángulo sin margen).
  // Los oyentes de foco van en .plate y no en el <svg>: en Chromium un <svg> con oyentes de foco pasa a ser una parada de Tab más.
  const focoHost = fig.parentNode || fig;
  focoHost.addEventListener("focusin", (e) => { const b = DE_G.get(e.target); let v = false; try { v = !!b && e.target.matches(":focus-visible"); } catch (x) { v = !!b; } marcar("foco", v ? [b] : []); });
  focoHost.addEventListener("focusout", () => marcar("foco", []));

  /* ================= 4. Ecuación ↔ lámina ================= */
  // Un término con «pieza» (quinto elemento: id de pieza o etiqueta de caja) queda enlazado con esa caja, en los dos sentidos.
  const TERMINOS = [];
  lista(BP.ecuacion && BP.ecuacion.terminos).forEach((t, i) => {
    if (!Array.isArray(t) || t[4] == null || t[4] === "") return;
    const cajas = [];
    lista(t[4]).forEach((d) => {
      d = String(d);
      let hit = d === "+" ? X.boxes.filter((b) => b.kind === "plus") : X.boxes.filter((b) => b.kind === "box" && (b.id === d || b.label === d));
      if (!hit.length && d !== "+") hit = X.boxes.filter((b) => b.kind === "box" && b.label.startsWith(d));
      hit.forEach((b) => { if (!cajas.includes(b)) cajas.push(b); });
    });
    if (cajas.length) TERMINOS.push({ i, t, cajas });
  });
  // Evento "bpx:resaltar" (lo emite c-matematica): detail.pieza = id de pieza, etiqueta de caja, lista o "+"; null lo apaga.
  // Marca pasajera (3.5 s) con el mismo anillo del resaltado; detail.atendido avisa al emisor que no dibuje la suya.
  let tResaltar = 0;
  addEventListener("bpx:resaltar", (e) => {
    const d = e.detail || {}, cajas = [];
    clearTimeout(tResaltar);
    if (d.pieza == null) { marcar("hl", []); return; }
    lista(d.pieza).forEach((p) => {
      p = String(p);
      let hit = p === "+" ? X.boxes.filter((b) => b.kind === "plus") : X.boxes.filter((b) => b.kind === "box" && (b.id === p || b.label === p));
      if (!hit.length && p !== "+") hit = X.boxes.filter((b) => b.kind === "box" && b.label.startsWith(p));
      hit.forEach((b) => { if (!cajas.includes(b)) cajas.push(b); });
    });
    if (!cajas.length) return;
    marcar("hl", cajas);
    d.atendido = true;
    tResaltar = setTimeout(() => marcar("hl", []), 3500);
  });
  const tarjetaTerminos = () => document.getElementById("eq-terminos");
  const filaTermino = (i) => { const c = tarjetaTerminos(); return c ? c.querySelector(`tr[data-i="${i}"]`) : null; };
  let chipsTerminos = null;
  function resaltarTerminos(lista2) {                           // marca los chips y las filas de la tabla de esos términos
    document.querySelectorAll(".ma-term.ma-hl, #eq-terminos tr.ma-hl").forEach((n) => n.classList.remove("ma-hl"));
    lista2.forEach((T) => {
      const ch = chipsTerminos && chipsTerminos.querySelector(`.ma-term[data-i="${T.i}"]`), tr = filaTermino(T.i);
      if (ch) ch.classList.add("ma-hl");
      if (tr) tr.classList.add("ma-hl");
    });
  }
  const sobreTermino = (T) => { marcar("hl", T ? T.cajas : []); resaltarTerminos(T ? [T] : []); };
  const sobreCaja = (b) => resaltarTerminos(b ? TERMINOS.filter((T) => T.cajas.includes(b.orig ? b.de : b)) : []);
  function prepararFilas() {                                    // las filas de «Términos» (pestaña Ecuación) que tienen pieza
    TERMINOS.forEach((T) => {
      const tr = filaTermino(T.i);
      if (!tr || tr.hasAttribute("data-pieza")) return;
      tr.setAttribute("data-pieza", T.cajas.map(nombre).join(", "));
      tr.setAttribute("tabindex", "0");
      tr.setAttribute("title", `En la lámina: ${T.cajas.map(nombre).join(", ")}. Enter o clic para verla.`);
    });
  }
  if (TERMINOS.length) {
    fig.addEventListener("mouseover", (e) => { const g = e.target.closest("g[data-caja]"); sobreCaja(g ? DE_G.get(g) : null); });
    fig.addEventListener("mouseleave", () => sobreCaja(null));
    focoHost.addEventListener("focusin", (e) => sobreCaja(DE_G.get(e.target) || null));
    focoHost.addEventListener("focusout", () => sobreCaja(null));
    // La tabla es del núcleo (y otro módulo puede rearmarla): se escucha en la tarjeta y la fila se reconoce por data-i.
    const deFila = (e) => { const tr = e.target.closest && e.target.closest("tr[data-i]"); return tr ? TERMINOS.find((T) => String(T.i) === tr.getAttribute("data-i")) || null : null; };
    const tarjeta = tarjetaTerminos();
    if (tarjeta) {
      tarjeta.addEventListener("mouseover", (e) => sobreTermino(deFila(e)));
      tarjeta.addEventListener("mouseleave", () => sobreTermino(null));
      tarjeta.addEventListener("focusin", (e) => sobreTermino(deFila(e)));
      tarjeta.addEventListener("focusout", () => sobreTermino(null));
      tarjeta.addEventListener("click", (e) => { const T = deFila(e); if (T && !e.target.closest("a, button, input")) irACaja(T.cajas[0]); });
      tarjeta.addEventListener("keydown", (e) => { if (e.key !== "Enter" || !e.target.matches("tr[data-i]")) return; const T = deFila(e); if (T) { e.preventDefault(); irACaja(T.cajas[0]); } });
      prepararFilas();
    }
  }

  /* ================= 8 y 4. Pie de la lámina: leyenda fija y términos enlazados ================= */
  const pie = X.slot("recorrido-below");
  let leyenda = null;
  if (pie) {
    const caja = (fill, stroke) => `<svg viewBox="0 0 30 18" aria-hidden="true"><rect x="1.5" y="1.5" width="27" height="15" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="2"/></svg>`;
    const doble = `<svg viewBox="0 0 42 18" aria-hidden="true"><rect x="1.5" y="1.5" width="18" height="15" rx="5" fill="${C.blueSoft}" stroke="${C.blue}" stroke-width="2"/><rect x="22.5" y="1.5" width="18" height="15" rx="5" fill="${C.magSoft}" stroke="${C.mag}" stroke-width="2"/></svg>`;
    const punteado = `<svg viewBox="0 0 30 18" aria-hidden="true"><path d="M2,9 H28" fill="none" stroke="${C.ink}" stroke-width="2.5" stroke-dasharray="2 5"/></svg>`;
    const mas = `<svg viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="8" fill="${C.mag}"/><path d="M5,9 H13 M9,5 V13" fill="none" stroke="${C.white}" stroke-width="2.2"/></svg>`;
    const items = M
      ? [["base", caja(C.outer, C.ink), "Modelo base"], ["bloque", caja(C.block, C.ink), `Bloque repetido${M.n != null ? ` ${esc(M.n)} ×` : ""}`], ["nuevo", doble, "Lo nuevo del paper"],
        ["nota", punteado, "Anotación"], ["zoom", mas, "Zoom del componente"]]
      : [["nuevo", caja(C.blueSoft, C.blue), "Confiable: lo que propone el paper"], ["atacante", caja(C.magSoft, C.mag), "No confiable o del atacante"],
        ["base", caja(C.graySoft, C.ink), "Etapa neutra"], ["zoom", mas, "Zoom del componente"]];
    leyenda = nodo(`<div class="ma-leyenda" data-mejora="8" role="group" aria-label="Leyenda de la lámina"><span class="ma-leyenda-t">Leyenda</span><ul>${items.map(([k, sw, t]) => `<li data-ley="${k}">${sw}<span>${t}</span></li>`).join("")}</ul></div>`);
    pie.appendChild(leyenda);

    if (TERMINOS.length) {
      chipsTerminos = nodo(`<div class="ma-terminos" data-mejora="4" role="group" aria-label="Términos de la ecuación en la lámina"><span class="ma-terminos-t">Términos en la lámina</span>${TERMINOS.map((T) => `<button type="button" class="ma-term" data-i="${T.i}" aria-label="Término de la ecuación: ${att(T.cajas.map(nombre).join(", "))}"><span class="ma-term-s">${esc(T.t[0])}</span><span class="ma-term-c">${rich(T.cajas[0].kind === "plus" ? "Suma residual" : T.cajas[0].label)}</span></button>`).join("")}</div>`);
      pie.appendChild(chipsTerminos);
      const deChip = (e) => { const ch = e.target.closest && e.target.closest(".ma-term"); return ch ? TERMINOS.find((T) => String(T.i) === ch.getAttribute("data-i")) || null : null; };
      chipsTerminos.addEventListener("mouseover", (e) => sobreTermino(deChip(e)));
      chipsTerminos.addEventListener("mouseleave", () => sobreTermino(null));
      chipsTerminos.addEventListener("focusin", (e) => sobreTermino(deChip(e)));
      chipsTerminos.addEventListener("focusout", () => sobreTermino(null));
      chipsTerminos.addEventListener("click", (e) => { const T = deChip(e); if (T) irACaja(T.cajas[0]); });
      TERMINOS.forEach((T) => X.tex(T.t[0], false).then((m) => {
        const s = chipsTerminos.querySelector(`.ma-term[data-i="${T.i}"] .ma-term-s`);
        if (m && s) { s.textContent = ""; s.appendChild(m); }
      }));
    }
  }

  /* ================= 7. Modelo base / Con el paper ================= */
  // El modo base esconde lo que el paper agrega (clase ma-delta) y deja la lámina sin azul ni magenta.
  const hayDelta = !!M && ["nuevo", "perdida", "resultado"].some((k) => idxFase(k) >= 0);
  if (hayDelta) {
    fig.querySelectorAll(':scope > [data-fase="nuevo"], :scope > [data-fase="resultado"], :scope > .zoom-badge[data-fase="perdida"]').forEach((n) => n.classList.add("ma-delta"));
    // De las pérdidas queda solo la de la salida del modelo (la de siempre); la ecuación y las pérdidas entre piezas son del paper.
    const gL = fig.querySelector(':scope > g[data-fase="perdida"]:not(.zoom-badge)');
    const xs = X.pts.salida ? X.pts.salida.x + 16 : NaN;
    if (gL) [...gL.children].forEach((n) => {
      const deSalida = n.tagName === "text" && Math.abs(parseFloat(n.getAttribute("x")) - xs) < 0.5 && parseFloat(n.getAttribute("y")) < 200;
      if (!deSalida) n.classList.add("ma-delta");
    });
    // Filas de entrada: es del paper la que trae un token especial, un corte «‖» o una marca hacia una pieza.
    const gI = fig.querySelector(':scope > g[data-fase="entradas"]:not(.zoom-badge)');
    const filasE = lista(BP.entradas);
    if (gI && filasE.length) {
      const hijos = [...gI.children], grupos = [];
      let i = 1, ok = !!hijos[0] && hijos[0].tagName === "path";
      filasE.forEach((fila) => {
        const nodos = [];
        const toma = (tag) => { const n = hijos[i++]; if (!n || n.tagName !== tag) ok = false; else nodos.push(n); };
        toma("text");
        if (fila.sub) toma("text");
        lista(fila.partes).forEach((p) => { if (p.t === "‖") toma("text"); else { toma("g"); if (p.marca) toma("text"); } });
        grupos.push({ nodos, delPaper: lista(fila.partes).some((p) => p.t === "‖" || p.color === "oscuro" || p.marca) });
      });
      if (ok && i === hijos.length) {
        grupos.forEach((g) => { if (g.delPaper) g.nodos.forEach((n) => n.classList.add("ma-delta")); });
        if (grupos.every((g) => g.delPaper)) hijos[0].classList.add("ma-delta");
      }
    }
    // Un «+» de zoom sigue a su caja: si la caja se oculta, el «+» también.
    fig.querySelectorAll(":scope > .zoom-badge").forEach((bd) => {
      const c = bd.querySelector("circle");
      if (!c) return;
      const cx = +c.getAttribute("cx"), cy = +c.getAttribute("cy");
      const b = X.boxes.find((q) => Math.abs(cy - (q.kind === "plus" ? q.y : q.y + 2)) < 1 && cx >= q.x && cx <= q.x + q.w + 1);
      if (b && b.g.closest(".ma-delta")) bd.classList.add("ma-delta");
    });
    // Título de la lámina: en modo base se lee el nombre del modelo base.
    fig.querySelectorAll(":scope > text").forEach((t) => t.classList.add("ma-delta"));
    const nom = limpio(M.nombre || "Modelo base"), gT = svg("g", { class: "ma-titulo-base" });
    fig.insertBefore(gT, capa);
    svg("text", { x: 40, y: 86, "font-size": Math.min(78, Math.round(1380 / Math.max(1, nom.length * 0.56))), "font-weight": 700, fill: C.ink, "font-family": SANS, text: nom }, gT);
    svg("text", { x: 44, y: 130, "font-size": 32, "font-weight": 700, fill: C.note, "font-family": SANS, text: "modelo base, sin los cambios del paper" }, gT);
  }
  // Colores: en modo base lo azul y lo magenta que queda (cifras, «N ×», vistas de la entrada, «+» de zoom) pasa a neutro.
  const hex = (v) => {
    v = String(v || "").trim();
    let m = v.match(/^#([0-9a-f]{3})$/i);
    if (m) return "#" + m[1].split("").map((c) => c + c).join("").toUpperCase();
    if (/^#[0-9a-f]{6}$/i.test(v)) return v.toUpperCase();
    m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i);
    return m ? "#" + [m[1], m[2], m[3]].map((n) => (+n).toString(16).padStart(2, "0")).join("").toUpperCase() : v;
  };
  const NEUTRO = {};
  NEUTRO[hex(C.mag)] = C.ink; NEUTRO[hex(C.blue)] = C.ink; NEUTRO[hex(C.magSoft)] = C.graySoft; NEUTRO[hex(C.blueSoft)] = C.graySoft;
  function pintar(base) {
    if (base) {
      fig.querySelectorAll("*").forEach((n) => ["fill", "stroke", "color"].forEach((a) => {
        const v = n.getAttribute(a), sust = v && NEUTRO[hex(v)];
        if (!sust) return;
        n.setAttribute("data-ma-" + a, v);
        n.setAttribute(a, a === "fill" && n.tagName === "circle" && n.closest(".zoom-badge") ? C.dark : sust);
      }));
    } else {
      fig.querySelectorAll("[data-ma-fill], [data-ma-stroke], [data-ma-color]").forEach((n) => ["fill", "stroke", "color"].forEach((a) => {
        const v = n.getAttribute("data-ma-" + a);
        if (v != null) { n.setAttribute(a, v); n.removeAttribute("data-ma-" + a); }
      }));
    }
  }
  let botonesVista = null;
  function setBase(on) {
    on = !!on && hayDelta;
    if (E.base === on) return;
    if (E.walk || E.sel) X.panel.restore();                     // el camino y la ficha dependen de la vista
    E.base = on;
    fig.classList.toggle("ma-base", on);
    pintar(on);
    if (botonesVista) botonesVista.querySelectorAll("button").forEach((bt) => bt.setAttribute("aria-pressed", String((bt.getAttribute("data-vista") === "base") === on)));
    refrescar();
  }

  /* ================= 2. Dimensiones en las flechas ================= */
  const formas = (M && M.formas && typeof M.formas === "object" && M.formas) || null;
  let hayFormas = false;
  if (formas && X.pts.salida) {
    const cx = X.pts.salida.x, puntos = [];
    const pone = (clave, texto, y, que, fase) => { if (texto != null && texto !== "" && isFinite(y)) puntos.push({ clave, texto: String(texto), y, que, fase: fase || "base" }); };
    const oculto = formas.oculto;
    pone("salida", formas.salida, X.pts.salida.y + 28, "lo que sale del modelo");
    if (X.pts.final) pone("final", formas.final != null ? formas.final : oculto, X.pts.final.y, "el estado oculto de la última capa");
    if (conRoles) {
      const arr = EJE.filter((e) => e.rol === "arriba"), pl = EJE.filter((e) => e.rol === "plus"), nr = EJE.filter((e) => e.rol === "norm");
      if (arr.length && pl.length) pone("bloque", formas.bloque, (arr[0].b.y + arr[0].b.h + pl[pl.length - 1].b.y - 20) / 2, "lo que sale del bloque repetido");
      if (nAbajo && nr.length) pone("embedding", formas.embedding != null ? formas.embedding : oculto, (nr[0].b.y + nr[0].b.h + 30 + EJE[nAbajo - 1].b.y) / 2, "lo que entra al primer bloque");
    }
    if (X.pts.entrada) pone("entrada", formas.entrada, X.pts.entrada.y, "lo que entra al modelo", idxFase("entradas") >= 0 ? "entradas" : "base");
    // Con una sola capa de salida, «bloque» y «final» caen en la misma flecha: queda una.
    const fin = puntos.find((p) => p.clave === "final"), blo = puntos.find((p) => p.clave === "bloque");
    if (fin && blo && Math.abs(fin.y - blo.y) < 32) puntos.splice(puntos.indexOf(blo), 1);
    const grupos = {};
    puntos.forEach((p) => {
      if (!grupos[p.fase]) { grupos[p.fase] = svg("g", { class: "ma-formas", "data-fase": p.fase }); fig.insertBefore(grupos[p.fase], capa); const ref = fig.querySelector(`:scope > g[data-fase="${p.fase}"]`); if (ref) grupos[p.fase].style.opacity = ref.style.opacity; }
      const w = p.texto.length * 12.2 + 20, x = cx - 14 - w;
      const g = svg("g", { class: "ma-forma", "data-forma": p.clave }, grupos[p.fase]);
      svg("title", { text: `Forma del tensor: ${p.que}` }, g);
      svg("path", { d: `M${cx - 14},${p.y} H${cx - 3}`, fill: "none", stroke: C.note, "stroke-width": 2 }, g);
      svg("rect", { x, y: p.y - 15, width: w, height: 30, rx: 8, fill: C.white, stroke: C.note, "stroke-width": 2 }, g);
      svg("text", { x: x + w / 2, y: p.y + 7, "font-size": 20, "font-weight": 600, "text-anchor": "middle", fill: C.ink, "font-family": MONO, text: p.texto }, g);
    });
    hayFormas = puntos.length > 0;
  }
  let botonDims = null;
  function setDims(on) {
    on = !!on && hayFormas;
    E.dims = on;
    fig.classList.toggle("ma-dims", on);
    if (botonDims) botonDims.setAttribute("aria-pressed", String(on));
    X.store.set("ma-dims", on);
  }
  // Forma del tensor al salir de cada paso del camino (para «Seguir un token»).
  function formaDe(e) {
    if (!formas || !e) return null;
    const oculto = formas.oculto;
    if (e.rol === "abajo") return EJE.indexOf(e) === nAbajo - 1 ? (formas.embedding != null ? formas.embedding : oculto) : null;
    if (e.rol === "norm" || e.rol === "op" || e.rol === "plus") return formas.bloque != null ? formas.bloque : oculto;
    if (e.rol === "arriba") return EJE.indexOf(e) === EJE.length - 1 ? formas.salida : (formas.final != null ? formas.final : oculto);
    return null;
  }

  /* ================= 3. Seguir un token ================= */
  // Camino: en un modelo, el eje de abajo hacia arriba; en una tubería, las etapas en el orden de los carriles.
  const PASOS = M ? EJE.slice() : X.boxes.filter((b) => b.kind === "box").map((b) => ({ b, rol: "etapa", sub: -1 }));
  const tituloCamino = M ? "Seguir un token" : "Seguir el flujo";
  const cajaPaso = (i) => { const b = PASOS[i].b; return b.maOrig && !visible(b) ? b.maOrig : b; };
  const opActual = (sub) => { const e = EJE.find((x) => x.rol === "op" && x.sub === sub); return e ? limpio((e.b.maOrig && !visible(e.b) ? e.b.maOrig : e.b).label) : ""; };   // el operador de una subcapa, tal como se ve ahora
  const frase = (t) => { t = String(t == null ? "" : t).trim(); if (!t) return ""; t = t.charAt(0).toUpperCase() + t.slice(1); return /[.!?…]$/.test(t) ? t : t + "."; };
  // Qué le pasa al dato en el paso i: { x: su lugar en el camino (se calcula solo), d: el detalle (primera viñeta del zoom de la caja) }.
  function textoPaso(i) {
    const e = PASOS[i], b = cajaPaso(i), z = (ZOOMS.get(b) || [])[0] || null;
    let x;
    if (e.rol === "etapa") {
      const et = b.id != null ? ETAPAS[b.id] : null;
      x = et && et.etapa.nota ? frase(et.etapa.nota) : et && et.carril.nombre ? `Etapa del carril «${et.carril.nombre}».` : "Etapa de la tubería.";
    } else {
      const sc = subcapa(e), op = opActual(e.sub), sigue = PASOS[i + 1] ? nombre(cajaPaso(i + 1)) : "";
      x = e.rol === "abajo" ? (i === nAbajo - 1 ? "Capa de entrada: de acá sale la representación que entra al primer bloque." : `Capa de entrada: prepara el dato para «${sigue}».`)
        : e.rol === "norm" ? `Normalización antes de «${op}»: por acá pasa solo la rama; el camino directo sigue de largo hasta el «+».`
        : e.rol === "op" ? (b.reemplaza != null ? `«${op}»: el operador que el paper pone en lugar de «${limpio(b.reemplaza)}».`
          : sc.clase === "atencion" ? `«${op}»: cada posición combina información de las otras posiciones.`
          : sc.clase === "ffn" ? `«${op}»: transforma el vector de cada posición por separado.` : `«${op}»: el operador de esta subcapa.`)
        : e.rol === "plus" ? `Suma residual: al vector que venía por el camino directo se le suma la salida de «${op}».`
        : e.rol === "arriba" ? (i === PASOS.length - 1 ? "Última capa: de acá sale el resultado del modelo." : `Capa posterior al último bloque: prepara el vector para «${sigue}».`)
        : "Componente del camino.";
      if (e.rol === "plus" && e.sub === nSub - 1 && M.n != null) x += ` Acá termina el bloque, que se repite ${M.n} veces antes de seguir.`;
    }
    return { x, d: z ? lista(z.texto)[0] || "" : "" };
  }
  let botonCamino = null;
  function caminoPinta() {
    const W = E.walk;
    if (!W) return;
    const b = cajaPaso(W.i), raiz = W.cuerpo.parentNode, n = PASOS.length;
    const kick = `${tituloCamino} · paso ${W.i + 1} de ${n}`, tit = b.kind === "plus" ? "Suma residual" : b.label;
    if (!(X.panel.update && X.panel.update({ kicker: kick, titulo: tit }))) {
      const k = raiz && raiz.querySelector(".fase-n"), h = raiz && raiz.querySelector("h2");
      if (k) k.textContent = kick;
      if (h) h.innerHTML = rich(tit);
    }
    const tx = textoPaso(W.i), pd = W.cuerpo.querySelector(".ma-camino-d");
    W.cuerpo.querySelector(".ma-camino-x").innerHTML = rich(tx.x);
    pd.hidden = !tx.d;
    pd.innerHTML = tx.d ? rich(tx.d) : "";
    const f = formaDe(PASOS[W.i]), pf = W.cuerpo.querySelector(".ma-camino-f");
    pf.hidden = !f;
    pf.innerHTML = f ? `Sale con forma <code>${esc(f)}</code>` : "";
    W.cuerpo.querySelector(".ma-camino-barra span").style.width = `${((W.i + 1) / n) * 100}%`;
    W.cuerpo.querySelector('[data-c="ant"]').disabled = W.i === 0;
    W.cuerpo.querySelector('[data-c="sig"]').disabled = W.i === n - 1;
    const pl = W.cuerpo.querySelector('[data-c="play"]');
    pl.textContent = W.play ? "Pausar" : W.i === n - 1 ? "Repetir" : "Reproducir";
    pl.setAttribute("aria-label", W.play ? "Pausar el recorrido" : W.i === n - 1 ? "Repetir el recorrido" : "Reproducir el recorrido");
    W.cuerpo.querySelector('[data-c="lento"]').setAttribute("aria-pressed", String(W.lento));
  }
  function caminoReloj() {
    const W = E.walk;
    if (!W) return;
    clearTimeout(W.reloj);
    if (W.play) W.reloj = setTimeout(() => {
      if (!E.walk) return;
      if (!enVista()) { W.play = false; caminoPinta(); return; }      // se fue a otra pestaña: queda en pausa
      if (W.i < PASOS.length - 1) { caminoIr(W.i + 1); caminoReloj(); } else { W.play = false; caminoPinta(); }
    }, W.lento ? 2400 : 600);
  }
  function caminoIr(i, manual) {
    const W = E.walk;
    if (!W) return;
    W.i = Math.max(0, Math.min(PASOS.length - 1, i));
    if (manual) { W.play = false; clearTimeout(W.reloj); }
    const b = cajaPaso(W.i);
    marcar("on", [b]);
    // El token es una cuenta sobre el anillo: entra por abajo en un modelo y por la izquierda en una tubería.
    if (!W.ficha) W.ficha = svg("circle", { class: "ma-token", r: 10, cx: 0, cy: 0, fill: C.ink, stroke: C.white, "stroke-width": 3 }, capa);
    else capa.appendChild(W.ficha);
    W.ficha.style.transform = M ? `translate(${b.x + b.w / 2}px, ${b.y + b.h + 8}px)` : `translate(${b.x - 8}px, ${b.y + b.h / 2}px)`;
    caminoPinta();
    aLaVista(b);
  }
  function caminoFin(motivo) {
    const W = E.walk;
    if (!W) return;
    E.walk = null;
    clearTimeout(W.reloj);
    if (W.ficha) W.ficha.remove();
    marcar("on", []);
    fig.classList.remove("ma-walk");
    if (botonCamino) botonCamino.setAttribute("aria-pressed", "false");
    if (motivo === "volver" && W.antes) F.go(W.antes.cur);     // vuelve a la fase en la que estaba
  }
  function caminoEmpezar() {
    if (E.walk || !PASOS.length) return;
    if (!enVista()) X.tabs.go(["metodologia", "recorrido"]);
    // Escenario: el camino a pleno. En un modelo alcanza con la fase del modelo base; si no, «Ver todo».
    let antes = null;
    const enBase = M && (E.base || F.all() || F.cur() === idxFase("base"));
    if (!enBase && !F.all()) { antes = { cur: F.cur() }; F.all(true); }
    const cuerpo = X.panel.show({ kicker: tituloCamino, titulo: nombre(cajaPaso(0)), onClose: caminoFin,
      html: `<div class="ma-camino" data-ma="camino">
        <div class="ma-camino-ctl" role="group" aria-label="Controles del recorrido">
          <button type="button" class="btn" data-c="ant" aria-label="Paso anterior">←</button>
          <button type="button" class="btn" data-c="play">Pausar</button>
          <button type="button" class="btn" data-c="sig" aria-label="Paso siguiente">→</button>
          <button type="button" class="btn" data-c="lento" aria-pressed="false" title="Cada paso dura 2,4 s en vez de 0,6 s">Lento</button>
        </div>
        <div class="ma-camino-barra" aria-hidden="true"><span></span></div>
        <p class="ma-camino-x"></p>
        <p class="ma-camino-d" hidden></p>
        <p class="ma-camino-f small" hidden></p>
      </div>` });
    if (!cuerpo) return;
    cuerpo.classList.add("ma-panel");
    E.walk = { i: 0, play: true, lento: !!X.store.get("ma-lento", false), reloj: 0, cuerpo, ficha: null, antes };
    fig.classList.add("ma-walk");
    if (botonCamino) botonCamino.setAttribute("aria-pressed", "true");
    const ctl = cuerpo.querySelector(".ma-camino");
    ctl.addEventListener("click", (e) => {
      const bt = e.target.closest("button[data-c]"), W = E.walk;
      if (!bt || !W) return;
      const c = bt.getAttribute("data-c");
      if (c === "ant") caminoIr(W.i - 1, true);
      else if (c === "sig") caminoIr(W.i + 1, true);
      else if (c === "lento") { W.lento = !W.lento; X.store.set("ma-lento", W.lento); caminoPinta(); caminoReloj(); }
      else if (c === "play") {
        if (W.play) { W.play = false; clearTimeout(W.reloj); caminoPinta(); }
        else { W.play = true; if (W.i === PASOS.length - 1) caminoIr(0); else caminoPinta(); caminoReloj(); }
      }
    });
    // Dentro del panel las flechas son del núcleo (cambian de fase): acá mueven el paso y no suben.
    ctl.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault(); e.stopPropagation();
      if (E.walk) caminoIr(E.walk.i + (e.key === "ArrowRight" ? 1 : -1), true);
    });
    caminoIr(0);
    caminoReloj();
  }
  const caminoAlternar = () => { if (E.walk) X.panel.restore(); else caminoEmpezar(); };

  /* ================= 9. Ampliar la lámina ================= */
  // El espacio de trabajo entero (lámina + panel) pasa a pantalla completa dentro de la página; la lámina no se clona.
  let botonAmp = null, ctlAmp = null;
  function ampMedir() {
    const A = E.amp;
    if (!A || !plate) return;
    fig.style.width = "8px";                                    // medir sin que el contenido empuje
    const cs = getComputedStyle(plate), vb = fig.viewBox.baseVal;
    const pw = plate.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ph = plate.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    A.fit = Math.max(160, Math.min(pw, (ph * vb.width) / Math.max(1, vb.height)));
    ampAplicar();
  }
  function ampAplicar(centro) {
    const A = E.amp;
    if (!A) return;
    fig.style.width = `${Math.round(A.fit * A.z)}px`;
    if (centro && plate) {
      plate.scrollLeft = centro.x * plate.scrollWidth - plate.clientWidth / 2;
      plate.scrollTop = centro.y * plate.scrollHeight - plate.clientHeight / 2;
    }
    if (ctlAmp) {
      ctlAmp.querySelector(".ma-amp-pct").textContent = `${Math.round(A.z * 100)} %`;
      ctlAmp.querySelector('[data-z="-"]').disabled = A.z <= 1.001;
      ctlAmp.querySelector('[data-z="+"]').disabled = A.z >= 3.999;
    }
  }
  function ampZoom(f) {
    const A = E.amp;
    if (!A || !plate) return;
    const centro = { x: (plate.scrollLeft + plate.clientWidth / 2) / Math.max(1, plate.scrollWidth), y: (plate.scrollTop + plate.clientHeight / 2) / Math.max(1, plate.scrollHeight) };
    A.z = f === 0 ? 1 : Math.max(1, Math.min(4, A.z * f));
    if (Math.abs(A.z - 1) < 0.02) A.z = 1;
    ampAplicar(centro);
  }
  function ampAbrir() {
    if (E.amp || !rec || !plate) return;
    if (!enVista()) X.tabs.go(["metodologia", "recorrido"]);
    E.amp = { z: 1, fit: 0, foco: document.activeElement, scroll: [scrollX, scrollY], resize: () => ampMedir() };
    rec.classList.add("ma-amp");
    rec.setAttribute("role", "dialog"); rec.setAttribute("aria-modal", "true"); rec.setAttribute("aria-label", "Lámina ampliada");
    document.documentElement.classList.add("ma-amp-on");
    if (botonAmp) { botonAmp.hidden = true; botonAmp.setAttribute("aria-expanded", "true"); }
    if (ctlAmp) ctlAmp.hidden = false;
    addEventListener("resize", E.amp.resize);
    ampMedir();
    const cerrar = ctlAmp && ctlAmp.querySelector(".ma-amp-cerrar");
    if (cerrar) cerrar.focus();
  }
  function ampCerrar() {
    const A = E.amp;
    if (!A) return;
    E.amp = null;
    removeEventListener("resize", A.resize);
    rec.classList.remove("ma-amp");
    ["role", "aria-modal", "aria-label"].forEach((a) => rec.removeAttribute(a));
    document.documentElement.classList.remove("ma-amp-on");
    fig.style.width = "";
    if (plate) { plate.scrollLeft = 0; plate.scrollTop = 0; }
    if (ctlAmp) ctlAmp.hidden = true;
    if (botonAmp) { botonAmp.hidden = false; botonAmp.setAttribute("aria-expanded", "false"); }
    scrollTo(A.scroll[0], A.scroll[1]);
    const f = A.foco && A.foco.isConnected && A.foco !== document.body && !A.foco.hidden ? A.foco : botonAmp;   // el foco vuelve a quien abrió
    if (f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
  }
  // Con la ampliación abierta el foco no sale de ella (ni de la ayuda de atajos, si está abierta encima).
  function trampa(e) {
    const dentro = ayuda && !ayuda.pop.hidden ? ayuda.pop : rec;
    const fs = [...dentro.querySelectorAll('button, a[href], input, select, textarea, [tabindex="0"]')].filter((n) => !n.disabled && n.getClientRects().length);
    if (!fs.length) return;
    const a = document.activeElement, i = fs.indexOf(a);
    if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === fs.length - 1)) {
      e.preventDefault();
      fs[e.shiftKey ? fs.length - 1 : 0].focus();
    }
  }

  /* ================= barra de herramientas (encima de la lámina) ================= */
  const barra = X.slot("recorrido-toolbar");
  if (barra) {
    if (hayDelta) {
      botonesVista = nodo(`<div class="ma-seg" role="group" aria-label="Vista de la lámina" data-mejora="7">
        <button type="button" data-vista="base" aria-pressed="false">Modelo base</button><button type="button" data-vista="paper" aria-pressed="true">Con el paper</button></div>`);
      botonesVista.addEventListener("click", (e) => { const bt = e.target.closest("button[data-vista]"); if (bt) setBase(bt.getAttribute("data-vista") === "base"); });
      barra.appendChild(botonesVista);
    }
    if (hayFormas) {
      botonDims = nodo('<button type="button" class="btn" data-mejora="2" aria-pressed="false">Mostrar dimensiones</button>');
      botonDims.addEventListener("click", () => setDims(!E.dims));
      barra.appendChild(botonDims);
    }
    if (PASOS.length > 1) {
      botonCamino = nodo(`<button type="button" class="btn" data-mejora="3" aria-pressed="false">${tituloCamino}</button>`);
      botonCamino.addEventListener("click", caminoAlternar);
      barra.appendChild(botonCamino);
    }
    if (rec && plate) {
      botonAmp = nodo('<button type="button" class="btn" data-mejora="9" aria-haspopup="dialog" aria-expanded="false">Ampliar</button>');
      botonAmp.addEventListener("click", ampAbrir);
      barra.appendChild(botonAmp);
      ctlAmp = nodo(`<div class="ma-amp-ctl" role="group" aria-label="Zoom de la lámina ampliada" hidden>
        <button type="button" class="btn" data-z="-" aria-label="Alejar">−</button><output class="ma-amp-pct" aria-live="polite">100 %</output><button type="button" class="btn" data-z="+" aria-label="Acercar">+</button>
        <button type="button" class="btn" data-z="0">Ajustar</button><button type="button" class="btn ma-amp-cerrar">Cerrar</button></div>`);
      ctlAmp.addEventListener("click", (e) => {
        const bt = e.target.closest("button");
        if (!bt) return;
        if (bt.classList.contains("ma-amp-cerrar")) return ampCerrar();
        const z = bt.getAttribute("data-z");
        ampZoom(z === "+" ? 1.25 : z === "-" ? 0.8 : 0);
      });
      barra.appendChild(ctlAmp);
    }
  }

  /* ================= 6. Nuevo en esta fase ================= */
  const std = document.getElementById("f-std");
  let lineaNuevo = null;
  if (std) {
    lineaNuevo = nodo('<div class="ma-nuevo" data-mejora="6" hidden></div>');
    std.appendChild(lineaNuevo);
    const deChip = (e) => { const ch = e.target.closest && e.target.closest(".ma-chip[data-c]"); return ch ? CAJAS[+ch.getAttribute("data-c")] || null : null; };
    lineaNuevo.addEventListener("click", (e) => { const b = deChip(e); if (b) irACaja(b); });
    lineaNuevo.addEventListener("mouseover", (e) => { const b = deChip(e); marcar("hl", b ? [b] : []); });
    lineaNuevo.addEventListener("mouseleave", () => marcar("hl", []));
    lineaNuevo.addEventListener("focusin", (e) => { const b = deChip(e); marcar("hl", b ? [b] : []); });
    lineaNuevo.addEventListener("focusout", () => marcar("hl", []));
  }
  // Lo que aparece en la fase k respecto de la anterior: [{ t, b }] (b = caja, si el elemento es una).
  function itemsFase(k) {
    const out = [], idx = {};
    const pone = (t, b) => {
      t = String(t == null ? "" : t).trim();
      if (!t) return;
      if (idx[t] != null) { out[idx[t]].n++; return; }
      idx[t] = out.length;
      out.push({ t, b: b || null, n: 1 });
    };
    if (k === "entradas" && lista(BP.entradas).length) {
      lista(BP.entradas).forEach((f) => { let b = null; PARTES.forEach((v, caja) => { if (!b && v.fila === f) b = caja; }); pone(f.nombre, b); });
      return out;
    }
    let cajas = X.boxes.filter((b) => b.fase === k);
    if (k === "base" && EJE.length) cajas = EJE.map((e) => e.b.maOrig || e.b).concat(cajas.filter((b) => !EJE.some((e) => e.b === b)));
    cajas.forEach((b) => pone(b.kind === "plus" ? "Suma residual" : b.label, b));
    if (k === "base" && M && M.n != null) pone(`bloque repetido ${M.n} ×`);
    if (k === "nuevo") lista(BP.notas).forEach((n) => pone(n && n.titulo ? `nota «${n.titulo}»` : ""));
    if (k === "perdida") {
      lista(BP.perdidas).forEach((p) => { if (p && p.label != null && !cajas.some((b) => b.label === una(p.label))) pone(una(p.label)); });
      const ref = BP.ecuacion && (BP.ecuacion.tex || BP.ecuacion.texto) ? String(BP.ecuacion.ref || "") : null;
      if (ref != null) pone(!ref ? "la ecuación" : /^ecuaci[oó]n/i.test(ref) ? ref : `ecuación (${ref})`);
    }
    if (k === "resultado") { const r = BP.evaluacion && BP.evaluacion.resultado; if (r) pone(`${r.texto || "resultado"}: ${r.antes} → ${r.despues}${r.unidad ? " " + r.unidad : ""}`); }
    if (k === "flujos") lista(BP.tuberia && BP.tuberia.conexiones).forEach((c) => pone(c && c.label ? c.label : ""));
    return out;
  }
  const ITEMS = {};
  function pintaNuevo() {
    if (!lineaNuevo) return;
    const f = F.list[F.cur()];
    if (F.all() || !f) { lineaNuevo.hidden = true; return; }
    const items = ITEMS[f.k] || (ITEMS[f.k] = itemsFase(f.k));
    if (!items.length) { lineaNuevo.hidden = true; return; }
    let ocultos = 0;
    const html = items.map((it) => {
      const n = it.n > 1 ? ` ×${it.n}` : "";
      if (!it.b) return `<span class="ma-chip ma-chip-t">${rich(it.t)}${n}</span>`;
      const b = it.b, ve = visible(b);
      if (!ve) ocultos++;
      return `<button type="button" class="ma-chip${ve ? "" : " ma-off"}" data-c="${CAJAS.indexOf(b)}"${ve ? "" : ' title="Oculto en la vista «Modelo base»; al elegirlo se vuelve a «Con el paper»"'}>${rich(it.t)}${n}</button>`;
    }).join("");
    lineaNuevo.innerHTML = `<span class="ma-nuevo-k">Nuevo en esta fase:</span>${html}${E.base && (ocultos || ["nuevo", "resultado"].includes(f.k)) ? '<span class="ma-nuevo-n">oculto en la vista «Modelo base»</span>' : ""}`;
    lineaNuevo.hidden = false;
  }

  /* ================= estado que sigue a las fases y a la vista ================= */
  function refrescar() {
    fig.classList.toggle("ma-pre", idxFase("nuevo") >= 0 && !revelada("nuevo"));
    F.list.forEach((f) => fig.querySelectorAll(`:scope > [data-fase="${f.k}"]`).forEach((g) => g.classList.toggle("ma-rev", revelada(f.k))));
    CAJAS.forEach((b) => {                                      // una caja que no se ve tampoco recibe el foco
      const on = visible(b);
      b.g.setAttribute("tabindex", on ? "0" : "-1");
      if (on) b.g.removeAttribute("aria-hidden"); else b.g.setAttribute("aria-hidden", "true");
    });
    if (leyenda) leyenda.classList.toggle("ma-leyenda-base", E.base);
    pintaNuevo();
    remarcar();
  }
  F.on(refrescar);
  X.tabs.on((p) => {
    if (E.amp && !enVista()) ampCerrar();
    if (p.indexOf("ecuacion") >= 0) prepararFilas();
  });
  refrescar();
  if (hayFormas && X.store.get("ma-dims", false)) setDims(true);

  /* ================= 10. Teclado y ayuda «Atajos» ================= */
  let ayuda = null;
  const TECLAS = { on: X.store.get("ma-teclas", true) !== false };
  const cab = X.slot("header-tools");
  if (cab) {
    const filas = [["← →", "Fase anterior y siguiente"], ["1 … 9", "Ir a esa fase"], ["0", "Ver todo"]];
    if (PASOS.length > 1) filas.push(["T", `${tituloCamino}; durante el recorrido, ← y → cambian de paso`]);
    if (hayFormas) filas.push(["D", "Mostrar dimensiones"]);
    if (hayDelta) filas.push(["B", "Modelo base o con el paper"]);
    if (rec && plate) filas.push(["A", "Ampliar la lámina"]);
    filas.push(["Enter", "Abrir la ficha de la caja enfocada"], ["Esc", "Cerrar la ayuda, la ampliación, el recorrido o la ficha"], ["?", "Mostrar esta ayuda"]);
    const raiz = nodo(`<div class="ma-atajos">
      <button type="button" class="btn" data-mejora="10" aria-haspopup="dialog" aria-expanded="false" aria-controls="ma-atajos-pop">Atajos</button>
      <div class="ma-atajos-pop" id="ma-atajos-pop" role="dialog" aria-label="Atajos de teclado" hidden>
        <div class="ma-atajos-cab"><strong>Atajos de teclado</strong><button type="button" class="btn ma-atajos-cerrar" aria-label="Cerrar la ayuda">Cerrar</button></div>
        <p class="small">Valen en Metodología → Recorrido, con la lámina a la vista.</p>
        <dl>${filas.map(([k, t]) => `<dt>${k.split(" ").map((x) => (/^[…]$/.test(x) ? x : `<kbd>${esc(x)}</kbd>`)).join(" ")}</dt><dd>${esc(t)}</dd>`).join("")}</dl>
        <button type="button" class="btn ma-atajos-on" aria-pressed="${TECLAS.on}">Atajos de una tecla</button>
        <p class="small">Ningún atajo actúa mientras escribís ni con el foco en una barra de pestañas. Con los de una tecla desactivados quedan las flechas y Esc.</p>
      </div></div>`);
    cab.appendChild(raiz);
    const btn = raiz.querySelector('[data-mejora="10"]'), pop = raiz.querySelector(".ma-atajos-pop");
    ayuda = { btn, pop, raiz };
    const afuera = (e) => { if (!raiz.contains(e.target)) ayudaAbrir(false); };
    ayuda.abrir = function (on, sinFoco) {
      on = !!on;
      if (on === !pop.hidden) return;
      pop.hidden = !on;
      btn.setAttribute("aria-expanded", String(on));
      pop.classList.toggle("ma-atajos-fijo", on && !!E.amp);     // con la lámina ampliada, la ayuda va encima
      if (on) {
        pop.style.left = "0px";
        if (!E.amp) { const r = pop.getBoundingClientRect(), max = document.documentElement.clientWidth - 12; if (r.right > max) pop.style.left = `${Math.round(max - r.right)}px`; }
        ayuda.foco = document.activeElement;
        document.addEventListener("pointerdown", afuera, true);
        pop.querySelector(".ma-atajos-cerrar").focus();
      } else {
        document.removeEventListener("pointerdown", afuera, true);
        const f = E.amp && ayuda.foco && ayuda.foco.isConnected ? ayuda.foco : btn;
        if (!sinFoco && f && f.focus) { try { f.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
      }
    };
    btn.addEventListener("click", () => ayudaAbrir(pop.hidden));
    pop.querySelector(".ma-atajos-cerrar").addEventListener("click", () => ayudaAbrir(false));
    pop.querySelector(".ma-atajos-on").addEventListener("click", (e) => { TECLAS.on = !TECLAS.on; X.store.set("ma-teclas", TECLAS.on); e.currentTarget.setAttribute("aria-pressed", String(TECLAS.on)); });
  }
  function ayudaAbrir(on, sinFoco) { if (ayuda) ayuda.abrir(on, sinFoco); }

  // Esc cierra lo último que se abrió: la ayuda, la ampliación, el recorrido, la ficha.
  function cerrarAlgo(enCampo) {
    if (ayuda && !ayuda.pop.hidden) { ayudaAbrir(false); return true; }
    if (E.amp) { ampCerrar(); return true; }
    if (enCampo || !enVista()) return false;
    if (E.walk) { X.panel.restore(); if (botonCamino) botonCamino.focus(); return true; }
    if (E.sel) { const b = E.sel; X.panel.restore(); try { b.g.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } return true; }
    return false;
  }
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target && e.target.nodeType === 1 ? e.target : document.body;
    const enCampo = !!t.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"], [role="slider"]');
    if (e.key === "Escape") { if (cerrarAlgo(enCampo)) e.preventDefault(); return; }
    if (e.key === "Tab") { if (E.amp) trampa(e); return; }
    // Ni mientras se escribe ni sobre una barra de pestañas (ahí las flechas cambian de pestaña).
    if (enCampo || t.closest('.tab, [role="tab"]:not(.dot)')) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      if (e.shiftKey || !enVista() || (ayuda && !ayuda.pop.hidden)) return;
      const d = e.key === "ArrowRight" ? 1 : -1;
      e.preventDefault();
      if (E.walk) caminoIr(E.walk.i + d, true);
      else F.go(F.all() ? (d > 0 ? 0 : F.list.length - 1) : F.cur() + d);
      return;
    }
    if (!TECLAS.on || e.key.length !== 1) return;
    const k = e.key.toLowerCase();
    if (k === "?") { e.preventDefault(); ayudaAbrir(!ayuda || ayuda.pop.hidden); return; }
    if (!enVista() || (ayuda && !ayuda.pop.hidden)) return;
    if (/^[1-9]$/.test(k)) { if (+k <= F.list.length) { e.preventDefault(); F.go(+k - 1); } return; }
    if (k === "0") { e.preventDefault(); F.all(!F.all()); return; }
    if (k === "t" && PASOS.length > 1) { e.preventDefault(); caminoAlternar(); return; }
    if (k === "d" && hayFormas) { e.preventDefault(); setDims(!E.dims); return; }
    if (k === "b" && hayDelta) { e.preventDefault(); setBase(!E.base); return; }
    if (k === "a" && rec && plate) { e.preventDefault(); if (E.amp) ampCerrar(); else ampAbrir(); }
  });
});
