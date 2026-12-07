/* Módulo c-matematica (prefijo CSS mc-): la matemática a mano. Mejoras 21 a 27 de references/mejoras-40.md.
   21 ecuación clicable · 22 ejemplo numérico · 23 intuición · 24 columna «Forma» · 25 notación · 26 pseudocódigo · 27 costo por paso.
   Solo usa window.BPX y los slots del núcleo; cada parte se dibuja únicamente si su campo existe y tiene la forma del contrato.
   Toda la matemática pasa por BPX.tex (MathJax a SVG); mientras no llega, o si no carga, queda el mismo contenido en texto.
   Al elegir un término con «pieza» se emite en window el evento "bpx:resaltar" con detail = { pieza } (null al soltarlo). */
BPX.ready(function (X) {
  const BP = X.BP;
  if (!BP) return;

  /* ================= utilidades ================= */
  const esc = X.esc, rich = X.rich;
  const att = (s) => esc(s).replace(/"/g, "&quot;");
  const nodo = (html) => { const t = document.createElement("template"); t.innerHTML = String(html).trim(); return t.content.firstElementChild; };
  const lista = (v) => (Array.isArray(v) ? v : []);
  const str = (v) => (typeof v === "string" ? v.trim() : typeof v === "number" && isFinite(v) ? String(v) : "");
  const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
  const E = obj(BP.ecuacion), A = obj(BP.algoritmo);
  // Términos de la ecuación: [símbolo en LaTeX, qué es, dónde, forma (opcional), pieza (opcional)]. «i» es su posición en el JSON.
  const TERMINOS = lista(E && E.terminos).map((t, i) => (Array.isArray(t) && str(t[0])
    ? { i, tex: str(t[0]), que: str(t[1]), donde: str(t[2]), forma: str(t[3]), pieza: t[4] == null || t[4] === "" ? null : t[4] } : null)).filter(Boolean);

  // LaTeX → texto plano, para el respaldo sin MathJax y para los lectores de pantalla. Cubre lo que escribe este módulo y lo usual de un término.
  const SIMB = { times: "×", cdot: "·", approx: "≈", sum: "Σ", top: "ᵀ", ell: "ℓ", infty: "∞", lVert: "‖", rVert: "‖", "|": "‖", le: "≤", leq: "≤", ge: "≥", geq: "≥",
    neq: "≠", to: "→", quad: "  ", qquad: "  ", ldots: "…", cdots: "…", dots: "…", bot: "⊥", in: "∈", mid: "|", pm: "±", partial: "∂", nabla: "∇", circ: "∘", odot: "⊙", oplus: "⊕",
    alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", eta: "η", theta: "θ", lambda: "λ", mu: "μ", phi: "φ", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", omega: "ω",
    Delta: "Δ", Sigma: "Σ", Omega: "Ω", Theta: "Θ", Phi: "Φ", langle: "⟨", rangle: "⟩", lbrace: "{", rbrace: "}", degree: "°" };
  const ESTILO = /^(text|textbf|textit|textrm|textsf|texttt|mathrm|mathbf|mathit|mathcal|mathbb|mathsf|operatorname|boldsymbol|big|Big|bigg|Bigg|bigl|bigr|Bigl|Bigr|left|right|displaystyle|textstyle|tfrac|dfrac|mathord|limits)$/;
  const SUB = { 0: "₀", 1: "₁", 2: "₂", 3: "₃", 4: "₄", 5: "₅", 6: "₆", 7: "₇", 8: "₈", 9: "₉", i: "ᵢ", j: "ⱼ", k: "ₖ", m: "ₘ", n: "ₙ", r: "ᵣ", t: "ₜ", "+": "₊", "-": "₋" };
  const SUP = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹", "+": "⁺", "-": "⁻", n: "ⁿ", i: "ⁱ", T: "ᵀ" };
  function aTexto(src) {
    const s = String(src == null ? "" : src);
    let i = 0, out = "";
    const arg = () => {                                         // el argumento que sigue: {…}, un comando o un carácter
      while (s[i] === " ") i++;
      if (s[i] === "{") {
        let d = 0, j = i;
        for (; j < s.length; j++) { if (s[j] === "\\") { j++; continue; } if (s[j] === "{") d++; else if (s[j] === "}" && --d === 0) break; }
        const dentro = s.slice(i + 1, j);
        i = Math.min(s.length, j + 1);
        return aTexto(dentro);
      }
      if (s[i] === "\\") { const m = /^\\([A-Za-z]+|.)?/.exec(s.slice(i)); i += m[0].length; return aTexto(m[0]); }
      return i < s.length ? s[i++] : "";
    };
    const indice = (a, mapa, marca) => { const cs = Array.from(a); return a && cs.every((c) => mapa[c] != null) ? cs.map((c) => mapa[c]).join("") : marca + (cs.length > 1 ? `(${a})` : a); };
    while (i < s.length) {
      const c = s[i];
      if (c === "\\") {
        const m = /^\\([A-Za-z]+|.)?/.exec(s.slice(i)), k = m[1] || "";
        i += m[0].length;
        if (k === "frac" || k === "tfrac" || k === "dfrac") { const a = arg(), b = arg(); out += `${/[\s+−-]/.test(a) ? `(${a})` : a} / ${/[\s+−-]/.test(b) ? `(${b})` : b}`; }
        else if (k === "sqrt") out += `√(${arg()})`;
        else if (k === "textcolor") { arg(); out += arg(); }
        else if (k === "color" || k === "class" || k === "cssId") arg();
        else if (k === "hat") out += arg() + "\u0302";
        else if (k === "overline" || k === "bar") out += arg() + "\u0304";
        else if (k === "begin" || k === "end") { const env = arg(); if (/matrix/.test(env)) out += k === "begin" ? "[" : "]"; }
        else if (k === "\\") out += "; ";
        else if (k === "!" ) out += "";
        else if (/^[,;: ]$/.test(k)) out += " ";
        else if (/^[{}%_&#$]$/.test(k)) out += k;
        else if (ESTILO.test(k)) out += "";
        else out += SIMB[k] != null ? SIMB[k] : k;
      } else if (c === "{") out += arg();
      else if (c === "}") i++;
      else if (c === "^" || c === "_") { i++; out += indice(arg(), c === "^" ? SUP : SUB, c); }
      else if (c === "&") { out += ", "; i++; }
      else if (c === "~") { out += " "; i++; }
      else if (c === "-") { out += "−"; i++; }
      else { out += c; i++; }
    }
    return out.replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+([,;)\]])/g, "$1").replace(/\[\s+/g, "[").trim();
  }

  // Pone una fórmula en un elemento: primero el texto de respaldo y, cuando MathJax contesta, su SVG. Un pedido más nuevo le gana a uno viejo.
  const TURNO = new WeakMap();
  function mate(el, tex, o) {
    o = o || {};
    const texto = o.texto != null ? o.texto : aTexto(tex);
    const turno = (TURNO.get(el) || 0) + 1;
    TURNO.set(el, turno);
    if (o.mudo) el.setAttribute("aria-hidden", "true");
    else { el.setAttribute("role", "img"); el.setAttribute("aria-label", texto); }
    if (!el.firstChild || el.classList.contains("mc-sin-tex")) { el.textContent = texto; el.classList.add("mc-sin-tex"); }
    return X.tex(tex, !!o.display).then((svg) => {
      if (TURNO.get(el) !== turno) return null;
      if (!svg) { el.textContent = texto; el.classList.add("mc-sin-tex"); return null; }
      if (svg.querySelector('[data-mjx-error], [data-mml-node="merror"]')) { el.textContent = String(tex); el.classList.add("mc-sin-tex"); return null; }
      svg.setAttribute("aria-hidden", "true");
      el.classList.remove("mc-sin-tex");
      el.textContent = "";
      el.appendChild(svg);
      return svg;
    });
  }
  // Avisa el ancho de un elemento la primera vez que se ve y cada vez que cambia (las pestañas ocultas miden 0).
  function conAncho(el, cb) {
    let w0 = -1;
    const mirar = () => { const w = Math.round(el.getBoundingClientRect().width); if (w > 0 && w !== w0) { w0 = w; cb(w); } };
    if (window.ResizeObserver) new ResizeObserver(mirar).observe(el);
    else { addEventListener("resize", mirar); X.tabs.on(() => setTimeout(mirar, 0)); }
    mirar();
  }
  const paradaSiDesborda = (caja) => conAncho(caja, () => { if (caja.scrollWidth > caja.clientWidth + 1) caja.setAttribute("tabindex", "0"); else caja.removeAttribute("tabindex"); });
  const sinMov = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
  const aLaVista = (el) => { if (el && el.scrollIntoView) el.scrollIntoView({ behavior: sinMov() ? "auto" : "smooth", block: "nearest" }); };

  /* ================= término → lámina ================= */
  // Las cajas de la lámina que nombra una «pieza» (id de pieza, etiqueta de caja, lista de ellas o «+»).
  function cajasDe(pieza) {
    const out = [];
    (Array.isArray(pieza) ? pieza : [pieza]).forEach((d) => {
      if (d == null) return;
      d = String(d);
      let hit = d === "+" ? X.boxes.filter((b) => b.kind === "plus") : X.boxes.filter((b) => b.kind !== "plus" && (b.id === d || b.label === d));
      if (!hit.length && d !== "+") hit = X.boxes.filter((b) => b.kind !== "plus" && String(b.label).indexOf(d) === 0);
      hit.forEach((b) => { if (out.indexOf(b) < 0) out.push(b); });
    });
    return out;
  }
  const nombreCaja = (b) => (b.kind === "plus" ? "Suma residual" : String(b.label).replace(/[{}]/g, ""));
  // Devuelve true si otro módulo (a-lamina) atendió el evento y ya marcó las cajas.
  function resaltar(pieza) {
    const detail = { pieza: pieza == null ? null : pieza };
    try { window.dispatchEvent(new CustomEvent("bpx:resaltar", { detail })); } catch (e) { /* sin CustomEvent */ }
    return !!detail.atendido;
  }
  // Marca propia y pasajera sobre la lámina, por si ningún otro módulo atiende el evento.
  let anillos = [], tAnillo = 0;
  function anillo(cajas) {
    anillos.forEach((n) => n.remove());
    anillos = [];
    clearTimeout(tAnillo);
    const fig = X.fig();
    if (!fig || !cajas.length) return;
    cajas.forEach((b) => {
      const a = { class: "mc-anillo", fill: "none", stroke: X.C.mag, "stroke-width": 6, "stroke-dasharray": "14 8", "pointer-events": "none" };
      anillos.push(b.kind === "plus"
        ? X.svg("circle", Object.assign({ cx: b.x + b.w / 2, cy: b.y + b.h / 2, r: b.w / 2 + 12 }, a), fig)
        : X.svg("rect", Object.assign({ x: b.x - 12, y: b.y - 12, width: b.w + 24, height: b.h + 24, rx: 24 }, a), fig));
    });
    tAnillo = setTimeout(() => { anillos.forEach((n) => n.remove()); anillos = []; }, 2800);
  }
  X.fases.on(() => { if (anillos.length && !anillo.propio) anillo([]); });
  function irALamina(pieza) {
    const cajas = cajasDe(pieza);
    if (!X.tabs.go(["metodologia", "recorrido"])) return;
    anillo.propio = true;                                       // el cambio de fase que sigue no tiene que borrar la marca
    if (cajas.length && !X.fases.all()) {
      const idx = X.fases.list.findIndex((f) => f.k === cajas[0].fase);
      if (idx > X.fases.cur()) X.fases.go(idx);
    }
    if (!resaltar(pieza)) anillo(cajas);
    anillo.propio = false;
    const fig = X.fig();
    aLaVista(fig && (fig.closest(".plate") || fig));
  }

  /* ================= 21. Ecuación clicable ================= */
  // Chips con cada término al pie de la ecuación grande; el chip abre su explicación, su forma y dónde está en el paper.
  // Además, cada término queda marcado dentro de la propia ecuación (\class de MathJax): pasar por el chip lo ilumina y tocarlo en la ecuación abre el chip.
  let chipsRoot = null, abierto = -1;
  const T_DE = (i) => TERMINOS.find((t) => t.i === i) || null;
  const gruposEq = (i) => { const c = document.getElementById("eq-card"); return c ? Array.from(c.querySelectorAll(i == null ? '[class^="mc-eqt-"]' : `.mc-eqt-${i}`)) : []; };
  function marcarEq(clase, i) {
    gruposEq().forEach((g) => g.classList.remove(clase));
    if (i != null && i >= 0) gruposEq(i).forEach((g) => g.classList.add(clase));
  }
  function abrirTermino(i, o) {
    o = o || {};
    if (!chipsRoot) return;
    const t = i >= 0 ? T_DE(i) : null, det = chipsRoot.querySelector(".mc-detalle"), pista = chipsRoot.querySelector(".mc-pista");
    const antes = abierto >= 0 ? T_DE(abierto) : null;
    abierto = t ? t.i : -1;
    chipsRoot.querySelectorAll(".mc-chip").forEach((b) => b.setAttribute("aria-expanded", String(Number(b.dataset.i) === abierto)));
    marcarEq("mc-sel", abierto);
    if (!t) {
      det.hidden = true;
      pista.hidden = false;
      if (antes && antes.pieza != null) resaltar(null);
      return;
    }
    const cajas = t.pieza != null ? cajasDe(t.pieza) : [];
    det.hidden = false;
    pista.hidden = true;
    det.setAttribute("data-i", t.i);
    det.innerHTML = `
      <div class="mc-detalle-sim"><span class="mc-tex"></span></div>
      <div class="mc-detalle-cuerpo">
        <p class="mc-detalle-que">${t.que ? rich(t.que) : "Sin explicación en el blueprint."}</p>
        <dl class="mc-dl">
          ${t.forma ? `<dt>Forma</dt><dd><span class="mc-forma" data-forma="${att(t.forma)}">${rich(t.forma)}</span></dd>` : ""}
          ${t.donde ? `<dt>Dónde</dt><dd><span class="pg">${esc(t.donde)}</span></dd>` : ""}
          ${cajas.length ? `<dt>Lámina</dt><dd><button type="button" class="mc-link mc-ver-lamina">${rich(cajas.map(nombreCaja).join(", "))}</button></dd>` : ""}
        </dl>
      </div>
      <button type="button" class="mc-cerrar" aria-label="Cerrar la explicación"><span aria-hidden="true">×</span></button>`;
    mate(det.querySelector(".mc-tex"), t.tex, { display: true });
    if (t.pieza != null) resaltar(t.pieza); else if (antes && antes.pieza != null) resaltar(null);
    if (o.foco) { const b = chipsRoot.querySelector(`.mc-chip[data-i="${t.i}"]`); if (b) b.focus({ preventScroll: true }); }
  }
  function construirChips() {
    const eq = document.getElementById("eq-card");
    const host = (eq && X.slot("ecuacion-card")) || (eq ? eq.closest(".card") || eq.parentNode : X.slot("ecuacion-extra"));
    if (!TERMINOS.length || !host) return;
    chipsRoot = nodo(`<div class="mc-chips" data-mejora="21">
        <span class="mc-rotulo" id="mc-chips-t">Términos</span>
        <div class="mc-chips-fila" role="group" aria-labelledby="mc-chips-t">
          ${TERMINOS.map((t) => `<button type="button" class="mc-chip" data-i="${t.i}" aria-expanded="false" aria-controls="mc-detalle"${t.pieza != null ? ' data-pieza="1"' : ""}><span class="mc-tex"></span></button>`).join("")}
        </div>
        <p class="mc-pista">Tocá un término para ver qué es y qué forma tiene.</p>
        <div class="mc-detalle" id="mc-detalle" role="region" aria-live="polite" aria-label="Explicación del término" hidden></div>
      </div>`);
    host.appendChild(chipsRoot);
    TERMINOS.forEach((t) => mate(chipsRoot.querySelector(`.mc-chip[data-i="${t.i}"] .mc-tex`), t.tex));
    const deChip = (e) => { const b = e.target.closest && e.target.closest(".mc-chip"); return b ? Number(b.dataset.i) : null; };
    chipsRoot.addEventListener("click", (e) => {
      const i = deChip(e);
      if (i != null) return abrirTermino(i === abierto ? -1 : i);
      if (e.target.closest(".mc-cerrar")) { const era = abierto; abrirTermino(-1); const b = chipsRoot.querySelector(`.mc-chip[data-i="${era}"]`); if (b) b.focus(); return; }
      if (e.target.closest(".mc-ver-lamina")) { const t = T_DE(abierto); if (t) irALamina(t.pieza); }
    });
    chipsRoot.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || abierto < 0) return;
      e.stopPropagation();
      const era = abierto;
      abrirTermino(-1);
      const b = chipsRoot.querySelector(`.mc-chip[data-i="${era}"]`);
      if (b) b.focus();
    });
    chipsRoot.addEventListener("mouseover", (e) => marcarEq("mc-on", deChip(e)));
    chipsRoot.addEventListener("mouseleave", () => marcarEq("mc-on", null));
    chipsRoot.addEventListener("focusin", (e) => marcarEq("mc-on", deChip(e)));
    chipsRoot.addEventListener("focusout", () => marcarEq("mc-on", null));
    if (eq && E && str(E.tex)) ecuacionViva(eq, str(E.tex));
  }

  // Parte un símbolo como «\text{Text},\ \text{Code}» en sus piezas (comas de nivel 0) y separa el nombre de una función: «\mathrm{Enc}(\cdot)» → \mathrm{Enc}.
  function partesDe(tex) {
    const partes = [];
    let d = 0, cur = "";
    for (let i = 0; i < tex.length; i++) {
      const c = tex[i];
      if (c === "\\") { cur += c + (tex[i + 1] || ""); i++; continue; }
      if (c === "{" || c === "(" || c === "[") d++; else if (c === "}" || c === ")" || c === "]") d--;
      if (c === "," && d === 0) { partes.push(cur); cur = ""; } else cur += c;
    }
    partes.push(cur);
    return partes.map((p) => p.replace(/^(?:\s|\\[ ,;:!]|\\q?quad)+|(?:\s|\\[ ,;:!]|\\q?quad)+$/g, "")).filter(Boolean);
  }
  function patrones() {
    const P = [];
    TERMINOS.forEach((t) => {
      partesDe(t.tex).forEach((p) => {
        let s = p, fn = false;
        const m = /^(.*?)\s*\((?:\s|,|\\cdot|\\bullet|\\,|\\;|\\ |·|-)*\)$/.exec(s);
        if (m && m[1]) { s = m[1].trim(); fn = true; }
        if (s && !P.some((q) => q.s === s)) P.push({ s, fn, i: t.i });
      });
    });
    return P.sort((a, b) => b.s.length - a.s.length);
  }
  // Devuelve el TeX de la ecuación con cada aparición de un término envuelta en \class{mc-eqt-<i>}{…}, o null si no encontró ninguna.
  const SIN_MATE = /^(text|textbf|textit|textrm|textsf|texttt|mbox|hbox|operatorname|begin|end|color|textcolor|label|tag|class|cssId|style|href)$/;
  function envolver(tex, P) {
    const letra = (c) => /[A-Za-z]/.test(c || "");
    const finGrupo = (j) => {                                   // dónde termina el {…} que empieza en j
      while (tex[j] === " ") j++;
      if (tex[j] !== "{") return j;
      for (let d = 0; j < tex.length; j++) { if (tex[j] === "\\") { j++; continue; } if (tex[j] === "{") d++; else if (tex[j] === "}" && --d === 0) return j + 1; }
      return tex.length;
    };
    let out = "", i = 0, n = 0;
    while (i < tex.length) {
      let hit = null;
      for (let k = 0; k < P.length && !hit; k++) {
        const p = P[k];
        if (!tex.startsWith(p.s, i)) continue;
        const prev = tex[i - 1], next = tex[i + p.s.length];
        if (letra(p.s[0]) && (letra(prev) || prev === "\\")) continue;
        if (letra(p.s[p.s.length - 1]) && letra(next)) continue;
        if (p.fn && !/^\s*(?:\\(?:big|Big|bigg|Bigg|left)l?\s*)?\(/.test(tex.slice(i + p.s.length))) continue;
        hit = p;
      }
      if (hit) { out += `\\class{mc-eqt-${hit.i}}{${hit.s}}`; i += hit.s.length; n++; continue; }
      if (tex[i] === "\\") {                                    // un comando se copia entero; si su argumento no es matemática, también
        const m = /^\\([A-Za-z]+|.)?/.exec(tex.slice(i));
        let j = i + m[0].length;
        if (SIN_MATE.test(m[1] || "")) j = finGrupo(j);
        out += tex.slice(i, j);
        i = j;
        continue;
      }
      out += tex[i++];
    }
    return n ? out : null;
  }
  function ecuacionViva(eq, tex) {
    const vivo = envolver(tex, patrones());
    if (!vivo) return;
    X.tex(vivo, true).then((svg) => {
      const cont = eq.querySelector("mjx-container"), viejo = cont && cont.querySelector(":scope > svg");
      if (!svg || !viejo || svg.querySelector('[data-mjx-error], [data-mml-node="merror"]') || !svg.querySelector('[class^="mc-eqt-"]')) return;
      svg.classList.add("mc-eq-svg");
      cont.replaceChild(svg, viejo);
      eq.setAttribute("data-mc-viva", "1");
      const deG = (e) => { const g = e.target.closest && e.target.closest('[class^="mc-eqt-"]'); const m = g && eq.contains(g) && /mc-eqt-(\d+)/.exec(g.getAttribute("class") || ""); return m ? Number(m[1]) : null; };
      const chipOn = (i) => chipsRoot.querySelectorAll(".mc-chip").forEach((b) => b.classList.toggle("mc-on", i != null && Number(b.dataset.i) === i));
      eq.addEventListener("click", (e) => { const i = deG(e); if (i != null) { abrirTermino(i === abierto ? -1 : i); aLaVista(chipsRoot.querySelector(".mc-detalle")); } });
      eq.addEventListener("mouseover", (e) => { const i = deG(e); marcarEq("mc-on", i); chipOn(i); });
      eq.addEventListener("mouseleave", () => { marcarEq("mc-on", null); chipOn(null); });
      // La zona sensible de cada término es su caja, no solo el trazo de las letras; se mide cuando la ecuación ya se ve.
      conAncho(eq, () => gruposEq().forEach((g) => {
        if (g.querySelector(":scope > .mc-eq-hit")) return;
        let bb = null;
        try { bb = g.getBBox(); } catch (e) { bb = null; }
        if (!bb || !(bb.width > 0)) return;
        const pad = 70, r = X.svg("rect", { class: "mc-eq-hit", x: bb.x - pad, y: bb.y - pad, width: bb.width + 2 * pad, height: bb.height + 2 * pad, rx: 110 });
        g.insertBefore(r, g.firstChild);
      }));
      marcarEq("mc-sel", abierto);
      const p = chipsRoot.querySelector(".mc-pista");
      if (p) p.textContent = "Tocá un término, acá o en la ecuación, para ver qué es y qué forma tiene.";
    });
  }

  /* ================= 24. Columna «Forma» en la tabla de términos ================= */
  function columnaForma() {
    if (!TERMINOS.some((t) => t.forma)) return;
    const card = document.getElementById("eq-terminos"), table = card && card.querySelector("table");
    const head = table && table.querySelector("tr"), ths = head ? head.querySelectorAll("th") : [];
    if (ths.length < 2 || head.querySelector(".mc-forma-th")) return;
    const th = document.createElement("th");
    th.className = "mc-forma-th";
    th.textContent = "Forma";
    th.setAttribute("data-mejora", "24");
    head.insertBefore(th, ths[ths.length - 1]);
    table.querySelectorAll("tr[data-i]").forEach((tr) => {
      const t = T_DE(Number(tr.getAttribute("data-i"))), td = document.createElement("td");
      td.className = "mc-forma-td";
      if (t && t.forma) { td.setAttribute("data-forma", t.forma); td.innerHTML = `<span class="mc-forma">${rich(t.forma)}</span>`; }
      else td.innerHTML = '<span class="mc-nada" title="El blueprint no indica la forma">—</span>';
      tr.insertBefore(td, tr.lastElementChild);
    });
  }

  /* ================= 23. Intuición ================= */
  function intuicion() {
    const pasos = lista(E && E.intuicion).map(str).filter(Boolean);
    if (!pasos.length) return null;
    return nodo(`<section class="card mc-intu" data-mejora="23"><h2>Intuición</h2>
        <ol class="mc-intu-pasos">${pasos.map((p, i) => `<li><span class="mc-intu-n" aria-hidden="true">${i + 1}</span><p>${rich(p)}</p></li>`).join("")}</ol>
      </section>`);
  }

  /* ================= 22. Ejemplo numérico ================= */
  // Cada tipo (coseno, softmax, mse, atencion) declara sus deslizadores y devuelve los pasos de la cuenta: { k, t, f, tex, v }.
  // f es la fórmula general (fija) y tex la misma línea con números (se rehace en cada movimiento). v es el valor con todos sus decimales;
  // en pantalla va redondeado a 3, con «≈» cuando el redondeo cambia algo. Todo se calcula desde los deslizadores, nunca desde lo redondeado.
  const num = (v) => typeof v === "number" && isFinite(v);
  const vec = (v) => (Array.isArray(v) && v.length >= 1 && v.length <= 8 && v.every(num) ? v.slice() : null);
  const matriz = (v, n) => {                                    // n filas de d números; admite la lista plana
    if (!Array.isArray(v) || !v.length) return null;
    let m = v;
    if (v.every(num)) { if (v.length % n) return null; const d = v.length / n; m = Array.from({ length: n }, (_, r) => v.slice(r * d, r * d + d)); }
    return m.length === n && m.every((f) => vec(f) && f.length === m[0].length && f.length <= 4) ? m.map((f) => f.slice()) : null;
  };
  const suma = (a) => a.reduce((s, x) => s + x, 0);
  const ex3 = (v) => Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6;
  const todos = (a) => a.every(ex3);
  function f3(v) {                                              // 3 decimales; notación científica cuando el número no entra
    if (!isFinite(v)) return v > 0 ? "\\infty" : v < 0 ? "-\\infty" : "\\text{no definido}";
    const a = Math.abs(v);
    if (a < 0.0005) return "0.000";
    if (a >= 1e5) return cient(v);
    return v.toFixed(3);
  }
  function cient(v) { const e = Math.floor(Math.log10(Math.abs(v))), m = v / Math.pow(10, e); return `${m.toFixed(3)}\\times 10^{${e}}`; }
  const fv = (v) => String(+(+v).toFixed(2));                   // valor de un deslizador, sin ceros de más
  const par = (s) => (String(s).charAt(0) === "-" ? `(${s})` : String(s));
  const rel = (ok) => (ok ? "=" : "\\approx");
  const AZ = (s) => `\\textcolor{azul}{${s}}`, MG = (s) => `\\textcolor{magenta}{${s}}`;
  const tupla = (a) => `\\left(${a.map((x) => `{${x}}`).join(",\\ ")}\\right)`;   // cada elemento en su grupo: así un «−» inicial es signo y no resta
  const paso = (a) => ([0.1, 0.05, 0.01].find((p) => a.every((v) => Math.abs(v / p - Math.round(v / p)) < 1e-6)) || 0.01);
  const tope = (a, min) => Math.max(min, Math.ceil(Math.max.apply(null, a.map(Math.abs))));
  const grilla = (a, p) => a.map((v) => +(Math.round(v / p) * p).toFixed(2));

  const TIPOS = {
    coseno: {
      inicio(ej) {
        const a = vec(ej.a), b = vec(ej.b);
        if (!a || !b || a.length !== b.length) return null;
        const R = tope(a.concat(b), 1), p = paso(a.concat(b));
        const et = lista(ej.etiquetas).map(str);
        return { st: { a: grilla(a, p), b: grilla(b, p) }, lambda: num(ej.lambda) ? ej.lambda : null,
          grupos: [{ k: "a", tex: "\\mathbf{a}", nombre: et[0], color: "azul", min: -R, max: R, step: p }, { k: "b", tex: "\\mathbf{b}", nombre: et[1], color: "magenta", min: -R, max: R, step: p }] };
      },
      pasos(st, cfg) {
        const a = st.a, b = st.b, dot = suma(a.map((x, i) => x * b[i])), sa = suma(a.map((x) => x * x)), sb = suma(b.map((x) => x * x));
        const na = Math.sqrt(sa), nb = Math.sqrt(sb), def = na > 0 && nb > 0;
        const cos = def ? Math.max(-1, Math.min(1, dot / (na * nb))) : NaN, d = 1 - cos;
        const norma = (k, s, col, v, s2, n) => ({ k, t: `Norma de ${s}`, f: `\\lVert ${col(`\\mathbf{${s}}`)} \\rVert = \\sqrt{\\textstyle\\sum_i ${col(`${s}_i^{\\,2}`)}}`,
          tex: `= \\sqrt{${v.map((x) => `${col(par(fv(x)))}^2`).join(" + ")}} ${rel(ex3(s2))} \\sqrt{${f3(s2)}} ${rel(ex3(s2) && ex3(n))} ${f3(n)}`, v: n });
        const P = [
          { k: "punto", t: "Producto punto", f: `${AZ("\\mathbf{a}")} \\cdot ${MG("\\mathbf{b}")} = \\textstyle\\sum_i ${AZ("a_i")}\\,${MG("b_i")}`,
            tex: `= ${a.map((x, i) => `${AZ(par(fv(x)))} \\times ${MG(par(fv(b[i])))}`).join(" + ")} ${rel(ex3(dot))} ${f3(dot)}`, v: dot },
          norma("norma-a", "a", AZ, a, sa, na), norma("norma-b", "b", MG, b, sb, nb),
          { k: "coseno", t: "Coseno", f: `\\cos(${AZ("\\mathbf{a}")}, ${MG("\\mathbf{b}")}) = \\frac{${AZ("\\mathbf{a}")} \\cdot ${MG("\\mathbf{b}")}}{\\lVert ${AZ("\\mathbf{a}")} \\rVert\\,\\lVert ${MG("\\mathbf{b}")} \\rVert}`,
            tex: def ? `${rel(todos([dot, na, nb]))} \\frac{${f3(dot)}}{${f3(na)} \\times ${f3(nb)}} ${rel(todos([dot, na, nb, cos]))} ${f3(cos)}` : "\\text{no está definido: un vector tiene norma } 0", v: cos },
          { k: "distancia", t: "Distancia", f: `d = 1 - \\cos(${AZ("\\mathbf{a}")}, ${MG("\\mathbf{b}")})`,
            tex: def ? `${rel(ex3(cos))} 1 - ${par(f3(cos))} ${rel(ex3(cos))} ${f3(d)}` : "\\text{no está definida}", v: d },
        ];
        if (cfg.lambda != null) P.push({ k: "perdida", t: "Peso λ", f: "\\lambda \\times d", tex: def ? `${rel(ex3(d))} ${par(fv(cfg.lambda))} \\times ${f3(d)} ${rel(ex3(d) && ex3(cfg.lambda * d))} ${f3(cfg.lambda * d)}` : "\\text{no está definido}", v: cfg.lambda * d });
        const fin = P[P.length - 1];
        return { pasos: P, res: { tex: cfg.lambda != null ? "\\lambda \\times d" : "d", v: fin.v, lee: "0: misma dirección · 1: perpendiculares · 2: direcciones opuestas" + (cfg.lambda != null ? " (antes de multiplicar por λ)" : "") },
          viz: { tipo: "angulo", na, nb, cos, def } };
      },
    },
    softmax: {
      inicio(ej) {
        const a = vec(ej.a);
        if (!a) return null;
        const et = lista(ej.etiquetas).map(str), R = tope(a, 3);
        const T = num(ej.temperatura) && ej.temperatura > 0 ? grilla([Math.min(5, Math.max(0.25, ej.temperatura))], 0.05)[0] : 1;
        return { st: { a: grilla(a, paso(a)), t: T }, et: a.map((_, i) => et[i] || `clase ${i + 1}`),
          grupos: [{ k: "a", tex: "\\mathbf{z}", nombre: "logits", color: "azul", min: -R, max: R, step: paso(a), nombres: a.map((_, i) => et[i] || "") }],
          sueltos: [{ k: "t", id: "t", tex: "T", nombre: "temperatura", min: 0.25, max: 5, step: 0.05 }] };
      },
      pasos(st, cfg) {
        const z = st.a, T = st.t, u = z.map((x) => x / T), e = u.map(Math.exp), Z = suma(e), p = e.map((x) => x / Z);
        const k = p.indexOf(Math.max.apply(null, p));
        return { pasos: [
          { k: "escala", t: "Temperatura", f: `u_i = \\frac{${AZ("z_i")}}{T}`, tex: `= ${tupla(z.map((x) => `\\tfrac{${AZ(fv(x))}}{${fv(T)}}`))} ${rel(todos(u))} ${tupla(u.map(f3))}`, v: u },
          { k: "exp", t: "Exponencial", f: "e^{u_i}", tex: `${rel(todos(u) && todos(e))} ${tupla(e.map(f3))}`, v: e },
          { k: "suma", t: "Suma", f: "Z = \\textstyle\\sum_j e^{u_j}", tex: `${rel(todos(e))} ${e.map(f3).join(" + ")} ${rel(todos(e) && ex3(Z))} ${f3(Z)}`, v: Z },
          { k: "prob", t: "Probabilidades", f: "p_i = \\frac{e^{u_i}}{Z}", tex: `${rel(todos(e) && ex3(Z))} ${tupla(e.map((x) => `\\tfrac{${f3(x)}}{${f3(Z)}}`))} ${rel(todos(e) && ex3(Z) && todos(p))} ${tupla(p.map(f3))}`, v: p },
          { k: "control", t: "Comprobación", f: "\\textstyle\\sum_i p_i", tex: `${rel(todos(p))} ${p.map(f3).join(" + ")} ${rel(todos(p))} ${f3(suma(p))}`, v: suma(p) },
        ], res: { tex: `p_{${k + 1}}`, v: p[k], lee: `La más probable es «${cfg.et[k]}». Con T chica la distribución se concentra en el logit mayor; con T grande se empareja.` },
          viz: { tipo: "barras", items: p.map((x, i) => ({ t: cfg.et[i], v: x })), max: 1, nombre: "Probabilidad de cada clase" } };
      },
    },
    mse: {
      inicio(ej) {
        const a = vec(ej.a), b = vec(ej.b);
        if (!a || !b || a.length !== b.length) return null;
        const R = tope(a.concat(b), 1), p = paso(a.concat(b)), et = lista(ej.etiquetas).map(str);
        return { st: { a: grilla(a, p), b: grilla(b, p) }, lambda: num(ej.lambda) ? ej.lambda : null,
          grupos: [{ k: "a", tex: "\\hat{\\mathbf{y}}", nombre: et[0] || "predicción", color: "azul", min: -R, max: R, step: p, sim: "\\hat{y}" }, { k: "b", tex: "\\mathbf{y}", nombre: et[1] || "objetivo", color: "magenta", min: -R, max: R, step: p, sim: "y" }] };
      },
      pasos(st, cfg) {
        const a = st.a, b = st.b, n = a.length, e = a.map((x, i) => x - b[i]), c = e.map((x) => x * x), S = suma(c), m = S / n;
        const P = [
          { k: "dif", t: "Diferencias", f: `e_i = ${AZ("\\hat{y}_i")} - ${MG("y_i")}`, tex: `= ${tupla(a.map((x, i) => `${AZ(fv(x))} - ${MG(par(fv(b[i])))}`))} ${rel(todos(e))} ${tupla(e.map(f3))}`, v: e },
          { k: "cuad", t: "Cuadrados", f: "e_i^{\\,2}", tex: `${rel(todos(e) && todos(c))} ${tupla(c.map(f3))}`, v: c },
          { k: "suma", t: "Suma", f: "\\textstyle\\sum_i e_i^{\\,2}", tex: `${rel(todos(c))} ${c.map(f3).join(" + ")} ${rel(todos(c) && ex3(S))} ${f3(S)}`, v: S },
          { k: "media", t: "Promedio", f: "\\mathrm{MSE} = \\frac{1}{n} \\textstyle\\sum_i e_i^{\\,2}", tex: `${rel(ex3(S))} \\frac{${f3(S)}}{${n}} ${rel(ex3(S) && ex3(m))} ${f3(m)}`, v: m },
        ];
        if (cfg.lambda != null) P.push({ k: "perdida", t: "Peso λ", f: "\\lambda \\times \\mathrm{MSE}", tex: `${rel(ex3(m))} ${par(fv(cfg.lambda))} \\times ${f3(m)} ${rel(ex3(m) && ex3(cfg.lambda * m))} ${f3(cfg.lambda * m)}`, v: cfg.lambda * m });
        return { pasos: P, res: { tex: cfg.lambda != null ? "\\lambda \\times \\mathrm{MSE}" : "\\mathrm{MSE}", v: P[P.length - 1].v, lee: "0: los dos vectores son iguales. Elevar al cuadrado hace que un error grande pese mucho más que varios chicos." },
          viz: { tipo: "barras", items: c.map((x, i) => ({ t: `componente ${i + 1}`, v: x })), max: Math.max(1e-9, Math.max.apply(null, c)), nombre: "Error al cuadrado de cada componente" } };
      },
    },
    atencion: {
      inicio(ej) {
        const q = matriz(ej.a, 3), k = ej.b == null ? (q ? q.map((f) => f.slice()) : null) : matriz(ej.b, 3);
        if (!q || !k || q[0].length !== k[0].length) return null;
        const planos = [].concat.apply([], q.concat(k)), R = tope(planos, 2), p = paso(planos), et = lista(ej.etiquetas).map(str);
        return { st: { a: q.map((f) => grilla(f, p)), b: k.map((f) => grilla(f, p)), fila: 0 }, causal: ej.causal === true, et: [0, 1, 2].map((i) => et[i] || `token ${i + 1}`),
          grupos: [{ k: "a", tex: "Q", nombre: "consultas", color: "azul", min: -R, max: R, step: p, filas: "q" }, { k: "b", tex: "K", nombre: "claves", color: "magenta", min: -R, max: R, step: p, filas: "k" }] };
      },
      pasos(st, cfg) {
        const Q = st.a, K = st.b, d = Q[0].length, r = st.fila, raiz = Math.sqrt(d);
        const ve = (i, j) => !cfg.causal || j <= i;             // con máscara causal, la fila i solo mira las columnas j ≤ i
        const P0 = Q.map((q) => K.map((k) => suma(q.map((x, c) => x * k[c]))));
        const S = P0.map((f, i) => f.map((x, j) => (ve(i, j) ? x / raiz : -Infinity)));
        const Ex = S.map((f) => f.map((x) => (x === -Infinity ? 0 : Math.exp(x)))), Z = Ex.map(suma), W = Ex.map((f, i) => f.map((x) => x / Z[i]));
        const mat = (M) => `\\begin{pmatrix} ${M.map((f) => f.map(f3).join(" & ")).join(" \\\\ ")} \\end{pmatrix}`;
        const n = r + 1, vis = [0, 1, 2].filter((j) => ve(r, j));
        return { pasos: [
          { k: "puntajes", t: "Puntajes", f: `S = \\frac{${AZ("Q")}\\,${MG("K")}^{\\top}}{\\sqrt{d}}`, tex: `${rel(S.every((f) => todos(f.filter(isFinite))))} ${mat(S)}`, v: S },
          { k: "fila-punto", t: `Fila ${n}: producto punto`, f: `${AZ(`q_{${n}}`)} \\cdot ${MG("k_j")} = \\textstyle\\sum_c ${AZ(`q_{${n}c}`)}\\,${MG("k_{jc}")}`,
            tex: K.map((k, j) => `${AZ(`q_{${n}}`)} \\cdot ${MG(`k_{${j + 1}}`)} = ${Q[r].map((x, c) => `${AZ(par(fv(x)))} \\times ${MG(par(fv(k[c])))}`).join(" + ")} ${rel(ex3(P0[r][j]))} ${f3(P0[r][j])}`), v: P0[r] },
          { k: "fila-escala", t: `Fila ${n}: escala${cfg.causal ? " y máscara" : ""}`, f: `s_{${n}j} = \\frac{${AZ(`q_{${n}}`)} \\cdot ${MG("k_j")}}{\\sqrt{${d}}}`,
            tex: `${rel(todos(S[r].filter(isFinite)))} ${tupla(S[r].map(f3))}`, v: S[r] },
          { k: "fila-softmax", t: `Fila ${n}: softmax`, f: `\\alpha_{${n}j} = \\frac{e^{s_{${n}j}}}{\\sum_m e^{s_{${n}m}}}`,
            tex: `\\approx \\frac{${tupla(Ex[r].map(f3))}}{${vis.map((j) => f3(Ex[r][j])).join(" + ")}} ${rel(todos(W[r]))} ${tupla(W[r].map(f3))}`, v: W[r] },
          { k: "pesos", t: "Pesos de atención", f: "A = \\mathrm{softmax}_{\\text{por fila}}(S)", tex: `${rel(W.every(todos))} ${mat(W)}`, v: W },
        ], res: { tex: `\\textstyle\\sum_j \\alpha_{${n}j}`, v: suma(W[r]), lee: `Cada fila suma 1: es cuánto mira «${cfg.et[r]}» a cada token${cfg.causal ? "; con máscara causal no puede mirar a los que vienen después" : ""}.` },
          viz: { tipo: "matriz", W, fila: r, et: cfg.et, ve } };
      },
    },
  };

  // Corta una línea «= a + b ≈ c» en tramos «= a + b» y «≈ c», por las relaciones que están fuera de llaves y paréntesis:
  // así, en una pantalla angosta, el resultado baja a otro renglón en vez de quedar tapado.
  function tramosDe(tex) {
    const out = [];
    let d = 0, desde = 0;
    for (let i = 0; i < tex.length; i++) {
      const c = tex[i];
      if (c === "{" || c === "(") d++; else if (c === "}" || c === ")") d--;
      else if (c === "\\") {
        const m = /^\\([A-Za-z]+|.)?/.exec(tex.slice(i)), k = m[1] || "";
        if (k === "left" || k === "begin") d++; else if (k === "right" || k === "end") d--;
        if (k === "approx" && d === 0 && i > desde) { out.push(tex.slice(desde, i)); desde = i; }
        i += m[0].length - 1;
      }
      if (c === "=" && d === 0 && i > desde) { out.push(tex.slice(desde, i)); desde = i; }
    }
    out.push(tex.slice(desde));
    return out.map((t) => t.trim()).filter(Boolean);
  }

  function ejemplo() {
    const ej = obj(E && E.ejemplo), tipo = ej && TIPOS[ej.tipo];
    if (!tipo) return null;
    const cfg = tipo.inicio(ej);
    if (!cfg) return null;
    const inicial = JSON.stringify(cfg.st);
    let st = cfg.st;
    const root = nodo(`<section class="card mc-ej" data-mejora="22" data-tipo="${att(ej.tipo)}">
        <div class="mc-ej-cab"><h2>Ejemplo numérico</h2><button type="button" class="btn mc-ej-reset">Restablecer</button></div>
        ${str(ej.titulo) ? `<p class="mc-ej-titulo">${rich(str(ej.titulo))}</p>` : ""}
        <p class="small">Números de juguete, elegidos para seguir la cuenta a mano: no son cifras del paper. Mové un deslizador y la cuenta se rehace.</p>
        <div class="mc-ej-cuerpo">
          <div class="mc-ej-ctl"><div class="mc-ej-grupos"></div><figure class="mc-ej-viz"></figure></div>
          <div class="mc-ej-cuenta">
            <ol class="mc-pasos"></ol>
            <div class="mc-res"><span class="mc-rotulo">Resultado</span><div class="mc-res-linea"><span class="mc-tex mc-res-sim"></span><span class="mc-res-rel" aria-hidden="true">=</span><b class="mc-res-v" data-res></b></div><p class="mc-res-lee"></p></div>
          </div>
        </div>
        <p class="small mc-ej-pie">Cada línea se calcula con todos los decimales y se muestra redondeada a 3; por eso «≈» donde el redondeo cambia el último dígito.</p>
        ${str(ej.nota) ? `<p class="small mc-ej-nota">${rich(str(ej.nota))}</p>` : ""}
        <span class="sr-only" aria-live="polite" data-mc-vivo></span>
      </section>`);
    const gruposEl = root.querySelector(".mc-ej-grupos"), ol = root.querySelector(".mc-pasos"), viz = root.querySelector(".mc-ej-viz");
    const entradas = [];                                        // { input, out, get, set }
    let pend = false;
    const programar = () => { if (pend) return; pend = true; (window.requestAnimationFrame || setTimeout)(() => { pend = false; pintar(); }); };

    function deslizador(id, etiquetaTex, etiquetaTxt, g, get, set) {
      const dec = g.step >= 0.1 ? 1 : 2;
      const fila = nodo(`<div class="mc-sl"><label for="${id}"><span class="mc-tex"></span></label><input type="range" id="${id}" min="${g.min}" max="${g.max}" step="${g.step}" value="${get()}"><output for="${id}"></output></div>`);
      const input = fila.querySelector("input"), out = fila.querySelector("output");
      mate(fila.querySelector(".mc-tex"), etiquetaTex, { texto: etiquetaTxt });
      const mostrar = () => { out.textContent = get().toFixed(dec).replace("-", "−"); };
      input.addEventListener("input", () => { set(Number(input.value)); mostrar(); programar(); });
      input.addEventListener("change", () => { const v = root.querySelector("[data-mc-vivo]"), r = root.querySelector("[data-res]"); if (v && r) v.textContent = `Resultado: ${r.textContent}`; });
      entradas.push({ input, mostrar, get });
      mostrar();
      return fila;
    }
    lista(cfg.grupos).forEach((g) => {
      const fs = nodo(`<fieldset class="mc-vec mc-${g.color}"><legend><span class="mc-tex"></span>${g.nombre ? `<span class="mc-vec-n">${rich(g.nombre)}</span>` : ""}</legend></fieldset>`);
      mate(fs.querySelector(".mc-tex"), g.tex);
      const sim = g.sim || (g.filas ? g.filas : g.tex.replace(/\\mathbf\{(\w)\}/, "$1"));
      if (g.filas) {                                            // matriz: una fila de deslizadores por token
        st[g.k].forEach((f, r) => {
          const bloque = nodo(`<div class="mc-vec-fila"><span class="mc-vec-t">${esc(cfg.et[r])}</span></div>`);
          f.forEach((_, c) => bloque.appendChild(deslizador(`mc-ej-${g.k}-${r}-${c}`, `${sim}_{${r + 1}${c + 1}}`, `${sim}${r + 1}${c + 1}`, g, () => st[g.k][r][c], (v) => { st[g.k][r][c] = v; })));
          fs.appendChild(bloque);
        });
      } else {
        st[g.k].forEach((_, i) => {
          const fila = deslizador(`mc-ej-${g.k}-${i}`, `${sim}_{${i + 1}}`, `${aTexto(sim)}${i + 1}`, g, () => st[g.k][i], (v) => { st[g.k][i] = v; });
          if (g.nombres && g.nombres[i]) fila.querySelector("label").appendChild(nodo(`<span class="mc-sl-n">${esc(g.nombres[i])}</span>`));
          fs.appendChild(fila);
        });
      }
      gruposEl.appendChild(fs);
    });
    lista(cfg.sueltos).forEach((g) => {
      const fs = nodo(`<fieldset class="mc-vec mc-suelto"><legend><span class="mc-tex"></span><span class="mc-vec-n">${esc(g.nombre)}</span></legend></fieldset>`);
      mate(fs.querySelector(".mc-tex"), g.tex);
      fs.appendChild(deslizador(`mc-ej-${g.id}`, g.tex, aTexto(g.tex), g, () => st[g.k], (v) => { st[g.k] = v; }));
      gruposEl.appendChild(fs);
    });

    const lineas = {};                                          // k → { li, f, vivo, tex }
    function pintar() {
      const R = tipo.pasos(st, cfg);
      R.pasos.forEach((p) => {
        let L = lineas[p.k];
        if (!L) {
          const li = nodo(`<li class="mc-paso" data-paso="${att(p.k)}"><span class="mc-paso-t"></span><div class="mc-paso-m"><div class="mc-formula mc-tex"></div><div class="mc-linea"></div></div></li>`);
          ol.appendChild(li);
          L = lineas[p.k] = { li, t: li.querySelector(".mc-paso-t"), f: li.querySelector(".mc-formula"), vivo: li.querySelector(".mc-linea"), tex: null, ftex: null };
        }
        if (L.t.textContent !== p.t) L.t.textContent = p.t;
        if (L.ftex !== p.f) { L.ftex = p.f; mate(L.f, p.f, { display: true }); }
        const lista2 = Array.isArray(p.tex), clave = lista2 ? p.tex.join("\n") : p.tex;   // una lista = varias cuentas cortas, una por renglón si hace falta
        if (L.tex !== clave) {
          L.tex = clave;
          const tramos = lista2 ? p.tex : tramosDe(p.tex);
          L.vivo.classList.toggle("mc-linea-lista", lista2);
          while (L.vivo.children.length > tramos.length) L.vivo.lastElementChild.remove();
          tramos.forEach((t, i) => {
            const sp = L.vivo.children[i] || L.vivo.appendChild(nodo('<span class="mc-tramo mc-tex"></span>'));
            if (sp.getAttribute("data-tex") !== t) { sp.setAttribute("data-tex", t); mate(sp, t, { display: true, mudo: true }); }
          });
          L.vivo.setAttribute("role", "img");
          L.vivo.setAttribute("aria-label", lista2 ? p.tex.map(aTexto).join("; ") : aTexto(p.tex));
        }
        L.vivo.setAttribute("data-v", JSON.stringify(p.v, (k, v) => (typeof v === "number" && !isFinite(v) ? String(v) : v)));
      });
      const rv = root.querySelector(".mc-res-v"), rs = root.querySelector(".mc-res-sim"), rr = root.querySelector(".mc-res-rel");
      if (rs.getAttribute("data-tex") !== R.res.tex) { rs.setAttribute("data-tex", R.res.tex); mate(rs, R.res.tex); }
      const def = isFinite(R.res.v);
      rr.textContent = def ? (ex3(R.res.v) ? "=" : "≈") : "";
      rv.textContent = def ? aTexto(f3(R.res.v)) : "no definido";
      rv.setAttribute("data-res", def ? String(R.res.v) : "");
      root.querySelector(".mc-res-lee").textContent = R.res.lee || "";
      dibujarViz(viz, R.viz, (r) => { st.fila = r; pintar(); });
    }
    root.querySelector(".mc-ej-reset").addEventListener("click", () => {
      const ini = JSON.parse(inicial);
      Object.keys(ini).forEach((k) => { if (Array.isArray(ini[k])) ini[k].forEach((v, i) => { if (Array.isArray(v)) v.forEach((w, j) => { st[k][i][j] = w; }); else st[k][i] = v; }); else st[k] = ini[k]; });
      entradas.forEach((e) => { e.input.value = e.get(); e.mostrar(); });
      pintar();
    });
    pintar();
    return root;
  }

  // Figura del ejemplo: el ángulo entre dos vectores, barras o la matriz de pesos. Va en la página (no en la lámina): usa los tokens del tema.
  function dibujarViz(fig, v, elegirFila) {
    if (!v) { fig.hidden = true; return; }
    if (v.tipo === "angulo") {
      let svg = fig.querySelector("svg"), cap = fig.querySelector("figcaption");
      if (!svg) {
        fig.innerHTML = '<svg class="mc-ang" viewBox="0 0 240 132" role="img"></svg><figcaption class="mc-viz-cap"></figcaption>';
        svg = fig.querySelector("svg");
        cap = fig.querySelector("figcaption");
      }
      svg.textContent = "";
      const ox = 120, oy = 112, R = 92, m = Math.max(v.na, v.nb, 1e-9);
      const th = v.def ? Math.acos(v.cos) : 0, la = (R * v.na) / m, lb = (R * v.nb) / m;
      const grados = v.def ? (th * 180) / Math.PI : NaN;
      X.svg("path", { d: `M${ox - R - 12},${oy} H${ox + R + 12}`, class: "mc-ang-eje" }, svg);
      X.svg("path", { d: `M${ox - R},${oy} A${R},${R} 0 0 1 ${ox + R},${oy}`, class: "mc-ang-guia" }, svg);
      const flecha = (len, ang, cls) => {
        if (!(len > 0.5)) return;
        const x = ox + len * Math.cos(ang), y = oy - len * Math.sin(ang), h = Math.min(9, len * 0.6), w = 4.2;
        const bx = x - h * Math.cos(ang), by = y + h * Math.sin(ang), nx = Math.sin(ang), ny = Math.cos(ang);
        X.svg("path", { d: `M${ox},${oy} L${bx.toFixed(1)},${by.toFixed(1)}`, class: `mc-ang-v ${cls}` }, svg);
        X.svg("path", { d: `M${x.toFixed(1)},${y.toFixed(1)} L${(bx + w * nx).toFixed(1)},${(by + w * ny).toFixed(1)} L${(bx - w * nx).toFixed(1)},${(by - w * ny).toFixed(1)} Z`, class: `mc-ang-p ${cls}` }, svg);
      };
      if (v.def && th > 0.02) {
        const r = 28;
        X.svg("path", { d: `M${ox + r},${oy} A${r},${r} 0 0 0 ${(ox + r * Math.cos(th)).toFixed(1)},${(oy - r * Math.sin(th)).toFixed(1)}`, class: "mc-ang-arco" }, svg);
        if (th > 0.5) X.svg("text", { x: (ox + (r + 15) * Math.cos(th / 2)).toFixed(1), y: (oy - (r + 15) * Math.sin(th / 2) + 4).toFixed(1), class: "mc-ang-t", "font-size": 13, "text-anchor": "middle", text: "θ" }, svg);
      }
      flecha(lb, th, "mc-magenta");
      flecha(la, 0, "mc-azul");
      const rot = (len, ang, cls, s, dy) => { if (len > 0.5) X.svg("text", { x: Math.max(10, Math.min(230, ox + (len + 9) * Math.cos(ang))).toFixed(1), y: Math.max(11, oy - (len + 9) * Math.sin(ang) + dy).toFixed(1), class: `mc-ang-n ${cls}`, "font-size": 14, "text-anchor": "middle", text: s }, svg); };
      rot(la, 0, "mc-azul", "a", 16);
      rot(lb, th, "mc-magenta", "b", th < 0.35 ? -8 : 2);
      const txt = v.def ? `Ángulo entre a y b: ${grados.toFixed(1)}°` : "Sin ángulo: un vector tiene norma 0";
      svg.setAttribute("aria-label", `${txt}. Los dos vectores dibujados en el plano que los contiene.`);
      cap.innerHTML = v.def ? `Ángulo entre los dos: <b data-angulo="${grados}">θ ≈ ${grados.toFixed(1)}°</b><span>Dibujados en el plano que los contiene, con su largo real.</span>` : "<b>Sin ángulo</b><span>Un vector con norma 0 no tiene dirección.</span>";
      return;
    }
    if (v.tipo === "barras") {
      if (!fig.querySelector(".mc-barras")) fig.innerHTML = `<figcaption class="mc-viz-cap"><b>${esc(v.nombre)}</b></figcaption><div class="mc-barras" role="list"></div>`;
      const caja = fig.querySelector(".mc-barras");
      v.items.forEach((it, i) => {
        let f = caja.children[i];
        if (!f) f = caja.appendChild(nodo('<div class="mc-barra" role="listitem"><span class="mc-barra-t"></span><span class="mc-barra-riel"><span class="mc-barra-v"></span></span><span class="mc-barra-n"></span></div>'));
        f.children[0].textContent = it.t;
        f.querySelector(".mc-barra-v").style.width = `${Math.max(0, Math.min(100, (it.v / v.max) * 100)).toFixed(2)}%`;
        f.children[2].textContent = aTexto(f3(it.v));
        f.setAttribute("data-v", String(it.v));
      });
      return;
    }
    if (v.tipo === "matriz") {
      fig.innerHTML = `<figcaption class="mc-viz-cap"><b>Pesos de atención</b><span>Cada fila es el token que mira; elegí una para ver su cuenta.</span></figcaption>
        <table class="mc-mat"><tr><th></th>${v.et.map((t) => `<th scope="col">${esc(t)}</th>`).join("")}</tr>
        ${v.W.map((f, i) => `<tr${i === v.fila ? ' class="mc-mat-sel"' : ""}><th scope="row"><button type="button" class="mc-mat-fila" data-fila="${i}" aria-pressed="${i === v.fila}">${esc(v.et[i])}</button></th>${f.map((w, j) => `<td style="--w:${w.toFixed(4)}"${w > 0.55 ? ' class="mc-fuerte"' : ""} data-v="${w}"${v.ve(i, j) ? "" : ' title="Tapado por la máscara causal"'}><span>${v.ve(i, j) ? aTexto(f3(w)) : "—"}</span></td>`).join("")}</tr>`).join("")}</table>`;
      fig.querySelectorAll(".mc-mat-fila").forEach((b) => b.addEventListener("click", () => { const r = Number(b.dataset.fila); elegirFila(r); const n = fig.querySelector(`.mc-mat-fila[data-fila="${r}"]`); if (n) n.focus(); }));
    }
  }

  /* ================= 25. Notación ================= */
  function notacion() {
    if (!TERMINOS.length) return null;
    const hayEq = !!document.getElementById("eq-card");
    const root = nodo(`<section class="card mc-glos" data-mejora="25"><h2>Notación</h2>
        <p class="small">Los símbolos de la ecuación principal${E && str(E.ref) ? ` (${esc(str(E.ref))})` : ""}, con la notación del paper.</p>
        <dl class="mc-glos-lista">${TERMINOS.map((t) => {
          const cajas = t.pieza != null ? cajasDe(t.pieza) : [];
          return `<div class="mc-glos-it" data-i="${t.i}">
            <dt>${partesDe(t.tex).map((p, k, a) => `<span class="mc-glos-s"><span class="mc-tex" data-k="${k}"></span>${k < a.length - 1 ? '<span aria-hidden="true">,</span>' : ""}</span>`).join(" ")}</dt>
            <dd><p>${rich(t.que)}</p>
              <p class="mc-glos-meta">${t.forma ? `<span class="mc-forma">${rich(t.forma)}</span>` : ""}${t.donde ? `<span class="pg">${esc(t.donde)}</span>` : ""}<span class="mc-glos-ir">${hayEq ? '<button type="button" class="mc-link" data-ir="ecuacion">Ecuación</button>' : ""}${cajas.length ? `<button type="button" class="mc-link" data-ir="lamina" title="${att(cajas.map(nombreCaja).join(", "))}">Lámina</button>` : ""}</span></p></dd>
          </div>`; }).join("")}</dl>
      </section>`);
    TERMINOS.forEach((t) => partesDe(t.tex).forEach((p, k) => mate(root.querySelector(`.mc-glos-it[data-i="${t.i}"] .mc-tex[data-k="${k}"]`), p)));
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ir]"), it = b && b.closest(".mc-glos-it"), t = it && T_DE(Number(it.dataset.i));
      if (!t) return;
      if (b.dataset.ir === "lamina") return irALamina(t.pieza);
      if (!X.tabs.go(["metodologia", "ecuacion"])) return;
      abrirTermino(t.i, { foco: true });
      aLaVista(chipsRoot || document.getElementById("eq-card"));
    });
    return root;
  }

  /* ================= 26. Pseudocódigo ================= */
  const RESERVADAS = new Set("def return for in if elif else while with as import from class lambda not and or is pass break continue yield try except finally raise assert del global nonlocal async await".split(" "));
  const CONSTANTES = new Set(["None", "True", "False", "self"]);
  let TOKEN = null;
  try { TOKEN = new RegExp("(#.*$)|((?:[fFrRbB]{1,2})?(?:\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*'))|([\\p{L}_][\\p{L}\\p{N}_]*)|(\\d+(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)|(\\s+)|([^])", "gu"); }
  catch (e) { TOKEN = /(#.*$)|((?:[fFrRbB]{1,2})?(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'))|([A-Za-z_\u00C0-\u024F\u0370-\u03FF][\w\u00C0-\u024F\u0370-\u03FF]*)|(\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(\s+)|([^])/g; }
  function colorear(linea) {                                    // resaltado mínimo, por tokens: comentario, cadena, palabra reservada, constante, llamada, número
    let out = "", m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(linea))) {
      if (!m[0]) { TOKEN.lastIndex++; continue; }
      const fin = TOKEN.lastIndex;
      if (m[1]) out += `<span class="mc-c">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="mc-s">${esc(m[2])}</span>`;
      else if (m[3]) {
        const w = m[3], sigue = /^\s*\(/.test(linea.slice(fin));
        out += RESERVADAS.has(w) ? `<span class="mc-k">${esc(w)}</span>` : CONSTANTES.has(w) ? `<span class="mc-n">${esc(w)}</span>` : sigue ? `<span class="mc-f">${esc(w)}</span>` : esc(w);
      }
      else if (m[4]) out += `<span class="mc-n">${esc(m[4])}</span>`;
      else out += esc(m[0]);
    }
    return out;
  }
  function pseudocodigo() {
    const crudo = A && (Array.isArray(A.pseudocodigo) ? A.pseudocodigo.filter((l) => typeof l === "string").join("\n") : typeof A.pseudocodigo === "string" ? A.pseudocodigo : "");
    const texto = String(crudo || "").replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/^\n+|\s+$/g, "");
    if (!texto) return null;
    const lineas = texto.split("\n");
    const root = nodo(`<section class="card mc-code" data-mejora="26">
        <div class="mc-code-cab"><h2>Pseudocódigo</h2><button type="button" class="btn mc-copiar">Copiar</button></div>
        <div class="mc-code-caja" role="group" aria-label="Pseudocódigo, ${lineas.length} líneas; se desplaza en horizontal"><pre class="mc-pre"><code>${lineas.map((l) => `<span class="mc-l">${colorear(l) || " "}</span>`).join("")}</code></pre></div>
        <p class="small">Esquema estilo PyTorch de un paso de entrenamiento: sirve para seguir el algoritmo, no reemplaza al código.</p>
      </section>`);
    root.querySelector(".mc-copiar").addEventListener("click", (e) => X.copy(texto, e.currentTarget));
    paradaSiDesborda(root.querySelector(".mc-code-caja"));
    return root;
  }

  /* ================= 27. Costo por paso ================= */
  // Dos filas de cajas, una por pasada, con el mismo ancho por caja y las columnas alineadas (la pasada que existe en las dos filas queda encolumnada).
  function costo() {
    const P = obj(A && A.pasadas);
    const limpia = (v) => lista(v).map(str).filter(Boolean);
    const base = P ? limpia(P.base) : [], met = P ? limpia(P.metodo) : [];
    if (!base.length || !met.length) return null;
    const clave = (s) => s.toLowerCase().replace(/\s+/g, " ");
    // Alineación por la subsecuencia común más larga: cada columna es [pasada del base | null, pasada del método | null].
    const L = base.map(() => met.map(() => 0));
    for (let i = base.length - 1; i >= 0; i--) for (let j = met.length - 1; j >= 0; j--) {
      L[i][j] = clave(base[i]) === clave(met[j]) ? 1 + ((L[i + 1] || [])[j + 1] || 0) : Math.max((L[i + 1] || [])[j] || 0, L[i][j + 1] || 0);
    }
    const cols = [];
    for (let i = 0, j = 0; i < base.length || j < met.length;) {
      if (i < base.length && j < met.length && clave(base[i]) === clave(met[j])) cols.push([base[i++], met[j++]]);
      else if (j < met.length && (i >= base.length || ((L[i] || [])[j + 1] || 0) >= ((L[i + 1] || [])[j] || 0))) cols.push([null, met[j++]]);
      else cols.push([base[i++], null]);
    }
    const partes = (s) => { const m = /^(\S+)\s*(.*)$/.exec(s), det = m[2].replace(/^\((.*)\)$/, "$1").trim(); return { main: m[1], det, tipo: /^(forw|adelan|hacia adel|ida)/i.test(s) ? "adelante" : /^(back|atr[aá]s|hacia atr|retro|vuelta)/i.test(s) ? "atras" : "otra" }; };
    const dif = met.length - base.length, extras = cols.filter((c) => !c[0]).map((c) => c[1]), quita = cols.filter((c) => !c[1]).map((c) => c[0]);
    const n = (k) => `${k} ${k === 1 ? "pasada" : "pasadas"}`;
    const resumen = extras.length || quita.length
      ? [extras.length ? `El paper agrega ${n(extras.length)}: ${extras.join(", ")}.` : "", quita.length ? `Quita ${n(quita.length)}: ${quita.join(", ")}.` : ""].filter(Boolean).join(" ")
      : "El paper no cambia la cantidad de pasadas.";
    const root = nodo(`<section class="card mc-costo" data-mejora="27"><h2>Costo por paso</h2>
        <p class="small">Pasadas por la red en un paso de entrenamiento. Cada caja es una pasada y todas miden lo mismo: el dibujo cuenta pasadas, no tiempo.</p>
        <div class="mc-costo-caja" role="group" aria-label="Diagrama de pasadas; se desplaza en horizontal si no entra"><svg class="mc-costo-svg" role="img" aria-label="${att(`Modelo base: ${n(base.length)} (${base.join(", ")}). Con el paper: ${n(met.length)} (${met.join(", ")}).`)}"></svg></div>
        <p class="mc-costo-res" data-dif="${dif}">${esc(resumen)}</p>
        <ul class="mc-costo-ley" aria-label="Leyenda">
          <li><svg viewBox="0 0 26 12" aria-hidden="true"><path d="M2,6 H22 M17,2 L22,6 L17,10" /></svg>hacia adelante (forward)</li>
          <li><svg viewBox="0 0 26 12" aria-hidden="true"><path d="M24,6 H4 M9,2 L4,6 L9,10" /></svg>hacia atrás (backward)</li>
          ${extras.length ? '<li><span class="mc-ley-extra" aria-hidden="true"></span>la agrega el paper</li>' : ""}
          ${cols.some((c) => !c[0] || !c[1]) ? '<li><span class="mc-ley-hueco" aria-hidden="true"></span>no existe en esa fila</li>' : ""}
        </ul>
        ${P && str(P.nota) ? `<p class="small">${rich(str(P.nota))}</p>` : ""}
      </section>`);
    const svg = root.querySelector("svg"), caja = root.querySelector(".mc-costo-caja");
    // Un texto que no entra en su caja primero achica la letra y, solo si no alcanza, se corta (el texto completo queda en <title>).
    const ajustar = (el, max, min) => {
      const largo = () => { try { return el.getComputedTextLength(); } catch (e) { return 0; } };
      let fs = Number(el.getAttribute("font-size")), t = el.textContent;
      while (largo() > max && fs > min) { fs -= 0.5; el.setAttribute("font-size", fs); }
      while (largo() > max && t.length > 2) { t = t.slice(0, -1); el.textContent = t.trimEnd() + "…"; }
    };
    function dibujar(wPx) {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, W = (wPx * 16) / rem;   // en unidades de diseño: 16 por rem
      const N = cols.length, gap = 8, lado = W >= 620, col = lado ? 142 : 0, arriba = lado ? 0 : 24, H = 56, sep = 14;
      const u = Math.max(94, Math.min(176, Math.floor((W - col - (N - 1) * gap - 2) / N)));
      const ancho = col + N * u + (N - 1) * gap + 2, alto = 2 * (arriba + H) + sep + 2;
      svg.textContent = "";
      svg.setAttribute("viewBox", `0 0 ${ancho} ${alto}`);
      svg.style.width = `${ancho / 16}rem`;
      svg.style.height = `${alto / 16}rem`;
      if (ancho > W + 1) caja.setAttribute("tabindex", "0"); else caja.removeAttribute("tabindex");
      [["base", "Modelo base", base.length, 0], ["metodo", "Con el paper", met.length, 1]].forEach(([k, titulo, cuenta, fi]) => {
        const g = X.svg("g", { "data-fila": k, class: `mc-fila mc-fila-${k}` }, svg), y = 1 + fi * (arriba + H + sep) + arriba;
        const extra = fi === 1 && dif !== 0 ? ` (${dif > 0 ? "+" : "−"}${Math.abs(dif)})` : "";
        if (lado) {
          X.svg("text", { x: 0, y: y + H / 2 - 3, class: "mc-fila-t", "font-size": 13.5, text: titulo }, g);
          X.svg("text", { x: 0, y: y + H / 2 + 15, class: "mc-fila-n", "font-size": 12.5, text: n(cuenta) + extra }, g);
        } else {
          const t = X.svg("text", { x: 0, y: y - 9, class: "mc-fila-t", "font-size": 13.5 }, g);
          X.svg("tspan", { text: titulo }, t);
          X.svg("tspan", { class: "mc-fila-n", "font-size": 12.5, dx: 8, text: n(cuenta) + extra }, t);
        }
        cols.forEach((c, ci) => {
          const s = c[fi], x = col + 1 + ci * (u + gap);
          if (!s) { X.svg("rect", { x, y, width: u, height: H, rx: 10, class: "mc-hueco" }, g); return; }
          const p = partes(s), nueva = fi === 1 && !c[0];
          const b = X.svg("g", { class: `mc-pasada mc-${p.tipo}${nueva ? " mc-extra" : ""}`, "data-tipo": p.tipo, "data-extra": nueva ? "1" : null, "data-col": ci }, g);
          X.svg("title", { text: s + (nueva ? " (la agrega el paper)" : "") }, b);
          X.svg("rect", { x, y, width: u, height: H, rx: 10 }, b);
          const chica = u < 120, fx = x + (chica ? 9 : 12), fl = chica ? 13 : 18, my = y + H / 2;
          if (p.tipo === "adelante") X.svg("path", { d: `M${fx},${my} H${fx + fl} M${fx + fl - 5},${my - 4.5} L${fx + fl},${my} L${fx + fl - 5},${my + 4.5}`, class: "mc-flecha" }, b);
          if (p.tipo === "atras") X.svg("path", { d: `M${fx + fl},${my} H${fx} M${fx + 5},${my - 4.5} L${fx},${my} L${fx + 5},${my + 4.5}`, class: "mc-flecha" }, b);
          const tx = p.tipo === "otra" ? x + 12 : fx + fl + (chica ? 6 : 8), libre = x + u - 7 - tx;
          ajustar(X.svg("text", { x: tx, y: p.det ? y + 24 : my + 4.5, class: "mc-pasada-t", "font-size": 13.5, text: p.main }, b), libre, 11.5);
          if (p.det) ajustar(X.svg("text", { x: tx, y: y + 41, class: "mc-pasada-d", "font-size": 11.5, text: p.det }, b), libre, 10);
        });
      });
    }
    conAncho(caja, dibujar);
    return root;
  }

  /* ================= armado ================= */
  const poner = (slot, nodos, clase) => {
    const s = X.slot(slot), hay = nodos.filter(Boolean);
    if (!s || !hay.length) return;
    const caja = nodo(`<div class="${clase} mc-n${hay.length}"></div>`);
    hay.forEach((n) => caja.appendChild(n));
    s.appendChild(caja);
  };
  const seguro = (f) => { try { return f(); } catch (e) { console.error("[BPX] módulo c-matematica:", e); return null; } };
  seguro(construirChips);
  seguro(columnaForma);
  poner("ecuacion-extra", [seguro(intuicion), seguro(ejemplo)], "mc-ecu");
  poner("organizacion-extra", [seguro(notacion)], "mc-org");
  poner("algoritmo-extra", [seguro(pseudocodigo), seguro(costo)], "mc-algo");
});
