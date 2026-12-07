/* Módulo d-repaso (prefijo CSS md-): conversar y repasar. Mejoras 28 a 35 de references/mejoras-40.md.
   Solo usa window.BPX y los slots del núcleo. Lo que depende de un campo opcional (niveles, para_discutir, confusiones, dibujar,
   algoritmo.pasadas) no se dibuja si el campo falta. Cada mejora corre aparte: si una falla, las demás siguen.

   Ganchos para pruebas (data-mejora = número de la mejora):
     28 section.md-niveles[data-mejora="28"] en el slot organizacion-extra; pestañas .tab[data-group="md-niveles"][data-tab="intuitivo|tecnico|matematico"]
        y paneles .tabpanel[data-group="md-niveles"][data-tab]; el TeX de los tramos $…$ queda en span.md-tex[data-tex] (clase md-ok ya dibujado)
     29 section.md-discutir[data-mejora="29"] en repaso-extra; ol.md-preguntas > li[data-i] con button.md-copiar; button.md-copiar-todas
     30 section.md-confusiones[data-mejora="30"] en repaso-extra; table.md-conf tbody tr[data-i] con tres celdas td[data-th]
     31 section.md-avance[data-mejora="31"] en repaso-top, con data-total, data-se y data-repasar; cifras en [data-n="se|repasar|nada|total"];
        filas por bloque .md-av-bloques li[data-bloque]; botones .md-solo (aria-pressed) y .md-reiniciar («Reiniciar» o «Deshacer»);
        en cada pregunta: .cn-q[data-q] .md-marca[data-marca="se"|"repasar"] (aria-pressed) y .cn-q[data-estado="se"|"repasar"];
        con «quiz», las preguntas de opción múltiple (li.qz-q[data-q] del núcleo, en .cornell[data-quiz]) no llevan marcas: un acierto
        cuenta como «se» y un error como «repasar» (li.qz-q[data-estado]); «Reintentar» la deja sin responder
     32 button.md-ver[data-mejora="32"][data-md-zoom="<id del zoom>"] dentro de cada .cn-q[data-zoom]; en las de opción múltiple, el
        núcleo dibuja button.qz-ver[data-mejora="32"] en la explicación y este módulo solo agrega la vuelta a la pregunta
     33 button.md-ficha[data-mejora="33"] en header-tools; el texto queda en BPX.copy.last
     34 section.md-dibujar[data-mejora="34"] en repaso-extra; ul.md-checks input[type="checkbox"][id^="md-dib-"]; cuenta en .md-cuenta [data-n]
     35 section.md-comparacion[data-mejora="35"] en recorrido-below; table.md-comp tbody tr[data-fila="arquitectura|entradas|perdida|pasadas|costo"]

   Almacenamiento (BPX.store, clave bpx:<id del blueprint>:…): "d-repaso:marcas" = { clave de la pregunta: "se" | "repasar" },
   "d-repaso:quiz" = { clave de la pregunta de opción múltiple: índice de la opción elegida } (la clave sale de la pregunta, las opciones
   y «correcta»: si el autor cambia cualquiera de las tres, esa respuesta guardada deja de valer),
   "d-repaso:dibujar" = { clave del ítem: true }, "d-repaso:nivel" = nivel elegido. La clave sale del texto, así no cambia si cambia el orden. */
BPX.ready(function (X) {
  const BP = X.BP;
  if (!BP) return;

  /* ================= utilidades ================= */
  const esc = X.esc, rich = X.rich;
  const att = (s) => esc(s).replace(/"/g, "&quot;");
  const lista = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
  const una = (s) => lista(s).join(" ");                                          // etiqueta de varias líneas → una sola
  const txt = (v) => (typeof v === "string" || typeof v === "number" ? String(v).trim() : "");
  const textos = (v) => lista(v).map(txt).filter(Boolean);
  const mapa = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const plano = (s) => una(s).replace(/([_^])\{([^}]*)\}/g, "$1$2").replace(/\s+/g, " ").trim();   // texto sin marcas, para copiar
  const nodo = (html) => { const t = document.createElement("template"); t.innerHTML = String(html).trim(); return t.content.firstElementChild; };
  const sinMov = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const clave = (s) => { let h = 5381; s = String(s).replace(/\s+/g, " ").trim(); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); };
  // Claves únicas dentro de una lista: si dos textos son iguales, el segundo lleva «-2».
  const claves = () => { const vistas = new Set(); return (s) => { let k = clave(s), n = 1; while (vistas.has(k)) k = clave(s) + "-" + (++n); vistas.add(k); return k; }; };
  const lee = (k, def) => { try { const v = X.store.get("d-repaso:" + k, def); return v == null ? def : v; } catch (e) { return def; } };
  const guarda = (k, v) => { try { return X.store.set("d-repaso:" + k, v) !== false; } catch (e) { return false; } };
  const parte = (n, fn) => { try { fn(); } catch (e) { console.error("[BPX] módulo d-repaso, mejora " + n + ":", e); } };
  const TITULO = plano(`${una(BP.titulo)}${BP.subtitulo ? " " + una(BP.subtitulo) : ""}`);   // «LLM-JEPA sobre Llama 3.2 (1B)»
  const NOMBRE = plano(BP.titulo) || TITULO;                                                 // «LLM-JEPA»
  const par = (s) => (/[()]/.test(s) ? `[${s}]` : `(${s})`);                                  // aclaración en texto plano, sin paréntesis anidados

  // Las tres tarjetas del final del Repaso comparten un contenedor dentro del slot, para repartirse en columnas.
  let cajaExtra = null;
  function extra() {
    const slot = X.slot("repaso-extra");
    if (!slot) return null;
    if (!cajaExtra || !cajaExtra.isConnected) { cajaExtra = document.createElement("div"); cajaExtra.className = "md-extra"; slot.appendChild(cajaExtra); }
    return cajaExtra;
  }

  // Texto con tramos $…$ (en línea) y $$…$$ (centrado). El TeX queda a la vista hasta que MathJax lo dibuja; si no carga o el TeX
  // está mal, queda así. Un «$» suelto (un precio) es texto: el tramo en línea no puede empezar ni terminar con un espacio.
  function conTex(texto, cont) {
    const re = /\$\$([\s\S]+?)\$\$|\$((?:\\.|[^$\\\n])+?)\$/g;
    const suma = (s) => { if (s) cont.insertAdjacentHTML("beforeend", rich(s)); };
    let i = 0, m;
    while ((m = re.exec(texto))) {
      const bloque = m[1] != null, crudo = bloque ? m[1] : m[2], tex = crudo.trim();
      if (!tex || (!bloque && crudo !== tex)) { re.lastIndex = m.index + 1; continue; }    // no es TeX: sigue buscando desde el próximo «$»
      suma(texto.slice(i, m.index));
      i = re.lastIndex;
      const sp = document.createElement("span");
      sp.className = "md-tex" + (bloque ? " md-tex-bloque" : "");
      sp.dataset.tex = tex;
      sp.textContent = tex;
      cont.appendChild(sp);
      let p = null;
      try { p = X.tex(tex, bloque); } catch (e) { p = null; }
      if (p && p.then) p.then((svg) => {
        if (!svg || (svg.querySelector && svg.querySelector("[data-mjx-error]"))) return;
        sp.textContent = "";
        sp.setAttribute("role", "img"); sp.setAttribute("aria-label", tex);
        sp.appendChild(svg);
        sp.classList.add("md-ok");
      }, () => { /* queda el TeX en texto */ });
    }
    suma(texto.slice(i));
  }

  /* ================= 28. Tres niveles ================= */
  parte(28, function () {
    const N = mapa(BP.niveles), slot = X.slot("organizacion-top") || X.slot("organizacion-extra");
    if (!slot) return;
    const items = [["intuitivo", "Intuitivo"], ["tecnico", "Técnico"], ["matematico", "Matemático"]]
      .map(([k, t]) => ({ k, t, p: textos(N[k]) })).filter((x) => x.p.length);
    if (!items.length) return;
    const G = "md-niveles", varios = items.length > 1;
    const card = nodo(`<section class="card md-niveles" data-mejora="28" aria-labelledby="md-niveles-h">
      <div class="md-head"><div><h2 id="md-niveles-h">Idea central</h2><p class="small">La misma idea, de lo intuitivo a lo matemático.</p></div></div>
      ${varios ? `<div class="tabbar sub" role="tablist" aria-label="Niveles" data-group="${G}">${items.map((x) => `<button type="button" role="tab" class="tab" id="md-niv-t-${x.k}" data-group="${G}" data-tab="${x.k}" aria-selected="false" aria-controls="md-niv-p-${x.k}" tabindex="-1">${esc(x.t)}</button>`).join("")}</div>` : ""}
    </section>`);
    items.forEach((x) => {
      const p = nodo(varios
        ? `<div class="tabpanel sub md-nivel" role="tabpanel" id="md-niv-p-${x.k}" aria-labelledby="md-niv-t-${x.k}" data-group="${G}" data-tab="${x.k}" tabindex="0" hidden></div>`
        : `<div class="md-nivel" data-tab="${x.k}"><span class="kicker">${esc(x.t)}</span></div>`);
      x.p.forEach((s) => { const parr = document.createElement("p"); conTex(s, parr); p.appendChild(parr); });
      card.appendChild(p);
    });
    // El núcleo atiende clic y flechas de cualquier .tab[data-group]; acá solo se elige el nivel inicial y se recuerda el último.
    const abre = (k) => {
      card.querySelectorAll(`.tab[data-group="${G}"]`).forEach((b) => { const on = b.dataset.tab === k; b.setAttribute("aria-selected", String(on)); b.tabIndex = on ? 0 : -1; });
      card.querySelectorAll(`.tabpanel[data-group="${G}"]`).forEach((p) => { p.hidden = p.dataset.tab !== k; });
    };
    if (varios) {
      const guardado = lee("nivel", "");
      abre(items.some((x) => x.k === guardado) ? guardado : items[0].k);
      card.addEventListener("click", (e) => { const b = e.target.closest(`.tab[data-group="${G}"]`); if (b && card.contains(b)) guarda("nivel", b.dataset.tab); });
    }
    slot.appendChild(card);
  });

  /* ================= 30. Confusiones comunes ================= */
  parte(30, function () {
    const filas = lista(BP.confusiones).filter(Array.isArray).map((r) => [txt(r[0]), txt(r[1]), txt(r[2])]).filter((r) => r[0] && r[1]);
    if (!filas.length) return;
    const cont = extra();
    if (!cont) return;
    cont.appendChild(nodo(`<section class="card md-confusiones" data-mejora="30" aria-labelledby="md-conf-h">
      <div class="md-head"><div><h2 id="md-conf-h">Confusiones comunes</h2><p class="small">Lo que uno suele creer en la primera lectura y lo que dice el paper.</p></div></div>
      <div class="tbl"><table class="d md-conf">
        <thead><tr><th scope="col">Creencia</th><th scope="col">Lo que dice el paper</th><th scope="col">Dónde</th></tr></thead>
        <tbody>${filas.map((r, i) => `<tr data-i="${i}"><td class="md-cree" data-th="Creencia">${rich(r[0])}</td><td class="md-dice" data-th="Lo que dice el paper">${rich(r[1])}</td><td class="md-donde" data-th="Dónde"><span class="pg">${esc(r[2] || "no reportado")}</span></td></tr>`).join("")}</tbody>
      </table></div>
    </section>`));
  });

  /* ================= 29. Para discutir ================= */
  parte(29, function () {
    const P = textos(BP.para_discutir);
    if (!P.length) return;
    const cont = extra();
    if (!cont) return;
    const card = nodo(`<section class="card md-discutir" data-mejora="29" aria-labelledby="md-discutir-h">
      <div class="md-head"><div><h2 id="md-discutir-h">Para discutir</h2><p class="small">Preguntas abiertas de arquitectura. Copiá una y pegala en el chat con tu tutor.</p></div>
        ${P.length > 1 ? `<div class="md-acciones"><button type="button" class="btn md-copiar-todas">Copiar todas</button></div>` : ""}</div>
      <ol class="md-preguntas">${P.map((p, i) => `<li data-i="${i}"><span class="md-p-n" aria-hidden="true">${i + 1}</span><span class="md-p-txt">${rich(p)}</span><button type="button" class="btn md-copiar" aria-label="Copiar pregunta ${i + 1}">Copiar</button></li>`).join("")}</ol>
    </section>`);
    card.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b || !card.contains(b)) return;
      if (b.classList.contains("md-copiar")) { const i = +b.closest("li").dataset.i; X.copy(`Sobre ${NOMBRE}: ${plano(P[i])}`, b); }
      else if (b.classList.contains("md-copiar-todas")) X.copy(`Preguntas para discutir sobre ${NOMBRE}:\n${P.map((p, i) => `${i + 1}. ${plano(p)}`).join("\n")}`, b);
    });
    cont.appendChild(card);
  });

  /* ================= 34. Para dibujar de memoria ================= */
  parte(34, function () {
    const D = textos(BP.dibujar);
    if (!D.length) return;
    const cont = extra();
    if (!cont) return;
    const k = claves(), items = D.map((t) => ({ t, k: k(t) }));
    let hecho = mapa(lee("dibujar", {}));
    const card = nodo(`<section class="card md-dibujar" data-mejora="34" aria-labelledby="md-dibujar-h">
      <div class="md-head"><div><h2 id="md-dibujar-h">Para dibujar</h2><p class="small">Lo que tenés que poder dibujar de memoria, sin mirar la lámina.</p></div>
        <p class="md-cuenta" role="status"><b data-n="hechos">0</b> de <span data-n="total">${items.length}</span></p></div>
      <ul class="md-checks">${items.map((x) => `<li><input type="checkbox" id="md-dib-${x.k}" data-k="${x.k}"><label for="md-dib-${x.k}">${rich(x.t)}</label></li>`).join("")}</ul>
      ${X.fig() ? `<div class="md-acciones"><button type="button" class="btn md-ver-lamina">Ver la lámina</button></div>` : ""}
    </section>`);
    const cajas = [...card.querySelectorAll('input[type="checkbox"]')];
    const cuenta = () => { card.querySelector('[data-n="hechos"]').textContent = String(cajas.filter((c) => c.checked).length); };
    cajas.forEach((c) => { c.checked = hecho[c.dataset.k] === true; });
    cuenta();
    card.addEventListener("change", (e) => {
      const c = e.target;
      if (!c || !c.dataset || !c.dataset.k) return;
      hecho = Object.assign({}, hecho);
      if (c.checked) hecho[c.dataset.k] = true; else delete hecho[c.dataset.k];
      guarda("dibujar", hecho);
      cuenta();
    });
    const ver = card.querySelector(".md-ver-lamina");
    if (ver) ver.addEventListener("click", () => {
      X.tabs.go(["metodologia", "recorrido"]);
      const f = X.fig(), lam = f && (f.closest(".lamina") || f);
      if (lam && lam.scrollIntoView) lam.scrollIntoView({ behavior: sinMov() ? "auto" : "smooth", block: "start" });
    });
    cont.appendChild(card);
  });

  /* ================= 31 y 32. Autoevaluación y enlace al componente ================= */
  parte(31, function () {
    // Las preguntas del Repaso, en orden de página: tarjetas abiertas (.cn-q, se marcan a mano) y de opción múltiple (.qz-q, del
    // campo «quiz»: se marcan solas al responder).
    const qs = [...document.querySelectorAll(".cornell .cn-q[data-q], .cornell .qz-q[data-q]")];
    if (!qs.length) return;
    const k = claves(), kq = claves();
    const QZ = lista(BP.quiz);
    const Q = qs.map((q) => {
      const blk = q.closest(".cornell"), it = { q, blk, bloque: (blk && blk.dataset.bloque) || "" };
      if (q.classList.contains("qz-q")) {
        const x = mapa(QZ[+q.dataset.qz]);
        it.quiz = x;
        it.k = kq([plano(x.pregunta), ...lista(x.opciones).map(plano), String(x.correcta)].join("␟"));
      } else it.k = k(q.textContent);
      return it;
    });
    const deQ = new Map(Q.map((it) => [it.q, it]));
    const bloques = [];
    Q.forEach((it) => { if (it.blk && !bloques.some((b) => b.blk === it.blk)) { const h = it.blk.querySelector("h2"); bloques.push({ blk: it.blk, id: it.bloque, nombre: h ? h.textContent.trim() : it.bloque }); } });
    const zooms = lista(BP.zooms);
    const nQuiz = Q.filter((it) => it.quiz).length;
    const todoQuiz = nQuiz === Q.length;
    const NOTA = todoQuiz ? "Respondé cada pregunta: un acierto cuenta como «Lo sé» y un error, como «Repasar»."
      : nQuiz ? "Respondé las preguntas de opción múltiple (un acierto cuenta como «Lo sé» y un error, como «Repasar») y marcá las demás con «Lo sé» o «Repasar»."
      : "Marcá cada pregunta con «Lo sé» o «Repasar».";

    // En cada pregunta abierta: «Lo sé» / «Repasar» y, si viene de un componente, el enlace a su zoom (mejora 32). Las de opción
    // múltiple ya traen su enlace del núcleo (button.qz-ver). Al volver al Repaso después de mirar un componente, la página queda
    // otra vez en la pregunta de la que saliste.
    let vuelta = null;
    try {
      X.tabs.on((path) => {
        if (!vuelta || path[0] !== "repaso") return;
        const b = vuelta;
        vuelta = null;
        if (!b.isConnected || !b.getClientRects().length) return;
        b.closest(".cn-q, .qz-q").scrollIntoView({ behavior: "auto", block: "center" });
        b.focus({ preventScroll: true });
      });
    } catch (e) { /* sin aviso de cambio de vista: el enlace igual abre el zoom */ }
    Q.forEach((it) => {
      if (it.quiz) return;
      const n = +it.q.dataset.q + 1;
      const tools = nodo(`<div class="md-q-tools"><span class="md-auto" role="group" aria-label="Autoevaluación de la pregunta ${n}"><button type="button" class="md-marca" data-marca="se" aria-pressed="false">Lo sé</button><button type="button" class="md-marca" data-marca="repasar" aria-pressed="false">Repasar</button></span></div>`);
      const zid = it.q.dataset.zoom;
      const z = zid != null ? zooms.find((x) => x && String(x.id) === zid) : null;
      if (z) {
        const nombre = plano(z.titulo || zid);
        const b = nodo(`<button type="button" class="md-ver" data-mejora="32" data-md-zoom="${att(zid)}" title="Abre el zoom «${att(nombre)}» en Metodología">Ver componente<span class="md-ver-nom">: ${esc(nombre)}</span></button>`);
        b.addEventListener("click", () => { if (X.zoom.open(z.id)) vuelta = b; });
        tools.appendChild(b);
      }
      it.q.appendChild(tools);
    });
    bloques.forEach((b) => b.blk.appendChild(nodo(`<p class="small md-vacio" hidden>Nada marcado para repasar en este bloque.</p>`)));

    const limpia = (m) => { const out = {}; Object.keys(mapa(m)).forEach((c) => { if (m[c] === "se" || m[c] === "repasar") out[c] = m[c]; }); return out; };
    const limpiaQuiz = (m) => { const out = {}; Object.keys(mapa(m)).forEach((c) => { if (Number.isInteger(m[c]) && m[c] >= 0) out[c] = m[c]; }); return out; };
    let marcas = limpia(lee("marcas", {}));
    let resp = limpiaQuiz(lee("quiz", {}));     // respuestas de opción múltiple: { clave: índice elegido }
    let previo = null;                    // lo que había antes del último «Reiniciar», para poder deshacerlo
    let solo = false;                     // ver solo las preguntas marcadas «Repasar»
    // Lleva las respuestas guardadas a la página; una que ya no vale (opción fuera de rango) se descarta.
    const aplicaQuiz = () => Q.forEach((it) => {
      if (!it.quiz) return;
      const j = resp[it.k];
      if (j != null && !(j < lista(it.quiz.opciones).length)) delete resp[it.k];
      X.quiz.set(it.q, resp[it.k] != null ? resp[it.k] : null);
    });
    const estado = (it) => {
      if (!it.quiz) return marcas[it.k] || "";
      const j = resp[it.k];
      return j == null ? "" : j === it.quiz.correcta ? "se" : "repasar";
    };

    const slot = X.slot("repaso-top");
    const card = nodo(`<section class="card md-avance" data-mejora="31" aria-labelledby="md-avance-h">
      <div class="md-head"><div><h2 id="md-avance-h">Avance</h2><p class="small md-av-nota">${esc(NOTA)} El avance se guarda en este navegador.</p></div>
        <div class="md-acciones"><button type="button" class="btn md-solo" aria-pressed="false">Solo para repasar</button><button type="button" class="btn md-reiniciar">Reiniciar</button></div></div>
      <div class="md-av">
        <div class="md-av-total">
          <p class="md-av-num" role="status"><b data-n="se">0</b> de <span data-n="total">${Q.length}</span> <span class="md-av-que">con «Lo sé»</span></p>
          <div class="md-barra" aria-hidden="true"><span class="md-b-se"></span><span class="md-b-rep"></span></div>
          <ul class="md-leyenda"><li class="md-l-se">Lo sé <b data-n="se">0</b></li><li class="md-l-rep">Repasar <b data-n="repasar">0</b></li><li class="md-l-nada">${todoQuiz ? "Sin responder" : "Sin marcar"} <b data-n="nada">${Q.length}</b></li></ul>
        </div>
        ${bloques.length > 1 ? `<ul class="md-av-bloques" aria-label="Avance por bloque">${bloques.map((b) => `<li data-bloque="${att(b.id)}"><span class="md-av-nom">${esc(b.nombre)}</span><span class="md-av-cta"><b data-n="se">0</b> de <span data-n="total">0</span></span><div class="md-barra md-barra-ch" aria-hidden="true"><span class="md-b-se"></span><span class="md-b-rep"></span></div></li>`).join("")}</ul>` : ""}
      </div>
    </section>`);
    const bSolo = card.querySelector(".md-solo"), bRein = card.querySelector(".md-reiniciar"), nota = card.querySelector(".md-av-nota");
    const pone = (raiz, n, v) => raiz.querySelectorAll(`:scope [data-n="${n}"]`).forEach((e) => { e.textContent = String(v); });
    const barra = (raiz, c) => {
      const se = raiz.querySelector(".md-b-se"), rep = raiz.querySelector(".md-b-rep");
      if (se) se.style.width = (c.total ? (100 * c.se) / c.total : 0) + "%";
      if (rep) rep.style.width = (c.total ? (100 * c.repasar) / c.total : 0) + "%";
    };

    function pinta() {
      const tot = { total: 0, se: 0, repasar: 0 }, por = new Map(bloques.map((b) => [b.blk, { total: 0, se: 0, repasar: 0 }]));
      Q.forEach((it) => {
        const e = estado(it);
        if (e) it.q.dataset.estado = e; else delete it.q.dataset.estado;
        if (!it.quiz) it.q.querySelectorAll(".md-marca").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.marca === e)));
        const c = por.get(it.blk);
        [tot, c].forEach((x) => { if (x) { x.total++; if (e) x[e]++; } });
      });
      // El filtro se apaga solo cuando no queda nada para repasar, salvo que haya una pregunta de opción múltiple a medio responder.
      if (solo && !tot.repasar && !Q.some((it) => it.q.classList.contains("md-fija"))) solo = false;
      if (!solo) Q.forEach((it) => it.q.classList.remove("md-fija"));
      // tarjeta de avance
      card.dataset.total = tot.total; card.dataset.se = tot.se; card.dataset.repasar = tot.repasar;
      const total = card.querySelector(".md-av-total");
      pone(total, "se", tot.se); pone(total, "repasar", tot.repasar); pone(total, "nada", tot.total - tot.se - tot.repasar);
      barra(total, tot);
      bloques.forEach((b) => {
        const c = por.get(b.blk), li = [...card.querySelectorAll(".md-av-bloques li")].find((x) => x.dataset.bloque === b.id);
        if (li) { pone(li, "se", c.se); pone(li, "total", c.total); barra(li, c); li.title = `${c.se} con «Lo sé», ${c.repasar} para repasar, ${c.total - c.se - c.repasar} sin ${todoQuiz ? "responder" : "marcar"}`; }
        b.blk.classList.toggle("md-solo-rep", solo);
        const vacio = b.blk.querySelector(".md-vacio");
        if (vacio) vacio.hidden = !(solo && !c.repasar && !b.blk.querySelector(".md-fija"));
      });
      bSolo.setAttribute("aria-pressed", String(solo));
      bSolo.disabled = !tot.repasar && !solo;
      bRein.textContent = previo ? "Deshacer" : "Reiniciar";
      bRein.disabled = !previo && !(tot.se + tot.repasar);
    }
    function persiste() {
      const ok = guarda("marcas", marcas) && (!nQuiz || guarda("quiz", resp));
      if (!ok) nota.textContent = `${NOTA} Este navegador no deja guardar: el avance vale por esta visita.`;
    }

    const raiz = qs[0].closest(".tabpanel") || document.body;
    raiz.addEventListener("click", (e) => {
      const v = e.target.closest ? e.target.closest(".qz-ver") : null;
      if (v && deQ.has(v.closest(".qz-q"))) { if (X.tabs.path()[0] !== "repaso") vuelta = v; return; }
      const b = e.target.closest ? e.target.closest(".md-marca") : null;
      const it = b ? deQ.get(b.closest(".cn-q")) : null;
      if (!it) return;
      if (marcas[it.k] === b.dataset.marca) delete marcas[it.k]; else marcas[it.k] = b.dataset.marca;
      previo = null;
      persiste();
      pinta();
      // Con el filtro puesto, la pregunta que deja de estar para repasar se oculta: el foco pasa a la siguiente visible.
      if (solo && !b.getClientRects().length) {
        const i = Q.indexOf(it), sig = Q.slice(i + 1).concat(Q.slice(0, i)).find((x) => estado(x) === "repasar");
        const dest = sig ? sig.q.querySelector(sig.quiz ? ".qz-op" : ".md-marca") : bSolo;
        if (dest) dest.focus({ preventScroll: true });
      }
    });
    // Respuesta o «Reintentar» en una pregunta de opción múltiple. Con «Solo para repasar» puesto, la pregunta que se está
    // respondiendo queda a la vista (md-fija) hasta que se saca el filtro, para poder leer la explicación o volver a intentar.
    raiz.addEventListener("bpx:quiz", (e) => {
      const it = deQ.get(e.target);
      if (!it || !it.quiz) return;
      const j = e.detail && e.detail.elegida;
      if (Number.isInteger(j)) resp[it.k] = j; else delete resp[it.k];
      if (solo) it.q.classList.add("md-fija");
      previo = null;
      persiste();
      pinta();
    });
    bSolo.addEventListener("click", () => { solo = !solo; Q.forEach((it) => it.q.classList.remove("md-fija")); pinta(); });
    bRein.addEventListener("click", () => {
      if (previo) { marcas = previo.marcas; resp = previo.resp; previo = null; } else { previo = { marcas, resp }; marcas = {}; resp = {}; }
      aplicaQuiz();
      persiste();
      pinta();
    });
    if (slot) slot.insertBefore(card, slot.firstChild);
    else if (bloques[0]) bloques[0].blk.parentNode.insertBefore(card, bloques[0].blk);
    if (nQuiz) aplicaQuiz();
    pinta();
  });

  /* ================= 33. Ficha para estudiar ================= */
  const DESDE = { entrada: "la entrada", embedding: "el embedding", bloque: "el bloque", atencion: "la atención", ffn: "la feed forward", final: "el estado oculto final", salida: "la salida" };
  // La arquitectura en hasta cinco líneas: modelo base, bloque, reemplazos, piezas nuevas y pérdidas; las entradas, si queda lugar.
  function arquitectura() {
    const M = BP.modelo, cand = [];
    const piezas = lista(BP.piezas).filter((p) => p && p.label != null);
    const nombrePieza = (id) => { const p = piezas.find((x) => x.id === id); return p ? plano(p.label) : String(id); };
    if (M && M.nombre) cand.push([1, 1, `Modelo base: ${plano(M.nombre)}${M.n ? `; el bloque se repite ${M.n} veces` : ""}.`]);
    const sub = lista(M && M.subcapas).map((s) => [s && s.norm, s && s.op].filter((x) => x != null && x !== "").map(plano).join(" → ")).filter(Boolean);
    if (sub.length) cand.push([2, 2, `Bloque: ${sub.join("; ")}.`]);
    const ent = lista(BP.entradas).filter((e) => e && e.nombre != null).map((e) => `${plano(e.nombre)}${e.sub ? " " + par(plano(e.sub)) : ""}`);
    if (ent.length) cand.push([3, 4, `Entradas: ${ent.join("; ")}.`]);
    const rem = lista(BP.reemplazos).filter((r) => r && r.op != null && r.por != null).map((r) => `${plano(r.op)} → ${plano(r.por)}`);
    if (rem.length) cand.push([4, 3, `Reemplazos: ${rem.join("; ")}.`]);
    const pz = piezas.map((p) => { const d = [DESDE[p.desde] ? `desde ${DESDE[p.desde]}` : "", p.enganche ? plano(p.enganche) : ""].filter(Boolean).join("; "); return `${plano(p.label)}${d ? " " + par(d) : ""}`; });
    if (pz.length) cand.push([5, 1, `Piezas nuevas: ${pz.join("; ")}.`]);
    const pe = lista(BP.perdidas).filter((p) => p && p.label != null).map((p) => `${plano(p.label)}${Array.isArray(p.entre) && p.entre.length === 2 ? `, entre ${nombrePieza(p.entre[0])} y ${nombrePieza(p.entre[1])}` : ""}${p.sub ? " " + par(plano(p.sub)) : ""}`);
    if (pe.length) cand.push([6, 1, `Pérdidas: ${pe.join("; ")}.`]);
    if (!M) {                             // una tubería: un renglón por carril
      const carr = lista(Array.isArray(BP.tuberia) ? [{ nombre: "", etapas: BP.tuberia }] : BP.tuberia && BP.tuberia.carriles);
      carr.forEach((c, i) => {
        const et = lista(c && c.etapas).filter((s) => s && s.label != null).map((s) => plano(s.label));
        if (et.length) cand.push([10 + i, 2 + i, `${c.nombre ? plano(c.nombre) + ": " : ""}${et.join(" → ")}.`]);
      });
    }
    const elegidas = cand.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]).slice(0, 5);
    return elegidas.sort((a, b) => a[0] - b[0]).map((c) => c[2]);
  }
  function ficha() {
    const c = mapa(BP.cita), ev = mapa(BP.evaluacion), r = ev.resultado, E = mapa(BP.ecuacion), L = [];
    L.push(TITULO);
    const quien = [txt(c.autores) + (c.anio ? ` (${c.anio})` : ""), c.arxiv ? `arXiv ${c.arxiv}` : txt(c.venue)].map((s) => s.trim()).filter(Boolean).join(" · ");
    if (quien) L.push(quien);
    if (txt(BP.una_linea)) L.push("", "EN UNA LÍNEA", plano(BP.una_linea));
    const arq = arquitectura();
    if (arq.length) L.push("", "ARQUITECTURA", ...arq.map((s) => "- " + s));
    const tex = txt(E.tex) || txt(E.texto);
    if (tex) L.push("", `ECUACIÓN${E.tex ? " (TeX)" : ""}${E.ref ? " · " + plano(E.ref) : ""}`, tex);
    if (r && (r.antes != null || r.despues != null)) {
      L.push("", "RESULTADO PRINCIPAL", `${r.texto ? plano(r.texto) + ": " : ""}${txt(r.antes) || "no reportado"} → ${txt(r.despues) || "no reportado"}${r.unidad ? " " + txt(r.unidad) : ""}${r.ref ? " " + par(plano(r.ref)) : ""}`);
      if (txt(ev.baseline)) L.push(`Baseline: ${plano(ev.baseline)}`);
    }
    return L.join("\n");
  }
  parte(33, function () {
    const slot = X.slot("header-tools");
    if (!slot) return;
    const b = nodo(`<button type="button" class="btn md-ficha" data-mejora="33" title="Copia un resumen en texto plano: una línea, arquitectura, ecuación en TeX y resultado principal">Copiar ficha</button>`);
    b.addEventListener("click", () => { X.copy(ficha(), b); });
    slot.appendChild(b);
  });

  /* ================= 35. Base contra paper ================= */
  parte(35, function () {
    const slot = X.slot("recorrido-below"), M = BP.modelo;
    if (!slot) return;
    const NUEVO = ' <span class="md-tag">nuevo</span>';
    const nada = '<span class="md-nada" title="El blueprint no trae este dato" aria-label="sin dato">—</span>';
    const items = (a) => (a.length ? `<ul class="md-items">${a.map((x) => `<li>${x}</li>`).join("")}</ul>` : nada);
    const sub = (s) => (s ? ` <span class="md-sub">${rich(una(s))}</span>` : "");
    const filas = [];

    // Arquitectura: modelo y bloque que se repite; del lado del paper, reemplazos y piezas.
    const piezas = lista(BP.piezas).filter((p) => p && p.label != null);
    const reempl = lista(BP.reemplazos).filter((r) => r && r.op != null && r.por != null);
    const nombrePieza = (id) => { const p = piezas.find((x) => x.id === id); return p ? rich(una(p.label)) : esc(id); };
    if (M && M.nombre) {
      const subc = lista(M.subcapas).map((s) => [s && s.norm, s && s.op].filter((x) => x != null && x !== "").map((x) => rich(una(x))).join(" → ")).filter(Boolean);
      const base = `<p><b>${rich(una(M.nombre))}</b></p>${subc.length ? `<p class="md-bloque">${M.n ? `<span class="md-veces">${esc(M.n)} ×</span> ` : ""}${subc.join(' <span class="md-sep">·</span> ')}</p>` : ""}`;
      const pap = reempl.map((r) => `${rich(una(r.op))} → <b>${rich(una(r.por))}</b> <span class="md-tag">reemplazo</span>${r.nota ? ` <span class="pg">${esc(r.nota)}</span>` : ""}`);
      if (!reempl.length) pap.push(`<span class="md-igual">Las mismas capas del modelo base</span>`);
      piezas.forEach((p) => pap.push(`<span class="md-pieza md-c-${att(p.color || "gris")}">${rich(una(p.label))}</span>${NUEVO}${sub(p.enganche)}`));
      filas.push(["arquitectura", "Arquitectura", base, items(pap)]);
    }

    // Entradas: es del paper la fila que trae un token especial, un corte «‖» o una marca hacia una pieza (igual que el modo base de la lámina).
    const ent = lista(BP.entradas).filter((e) => e && e.nombre != null);
    if (ent.length) {
      const delPaper = (e) => lista(e.partes).some((p) => p && (p.t === "‖" || p.color === "oscuro" || p.marca));
      const linea = (e, marca) => `${rich(una(e.nombre))}${marca ? NUEVO : ""}${sub(e.sub)}`;
      filas.push(["entradas", "Entradas", items(ent.filter((e) => !delPaper(e)).map((e) => linea(e, false))), items(ent.map((e) => linea(e, delPaper(e))))]);
    }

    // Pérdida: la de la salida del modelo es la de siempre; las que van entre piezas las agrega el paper.
    const per = lista(BP.perdidas).filter((p) => p && p.label != null);
    if (per.length) {
      const deBase = (p) => p.desde === "salida" && !p.entre;
      const linea = (p, marca) => `<span class="md-perdida">${rich(una(p.label))}</span>${Array.isArray(p.entre) && p.entre.length === 2 ? ` entre ${nombrePieza(p.entre[0])} y ${nombrePieza(p.entre[1])}` : ""}${marca ? NUEVO : ""}${sub(p.sub)}`;
      filas.push(["perdida", "Pérdida", items(per.filter(deBase).map((p) => linea(p, false))), items(per.map((p) => linea(p, !deBase(p))))]);
    }

    // Pasadas por paso de entrenamiento (algoritmo.pasadas).
    const P = mapa(BP.algoritmo && BP.algoritmo.pasadas), pb = textos(P.base), pm = textos(P.metodo);
    if (pb.length || pm.length) {
      const fila = (a) => (a.length ? `<ol class="md-pasadas">${a.map((x) => `<li>${rich(x)}</li>`).join("")}</ol>` : nada);
      filas.push(["pasadas", "Pasadas por paso", fila(pb), `${fila(pm)}${txt(P.nota) ? `<p class="md-sub">${rich(txt(P.nota))}</p>` : ""}`]);
    }

    // Costo: una sola oración del blueprint que ya compara los dos lados.
    if (txt(BP.costo)) filas.push(["costo", "Costo", null, `<p>${rich(txt(BP.costo))}</p>`]);

    if (filas.length < 2) return;
    const hayNuevo = filas.some((f) => String(f[3]).indexOf(NUEVO) >= 0);
    slot.appendChild(nodo(`<section class="card md-comparacion" data-mejora="35" aria-labelledby="md-comp-h">
      <div class="md-head"><div><h2 id="md-comp-h">Base contra paper</h2><p class="small">Qué tiene el modelo base y qué cambia con el paper, lado a lado.</p></div></div>
      <div class="tbl"><table class="d md-comp">
        <thead><tr><th scope="col"><span class="sr-only">Aspecto</span></th><th scope="col" class="md-col-base">Modelo base</th><th scope="col" class="md-col-paper">Con el paper</th></tr></thead>
        <tbody>${filas.map(([id, t, base, pap]) => `<tr data-fila="${id}"><th scope="row">${esc(t)}</th>${base == null ? `<td class="md-ambos" colspan="2" data-th="Modelo base y paper">${pap}</td>` : `<td class="md-base" data-th="Modelo base">${base}</td><td class="md-paper" data-th="Con el paper">${pap}</td>`}</tr>`).join("")}</tbody>
      </table></div>
      ${hayNuevo ? `<p class="small md-pie"><span class="md-tag">nuevo</span> lo que agrega el paper; lo demás ya está en el modelo base.</p>` : ""}
    </section>`));
  });
});
