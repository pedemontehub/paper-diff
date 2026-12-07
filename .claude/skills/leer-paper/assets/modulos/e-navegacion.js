/* Módulo e-navegacion (prefijo CSS me-): progreso de lectura, enlace a la vista y accesibilidad.
   Mejoras 37, 38 y 39 de references/mejoras-40.md. Solo usa window.BPX y los slots del núcleo; no necesita campos del blueprint.

   Ganchos para pruebas (data-mejora = número de la mejora):
     37  .me-progreso[data-mejora="37"] en el slot organizacion-extra, con data-vistas y data-total (una vista = una pestaña sin
         sub-pestañas); botón .me-reiniciar. Pestaña visitada: .tab.me-vista con data-visitada="1" (entera) o "parcial" (le faltan
         sub-pestañas) y aria-label «<nombre>, visitada…». Se guarda con BPX.store, clave "me-vistas" (lista de "grupo:id").
     38  button.me-enlace[data-mejora="38"] en el slot header-tools; el enlace copiado queda en BPX.copy.last y termina en
         «#» + BPX.tabs.hash().
     39  a.me-skip[data-mejora="39"], primer elemento enfocable de la página; svg.me-svg (lámina y zooms) con sus cajas enfocables
         (las que este módulo vuelve enfocables llevan data-me-foco); anillo de foco g.me-anillo dentro del SVG; barras de pestañas
         con nombre y un solo tabindex="0". */
BPX.ready(function (X) {
  const BP = X.BP, page = document.getElementById("page");
  if (!BP || !page) return;

  /* ================= utilidades ================= */
  const nodo = (html) => { const t = document.createElement("template"); t.innerHTML = String(html).trim(); return t.content.firstElementChild; };
  const cssq = (s) => String(s).replace(/["\\]/g, "\\$&");                    // valor entre comillas de un selector CSS
  let tAviso = 0;
  const avisar = (msg) => {                                                  // región viva del núcleo; se limpia sola
    const l = document.getElementById("bpx-live");
    if (!l) return;
    l.textContent = msg;
    clearTimeout(tAviso);
    tAviso = setTimeout(() => { if (l.textContent === msg) l.textContent = ""; }, 2000);
  };
  const F = X.fases;

  /* Árbol de pestañas del núcleo: la barra «main» y, dentro del panel de cada pestaña, su barra hija (Metodología, Resultados,
     Componentes). Las barras que un módulo pone dentro de una tarjeta no son hijas directas de un panel y quedan afuera.
     Una pestaña oculta (sin contenido todavía) no cuenta. */
  function arbol(group, nivel) {
    const bar = page.querySelector(`.tabbar[role="tablist"][data-group="${cssq(group)}"]`);
    if (!bar || nivel > 4) return [];
    return [...bar.querySelectorAll(":scope > .tab[data-tab]")].filter((b) => !b.hidden).map((btn) => {
      const panel = document.getElementById(btn.getAttribute("aria-controls") || "");
      const sub = panel && panel.querySelector(':scope > .tabbar[role="tablist"][data-group]');
      return { btn, group, id: btn.dataset.tab, hijos: sub && sub.dataset.group !== group ? arbol(sub.dataset.group, nivel + 1) : [] };
    });
  }
  const hojas = (n) => (n.hijos.length ? n.hijos.reduce((a, h) => a.concat(hojas(h)), []) : [n]);
  // Los nodos de la vista actual, de la pestaña a la última sub-pestaña.
  function camino() {
    const out = [];
    let lista = arbol("main", 0);
    for (const id of X.tabs.path()) {
      const n = lista.find((x) => x.id === id);
      if (!n) break;
      out.push(n);
      lista = n.hijos;
    }
    return out;
  }
  const NOMBRE = new WeakMap();                                              // aria-label que la pestaña traía (null si no traía)
  function nombreDe(btn) {
    if (!NOMBRE.has(btn)) NOMBRE.set(btn, btn.getAttribute("aria-label"));
    return NOMBRE.get(btn) || btn.textContent.replace(/\s+/g, " ").trim();
  }

  /* ================= 37. Progreso de lectura ================= */
  // Se anota la vista que se llegó a ver (la última sub-pestaña del camino). Una pestaña con sub-pestañas queda «en parte»
  // hasta que se vieron todas. La marca es un tilde (o un aro, si es en parte) y el nombre accesible dice «visitada».
  const CLAVE = "me-vistas";
  const guardadas = X.store.get(CLAVE, []);
  const VISTAS = new Set(Array.isArray(guardadas) ? guardadas.filter((k) => typeof k === "string") : []);
  const clave = (n) => `${n.group}:${n.id}`;
  const slotOrg = X.slot("organizacion-extra");
  let prog = null;

  function visitar() {
    const c = camino(), ultima = c[c.length - 1];
    if (!ultima || ultima.hijos.length || VISTAS.has(clave(ultima))) return;
    VISTAS.add(clave(ultima));
    X.store.set(CLAVE, [...VISTAS]);
  }
  function pintar() {
    const raiz = arbol("main", 0);
    const una = (n) => {
      n.hijos.forEach(una);
      const hs = hojas(n), v = hs.filter((h) => VISTAS.has(clave(h))).length;
      const estado = !v ? "" : v === hs.length ? "1" : "parcial";
      const b = n.btn, nombre = nombreDe(b), propio = NOMBRE.get(b);
      b.classList.toggle("me-vista", !!estado);
      if (estado) {
        b.setAttribute("data-visitada", estado);
        b.setAttribute("aria-label", estado === "1" ? `${nombre}, visitada` : `${nombre}, visitada en parte: ${v} de ${hs.length}`);
      } else {
        b.removeAttribute("data-visitada");
        if (propio == null) b.removeAttribute("aria-label"); else b.setAttribute("aria-label", propio);
      }
    };
    raiz.forEach(una);
    if (!prog) return;
    const todas = raiz.reduce((a, n) => a.concat(hojas(n)), []), v = todas.filter((h) => VISTAS.has(clave(h))).length;
    prog.setAttribute("data-vistas", v);
    prog.setAttribute("data-total", todas.length);
    prog.querySelector(".me-progreso-n").innerHTML = `<b>${v}</b> de ${todas.length} vistas`;
    prog.querySelector(".me-barra > span").style.width = `${todas.length ? Math.round((v / todas.length) * 100) : 0}%`;
  }
  if (slotOrg) {
    prog = nodo(`<div class="me-progreso" data-mejora="37" role="group" aria-label="Progreso de lectura" title="Una vista es una pestaña o sub-pestaña con contenido propio">
      <span class="me-progreso-t">Progreso de lectura</span>
      <span class="me-barra" aria-hidden="true"><span></span></span>
      <span class="me-progreso-n"></span>
      <button type="button" class="btn me-reiniciar" title="Borra las marcas de pestañas visitadas de este blueprint">Reiniciar</button>
    </div>`);
    slotOrg.appendChild(prog);
    prog.querySelector(".me-reiniciar").addEventListener("click", () => {
      VISTAS.clear();
      X.store.set(CLAVE, []);
      visitar();                                                             // la vista que se está viendo sigue contando
      pintar();
      avisar("Progreso de lectura reiniciado");
    });
  }

  /* ================= 38. Copiar enlace a esta vista ================= */
  // La dirección de la página más el hash de la vista (el núcleo no escribe el hash hasta el primer cambio de pestaña).
  function enlace() {
    const sinHash = (u) => String(u || "").replace(/#.*$/, "");
    let base = sinHash(location.href);
    if (!/^(https?|file):$/.test(location.protocol)) {                       // about:srcdoc, blob:, data: no sirven fuera de esta ventana
      let b = "";
      try { b = sinHash(document.baseURI); } catch (e) { /* sin dirección base */ }
      base = /^https?:/.test(b) ? b : "";
    }
    return `${base}#${X.tabs.hash()}`;
  }
  const cab = X.slot("header-tools");
  let btnEnlace = null;
  if (cab) {
    btnEnlace = nodo('<button type="button" class="btn me-enlace" data-mejora="38">Copiar enlace</button>');
    btnEnlace.addEventListener("click", () => X.copy(enlace(), btnEnlace));
    cab.appendChild(btnEnlace);
  }
  const tituloEnlace = () => { if (btnEnlace) btnEnlace.setAttribute("title", `Copia el enlace a esta vista: ${camino().map((n) => nombreDe(n.btn)).join(" › ")}`); };

  /* ================= 39. Accesibilidad ================= */
  // Idioma: la plantilla no lo declara; sin él un lector de pantalla puede leer el español con otra voz.
  if (!page.getAttribute("lang")) page.setAttribute("lang", "es");
  if (!document.documentElement.getAttribute("lang")) document.documentElement.setAttribute("lang", "es");

  /* --- barras de pestañas: nombre y un solo tabindex="0" (el de la pestaña elegida) --- */
  const NOMBRE_BARRA = { main: "Secciones", met: "Metodología", res: "Resultados", comp: "Componentes" };
  function barras() {
    page.querySelectorAll('.tabbar[role="tablist"]').forEach((bar) => {
      if (!bar.hasAttribute("aria-label") && !bar.hasAttribute("aria-labelledby") && NOMBRE_BARRA[bar.dataset.group]) bar.setAttribute("aria-label", NOMBRE_BARRA[bar.dataset.group]);
      const tabs = [...bar.querySelectorAll(':scope > [role="tab"]')], ver = tabs.filter((t) => !t.hidden);
      if (!ver.length) return;
      const elegida = ver.find((t) => t.getAttribute("aria-selected") === "true") || ver[0];
      tabs.forEach((t) => { const ti = t === elegida ? "0" : "-1"; if (t.getAttribute("tabindex") !== ti) t.setAttribute("tabindex", ti); });
    });
  }
  // En una barra que se desplaza (teléfono), la pestaña elegida queda a la vista sin mover la página.
  function elegidaALaVista() {
    camino().forEach((n) => {
      const bar = n.btn.parentNode;
      if (!bar || bar.scrollWidth <= bar.clientWidth + 1) return;
      const a = bar.getBoundingClientRect(), b = n.btn.getBoundingClientRect();
      if (!a.width) return;
      if (b.left < a.left + 8) bar.scrollLeft += b.left - a.left - 24;
      else if (b.right > a.right - 8) bar.scrollLeft += b.right - a.right + 24;
    });
  }

  /* --- panel de fases: región viva y puntos con un solo tabindex="0" --- */
  const dots = document.getElementById("f-dots");
  ["f-std", "f-custom"].forEach((id) => { const r = document.getElementById(id); if (r && !r.hasAttribute("aria-live")) r.setAttribute("aria-live", "polite"); });
  function puntos(moverFoco) {
    if (!dots) return;
    const ds = [...dots.querySelectorAll(".dot")], cur = ds[F.cur()] || ds[0];
    const teniaFoco = moverFoco && document.activeElement && document.activeElement.parentNode === dots;
    ds.forEach((d) => { d.setAttribute("tabindex", d === cur ? "0" : "-1"); if (!d.hasAttribute("aria-controls")) d.setAttribute("aria-controls", "f-std"); });
    if (teniaFoco && cur && document.activeElement !== cur) { try { cur.focus({ preventScroll: true }); } catch (e) { /* sin foco */ } }
  }
  if (dots) {
    dots.addEventListener("keydown", (e) => {                                // las flechas ya las atiende el núcleo; faltaban Inicio y Fin
      if (e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      F.go(e.key === "Home" ? 0 : F.list.length - 1);
    });
  }

  /* --- diagramas: cada caja con <title>, enfocable, y un anillo de foco dibujado dentro del SVG --- */
  const MIAS = new WeakSet();                                                // cajas que este módulo volvió enfocables
  const revelada = (k) => { const i = F.list.findIndex((f) => f.k === k); return i < 0 || F.all() || i <= F.cur(); };
  // Se repite en cada cambio de vista por si otro módulo dibujó cajas después; lo ya preparado no se toca.
  function prepararDiagramas() {
    page.querySelectorAll("svg#fig, svg.zoom-svg").forEach((s) => {
      const cajas = [...s.querySelectorAll("g[data-caja]")];
      cajas.forEach((g) => {
        let t = g.querySelector(":scope > title");
        if (!t) { t = X.svg("title", { text: String(g.getAttribute("data-caja") || "").replace(/[{}]/g, "") }); g.insertBefore(t, g.firstChild); }
        if (g.hasAttribute("tabindex")) return;                              // otro módulo ya la maneja (la ficha de componente)
        MIAS.add(g);
        g.setAttribute("data-me-foco", "");
        g.setAttribute("tabindex", "0");
        if (!g.hasAttribute("role")) { g.setAttribute("role", "img"); if (!g.hasAttribute("aria-label")) g.setAttribute("aria-label", t.textContent); }
      });
      // Con hijos enfocables el SVG no puede ser una imagen opaca: pasa a ser un grupo con el mismo nombre.
      if ((cajas.length || s.querySelector(".zoom-badge")) && s.getAttribute("role") === "img") s.setAttribute("role", "group");
      s.classList.add("me-svg");
    });
  }
  // En la lámina, una caja de una fase que todavía no se ve tampoco recibe el foco (el núcleo hace lo mismo con los «+»).
  function cajasPorFase() {
    const fig = X.fig();
    if (!fig) return;
    fig.querySelectorAll("g[data-me-foco]").forEach((g) => {
      if (!MIAS.has(g)) return;
      const capa = g.closest("[data-fase]"), on = !capa || revelada(capa.getAttribute("data-fase"));
      g.setAttribute("tabindex", on ? "0" : "-1");
      if (on) g.removeAttribute("aria-hidden"); else g.setAttribute("aria-hidden", "true");
    });
  }
  let anillo = null;
  function quitarAnillo() { if (anillo) { anillo.remove(); anillo = null; } }
  function ponerAnillo(g) {
    quitarAnillo();
    const s = g.ownerSVGElement, f = g.querySelector(":scope > rect, :scope > circle");
    if (!s) return;
    const num = (el, a) => parseFloat(el.getAttribute(a)) || 0;
    let geo = null;
    if (f && f.tagName.toLowerCase() === "circle") geo = ["circle", { cx: num(f, "cx"), cy: num(f, "cy"), r: num(f, "r") + 9 }];
    else if (f) geo = ["rect", { x: num(f, "x") - 8, y: num(f, "y") - 8, width: num(f, "width") + 16, height: num(f, "height") + 16, rx: num(f, "rx") + 7 }];
    else { try { const b = g.getBBox(); geo = ["rect", { x: b.x - 8, y: b.y - 8, width: b.width + 16, height: b.height + 16, rx: 12 }]; } catch (e) { return; } }
    // Doble trazo: blanco por fuera y negro por dentro, para que se vea sobre cualquier relleno de la lámina.
    // El anillo de una caja va debajo de los «+» de zoom, que así no quedan tapados; el de un «+», encima de todo.
    anillo = X.svg("g", { class: "me-anillo", "aria-hidden": "true", "pointer-events": "none" });
    s.insertBefore(anillo, g.classList.contains("zoom-badge") ? null : s.querySelector(":scope > .zoom-badge"));
    X.svg(geo[0], { ...geo[1], fill: "none", stroke: X.C.white, "stroke-width": 11 }, anillo);
    X.svg(geo[0], { ...geo[1], fill: "none", stroke: X.C.ink, "stroke-width": 5 }, anillo);
  }
  // La caja que recibe el foco queda entera a la vista: la lámina se desplaza en horizontal cuando no entra (teléfono), y el
  // panel de fases, que ahí queda pegado arriba, no la tapa.
  function cajaALaVista(g) {
    const plate = g.closest(".plate");
    if (!plate) return;
    if (plate.scrollWidth > plate.clientWidth + 1) {
      const a = plate.getBoundingClientRect(), b = g.getBoundingClientRect();
      if (b.left < a.left + 12 || b.right > a.right - 12) plate.scrollLeft += b.left + b.width / 2 - (a.left + a.width / 2);
    }
    const panel = g.closest("#fig") ? document.querySelector(".fases") : null;
    if (!panel) return;
    const f = panel.getBoundingClientRect(), r = g.getBoundingClientRect();
    if (f.bottom > r.top - 12 && f.top < r.bottom && f.left < r.right && f.right > r.left) window.scrollBy(0, r.top - 12 - f.bottom);
  }
  document.addEventListener("focusin", (e) => {
    const t = e.target;
    if (!t || !t.matches || !t.matches("svg.me-svg g")) return quitarAnillo();
    let ver = true;
    try { ver = t.matches(":focus-visible"); } catch (x) { /* navegador sin :focus-visible: se muestra siempre */ }
    if (ver) cajaALaVista(t);
    if (ver && (MIAS.has(t) || t.classList.contains("zoom-badge"))) ponerAnillo(t); else quitarAnillo();
  });
  document.addEventListener("focusout", quitarAnillo);

  /* --- acceso directo «Ir a la lámina»: primer elemento enfocable --- */
  if (X.fig() && page.parentNode) {
    const skip = nodo('<a class="me-skip" data-mejora="39" href="#metodologia--recorrido">Ir a la lámina</a>');
    skip.setAttribute("lang", "es");
    page.parentNode.insertBefore(skip, page);
    skip.addEventListener("click", (e) => {
      e.preventDefault();
      X.tabs.go(["metodologia", "recorrido"]);
      const fig = X.fig(), rec = fig.closest(".recorrido") || fig;
      fig.setAttribute("tabindex", "-1");
      try { rec.scrollIntoView({ block: "start", behavior: "auto" }); } catch (x) { rec.scrollIntoView(true); }
      try { fig.focus({ preventScroll: true }); } catch (x) { /* sin foco */ }
    });
  }

  /* ================= enganche a pestañas y fases ================= */
  function alCambiarVista() {
    prepararDiagramas();
    cajasPorFase();
    visitar();
    pintar();
    barras();
    tituloEnlace();
    elegidaALaVista();
  }
  puntos(false);
  alCambiarVista();
  X.tabs.on(alCambiarVista);
  F.on(() => {
    cajasPorFase();
    puntos(true);
    const a = document.activeElement;                                        // la caja enfocada quedó en una fase que ya no se ve
    if (anillo && !(a && a.getAttribute && a.getAttribute("tabindex") === "0")) quitarAnillo();
  });
});
