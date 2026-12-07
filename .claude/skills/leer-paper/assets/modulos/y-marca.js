/* Marca paper-diff.io: carga Inter, pone el logo arriba y pasa los diagramas a la paleta de la marca.
   En los diagramas, lo nuevo del paper deja el magenta y el azul y pasa a los dos tonos del naranja de la marca
   (Signal Orange y su tono oscuro); el modelo base queda en tinta y grises. */
var BPX = window.BPX;

// Inter desde Google Fonts (el único origen de fuentes que admite la página).
(function () {
  if (document.querySelector("link[data-yb-font]")) return;
  var pre = document.createElement("link");
  pre.rel = "preconnect"; pre.href = "https://fonts.gstatic.com"; pre.crossOrigin = "anonymous";
  var l = document.createElement("link");
  l.rel = "stylesheet"; l.setAttribute("data-yb-font", "");
  l.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;650;700&display=swap";
  document.head.appendChild(pre); document.head.appendChild(l);
})();

var FUENTE = "Inter, Helvetica Neue, Helvetica, Arial, sans-serif";
// Colores de los diagramas → paleta de la marca. Claves en mayúsculas sin «#».
var MAPA = {
  "D11F7A": "#F36B21", "F8DDEA": "#FFF4EE", "F5CFE1": "#FFE6D6", "9CA3AB": "#777777",          // lo nuevo, tono principal
  "1F73B7": "#7A3410", "DCEBF7": "#F3C9AE", "CFE3F5": "#EFB894",          // lo nuevo, tono oscuro
  "D9B0C4": "#ECECEC", "F6F2F4": "#F5F5F5", "F2F5F8": "#F7F7F7",          // bloque repetido y carriles
  "D6D6D6": "#D9D9D9", "EDEDED": "#F0F0F0", "E4E4E8": "#EAEAEA",
  "111111": "#171717", "16161A": "#171717", "5E5E5E": "#5F5F5F", "444444": "#5F5F5F"
};
// En texto el naranja principal se oscurece para que se lea sobre blanco.
var MAPA_TEXTO = { "D11F7A": "#C2510F" };

function clave(v) {
  if (!v) return null;
  v = String(v).trim();
  var m = v.match(/^#([0-9a-f]{6})$/i);
  if (m) return m[1].toUpperCase();
  m = v.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
  if (m) return [m[1], m[2], m[3]].map(function (n) { return (+n).toString(16).padStart(2, "0"); }).join("").toUpperCase();
  return null;
}
function nuevo(el, attr, v) {
  var k = clave(v);
  if (!k) return null;
  if (attr === "fill" && el.tagName === "text" && MAPA_TEXTO[k]) return MAPA_TEXTO[k];
  if (attr === "fill" && el.tagName === "tspan" && MAPA_TEXTO[k]) return MAPA_TEXTO[k];
  return MAPA[k] || null;
}
function teñir(el) {
  // El título del diagrama es el nombre del método, no una diferencia: va en tinta.
  if (el.classList && (el.classList.contains("fig-titulo") || (el.parentNode && el.parentNode.classList && el.parentNode.classList.contains("fig-titulo")))) {
    if (el.getAttribute("fill")) el.setAttribute("fill", "#171717");
  }
  ["fill", "stroke", "stop-color"].forEach(function (a) {
    var v = el.getAttribute(a), n = v && nuevo(el, a, v);
    if (n) el.setAttribute(a, n);
  });
  if (el.style) ["fill", "stroke"].forEach(function (a) {
    var v = el.style.getPropertyValue(a), n = v && nuevo(el, a, v);
    if (n) el.style.setProperty(a, n);
  });
  var f = el.getAttribute("font-family");
  if (f && /Helvetica/.test(f) && f.indexOf("Inter") !== 0) el.setAttribute("font-family", FUENTE);
}
// Fondos en línea de tablas HTML (por ejemplo, la máscara por bloques).
function teñirFondo(el) {
  var v = el.style && el.style.backgroundColor, k = clave(v);
  if (k && MAPA[k]) el.style.backgroundColor = MAPA[k];
}
function teñirTodo(raiz) {
  if (!raiz || !raiz.querySelectorAll) return;
  if (raiz instanceof SVGElement) teñir(raiz);
  raiz.querySelectorAll("svg, svg *").forEach(teñir);
  if (raiz.style) teñirFondo(raiz);
  raiz.querySelectorAll("[style*='background']").forEach(teñirFondo);
}

// Barra del portal, fija arriba: logo (vuelve a la portada), selector de papers y menú de secciones de esta página.
var TILES = function (c1, c2, c3) {
  return '<rect x="12" y="12" width="18" height="30" rx="2.5" fill="' + c1 + '"/><rect x="34" y="34" width="18" height="18" rx="2.5" fill="' + c2 + '"/>' +
    '<rect x="56" y="20" width="18" height="18" rx="2.5" fill="' + c1 + '"/><rect x="78" y="48" width="18" height="26" rx="2.5" fill="#F36B21"/>' +
    '<rect x="34" y="56" width="18" height="18" rx="2.5" fill="' + c3 + '"/><rect x="56" y="76" width="18" height="18" rx="2.5" fill="' + c3 + '"/>';
};
function logoSvg(cls, ink, mid, light) {
  return '<svg class="' + cls + '" viewBox="0 0 300 84" aria-hidden="true"><g transform="scale(0.78)">' + TILES(ink, mid, light) +
    '</g><text x="94" y="56" font-family="' + FUENTE + '" font-size="29" font-weight="650" letter-spacing="-1.2" fill="' + ink + '">paper-diff<tspan fill="#F36B21">.io</tspan></text></svg>';
}
function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

function secciones() {
  return Array.prototype.map.call(document.querySelectorAll('.tabbar[data-group="main"] .tab'), function (t) {
    return { id: t.getAttribute("data-tab"), t: (t.textContent || "").replace(/[✓○]/g, "").trim(), on: t.getAttribute("aria-selected") === "true", hidden: t.hidden };
  }).filter(function (x) { return x.id && !x.hidden; });
}
function irA(id) {
  if (BPX && BPX.tabs && BPX.tabs.open) BPX.tabs.open("main", id);
  else { var t = document.querySelector('.tabbar[data-group="main"] .tab[data-tab="' + id + '"]'); if (t) t.click(); }
  var bar = document.querySelector('.tabbar[data-group="main"]');
  if (bar) window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY - document.querySelector(".yb-bar").offsetHeight - 8, behavior: "smooth" });
}

function barra() {
  if (document.querySelector(".yb-bar")) return;
  var P = (BPX && BPX.BP && BPX.BP._portal) || { inicio: "", papers: [], actual: BPX && BPX.BP && BPX.BP.id };
  var actual = (P.papers || []).filter(function (p) { return p.id === P.actual; })[0] || { titulo: BPX && BPX.BP ? BPX.BP.titulo : "" };
  var papersHtml = (P.papers || []).map(function (p) {
    var on = p.id === P.actual;
    return '<li><a class="yb-paper' + (on ? ' yb-on' : '') + '" href="' + esc(p.url) + '"' + (on ? ' aria-current="page"' : '') + '>' +
      '<b>' + esc(p.titulo) + '</b><span>' + esc(p.subtitulo || "") + (p.anio ? ' · ' + esc(p.anio) : '') + '</span>' + (on ? '<em>You are here</em>' : '') + '</a></li>';
  }).join("") + (P.inicio ? '<li class="yb-todos"><a href="' + esc(P.inicio) + '">All papers</a></li>' : "");

  var nav = document.createElement("nav");
  nav.className = "yb-bar";
  nav.setAttribute("aria-label", "Portal paper-diff.io");
  nav.innerHTML =
    '<div class="yb-in">' +
      '<a class="yb-logo" href="' + esc(P.inicio || "#") + '" aria-label="paper-diff.io: all papers">' +
        logoSvg("yb-claro", "#171717", "#777777", "#D9D9D9") + logoSvg("yb-oscuro", "#F2F2F2", "#969696", "#5F5F5F") + '</a>' +
      '<div class="yb-drop">' +
        '<button type="button" class="yb-btn" id="yb-papers-btn" aria-expanded="false" aria-controls="yb-papers"><span class="yb-k">Paper</span><b>' + esc(actual.titulo) + '</b><span class="yb-car" aria-hidden="true">▾</span></button>' +
        '<div class="yb-pop" id="yb-papers" hidden><ul>' + papersHtml + '</ul></div>' +
      '</div>' +
      '<div class="yb-secs" role="navigation" aria-label="Sections"></div>' +
      '<button type="button" class="yb-btn yb-menu-btn" id="yb-menu-btn" aria-expanded="false" aria-controls="yb-menu">Menu</button>' +
    '</div>' +
    '<div class="yb-menu" id="yb-menu" hidden>' +
      '<div class="yb-menu-in">' +
        '<p class="yb-h">Papers</p><ul>' + papersHtml + '</ul>' +
      '</div>' +
    '</div>';
  document.body.insertBefore(nav, document.body.firstChild);

  var secs = nav.querySelector(".yb-secs"), msecs = nav.querySelector(".yb-menu-secs");
  function pintarSecs() {
    var S = secciones();
    secs.innerHTML = S.map(function (x) { return '<a href="#' + esc(x.id) + '" data-sec="' + esc(x.id) + '"' + (x.on ? ' aria-current="true"' : '') + '>' + esc(x.t) + '</a>'; }).join("");
    if (msecs) msecs.innerHTML = S.map(function (x) { return '<li><a href="#' + esc(x.id) + '" data-sec="' + esc(x.id) + '"' + (x.on ? ' aria-current="true"' : '') + '>' + esc(x.t) + '</a></li>'; }).join("");
  }
  pintarSecs();
  if (BPX && BPX.tabs && BPX.tabs.on) BPX.tabs.on(pintarSecs);
  document.addEventListener("click", function (ev) { if (ev.target.closest && ev.target.closest('.tabbar[data-group="main"] .tab')) setTimeout(pintarSecs, 0); });

  var pb = nav.querySelector("#yb-papers-btn"), pop = nav.querySelector("#yb-papers");
  var mb = nav.querySelector("#yb-menu-btn"), menu = nav.querySelector("#yb-menu");
  function abrir(btn, el, on) { el.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false"); }
  pb.addEventListener("click", function (ev) { ev.stopPropagation(); abrir(mb, menu, false); abrir(pb, pop, pop.hidden); });
  mb.addEventListener("click", function (ev) { ev.stopPropagation(); abrir(pb, pop, false); abrir(mb, menu, menu.hidden); mb.textContent = menu.hidden ? "Menu" : "Close"; });
  nav.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-sec]");
    if (!a) return;
    ev.preventDefault();
    abrir(mb, menu, false); mb.textContent = "Menu";
    irA(a.getAttribute("data-sec"));
  });
  document.addEventListener("click", function (ev) {
    if (!nav.contains(ev.target)) { abrir(pb, pop, false); abrir(mb, menu, false); mb.textContent = "Menu"; }
  });
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") { abrir(pb, pop, false); abrir(mb, menu, false); mb.textContent = "Menu"; }
  });
}

function aplicar() {
  ingles();
  citar();
  barra();
  encabezado();
  teñirTodo(document.body);
}

// Los módulos y MathJax dibujan después (fases, zooms, ecuaciones): se vuelve a teñir una vez por cuadro.
var pendientes = [];
var obs = new MutationObserver(function (muts) {
  var vacio = pendientes.length === 0;
  muts.forEach(function (m) {
    if (m.type === "attributes") pendientes.push(m.target);
    else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) pendientes.push(n); });
  });
  if (vacio && pendientes.length) requestAnimationFrame(function () {
    var lote = pendientes; pendientes = [];
    lote.forEach(function (n) { if (n.tagName && n.closest && n.closest("svg")) teñir(n); teñirTodo(n); });
  });
});

function iniciar() {
  aplicar();
  obs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["fill", "stroke"] });
}

/* Encabezado «Mosaico de marca» (opción 5 elegida por el usuario): identificador arXiv en una etiqueta de tinta, el título
   completo del paper, los autores con sus afiliaciones como en el PDF, los accesos (arXiv, PDF, código) y las herramientas
   de la página; el mosaico de bloques de la marca detrás, a la derecha. Lee cita.titulo_paper, cita.autores_lista,
   cita.afiliaciones, cita.version, cita.categoria y cita.arxiv; sin título completo deja el encabezado como estaba. */
function encabezado() {
  var head = document.querySelector("header.head");
  var BP = BPX && BPX.BP, c = BP && BP.cita;
  if (!head || !c || !c.titulo_paper || head.querySelector(".yb-h5")) return;
  var tools = head.querySelector('[data-slot="header-tools"]');
  var id = c.arxiv ? "arXiv:" + c.arxiv + (c.version || "") + (c.categoria ? " [" + c.categoria + "]" : "") : "";
  var autores = (c.autores_lista || []).map(function (a) {
    return '<span class="yb-autor">' + esc(a[0]) + (a[1] && a[1].length && (c.afiliaciones || []).length > 1 ? "<sup>" + a[1].join(",") + "</sup>" : "") + "</span>";
  }).join(", ");
  var afis = (c.afiliaciones || []).map(function (f, i) { return ((c.afiliaciones.length > 1) ? "<sup>" + (i + 1) + "</sup>" : "") + esc(f); }).join(" · ");
  var ICO = {
    arxiv: '<svg class="yb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 2h6l3 3v9H4z"/><path d="M10 2v3h3"/></svg>',
    pdf: '<svg class="yb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M8 2v8m0 0 3-3m-3 3L5 7"/><path d="M3 12v2h10v-2"/></svg>',
    code: '<svg class="yb-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m6 4-4 4 4 4m4-8 4 4-4 4"/></svg>'
  };
  var acc = "";
  if (c.arxiv) acc += '<a class="yb-acc yb-p" href="https://arxiv.org/abs/' + esc(c.arxiv) + '">' + ICO.arxiv + "arXiv</a>" +
    '<a class="yb-acc" href="https://arxiv.org/pdf/' + esc(c.arxiv) + '">' + ICO.pdf + "PDF</a>";
  if (c.codigo && /^https?:/.test(c.codigo)) acc += '<a class="yb-acc" href="' + esc(c.codigo) + '">' + ICO.code + "Code</a>";
  var box = document.createElement("div");
  box.className = "yb-h5";
  box.innerHTML =
    '<div class="yb-art" aria-hidden="true"><svg viewBox="0 0 108 108">' + TILES("var(--ink)", "#969696", "var(--line)") + "</svg></div>" +
    '<div class="yb-txt">' + (id ? '<span class="yb-id">' + esc(id) + "</span>" : "") +
      '<h1 class="yb-tit">' + esc(c.titulo_paper) + "</h1>" +
      (autores ? '<p class="yb-aut">' + autores + "</p>" : "") + (afis ? '<p class="yb-afi">' + afis + "</p>" : "") +
      '<p class="yb-nom"><span>' + esc(BP.titulo) + "</span>" + (c.anio ? " · " + esc(c.anio) : "") + "</p>" +
    "</div>" +
    '<div class="yb-btns">' + acc + "</div>";
  // El título corto y el eyebrow anteriores se reemplazan; la línea de resumen (.lede) queda debajo.
  Array.prototype.forEach.call(head.children, function (ch) { if (!ch.classList.contains("lede")) ch.hidden = true; });
  head.insertBefore(box, head.firstChild);
  if (tools) { tools.classList.add("yb-tools"); box.querySelector(".yb-btns").appendChild(tools); }
  head.classList.add("yb-head");
}

/* Inglés en el marco de la página (pedido del usuario): encabezado, pestañas, subpestañas y barra en inglés; el contenido
   sigue en español. Se traducen los rótulos conocidos; un rótulo que no está en la tabla queda como está. */
var EN = {
  "Organización": "Overview", "Abstract": "Abstract", "Papers": "References", "Metodología": "Method", "Datasets": "Datasets",
  "Benchmarks": "Benchmarks", "Resultados": "Results", "Límites": "Limitations", "Repaso": "Review",
  "Recorrido": "Walkthrough", "Ecuación": "Equation", "Componentes": "Components", "Algoritmo": "Algorithm",
  "Hiperparámetros": "Hyperparameters", "Implementación": "Implementation",
  "Intuitivo": "Intuitive", "Técnico": "Technical", "Matemático": "Mathematical",
  "Principal": "Main result", "Ablaciones": "Ablations", "Por modelo": "By model", "Otros datasets": "Other datasets",
  "Preentrenamiento": "Pretraining", "Evaluación congelada": "Frozen evaluation", "Target: features y píxeles": "Target: features vs. pixels",
  "Pocas etiquetas": "Few labels", "Utility por modelo": "Utility by model", "Ataques exitosos": "Successful attacks",
  "Contra otras defensas": "Versus other defenses", "Costo en tokens": "Token cost", "Fallas por categoría": "Failures by category",
  "Activación de políticas": "Policy triggers",
  "Máscara por bloques": "Block mask", "Atención GQA causal": "Causal GQA attention", "Residual pre-norm": "Pre-norm residual",
  "Feed forward SwiGLU": "SwiGLU feed forward", "Hiperparámetros del probe": "Probe hyperparameters",
  "Máscara multi-block 3D": "3D multi-block mask", "Intérprete y grafo": "Interpreter and graph", "Políticas": "Policies", "Capacidades": "Capabilities",
  "Atajos": "Shortcuts", "Copiar enlace": "Copy link"
};
function ingles() {
  document.querySelectorAll(".tabbar .tab, .tabbar [role='tab']").forEach(function (t) {
    if (t.getAttribute("data-en")) return;
    var txt = (t.textContent || "").trim(), en = EN[txt];
    if (!en) return;
    t.setAttribute("data-en", "1");
    // Solo el texto propio del botón: los marcadores (visitada, etc.) van por CSS o en elementos hijos.
    var hecho = false;
    Array.prototype.forEach.call(t.childNodes, function (n) { if (!hecho && n.nodeType === 3 && n.nodeValue.trim() === txt) { n.nodeValue = n.nodeValue.replace(txt, en); hecho = true; } });
    if (!hecho) t.textContent = en;
    var al = t.getAttribute("aria-label");
    if (al) t.setAttribute("aria-label", al.replace(txt, en).replace(", visitada", ", visited"));
  });
  document.querySelectorAll('header.head [data-slot="header-tools"] .btn').forEach(function (b) {
    var txt = (b.textContent || "").trim();
    if (EN[txt]) b.textContent = EN[txt];
  });
  var labels = { "Secciones": "Sections", "Metodología": "Method", "Resultados": "Results", "Componentes": "Components" };
  document.querySelectorAll(".tabbar[aria-label]").forEach(function (b) { var v = b.getAttribute("aria-label"); if (labels[v]) b.setAttribute("aria-label", labels[v]); });
}

/* Citar: un menú con los formatos (APA 7, MLA 9, Chicago, IEEE, BibTeX) armados con los datos de cita del blueprint,
   más la ficha de estudio que antes copiaba «Copiar ficha». */
function partes(nombre) { var p = nombre.trim().split(/\s+/); return { dado: p.slice(0, -1).join(" "), apellido: p[p.length - 1] }; }
function iniciales(dado) { return dado.split(/[\s-]+/).filter(Boolean).map(function (x) { return x.charAt(0).toUpperCase() + "."; }).join(" "); }
function oracion(t) {
  // Sentence case para APA: minúscula salvo la primera palabra, la que sigue a «:» y las siglas o nombres con mayúsculas internas.
  var primera = true;
  return t.split(/(\s+)/).map(function (w) {
    if (/^\s+$/.test(w)) return w;
    var keep = primera || /[A-Z].*[A-Z]/.test(w) || /\d/.test(w);
    var out = keep ? w : w.charAt(0).toLowerCase() + w.slice(1);
    primera = /:$/.test(w);
    return out;
  }).join("");
}
function citas(BP) {
  var c = BP.cita || {}, L = (c.autores_lista || []).map(function (a) { return partes(a[0]); });
  if (!L.length || !c.titulo_paper) return null;
  var t = c.titulo_paper, y = c.anio, id = c.arxiv, doi = id ? "https://doi.org/10.48550/arXiv." + id : "";
  var apaA = L.map(function (a) { return a.apellido + ", " + iniciales(a.dado); });
  var apaAut = apaA.length === 1 ? apaA[0] : apaA.length === 2 ? apaA[0] + ", & " + apaA[1] : apaA.slice(0, -1).join(", ") + ", & " + apaA[apaA.length - 1];
  var apa = apaAut + " (" + y + "). " + oracion(t) + (id ? " (arXiv:" + id + "). arXiv. " + doi : ".");
  var mla = (L[0].apellido + ", " + L[0].dado) + (L.length === 2 ? ", and " + L[1].dado + " " + L[1].apellido : L.length > 2 ? ", et al" : "") +
    ". “" + t + ".” " + (id ? "arXiv, " + y + ", " + doi + "." : y + ".");
  var chiA = L.length > 10 ? L.slice(0, 7) : L;
  var chiAut = chiA.map(function (a, i) { return i === 0 ? a.apellido + ", " + a.dado : a.dado + " " + a.apellido; });
  var chiStr = chiAut.length === 1 ? chiAut[0] : (L.length > 10 ? chiAut.join(", ") + ", et al" : chiAut.slice(0, -1).join(", ") + ", and " + chiAut[chiAut.length - 1]);
  var chicago = chiStr + ". " + y + ". “" + t + ".” " + (id ? "arXiv preprint arXiv:" + id + ". " + doi + "." : "");
  var ieA = L.map(function (a) { return iniciales(a.dado) + " " + a.apellido; });
  var ieAut = ieA.length > 6 ? ieA[0] + " et al." : ieA.length === 1 ? ieA[0] : ieA.length === 2 ? ieA[0] + " and " + ieA[1] : ieA.slice(0, -1).join(", ") + ", and " + ieA[ieA.length - 1];
  var ieee = ieAut + ", “" + t + ",” " + (id ? "arXiv:" + id + ", " + y + ". [Online]. Available: " + doi : y + ".");
  var bib = "@misc{" + (BP.id || "paper") + ",\n  title = {" + t + "},\n  author = {" + L.map(function (a) { return a.apellido + ", " + a.dado; }).join(" and ") + "},\n  year = {" + y + "}" +
    (id ? ",\n  eprint = {" + id + "},\n  archivePrefix = {arXiv}" + (c.categoria ? ",\n  primaryClass = {" + c.categoria + "}" : "") + ",\n  doi = {10.48550/arXiv." + id + "},\n  url = {https://arxiv.org/abs/" + id + "}" : "") + "\n}";
  return [["APA 7", apa], ["MLA 9", mla], ["Chicago", chicago], ["IEEE", ieee], ["BibTeX", bib]];
}
function citar() {
  var BP = BPX && BPX.BP, tools = document.querySelector('header.head [data-slot="header-tools"]');
  if (!BP || !tools || tools.querySelector(".yb-cite")) return;
  var C = citas(BP);
  if (!C) return;
  var ficha = tools.querySelector(".md-ficha");
  var wrap = document.createElement("div");
  wrap.className = "yb-cite";
  wrap.innerHTML = '<button type="button" class="btn yb-cite-btn" aria-expanded="false" aria-controls="yb-cite-pop">Cite <span aria-hidden="true">▾</span></button>' +
    '<div class="yb-cite-pop" id="yb-cite-pop" role="dialog" aria-label="Cite this paper" hidden><div class="yb-cite-cab"><strong>Cite this paper</strong><span>Choose a format and copy it.</span></div>' +
    C.map(function (x, i) { return '<div class="yb-cite-row"><div class="yb-cite-h"><b>' + esc(x[0]) + '</b><button type="button" class="btn yb-cite-copy" data-i="' + i + '">Copy</button></div><pre class="yb-cite-txt">' + esc(x[1]) + "</pre></div>"; }).join("") +
    (ficha ? '<div class="yb-cite-row"><div class="yb-cite-h"><b>Study card</b><button type="button" class="btn yb-cite-ficha">Copy</button></div><p class="yb-cite-nota">Plain-text summary: one line, architecture, TeX equation and main result.</p></div>' : "") +
    "</div>";
  if (ficha) { ficha.hidden = true; tools.insertBefore(wrap, ficha); } else tools.appendChild(wrap);
  var btn = wrap.querySelector(".yb-cite-btn"), pop = wrap.querySelector(".yb-cite-pop");
  function abrir(on) { pop.hidden = !on; btn.setAttribute("aria-expanded", on ? "true" : "false"); }
  btn.addEventListener("click", function (ev) { ev.stopPropagation(); abrir(pop.hidden); });
  pop.addEventListener("click", function (ev) {
    ev.stopPropagation();
    var b = ev.target.closest && ev.target.closest("button");
    if (!b) return;
    if (b.classList.contains("yb-cite-copy")) {
      var txt = C[+b.getAttribute("data-i")][1], fila = b.closest(".yb-cite-row");
      // Copiado: el menú se cierra y el botón «Cite» confirma. Sin portapapeles: queda abierto con el texto seleccionado.
      var listo = function (ok) {
        if (ok) {
          abrir(false);
          btn.innerHTML = 'Copied <span aria-hidden="true">✓</span>';
          setTimeout(function () { btn.innerHTML = 'Cite <span aria-hidden="true">▾</span>'; }, 1600);
        } else { b.textContent = "Select and copy"; setTimeout(function () { b.textContent = "Copy"; }, 1600); }
      };
      var aMano = function () {
        // Sin portapapeles: deja el texto seleccionado para copiarlo a mano.
        var pre = fila && fila.querySelector(".yb-cite-txt");
        if (pre && window.getSelection) { var r = document.createRange(); r.selectNodeContents(pre); var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
        listo(false);
      };
      if (BPX.copy) BPX.copy.last = txt;
      try { navigator.clipboard.writeText(txt).then(function () { listo(true); }, aMano); } catch (e) { aMano(); }
    }
    else if (b.classList.contains("yb-cite-ficha") && ficha) {
      ficha.click();
      abrir(false);
      btn.innerHTML = 'Copied <span aria-hidden="true">✓</span>';
      setTimeout(function () { btn.innerHTML = 'Cite <span aria-hidden="true">▾</span>'; }, 1600);
    }
  });
  document.addEventListener("click", function (ev) { if (!wrap.contains(ev.target)) abrir(false); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") abrir(false); });
}

// Arranque al final: todas las tablas y funciones de arriba ya están definidas.
if (BPX && BPX.ready) BPX.ready(iniciar); else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar); else iniciar();
