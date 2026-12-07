/* Notaciones para el grafo computacional: opciones 9 a 12.
 *
 * Cada opción dibuja el mismo grafo de referencia, la FFN SwiGLU de Llama 3.2 (1B):
 *   FFN(x) = ( SiLU(x W) ⊙ (x V) ) W2
 *   x [T, 2048] -> W, V (2048 -> 8192) -> SiLU solo en la rama W -> ⊙ -> W2 (8192 -> 2048) -> y [T, 2048]
 * más una tira con el resto del sistema: suma/residual, RMSNorm, atención, embedding.
 *
 *    9 · Aristas tipadas     (einops / jaxtyping)
 *   10 · Red de tensores     (Penrose)
 *   11 · Alfabeto de glifos  (diagrama de bloques)
 *   12 · Cintas de tensores  (Sankey)
 *
 * Contrato: window.NOTACIONES.push({ n, id, nombre, convencion, enfatiza, render(svg) })
 * con svg de viewBox "0 0 760 460". Sin librerías ni fuentes externas.
 */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var SANS = '"Helvetica Neue", Arial, sans-serif';
  var SERIF = 'Georgia, "Times New Roman", serif';
  var MONO = '"SF Mono", Menlo, Consolas, monospace';
  var NB = ' ';

  /* ---------- utilidades compartidas por las cuatro láminas ---------- */

  function el(parent, tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) {
      if (attrs[k] !== null && attrs[k] !== undefined && attrs[k] !== false) e.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(e);
    return e;
  }

  /* Texto por partes: cada parte puede cambiar fuente, color, cursiva o ser subíndice. */
  function tx(parent, x, y, content, o) {
    o = o || {};
    var t = el(parent, 'text', {
      x: x, y: y,
      'font-family': o.font || SANS,
      'font-size': o.size || 12,
      fill: o.fill || '#000',
      'text-anchor': o.anchor,
      'font-weight': o.weight,
      'font-style': o.italic ? 'italic' : null,
      'letter-spacing': o.ls,
      'class': o.cls
    });
    if (typeof content === 'string') { t.textContent = content; return t; }
    var vuelta = 0;
    content.forEach(function (p) {
      if (typeof p === 'string') p = { t: p };
      var dy = -vuelta;
      vuelta = 0;
      var a = {
        'font-family': p.font, 'font-size': p.size, fill: p.fill, 'font-weight': p.weight,
        'font-style': p.italic ? 'italic' : (p.roman ? 'normal' : null),
        'letter-spacing': p.ls
      };
      if (p.sub) {
        dy += 3.5; vuelta = 3.5;
        a['font-size'] = p.size || 11;
        a['font-style'] = 'normal';
      }
      if (dy) a.dy = dy;
      el(t, 'tspan', a).textContent = p.t;
    });
    return t;
  }

  function lamina(svg, P) {
    el(svg, 'rect', { x: 0.5, y: 0.5, width: 759, height: 459, rx: 16, fill: P.bg, stroke: P.borde, 'stroke-width': 1 });
  }

  function punta(defs, id, color, size) {
    var m = el(defs, 'marker', {
      id: id, viewBox: '0 0 10 10', refX: 9.2, refY: 5,
      markerWidth: size || 7, markerHeight: size || 7,
      orient: 'auto', markerUnits: 'userSpaceOnUse'
    });
    el(m, 'path', { d: 'M0.6,1.2 L9.6,5 L0.6,8.8 Z', fill: color });
  }

  /* Cabecera común: qué grafo es y su ecuación. */
  function cabecera(svg, P) {
    tx(svg, 30, 34, 'LLAMA 3.2 (1B)' + NB + NB + '·' + NB + NB + 'FEED-FORWARD SWIGLU',
      { size: 11, fill: P.tenue, weight: 600, ls: 1.3 });
    tx(svg, 30, 57, [
      { t: 'FFN(' }, { t: 'x', italic: true }, { t: ')' + NB + '=' + NB + '(' + NB + 'SiLU(' },
      { t: 'xW', italic: true }, { t: ')' + NB + '⊙' + NB }, { t: 'xV', italic: true },
      { t: NB + ')' + NB }, { t: 'W', italic: true }, { t: '2', sub: true }
    ], { font: SERIF, size: 15, fill: P.tinta });
  }

  /* Tira inferior: la raya, su rótulo y una nota opcional a la derecha. */
  function tira(svg, P, titulo, nota) {
    el(svg, 'line', { x1: 30, y1: 342.5, x2: 730, y2: 342.5, stroke: P.pelo, 'stroke-width': 1 });
    tx(svg, 30, 361, titulo || 'EL RESTO DEL SISTEMA, EN ESTA NOTACIÓN', { size: 11, fill: P.tenue, weight: 600, ls: 1.3 });
    if (nota) tx(svg, 730, 361, nota, { size: 11, fill: P.tenue, anchor: 'end' });
  }

  /* Rectángulo con radio distinto a cada lado (celdas de una pastilla partida). */
  function celda(x, y, w, h, rl, rr) {
    return 'M' + (x + rl) + ',' + y +
      ' H' + (x + w - rr) + ' A' + rr + ',' + rr + ' 0 0 1 ' + (x + w) + ',' + (y + rr) +
      ' V' + (y + h - rr) + ' A' + rr + ',' + rr + ' 0 0 1 ' + (x + w - rr) + ',' + (y + h) +
      ' H' + (x + rl) + ' A' + rl + ',' + rl + ' 0 0 1 ' + x + ',' + (y + h - rl) +
      ' V' + (y + rl) + ' A' + rl + ',' + rl + ' 0 0 1 ' + (x + rl) + ',' + y + ' Z';
  }

  window.NOTACIONES = window.NOTACIONES || [];

  /* =====================================================================
   * 9 · Aristas tipadas (einops / jaxtyping)
   * El nodo es mínimo; la información viaja en la arista: una pastilla con
   * la forma del tensor, una celda por dimensión y un color por nombre.
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 9,
    id: 'aristas-tipadas',
    nombre: 'Aristas tipadas',
    convencion: 'Anotaciones de forma al estilo de einops y jaxtyping: cada arista declara su tipo, una celda por dimensión.',
    enfatiza: 'Dónde cambia la forma del tensor: basta seguir el color de la pastilla para ver 2048 → 8192 → 2048.',
    render: function (svg) {
      var ID = 'aristas-tipadas';
      var P = {
        bg: '#FBFBF8', borde: '#E5E4DD', pelo: '#DFDED6',
        tinta: '#1A1D23', tinta2: '#3D444E', tenue: '#69717D', linea: '#868E99',
        T: '#0A7468', Tbg: '#D5EEE8',
        d: '#3545B0', dbg: '#E0E4FA',
        h: '#A9470F', hbg: '#FBE5D0'
      };
      var DIM = {
        T: { t: 'T', c: P.T, bg: P.Tbg, w: 22 },
        d: { t: '2048', c: P.d, bg: P.dbg, w: 42 },
        h: { t: '8192', c: P.h, bg: P.hbg, w: 42 }
      };
      lamina(svg, P);
      var defs = el(svg, 'defs', {});
      punta(defs, ID + '-punta', P.linea, 7);
      cabecera(svg, P);

      /* Pastilla de tipo: una celda por dimensión, color fijo por nombre. */
      function pastilla(g, cx, cy, dims, alto) {
        var H = alto || 20, r = H / 2, sep = 1.5;
        var W = (dims.length - 1) * sep;
        dims.forEach(function (k) { W += DIM[k].w; });
        var x = cx - W / 2;
        el(g, 'rect', { x: x - 4, y: cy - r - 4, width: W + 8, height: H + 8, rx: r + 4, fill: P.bg });
        dims.forEach(function (k, i) {
          var D = DIM[k], pri = i === 0, ult = i === dims.length - 1;
          el(g, 'path', { d: celda(x, cy - r, D.w, H, pri ? r : 2, ult ? r : 2), fill: D.bg });
          var cxT = x + D.w / 2 + (dims.length > 1 ? (pri ? 1 : (ult ? -1 : 0)) : 0);
          tx(g, cxT, cy + 4, D.t, { font: MONO, size: 11.5, weight: 600, fill: D.c, anchor: 'middle', cls: 'sobre' });
          x += D.w + sep;
        });
      }

      /* clave: relleno / hueco y los tres nombres de dimensión */
      var kc = el(svg, 'g', {});
      el(kc, 'circle', { cx: 520, cy: 30, r: 5, fill: P.tinta });
      tx(kc, 531, 34, 'nodo con pesos', { size: 11, fill: P.tenue });
      el(kc, 'circle', { cx: 636, cy: 30, r: 4.3, fill: P.bg, stroke: P.tinta, 'stroke-width': 1.4 });
      tx(kc, 647, 34, 'nodo sin pesos', { size: 11, fill: P.tenue });
      [['T', 432, 'posiciones'], ['d', 541, 'modelo'], ['h', 649, 'oculta']].forEach(function (k) {
        var D = DIM[k[0]];
        el(kc, 'path', { d: celda(k[1], 43, D.w, 16, 8, 8), fill: D.bg });
        tx(kc, k[1] + D.w / 2, 55, D.t, { font: MONO, size: 11, weight: 600, fill: D.c, anchor: 'middle' });
        tx(kc, k[1] + D.w + 6, 55, k[2], { size: 11, fill: P.tinta2 });
      });

      var g = el(svg, 'g', {});

      function arista(d, sinPunta) {
        el(g, 'path', {
          'class': 'ar', d: d, fill: 'none', stroke: P.linea, 'stroke-width': 1.4,
          'stroke-linecap': 'round', 'marker-end': sinPunta ? null : 'url(#' + ID + '-punta)'
        });
      }
      /* Nodo con pesos: disco lleno con el nombre del parámetro. */
      function lleno(cx, cy, r, partes, size) {
        el(g, 'circle', { 'class': 'nd', cx: cx, cy: cy, r: r, fill: P.tinta });
        tx(g, cx, cy + (size || 16) * 0.32, partes, { font: SERIF, size: size || 16, italic: true, fill: '#FFFFFF', anchor: 'middle' });
      }
      /* Nodo sin pesos: disco hueco con el símbolo de la operación dibujado. */
      function hueco(cx, cy, r) {
        el(g, 'circle', { 'class': 'nd', cx: cx, cy: cy, r: r, fill: '#FFFFFF', stroke: P.tinta, 'stroke-width': 1.5 });
        return el(g, 'g', { transform: 'translate(' + cx + ',' + cy + ')' });
      }
      function pie(cx, y, s, anchor) {
        tx(g, cx, y, s, { size: 11.5, fill: P.tenue, anchor: anchor || 'middle' });
      }

      var YA = 131, YM = 196, YB = 261, R = 16;

      /* aristas (debajo de nodos y pastillas) */
      arista('M52,' + YM + ' H148', true);
      arista('M148,' + YM + ' V' + (YA + 12) + ' Q148,' + YA + ' 160,' + YA + ' H187');
      arista('M148,' + YM + ' V' + (YB - 12) + ' Q148,' + YB + ' 160,' + YB + ' H187');
      el(g, 'circle', { cx: 148, cy: YM, r: 2.8, fill: P.linea });
      arista('M221,' + YA + ' H317');
      arista('M351,' + YA + ' H453 Q465,' + YA + ' 465,' + (YA + 12) + ' V' + (YM - R - 2));
      arista('M221,' + YB + ' H453 Q465,' + YB + ' 465,' + (YB - 12) + ' V' + (YM + R + 2));
      arista('M481,' + YM + ' H577');
      arista('M611,' + YM + ' H708');

      /* pastillas de tipo, una por arista */
      pastilla(g, 99, YM, ['T', 'd']);
      pastilla(g, 269, YA, ['T', 'h']);
      pastilla(g, 402, YA, ['T', 'h']);
      pastilla(g, 269, YB, ['T', 'h']);
      pastilla(g, 529, YM, ['T', 'h']);
      pastilla(g, 660, YM, ['T', 'd']);

      /* nodos */
      lleno(205, YA, R, [{ t: 'W' }]);
      lleno(205, YB, R, [{ t: 'V' }]);
      lleno(595, YM, R, [{ t: 'W', size: 15 }, { t: '2', sub: true, size: 11 }], 15);
      var s = hueco(335, YA, R);
      el(s, 'path', { d: 'M-10.5,3.2 C-6,3.6 -3.2,5.2 0,3 S5.6,-2.6 9.6,-6.6', fill: 'none', stroke: P.tinta, 'stroke-width': 1.6, 'stroke-linecap': 'round' });
      var m = hueco(465, YM, R);
      el(m, 'circle', { cx: 0, cy: 0, r: 2.8, fill: P.tinta });

      pie(205, YA + 33, 'Linear');
      pie(205, YB + 33, 'Linear');
      pie(335, YA + 33, 'SiLU');
      pie(595, YM + 33, 'Linear');
      pie(441, YM + 4, 'producto ⊙', 'end');

      /* tensores con nombre */
      tx(g, 38, YM + 5, 'x', { font: SERIF, size: 17, italic: true, fill: P.tinta, anchor: 'middle' });
      tx(g, 721, YM + 5, 'y', { font: SERIF, size: 17, italic: true, fill: P.tinta, anchor: 'middle' });
      tx(g, 529, YM - 19, 'h', { font: SERIF, size: 15, italic: true, fill: P.tinta2, anchor: 'middle' });

      /* ---- tira: el resto del sistema ---- */
      tira(svg, P, null, 'el tipo de salida va siempre en la arista');
      var Y = 398, r = 12;
      var t = el(svg, 'g', {});
      function ar2(d) {
        el(t, 'path', { 'class': 'ar', d: d, fill: 'none', stroke: P.linea, 'stroke-width': 1.4, 'stroke-linecap': 'round', 'marker-end': 'url(#' + ID + '-punta)' });
      }
      function disco(cx, lleno_) {
        el(t, 'circle', { 'class': 'nd', cx: cx, cy: Y, r: r, fill: lleno_ ? P.tinta : '#FFFFFF', stroke: P.tinta, 'stroke-width': 1.5 });
      }
      function letra(cx, s2) {
        tx(t, cx, Y + 4.6, s2, { font: SERIF, size: 14, italic: true, fill: '#FFFFFF', anchor: 'middle' });
      }
      var x0;

      /* suma / residual: dos aristas del mismo tipo entran, una sale */
      x0 = 30;
      ar2('M' + x0 + ',' + (Y - 13) + ' C' + (x0 + 16) + ',' + (Y - 13) + ' ' + (x0 + 16) + ',' + (Y - 4.5) + ' ' + (x0 + 33.4) + ',' + (Y - 4.5));
      ar2('M' + x0 + ',' + (Y + 13) + ' C' + (x0 + 16) + ',' + (Y + 13) + ' ' + (x0 + 16) + ',' + (Y + 4.5) + ' ' + (x0 + 33.4) + ',' + (Y + 4.5));
      ar2('M' + (x0 + 58) + ',' + Y + ' H' + (x0 + 150));
      pastilla(t, x0 + 103, Y, ['T', 'd']);
      disco(x0 + 46, false);
      el(t, 'path', { d: 'M' + (x0 + 40) + ',' + Y + ' H' + (x0 + 52) + ' M' + (x0 + 46) + ',' + (Y - 6) + ' V' + (Y + 6), stroke: P.tinta, 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' });

      /* RMSNorm: disco lleno (tiene ganancia) con las barras de norma */
      x0 = 206;
      ar2('M' + x0 + ',' + Y + ' H' + (x0 + 20));
      ar2('M' + (x0 + 46) + ',' + Y + ' H' + (x0 + 138));
      pastilla(t, x0 + 91, Y, ['T', 'd']);
      disco(x0 + 34, true);
      el(t, 'path', {
        d: 'M' + (x0 + 27.2) + ',' + (Y - 5.5) + ' v11 M' + (x0 + 30) + ',' + (Y - 5.5) + ' v11 M' + (x0 + 38) + ',' + (Y - 5.5) + ' v11 M' + (x0 + 40.8) + ',' + (Y - 5.5) + ' v11',
        stroke: '#FFFFFF', 'stroke-width': 1.3, 'stroke-linecap': 'round', fill: 'none'
      });
      el(t, 'circle', { cx: x0 + 34, cy: Y, r: 1.5, fill: '#FFFFFF' });

      /* atención */
      x0 = 382;
      ar2('M' + x0 + ',' + Y + ' H' + (x0 + 20));
      ar2('M' + (x0 + 46) + ',' + Y + ' H' + (x0 + 138));
      pastilla(t, x0 + 91, Y, ['T', 'd']);
      disco(x0 + 34, true);
      letra(x0 + 34, 'A');

      /* embedding: [T] entra, [T, 2048] sale */
      x0 = 558;
      pastilla(t, x0 + 11, Y, ['T']);
      ar2('M' + (x0 + 26) + ',' + Y + ' H' + (x0 + 44));
      ar2('M' + (x0 + 70) + ',' + Y + ' H' + (x0 + 164));
      pastilla(t, x0 + 116, Y, ['T', 'd']);
      disco(x0 + 58, true);
      letra(x0 + 58, 'E');

      ['suma / residual', 'normalización (RMSNorm)', 'atención', 'embedding: de ids a vectores'].forEach(function (s2, i) {
        tx(svg, 30 + i * 176, 443, s2, { size: 11.5, fill: P.tinta2 });
      });
    }
  });

  /* =====================================================================
   * 10 · Red de tensores (Penrose)
   * Nodo = tensor, pata = índice, patas unidas = contracción. Lo que no es
   * multilineal (SiLU, norma) se dibuja como una cápsula sobre la pata.
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 10,
    id: 'red-tensores',
    nombre: 'Red de tensores',
    convencion: 'Notación gráfica de Penrose, la de las redes de tensores en física: nodo = tensor, pata = índice, patas unidas = contracción.',
    enfatiza: 'Qué índices se contraen y cuáles quedan libres: la forma del resultado se lee en las patas sueltas.',
    render: function (svg) {
      var P = {
        bg: '#0F141B', borde: '#232C38', pelo: '#28323F',
        tinta: '#E9EDF2', tinta2: '#B7C1CD', tenue: '#8A96A5',
        nodo: '#18212C',
        t: '#A7B2C0', d: '#4CC9B0', h: '#F0B45B'
      };
      lamina(svg, P);
      cabecera(svg, P);

      /* clave */
      tx(svg, 730, 34, 'nodo = tensor · pata = índice · patas unidas = contracción', { size: 11, fill: P.tenue, anchor: 'end' });
      var k = el(svg, 'g', {});
      el(k, 'circle', { cx: 451, cy: 50, r: 5, fill: P.nodo, stroke: P.tinta, 'stroke-width': 1.4 });
      tx(k, 461, 54, 'dato', { size: 11, fill: P.tinta2 });
      el(k, 'rect', { x: 501, y: 45, width: 10, height: 10, rx: 2, fill: P.tinta });
      tx(k, 517, 54, 'parámetro', { size: 11, fill: P.tinta2 });
      el(k, 'circle', { cx: 591, cy: 50, r: 3.6, fill: P.tinta });
      tx(k, 600, 54, 'copia δ', { size: 11, fill: P.tinta2 });
      el(k, 'rect', { x: 657, y: 45, width: 18, height: 10, rx: 5, fill: 'none', stroke: P.tinta, 'stroke-width': 1.3, 'stroke-dasharray': '3 2' });
      tx(k, 681, 54, 'no lineal', { size: 11, fill: P.tinta2 });

      var g = el(svg, 'g', {});
      function pata(d, color, grupo) {
        el(grupo || g, 'path', { 'class': 'ar', d: d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round' });
      }
      /* rótulo de pata: nombre del índice arriba, tamaño abajo */
      function rot(x, y, nombre, dim, color) {
        tx(g, x, y - 9, nombre, { font: SERIF, size: 14, italic: true, fill: color, anchor: 'middle' });
        if (dim) tx(g, x, y + 19, dim, { font: MONO, size: 11, fill: P.tenue, anchor: 'middle' });
      }
      function dato(grupo, cx, cy, r, s, size) {
        el(grupo, 'circle', { 'class': 'nd', cx: cx, cy: cy, r: r, fill: P.nodo, stroke: P.tinta, 'stroke-width': 1.5 });
        tx(grupo, cx, cy + (size || 16) * 0.3, s, { font: SERIF, size: size || 16, italic: true, fill: P.tinta, anchor: 'middle' });
      }
      function param(grupo, cx, cy, a, partes, size) {
        el(grupo, 'rect', { 'class': 'nd', x: cx - a, y: cy - a, width: 2 * a, height: 2 * a, rx: a > 14 ? 5 : 3.5, fill: P.tinta });
        tx(grupo, cx, cy + (size || 16) * 0.32, partes, { font: SERIF, size: size || 16, italic: true, fill: P.bg, anchor: 'middle' });
      }
      function copia(grupo, cx, cy, r) {
        el(grupo, 'circle', { cx: cx, cy: cy, r: r || 5, fill: P.tinta });
      }
      function capsula(grupo, cx, cy, w, h, s) {
        el(grupo, 'rect', { 'class': 'nd', x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: h / 2, fill: P.bg, stroke: P.tinta, 'stroke-width': 1.4, 'stroke-dasharray': '4 3' });
        tx(grupo, cx, cy + 4, s, { size: 11.5, weight: 600, fill: P.tinta, anchor: 'middle' });
      }

      var YA = 143, YM = 200, YB = 257, YN = 309;

      /* patas */
      pata('M44,' + YM + ' H100', P.t);
      pata('M100,' + YM + ' C132,' + YM + ' 128,' + YA + ' 161,' + YA, P.t);
      pata('M100,' + YM + ' C132,' + YM + ' 128,' + YB + ' 161,' + YB, P.t);
      pata('M195,' + YA + ' H268', P.d);
      pata('M195,' + YB + ' H268', P.d);
      pata('M302,' + YA + ' H366', P.h);
      pata('M424,' + YA + ' H444 C478,' + YA + ' 474,' + YM + ' 505,' + YM, P.h);
      pata('M302,' + YB + ' H444 C478,' + YB + ' 474,' + YM + ' 505,' + YM, P.h);
      pata('M505,' + YM + ' H573', P.h);
      pata('M607,' + YM + ' H690', P.d);

      /* rótulos de pata */
      rot(68, YM, 't', 'T', P.t);
      rot(231, YA, 'i', '2048', P.d);
      rot(231, YB, 'i′', '2048', P.d);
      rot(334, YA, 'j', '8192', P.h);
      rot(334, YB, 'j', '8192', P.h);
      rot(545, YM, 'j', '8192', P.h);
      rot(650, YM, 'k', '2048', P.d);

      /* nodos */
      copia(g, 100, YM);
      copia(g, 505, YM);
      dato(g, 178, YA, 17, 'x');
      dato(g, 178, YB, 17, 'x');
      param(g, 285, YA, 17, [{ t: 'W' }]);
      param(g, 285, YB, 17, [{ t: 'V' }]);
      param(g, 590, YM, 17, [{ t: 'W', size: 15 }, { t: '2', sub: true, size: 11 }], 15);
      capsula(g, 395, YA, 58, 26, 'SiLU');

      /* anotaciones */
      tx(g, 505, YM - 14, '⊙', { font: SERIF, size: 15, fill: P.tinta, anchor: 'middle' });
      tx(g, 178, YM + 4, 'la misma x', { size: 11, fill: P.tenue, anchor: 'middle', italic: true });
      tx(g, 395, YA - 31, 'no lineal: va sobre la pata, no es un tensor', { size: 11, fill: P.tenue, anchor: 'middle' });

      /* lo que queda: las patas libres son la forma del resultado */
      var n = el(svg, 'g', {});
      pata('M44,' + YN + ' H62', P.t, n);
      pata('M86,' + YN + ' H104', P.d, n);
      dato(n, 74, YN, 12, 'y', 14);
      tx(n, 116, YN + 4, [
        { t: 'quedan libres ' }, { t: 't', font: SERIF, italic: true, size: 13, fill: P.t }, { t: ' y ' },
        { t: 'k', font: SERIF, italic: true, size: 13, fill: P.d }, { t: ': la red entera es ' },
        { t: 'y', font: SERIF, italic: true, size: 13, fill: P.tinta }, { t: ' ' + NB },
        { t: '[T, 2048]', font: MONO, size: 11, fill: P.tinta }
      ], { size: 11.5, fill: P.tinta2 });

      /* ---- tira ---- */
      tira(svg, P, null, 'una pata por índice, siempre');
      var Y = 400, t = el(svg, 'g', {}), x0;
      function ix(x, s, color) {
        tx(t, x, Y - 8, s, { font: SERIF, size: 12.5, italic: true, fill: color, anchor: 'middle' });
      }

      /* suma: dos redes lado a lado con un + entre ellas */
      x0 = 30;
      pata('M' + (x0 + 23) + ',' + Y + ' H' + (x0 + 49), P.d, t);
      dato(t, x0 + 12, Y, 11, 'a', 13);
      tx(t, x0 + 66, Y + 5, '+', { font: SERIF, size: 16, fill: P.tinta, anchor: 'middle' });
      pata('M' + (x0 + 105) + ',' + Y + ' H' + (x0 + 131), P.d, t);
      dato(t, x0 + 94, Y, 11, 'b', 13);

      /* RMSNorm: otra función no lineal, otra cápsula sobre la pata */
      x0 = 206;
      pata('M' + x0 + ',' + Y + ' H' + (x0 + 26), P.d, t);
      pata('M' + (x0 + 76) + ',' + Y + ' H' + (x0 + 102), P.d, t);
      capsula(t, x0 + 51, Y, 50, 22, 'RMS');

      /* atención: A tiene dos patas de secuencia; una se contrae con x */
      x0 = 382;
      pata('M' + x0 + ',' + Y + ' H' + (x0 + 24), P.t, t);
      pata('M' + (x0 + 46) + ',' + Y + ' H' + (x0 + 80), P.t, t);
      pata('M' + (x0 + 102) + ',' + Y + ' H' + (x0 + 128), P.d, t);
      param(t, x0 + 35, Y, 11, 'A', 13);
      dato(t, x0 + 91, Y, 11, 'x', 13);
      ix(x0 + 11, 't', P.t);
      ix(x0 + 63, 's', P.t);
      ix(x0 + 116, 'i', P.d);

      /* embedding: un one-hot contraído con E por la pata de vocabulario */
      x0 = 558;
      pata('M' + (x0 + 14) + ',' + Y + ' H' + (x0 + 50), P.t, t);
      pata('M' + (x0 + 72) + ',' + Y + ' H' + (x0 + 100), P.d, t);
      el(t, 'path', { d: 'M' + x0 + ',' + (Y - 8) + ' L' + (x0 + 14) + ',' + Y + ' L' + x0 + ',' + (Y + 8) + ' Z', fill: P.nodo, stroke: P.tinta, 'stroke-width': 1.5, 'stroke-linejoin': 'round' });
      param(t, x0 + 61, Y, 11, 'E', 13);
      ix(x0 + 32, 'v', P.t);
      ix(x0 + 87, 'i', P.d);

      ['suma: dos redes y un +', 'RMSNorm: otra cápsula', 'atención: A con dos patas T', 'embedding: one-hot · E'].forEach(function (s, i) {
        tx(svg, 30 + i * 176, 443, s, { size: 11.5, fill: P.tinta2 });
      });
    }
  });

  /* =====================================================================
   * 11 · Alfabeto de glifos (diagrama de bloques)
   * Una forma fija por tipo de componente y una marca de una letra.
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 11,
    id: 'alfabeto-glifos',
    nombre: 'Alfabeto de glifos',
    convencion: 'Símbolos de diagrama de bloques, como los de un esquema electrónico: una forma fija por tipo de componente.',
    enfatiza: 'El tipo de cada componente de un vistazo, incluso en miniatura: la forma dice qué es y la letra dice cuál.',
    render: function (svg) {
      var ID = 'alfabeto-glifos';
      var P = {
        bg: '#F5F1E8', borde: '#E4DCCB', pelo: '#DDD5C3',
        tinta: '#23211D', tinta2: '#48443C', tenue: '#756F63', linea: '#8B8476',
        pesos: '#27478A', nolin: '#C2472C', norma: '#2B6E5C', arit: '#34322D'
      };
      lamina(svg, P);
      var defs = el(svg, 'defs', {});
      punta(defs, ID + '-punta', P.linea, 7);
      cabecera(svg, P);

      /* clave */
      tx(svg, 730, 34, 'forma = tipo de componente · letra = cuál', { size: 11, fill: P.tenue, anchor: 'end' });
      [['pesos', P.pesos, 450], ['no lineal', P.nolin, 514], ['norma', P.norma, 590], ['aritmética', P.arit, 657]].forEach(function (c) {
        el(svg, 'rect', { x: c[2], y: 45, width: 9, height: 9, rx: 2, fill: c[1] });
        tx(svg, c[2] + 14, 54, c[0], { size: 11, fill: P.tinta2 });
      });

      /* ---- el alfabeto: cada glifo se dibuja centrado en (0,0) a escala k ---- */
      function marca(q, s) {
        tx(q, 0, 5, s, { size: 14, weight: 700, fill: '#FFFFFF', anchor: 'middle' });
      }
      var GLIFO = {
        linear: function (q) {
          el(q, 'rect', { 'class': 'nd', x: -17, y: -17, width: 34, height: 34, rx: 4.5, fill: P.pesos });
          marca(q, 'L');
        },
        act: function (q, letra) {
          el(q, 'circle', { 'class': 'nd', cx: 0, cy: 0, r: 18, fill: P.nolin });
          marca(q, letra || 'S');
        },
        mul: function (q) {
          el(q, 'path', { 'class': 'nd', d: 'M0,-21 L21,0 L0,21 L-21,0 Z', fill: P.arit, stroke: P.arit, 'stroke-width': 2, 'stroke-linejoin': 'round' });
          el(q, 'circle', { cx: 0, cy: 0, r: 6.2, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 1.6 });
          el(q, 'circle', { cx: 0, cy: 0, r: 1.7, fill: '#FFFFFF' });
        },
        suma: function (q) {
          el(q, 'path', { 'class': 'nd', d: 'M0,-21 L21,0 L0,21 L-21,0 Z', fill: P.arit, stroke: P.arit, 'stroke-width': 2, 'stroke-linejoin': 'round' });
          el(q, 'path', { d: 'M-7,0 H7 M0,-7 V7', stroke: '#FFFFFF', 'stroke-width': 1.9, 'stroke-linecap': 'round', fill: 'none' });
        },
        norma: function (q) {
          el(q, 'path', { 'class': 'nd', d: 'M-21,0 L-10.5,-18 L10.5,-18 L21,0 L10.5,18 L-10.5,18 Z', fill: P.norma, stroke: P.norma, 'stroke-width': 2, 'stroke-linejoin': 'round' });
          marca(q, 'N');
        },
        atencion: function (q) {
          el(q, 'path', { 'class': 'nd', d: 'M-27,0 Q0,-25 27,0 Q0,25 -27,0 Z', fill: P.pesos, stroke: P.pesos, 'stroke-width': 2, 'stroke-linejoin': 'round' });
          marca(q, 'A');
        },
        embedding: function (q) {
          el(q, 'rect', { 'class': 'nd', x: -26, y: -15, width: 52, height: 30, rx: 15, fill: P.pesos });
          marca(q, 'E');
        }
      };
      function glifo(padre, tipo, cx, cy, k, extra) {
        var q = el(padre, 'g', { transform: 'translate(' + cx + ',' + cy + ')' + (k && k !== 1 ? ' scale(' + k + ')' : '') });
        GLIFO[tipo](q, extra);
        return q;
      }

      var g = el(svg, 'g', {});
      function arista(d, sinPunta) {
        el(g, 'path', {
          'class': 'ar', d: d, fill: 'none', stroke: P.linea, 'stroke-width': 1.4,
          'stroke-linecap': 'round', 'marker-end': sinPunta ? null : 'url(#' + ID + '-punta)'
        });
      }
      function forma(cx, y, s) {
        tx(g, cx, y, s, { font: MONO, size: 11, fill: P.tenue, anchor: 'middle' });
      }
      function nombre(cx, y, partes) {
        tx(g, cx, y, partes, { font: SERIF, size: 15, italic: true, fill: P.tinta, anchor: 'middle' });
      }

      var YA = 147, YM = 212, YB = 277;
      var XF = 132, XL = 216, XS = 346, XM = 456, XW = 576;

      arista('M52,' + YM + ' H' + XF, true);
      arista('M' + XF + ',' + YM + ' V' + (YA + 12) + ' Q' + XF + ',' + YA + ' ' + (XF + 12) + ',' + YA + ' H' + (XL - 19));
      arista('M' + XF + ',' + YM + ' V' + (YB - 12) + ' Q' + XF + ',' + YB + ' ' + (XF + 12) + ',' + YB + ' H' + (XL - 19));
      el(g, 'circle', { cx: XF, cy: YM, r: 2.8, fill: P.linea });
      arista('M' + (XL + 17) + ',' + YA + ' H' + (XS - 20));
      arista('M' + (XS + 18) + ',' + YA + ' H' + (XM - 12) + ' Q' + XM + ',' + YA + ' ' + XM + ',' + (YA + 12) + ' V' + (YM - 24));
      arista('M' + (XL + 17) + ',' + YB + ' H' + (XM - 12) + ' Q' + XM + ',' + YB + ' ' + XM + ',' + (YB - 12) + ' V' + (YM + 24));
      arista('M' + (XM + 22) + ',' + YM + ' H' + (XW - 19));
      arista('M' + (XW + 17) + ',' + YM + ' H704');

      glifo(g, 'linear', XL, YA);
      glifo(g, 'linear', XL, YB);
      glifo(g, 'act', XS, YA);
      glifo(g, 'mul', XM, YM);
      glifo(g, 'linear', XW, YM);

      /* nombres de parámetros y de funciones */
      nombre(XL, YA - 26, [{ t: 'W' }]);
      nombre(XL, YB - 26, [{ t: 'V' }]);
      nombre(XW, YM - 26, [{ t: 'W' }, { t: '2', sub: true }]);
      tx(g, XS, YA + 35, 'SiLU', { size: 11.5, fill: P.tinta2, anchor: 'middle', weight: 600 });

      /* tensores: aristas con su forma */
      tx(g, 38, YM + 5, 'x', { font: SERIF, size: 17, italic: true, fill: P.tinta, anchor: 'middle' });
      tx(g, 718, YM + 5, 'y', { font: SERIF, size: 17, italic: true, fill: P.tinta, anchor: 'middle' });
      forma(91, YM - 9, '[T, 2048]');
      forma((XL + 17 + XS - 20) / 2, YA - 9, '[T, 8192]');
      forma(403, YA - 9, '[T, 8192]');
      forma((XL + 17 + XS - 20) / 2, YB - 9, '[T, 8192]');
      forma(517, YM - 9, '[T, 8192]');
      tx(g, 517, YM + 20, 'h', { font: SERIF, size: 15, italic: true, fill: P.tinta2, anchor: 'middle' });
      forma(649, YM - 9, '[T, 2048]');

      /* ---- tira: el alfabeto completo ---- */
      el(svg, 'line', { x1: 30, y1: 342.5, x2: 730, y2: 342.5, stroke: P.pelo, 'stroke-width': 1 });
      tx(svg, 30, 361, 'EL ALFABETO: EN ESTE GRAFO', { size: 11, fill: P.tenue, weight: 600, ls: 1.3 });
      tx(svg, 330, 361, 'EL RESTO DEL SISTEMA', { size: 11, fill: P.tenue, weight: 600, ls: 1.3 });
      el(svg, 'line', { x1: 310.5, y1: 352, x2: 310.5, y2: 446, stroke: P.pelo, 'stroke-width': 1 });
      var t = el(svg, 'g', {});
      [
        ['linear', 56, 'Linear'], ['act', 152, 'activación (SiLU)'], ['mul', 252, 'producto ⊙'],
        ['suma', 374, 'suma / residual'], ['norma', 478, 'RMSNorm'], ['atencion', 580, 'atención'], ['embedding', 682, 'embedding']
      ].forEach(function (c) {
        glifo(t, c[0], c[1], 400, 0.82);
        tx(t, c[1], 443, c[2], { size: 11.5, fill: P.tinta2, anchor: 'middle' });
      });
    }
  });

  /* =====================================================================
   * 12 · Cintas de tensores (Sankey)
   * El ancho de la cinta es la última dimensión del tensor, a escala
   * (2048 = 14 px, 8192 = 56 px). Las operaciones son puertas delgadas.
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 12,
    id: 'cintas-tensores',
    nombre: 'Cintas de tensores',
    convencion: 'Diagramas de Sankey y los bloques de ancho proporcional de las figuras de U-Net: el grosor es la magnitud que fluye.',
    enfatiza: 'Cuánto se ensancha y se estrecha la representación: la expansión 4× del FFN se ve sin leer un solo número.',
    render: function (svg) {
      var P = {
        bg: '#EEF1F3', borde: '#DAE0E5', pelo: '#D2D9DF',
        tinta: '#17212B', tinta2: '#394651', tenue: '#63717F',
        cinta: '#2A7483', acento: '#D9731F'
      };
      var A = 14, B = 56; /* 2048 y 8192, a la misma escala */
      lamina(svg, P);
      cabecera(svg, P);

      /* clave: la escala */
      tx(svg, 730, 34, 'ancho de la cinta = dimensión, a escala · puerta = operación', { size: 11, fill: P.tenue, anchor: 'end' });
      var k = el(svg, 'g', {});
      tx(k, 541, 54, '2048', { font: MONO, size: 11, fill: P.tinta2 });
      el(k, 'rect', { x: 575, y: 47, width: A, height: 6, fill: P.cinta });
      tx(k, 617, 54, '8192', { font: MONO, size: 11, fill: P.tinta2 });
      el(k, 'rect', { x: 651, y: 47, width: B, height: 6, fill: P.cinta });
      tx(k, 730, 54, '4×', { size: 11, fill: P.tenue, anchor: 'end' });

      var g = el(svg, 'g', {});
      /* cinta = trazo grueso; el halo del color del fondo separa las cintas apiladas */
      function cinta(grupo, d, w, halo) {
        if (halo) el(grupo, 'path', { d: d, fill: 'none', stroke: P.bg, 'stroke-width': w + 3 });
        el(grupo, 'path', { d: d, fill: 'none', stroke: P.cinta, 'stroke-width': w });
      }
      /* puerta = barra delgada que cruza la cinta */
      function puerta(grupo, x, y0, y1, estilo) {
        var a = { x: x - 2.5, y: y0, width: 5, height: y1 - y0, rx: 2.5 };
        if (estilo === 'acento') a.fill = P.acento;
        else if (estilo === 'hueca') { a.x = x - 3; a.width = 6; a.rx = 3; a.fill = P.bg; a.stroke = P.tinta; a['stroke-width'] = 1.5; }
        else a.fill = P.tinta;
        el(grupo, 'rect', a);
      }
      function insignia(grupo, cx, cy, r) {
        el(grupo, 'circle', { cx: cx, cy: cy, r: r, fill: '#FFFFFF', stroke: P.tinta, 'stroke-width': 1.5 });
      }
      function rotulo(x, y, tipo, partes, color) {
        var c = [{ t: tipo, weight: 600, fill: color || P.tinta }];
        if (partes) c = c.concat([{ t: NB + NB }], partes);
        tx(g, x, y, c, { size: 11.5, fill: P.tinta, anchor: 'middle' });
      }

      var YM = 200, YA = 135, YB = 265;
      var XW = 230, XS = 345, XP = 500, XO = 610;

      /* cintas */
      cinta(g, 'M58,' + YM + ' H150 C190,' + YM + ' 186,' + YB + ' ' + (XW - 1) + ',' + YB, A);
      cinta(g, 'M58,' + YM + ' H150 C190,' + YM + ' 186,' + YA + ' ' + (XW - 1) + ',' + YA, A);
      cinta(g, 'M' + XW + ',' + YB + ' H400 C452,' + YB + ' 446,' + (YM + B / 2) + ' ' + XP + ',' + (YM + B / 2), B);
      cinta(g, 'M' + XW + ',' + YA + ' H400 C452,' + YA + ' 446,' + (YM - B / 2) + ' ' + XP + ',' + (YM - B / 2), B, true);
      cinta(g, 'M' + XP + ',' + YM + ' H' + XO, B);
      cinta(g, 'M' + XO + ',' + YM + ' H704', A);

      /* puertas */
      puerta(g, XW, YA - B / 2 - 7, YA + B / 2 + 7);
      puerta(g, XW, YB - B / 2 - 7, YB + B / 2 + 7);
      puerta(g, XS, YA - B / 2 - 7, YA + B / 2 + 7, 'acento');
      puerta(g, XP, YM - B - 7, YM + B + 7);
      puerta(g, XO, YM - B / 2 - 7, YM + B / 2 + 7);
      insignia(g, XP, YM, 11);
      el(g, 'circle', { cx: XP, cy: YM, r: 5.6, fill: 'none', stroke: P.tinta, 'stroke-width': 1.4 });
      el(g, 'circle', { cx: XP, cy: YM, r: 1.6, fill: P.tinta });

      /* rótulos de puerta */
      var vW = [{ t: 'W', font: SERIF, italic: true, size: 15 }];
      var vV = [{ t: 'V', font: SERIF, italic: true, size: 15 }];
      var vW2 = [{ t: 'W', font: SERIF, italic: true, size: 15 }, { t: '2', sub: true, font: SERIF }];
      rotulo(XW, YA - B / 2 - 17, 'Linear', vW);
      rotulo(XS, YA - B / 2 - 17, 'SiLU', null, '#A9540F');
      rotulo(XW, YB + B / 2 + 24, 'Linear', vV);
      rotulo(XO, YM - B / 2 - 17, 'Linear', vW2);

      /* formas: sobre la cinta fina, dentro de la ancha */
      function fuera(x, y, s) { tx(g, x, y, s, { font: MONO, size: 11, fill: P.tinta2, anchor: 'middle' }); }
      function dentro(x, y, s) { tx(g, x, y, s, { font: MONO, size: 11.5, weight: 600, fill: '#FFFFFF', anchor: 'middle' }); }
      fuera(103, YM - 14, '[T, 2048]');
      dentro((XW + XS) / 2, YA + 4, '[T, 8192]');
      dentro((XW + XS) / 2, YB + 4, '[T, 8192]');
      tx(g, 522, YM + 5, 'h', { font: SERIF, size: 15, italic: true, fill: '#FFFFFF', anchor: 'middle' });
      dentro(567, YM + 4, '[T, 8192]');
      fuera(658, YM - 14, '[T, 2048]');
      tx(g, 42, YM + 5, 'x', { font: SERIF, size: 17, italic: true, fill: P.tinta, anchor: 'middle' });
      tx(g, 719, YM + 5, 'y', { font: SERIF, size: 17, italic: true, fill: P.tinta, anchor: 'middle' });
      /* en un Sankey la bifurcación reparte; aquí cada rama recibe x entera */
      tx(g, 252, YM + 4, 'la bifurcación copia, no reparte', { size: 11, fill: P.tenue, italic: true });

      /* ---- tira ---- */
      tira(svg, P, null, 'la puerta marca dónde cambia el ancho');
      var Y = 400, t = el(svg, 'g', {}), x0;

      /* suma / residual: la cinta del atajo se apila en la puerta + y sale una sola */
      x0 = 30;
      cinta(t, 'M' + x0 + ',' + (Y + 7) + ' H' + (x0 + 96), A);
      cinta(t, 'M' + x0 + ',' + (Y + 7) + ' H' + (x0 + 8) + ' C' + (x0 + 26) + ',' + (Y + 7) + ' ' + (x0 + 20) + ',' + (Y - 17) + ' ' + (x0 + 40) + ',' + (Y - 17) +
        ' H' + (x0 + 58) + ' C' + (x0 + 80) + ',' + (Y - 17) + ' ' + (x0 + 74) + ',' + (Y - 7) + ' ' + (x0 + 96) + ',' + (Y - 7), A, true);
      cinta(t, 'M' + (x0 + 96) + ',' + Y + ' H' + (x0 + 140), A);
      el(t, 'rect', { x: x0 + 47.5, y: Y - 5, width: 5, height: 24, rx: 2.5, fill: P.tenue });
      puerta(t, x0 + 96, Y - 20, Y + 20);
      insignia(t, x0 + 96, Y, 8.5);
      el(t, 'path', { d: 'M' + (x0 + 91.5) + ',' + Y + ' h9 M' + (x0 + 96) + ',' + (Y - 4.5) + ' v9', stroke: P.tinta, 'stroke-width': 1.5, 'stroke-linecap': 'round', fill: 'none' });

      /* RMSNorm: puerta hueca, el ancho no cambia */
      x0 = 206;
      cinta(t, 'M' + x0 + ',' + Y + ' H' + (x0 + 110), A);
      puerta(t, x0 + 55, Y - 14, Y + 14, 'hueca');

      /* atención: entre dos puertas, cada posición mira a las demás */
      x0 = 382;
      cinta(t, 'M' + x0 + ',' + Y + ' H' + (x0 + 38), A);
      cinta(t, 'M' + (x0 + 78) + ',' + Y + ' H' + (x0 + 116), A);
      [-12, 0, 12].forEach(function (a) {
        [-12, 0, 12].forEach(function (b) {
          el(t, 'line', { x1: x0 + 40, y1: Y + a, x2: x0 + 76, y2: Y + b, stroke: P.cinta, 'stroke-width': 1.1 });
        });
      });
      puerta(t, x0 + 38, Y - 19, Y + 19);
      puerta(t, x0 + 78, Y - 19, Y + 19);

      /* embedding: un id por posición (hilo) se convierte en una cinta de 2048 */
      x0 = 558;
      el(t, 'line', { x1: x0, y1: Y, x2: x0 + 50, y2: Y, stroke: P.cinta, 'stroke-width': 1.6 });
      cinta(t, 'M' + (x0 + 50) + ',' + Y + ' H' + (x0 + 116), A);
      puerta(t, x0 + 50, Y - 14, Y + 14);
      tx(t, x0 + 23, Y - 8, '[T]', { font: MONO, size: 11, fill: P.tinta2, anchor: 'middle' });

      ['suma / residual', 'normalización (RMSNorm)', 'atención', 'embedding: de ids a vectores'].forEach(function (s, i) {
        tx(svg, 30 + i * 176, 443, s, { size: 11.5, fill: P.tinta2 });
      });
    }
  });
})();
