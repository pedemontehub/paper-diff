/* Notaciones para el grafo computacional: opciones 5 a 8.
 *
 * Cada opción dibuja el mismo grafo de referencia, la FFN SwiGLU de Llama 3.2 (1B):
 *   FFN(x) = ( SiLU(x W) ⊙ (x V) ) W2
 *   x [T, 2048] -> W, V (2048 -> 8192) -> SiLU solo en la rama W -> ⊙ -> W2 (8192 -> 2048) -> y [T, 2048]
 * más una tira con el resto del sistema: suma/residual, RMSNorm, atención, embedding.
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

  /* Texto con partes: cada parte puede cambiar fuente, color, cursiva o ser subíndice. */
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
      'letter-spacing': o.ls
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

  /* Variable matemática: cursiva con serifa y subíndice opcional. */
  function mv(nombre, sub, size, fill) {
    var r = [{ t: nombre, font: SERIF, italic: true, size: size, fill: fill }];
    if (sub) r.push({ t: sub, sub: true, font: SERIF, fill: fill });
    return r;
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

  /* Tira inferior: cómo dibuja esta notación los otros cuatro tipos de componente. */
  function tira(svg, P, celdas, nota, xs) {
    el(svg, 'line', { x1: 30, y1: 342.5, x2: 730, y2: 342.5, stroke: P.pelo, 'stroke-width': 1 });
    tx(svg, 30, 361, 'EL RESTO DEL SISTEMA, EN ESTA NOTACIÓN', { size: 11, fill: P.tenue, weight: 600, ls: 1.3 });
    if (nota) tx(svg, 730, 361, nota, { size: 11, fill: P.tenue, anchor: 'end' });
    celdas.forEach(function (c, i) {
      var x = xs ? xs[i] : 30 + i * 176;
      c.dibuja(el(svg, 'g', {}), x, 398);
      tx(svg, x, 443, c.pie, { size: 11.5, fill: P.tinta2 });
    });
  }

  var PIES = ['suma / residual', 'normalización', 'atención', 'embedding'];

  window.NOTACIONES = window.NOTACIONES || [];

  /* =====================================================================
   * 5 · Nodo con atributos (ONNX / Netron)
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 5,
    id: 'nodo-atributos',
    nombre: 'Nodo con atributos',
    convencion: 'Fichas de operador de ONNX como las dibuja Netron: cabecera con el tipo, filas con los atributos.',
    enfatiza: 'Los hiperparámetros de cada operación (in, out, bias) a la vista, sin abrir el código.',
    render: function (svg) {
      var ID = 'nodo-atributos';
      var P = {
        bg: '#F4F5F7', borde: '#E1E4E9', pelo: '#DADEE5',
        tinta: '#1B2330', tinta2: '#3B4554', tenue: '#6A7483', linea: '#7F8998',
        ficha: '#FFFFFF', pastilla: '#E3E7ED',
        pesos: '#2C4C82', act: '#A2472F', norm: '#2F6B57', arit: '#3A414C'
      };
      lamina(svg, P);
      var defs = el(svg, 'defs', {});
      punta(defs, ID + '-punta', P.linea, 7);
      cabecera(svg, P);

      /* clave de color */
      tx(svg, 730, 34, 'cabecera = tipo de operación · filas = atributos', { size: 11, fill: P.tenue, anchor: 'end' });
      [['pesos', P.pesos, 452], ['activación', P.act, 515], ['norma', P.norm, 600], ['aritmética', P.arit, 665]].forEach(function (k) {
        el(svg, 'rect', { x: k[2], y: 45, width: 9, height: 9, rx: 2, fill: k[1] });
        tx(svg, k[2] + 14, 54, k[0], { size: 11, fill: P.tinta2 });
      });

      var g = el(svg, 'g', {});

      function arista(d) {
        el(g, 'path', { 'class': 'ar', d: d, fill: 'none', stroke: P.linea, 'stroke-width': 1.3, 'marker-end': 'url(#' + ID + '-punta)' });
      }
      function forma(x, y, s, anchor) {
        tx(g, x, y, s, { font: MONO, size: 11, fill: P.tinta2, anchor: anchor || 'middle' });
      }

      /* ficha de operador: cabecera de color + filas clave/valor; sin filas queda solo la cabecera */
      function ficha(gg, x, y, w, o) {
        var hh = o.hh || 22, rp = o.rp || 16, n = (o.filas || []).length;
        var h = n ? hh + n * rp + 9 : hh + 4;
        var r = 6;
        el(gg, 'rect', { 'class': 'nd', x: x, y: y, width: w, height: h, rx: r, fill: n ? P.ficha : o.color, stroke: o.color, 'stroke-width': 1 });
        if (n) {
          el(gg, 'path', {
            d: 'M' + x + ',' + (y + hh) + ' V' + (y + r) + ' Q' + x + ',' + y + ' ' + (x + r) + ',' + y +
               ' H' + (x + w - r) + ' Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + ' V' + (y + hh) + ' Z',
            fill: o.color
          });
        }
        var by = n ? y + hh / 2 + 4.2 : y + h / 2 + 4.2;
        if (o.nombre) {
          tx(gg, x + 10, by, o.tipo, { size: 12, weight: 700, fill: '#FFFFFF' });
          tx(gg, x + w - 10, by + 0.5, o.nombre, { font: SERIF, size: 14, fill: '#FFFFFF', anchor: 'end' });
        } else {
          tx(gg, n ? x + 10 : x + w / 2, by, o.tipo, { size: 12, weight: 700, fill: '#FFFFFF', anchor: n ? null : 'middle' });
        }
        (o.filas || []).forEach(function (f, i) {
          var ry = y + hh + 4 + rp * (i + 1) - 4;
          tx(gg, x + 10, ry, f[0], { font: MONO, size: 11, fill: P.tenue });
          tx(gg, x + w - 10, ry, f[1], { font: MONO, size: 11, fill: P.tinta, anchor: 'end' });
        });
        return h;
      }
      function tensor(x, y, nombre) {
        el(g, 'rect', { 'class': 'nd', x: x, y: y - 13, width: 44, height: 26, rx: 13, fill: P.pastilla, stroke: '#C3C9D2', 'stroke-width': 1 });
        tx(g, x + 22, y + 5, nombre, { font: SERIF, size: 15, italic: true, fill: P.tinta, anchor: 'middle' });
      }

      var yT = 128, yM = 204, yB = 280;

      /* aristas (los tensores viajan por las aristas y llevan su forma) */
      arista('M78,' + yM + ' H142 Q150,' + yM + ' 150,' + (yM - 8) + ' V' + (yT + 8) + ' Q150,' + yT + ' 158,' + yT + ' H169');
      arista('M78,' + yM + ' H142 Q150,' + yM + ' 150,' + (yM + 8) + ' V' + (yB - 8) + ' Q150,' + yB + ' 158,' + yB + ' H169');
      arista('M282,' + yT + ' H355');
      arista('M390,' + (yT + 13) + ' V' + (yM - 14));
      arista('M282,' + yB + ' H382 Q390,' + yB + ' 390,' + (yB - 8) + ' V' + (yM + 14));
      arista('M424,' + yM + ' H501');
      arista('M614,' + yM + ' H685');

      /* forma arriba de la arista; nombre del tensor, si lo tiene, abajo */
      forma(110, yM - 9, '[T, 2048]');
      forma(319, yT - 9, '[T, 8192]');
      forma(380, 172, '[T, 8192]', 'end');
      forma(332, yB - 9, '[T, 8192]');
      forma(463, yM - 9, '[T, 8192]');
      tx(g, 463, yM + 19, 'h', { font: SERIF, size: 14, italic: true, fill: P.tinta, anchor: 'middle' });
      forma(650, yM - 9, '[T, 2048]');

      /* nodos */
      tensor(34, yM, 'x');
      var filasUp = [['in', '2048'], ['out', '8192'], ['bias', 'False']];
      ficha(g, 170, yT - 40, 112, { color: P.pesos, tipo: 'Linear', nombre: mv('W'), filas: filasUp });
      ficha(g, 170, yB - 40, 112, { color: P.pesos, tipo: 'Linear', nombre: mv('V'), filas: filasUp });
      ficha(g, 356, yT - 13, 68, { color: P.act, tipo: 'SiLU' });
      ficha(g, 356, yM - 13, 68, { color: P.arit, tipo: 'Mul' + NB + NB + '⊙' });
      ficha(g, 502, yM - 40, 112, { color: P.pesos, tipo: 'Linear', nombre: mv('W', '2'), filas: [['in', '8192'], ['out', '2048'], ['bias', 'False']] });
      tensor(686, yM, 'y');

      /* tira */
      var mini = { hh: 18, rp: 14 };
      tira(svg, P, [
        { pie: PIES[0], dibuja: function (gg, x, cy) { ficha(gg, x, cy - 13, 68, { color: P.arit, tipo: 'Add' + NB + NB + '+' }); } },
        { pie: PIES[1], dibuja: function (gg, x, cy) { ficha(gg, x, cy - 27, 116, { color: P.norm, tipo: 'RMSNorm', filas: [['dim', '2048'], ['eps', '1e-5']], hh: mini.hh, rp: mini.rp }); } },
        { pie: PIES[2], dibuja: function (gg, x, cy) { ficha(gg, x, cy - 27, 116, { color: P.pesos, tipo: 'Attention', filas: [['heads', '32'], ['kv_heads', '8']], hh: mini.hh, rp: mini.rp }); } },
        { pie: PIES[3], dibuja: function (gg, x, cy) { ficha(gg, x, cy - 27, 116, { color: P.pesos, tipo: 'Embedding', filas: [['vocab', '128256'], ['dim', '2048']], hh: mini.hh, rp: mini.rp }); } }
      ]);
    }
  });

  /* =====================================================================
   * 6 · Tabla de formas (Keras plot_model)
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 6,
    id: 'tabla-formas',
    nombre: 'Tabla de formas',
    convencion: 'plot_model(show_shapes=True) de Keras: cada capa es una tablita con su nombre, lo que entra y lo que sale.',
    enfatiza: 'La forma del tensor antes y después de cada capa, y en qué capa cambia.',
    render: function (svg) {
      var ID = 'tabla-formas';
      var P = {
        bg: '#FAF8F3', borde: '#E8E3D7', pelo: '#E2DCCE',
        tinta: '#22262B', tinta2: '#3F4349', tenue: '#7B756A', linea: '#3A3E44',
        celda: '#FFFFFF', regla: '#CFC9BC', cabClara: '#EFEBE2', acento: '#C2362B'
      };
      lamina(svg, P);
      var defs = el(svg, 'defs', {});
      punta(defs, ID + '-punta', P.linea, 7);
      cabecera(svg, P);

      /* clave */
      el(svg, 'rect', { x: 504, y: 25, width: 9, height: 9, rx: 1.5, fill: P.tinta });
      tx(svg, 519, 34, 'cabecera oscura = capa con pesos', { size: 11, fill: P.tinta2 });
      el(svg, 'rect', { x: 504, y: 45, width: 9, height: 9, rx: 1.5, fill: P.acento });
      tx(svg, 519, 54, 'sale en rojo = la capa cambia la forma', { size: 11, fill: P.tinta2 });

      var g = el(svg, 'g', {});

      function arista(d) {
        el(g, 'path', { 'class': 'ar', d: d, fill: 'none', stroke: P.linea, 'stroke-width': 1.2, 'marker-end': 'url(#' + ID + '-punta)' });
      }

      /* tabla de capa: cabecera (tipo · nombre) y dos filas: entra / sale */
      function tabla(gg, x, y, o) {
        var w = o.w || 134, hh = o.hh || 22, rh = o.rh || 18, lw = 40, r = 3;
        var h = hh + 2 * rh;
        el(gg, 'rect', { x: x, y: y, width: w, height: h, rx: r, fill: P.celda });
        el(gg, 'path', {
          d: 'M' + x + ',' + (y + hh) + ' V' + (y + r) + ' Q' + x + ',' + y + ' ' + (x + r) + ',' + y +
             ' H' + (x + w - r) + ' Q' + (x + w) + ',' + y + ' ' + (x + w) + ',' + (y + r) + ' V' + (y + hh) + ' Z',
          fill: o.pesos ? P.tinta : P.cabClara
        });
        el(gg, 'line', { x1: x, y1: y + hh + rh, x2: x + w, y2: y + hh + rh, stroke: P.regla, 'stroke-width': 0.8 });
        el(gg, 'line', { x1: x + lw, y1: y + hh, x2: x + lw, y2: y + h, stroke: P.regla, 'stroke-width': 0.8 });
        if (!o.pesos) el(gg, 'line', { x1: x, y1: y + hh, x2: x + w, y2: y + hh, stroke: P.linea, 'stroke-width': 0.8 });
        el(gg, 'rect', { 'class': 'nd', x: x, y: y, width: w, height: h, rx: r, fill: 'none', stroke: P.linea, 'stroke-width': 1.1 });
        var cab = o.pesos ? '#FFFFFF' : P.tinta;
        var by = y + hh / 2 + 4.2;
        tx(gg, x + 8, by, o.tipo, { size: 12, weight: 700, fill: cab });
        if (o.nombre) tx(gg, x + w - 8, by + 0.5, o.nombre, { font: SERIF, size: 14, fill: cab, anchor: 'end' });
        var y1 = y + hh + rh / 2 + 4, y2 = y1 + rh;
        tx(gg, x + 7, y1, 'entra', { size: 11, fill: P.tenue });
        tx(gg, x + 7, y2, 'sale', { size: 11, fill: P.tenue });
        tx(gg, x + lw + 7, y1, o.entra, { font: MONO, size: 11, fill: P.tinta });
        tx(gg, x + lw + 7, y2, o.sale, { font: MONO, size: 11, fill: o.cambia ? P.acento : P.tinta, weight: o.cambia ? 700 : null });
      }

      var c1 = 30, c2 = 204, c3 = 378, c4 = 552, W = 134;
      var yT = 116, yM = 200, yB = 284, H2 = 29;
      var xf = 184, xm = c3 + W / 2;

      arista('M' + (c1 + W) + ',' + yM + ' H' + (xf - 8) + ' Q' + xf + ',' + yM + ' ' + xf + ',' + (yM - 8) + ' V' + (yT + 8) + ' Q' + xf + ',' + yT + ' ' + (xf + 8) + ',' + yT + ' H' + (c2 - 1));
      arista('M' + (c1 + W) + ',' + yM + ' H' + (xf - 8) + ' Q' + xf + ',' + yM + ' ' + xf + ',' + (yM + 8) + ' V' + (yB - 8) + ' Q' + xf + ',' + yB + ' ' + (xf + 8) + ',' + yB + ' H' + (c2 - 1));
      arista('M' + (c2 + W) + ',' + yT + ' H' + (c3 - 1));
      arista('M' + xm + ',' + (yT + H2) + ' V' + (yM - H2 - 1));
      arista('M' + (c2 + W) + ',' + yB + ' H' + (xm - 8) + ' Q' + xm + ',' + yB + ' ' + xm + ',' + (yB - 8) + ' V' + (yM + H2 + 1));
      arista('M' + (c3 + W) + ',' + yM + ' H' + (c4 - 1));
      arista('M' + (c4 + W) + ',' + yM + ' H716');

      tx(g, (c3 + W + c4) / 2, yM - 8, 'h', { font: SERIF, size: 14, italic: true, fill: P.tinta, anchor: 'middle' });
      tx(g, 722, yM + 4.5, 'y', { font: SERIF, size: 14, italic: true, fill: P.tinta });

      var s2 = '[T, 2048]', s8 = '[T, 8192]';
      tabla(g, c1, yM - H2, { tipo: 'Input', nombre: mv('x'), entra: s2, sale: s2 });
      tabla(g, c2, yT - H2, { tipo: 'Linear', nombre: mv('W'), entra: s2, sale: s8, cambia: true, pesos: true });
      tabla(g, c2, yB - H2, { tipo: 'Linear', nombre: mv('V'), entra: s2, sale: s8, cambia: true, pesos: true });
      tabla(g, c3, yT - H2, { tipo: 'SiLU', entra: s8, sale: s8 });
      tabla(g, c3, yM - H2, { tipo: 'Multiply', nombre: [{ t: '⊙', font: SANS, size: 14 }], entra: [{ t: '2×' + NB, font: SANS }, { t: s8 }], sale: s8 });
      tabla(g, c4, yM - H2, { tipo: 'Linear', nombre: mv('W', '2'), entra: s8, sale: s2, cambia: true, pesos: true });

      var m = { w: 134, hh: 18, rh: 16 };
      tira(svg, P, [
        { pie: PIES[0], dibuja: function (gg, x, cy) { tabla(gg, x, cy - 25, { w: m.w, hh: m.hh, rh: m.rh, tipo: 'Add', nombre: [{ t: '+', font: SANS, size: 14 }], entra: [{ t: '2×' + NB, font: SANS }, { t: s2 }], sale: s2 }); } },
        { pie: PIES[1], dibuja: function (gg, x, cy) { tabla(gg, x, cy - 25, { w: m.w, hh: m.hh, rh: m.rh, tipo: 'RMSNorm', entra: s2, sale: s2, pesos: true }); } },
        { pie: PIES[2], dibuja: function (gg, x, cy) { tabla(gg, x, cy - 25, { w: m.w, hh: m.hh, rh: m.rh, tipo: 'Attention', entra: s2, sale: s2, pesos: true }); } },
        { pie: PIES[3], dibuja: function (gg, x, cy) { tabla(gg, x, cy - 25, { w: m.w, hh: m.hh, rh: m.rh, tipo: 'Embedding', entra: '[T]', sale: s2, cambia: true, pesos: true }); } }
      ]);
    }
  });

  /* =====================================================================
   * 7 · Grafo con espacios de nombres (TensorBoard)
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 7,
    id: 'espacios-nombres',
    nombre: 'Grafo con espacios de nombres',
    convencion: 'El visor de grafos de TensorBoard: elipses para operaciones dentro de un espacio de nombres que se puede colapsar.',
    enfatiza: 'La jerarquía (qué vive dentro de qué módulo) y cuánto se ensancha el tensor: la arista engorda con él.',
    render: function (svg) {
      var P = {
        bg: '#FBFBFC', borde: '#E4E7EC', pelo: '#E1E4E9',
        tinta: '#1E2632', tinta2: '#3D4756', tenue: '#6F7886',
        ambito: '#FFF4E3', ambitoLinea: '#EDB368', ambitoTinta: '#A85A12',
        modulo: '#DDE8F7', moduloLinea: '#5B84C4', moduloTinta: '#1F3A63',
        op: '#FFFFFF', opLinea: '#6B7684', arista: '#B3BAC5'
      };
      lamina(svg, P);
      el(svg, 'defs', {});
      cabecera(svg, P);

      var W2 = 2, W8 = 8; /* grosor proporcional: 2048 -> 2, 8192 -> 8 */

      /* arista con grosor y punta propia (las puntas escalan con el grosor) */
      function arista(gg, o) {
        var w = o.w, L = 5 + w * 1.1, hw = 2.4 + w * 0.72;
        var ref = o.c ? o.c[1] : o.de, tip = o.a;
        var dx = tip[0] - ref[0], dy = tip[1] - ref[1], n = Math.sqrt(dx * dx + dy * dy);
        dx /= n; dy /= n;
        var fin = [tip[0] - dx * (L - 0.6), tip[1] - dy * (L - 0.6)];
        var d = o.pre ? o.pre : 'M' + o.de[0] + ',' + o.de[1];
        if (o.c) d += ' C' + o.c[0][0] + ',' + o.c[0][1] + ' ' + (o.c[1][0] - dx * L) + ',' + (o.c[1][1] - dy * L) + ' ' + fin[0] + ',' + fin[1];
        else d += ' L' + fin[0] + ',' + fin[1];
        el(gg, 'path', { 'class': 'ar', d: d, fill: 'none', stroke: o.color || P.arista, 'stroke-width': w });
        var bx = tip[0] - dx * L, by = tip[1] - dy * L;
        el(gg, 'path', {
          d: 'M' + tip[0] + ',' + tip[1] + ' L' + (bx - dy * hw) + ',' + (by + dx * hw) + ' L' + (bx + dy * hw) + ',' + (by - dx * hw) + ' Z',
          fill: o.color || P.arista
        });
      }
      function forma(gg, x, y, s, anchor) {
        tx(gg, x, y, s, { font: MONO, size: 11, fill: P.tinta2, anchor: anchor || 'middle' });
      }
      function operacion(gg, cx, cy, rx, ry, etiqueta) {
        el(gg, 'ellipse', { 'class': 'nd', cx: cx, cy: cy, rx: rx, ry: ry, fill: P.op, stroke: P.opLinea, 'stroke-width': 1.2 });
        tx(gg, cx, cy + 4.2, etiqueta, { size: 12, weight: 600, fill: P.tinta, anchor: 'middle' });
      }
      /* módulo con pesos = espacio de nombres colapsado: rectángulo redondeado con el signo de expandir */
      function modulo(gg, x, cy, w, etiqueta) {
        var h = 38, y = cy - h / 2;
        el(gg, 'rect', { 'class': 'nd', x: x, y: y, width: w, height: h, rx: 9, fill: P.modulo, stroke: P.moduloLinea, 'stroke-width': 1.2 });
        tx(gg, x + (w - 14) / 2 + 1, cy + 4.4, etiqueta, { size: 12, weight: 600, fill: P.moduloTinta, anchor: 'middle' });
        var px = x + w - 17, py = y + 6;
        el(gg, 'rect', { x: px, y: py, width: 10, height: 10, rx: 2.5, fill: '#FFFFFF', stroke: P.moduloLinea, 'stroke-width': 0.9 });
        el(gg, 'path', { d: 'M' + (px + 2.6) + ',' + (py + 5) + ' H' + (px + 7.4) + ' M' + (px + 5) + ',' + (py + 2.6) + ' V' + (py + 7.4), stroke: P.moduloLinea, 'stroke-width': 1.1, fill: 'none' });
      }
      function extremo(gg, cx, cy, nombre) {
        el(gg, 'ellipse', { 'class': 'nd', cx: cx, cy: cy, rx: 18, ry: 14, fill: P.op, stroke: P.opLinea, 'stroke-width': 1.2 });
        tx(gg, cx, cy + 4.6, nombre, { font: SERIF, size: 15, italic: true, fill: P.tinta, anchor: 'middle' });
      }

      /* clave de grosor */
      tx(svg, 730, 34, 'grosor de la arista = ancho del tensor', { size: 11, fill: P.tenue, anchor: 'end' });
      el(svg, 'line', { x1: 586, y1: 50.5, x2: 614, y2: 50.5, stroke: P.arista, 'stroke-width': W2 });
      tx(svg, 620, 54.5, '2048', { font: MONO, size: 11, fill: P.tinta2 });
      el(svg, 'line', { x1: 668, y1: 50.5, x2: 696, y2: 50.5, stroke: P.arista, 'stroke-width': W8 });
      tx(svg, 702, 54.5, '8192', { font: MONO, size: 11, fill: P.tinta2 });

      var g = el(svg, 'g', {});
      var yT = 134, yM = 202, yB = 270;

      /* espacio de nombres */
      el(g, 'rect', { 'class': 'sc', x: 100, y: 72, width: 564, height: 256, rx: 18, fill: P.ambito, stroke: P.ambitoLinea, 'stroke-width': 1.2 });
      tx(g, 118, 96, 'FFN', { size: 13, weight: 700, fill: P.ambitoTinta, ls: 0.6 });
      tx(g, 648, 96, 'rectángulo = módulo con pesos · elipse = operación', { size: 11, fill: P.ambitoTinta, anchor: 'end' });

      /* aristas */
      arista(g, { de: [66, yM], c: [[114, yM], [118, yT]], a: [164, yT], w: W2 });
      arista(g, { de: [66, yM], c: [[114, yM], [118, yB]], a: [164, yB], w: W2 });
      arista(g, { de: [256, yT], a: [324, yT], w: W8 });
      arista(g, { de: [396, yT], c: [[438, yT], [462, yT + 14]], a: [462, yM - 19], w: W8 });
      arista(g, { pre: 'M256,' + yB + ' H404', de: [404, yB], c: [[440, yB], [462, yB - 12]], a: [462, yM + 19], w: W8 });
      arista(g, { de: [492, yM], a: [558, yM], w: W8 });
      arista(g, { de: [650, yM], a: [694, yM], w: W2 });

      forma(g, 28, yM - 26, '[T, 2048]', 'start');
      forma(g, 290, yT - 14, '[T, 8192]');
      forma(g, 405, yT - 14, '[T, 8192]', 'start');
      forma(g, 330, yB - 14, '[T, 8192]');
      forma(g, 525, yM - 14, '[T, 8192]');
      tx(g, 525, yM + 22, 'h', { font: SERIF, size: 14, italic: true, fill: P.tinta, anchor: 'middle' });
      forma(g, 732, yM - 26, '[T, 2048]', 'end');

      /* nodos */
      extremo(g, 48, yM, 'x');
      modulo(g, 164, yT, 92, [{ t: 'Linear' + NB }].concat(mv('W', null, 14)));
      modulo(g, 164, yB, 92, [{ t: 'Linear' + NB }].concat(mv('V', null, 14)));
      operacion(g, 360, yT, 36, 19, 'SiLU');
      operacion(g, 462, yM, 30, 19, 'Mul' + NB + '⊙');
      modulo(g, 558, yM, 92, [{ t: 'Linear' + NB }].concat(mv('W', '2', 14)));
      extremo(g, 712, yM, 'y');

      /* tira */
      tira(svg, P, [
        { pie: PIES[0], dibuja: function (gg, x, cy) {
          arista(gg, { de: [x, cy - 6], a: [x + 25.5, cy - 6], w: W2 });
          arista(gg, { de: [x, cy + 6], a: [x + 25.5, cy + 6], w: W2 });
          arista(gg, { de: [x + 76, cy], a: [x + 100, cy], w: W2 });
          operacion(gg, x + 50, cy, 26, 16, 'Add' + NB + '+');
        } },
        { pie: PIES[1], dibuja: function (gg, x, cy) {
          arista(gg, { de: [x, cy], a: [x + 22, cy], w: W2 });
          arista(gg, { de: [x + 110, cy], a: [x + 134, cy], w: W2 });
          modulo(gg, x + 22, cy, 88, 'RMSNorm');
        } },
        { pie: PIES[2], dibuja: function (gg, x, cy) {
          arista(gg, { de: [x, cy], a: [x + 22, cy], w: W2 });
          arista(gg, { de: [x + 110, cy], a: [x + 134, cy], w: W2 });
          modulo(gg, x + 22, cy, 88, 'Attention');
        } },
        { pie: PIES[3], dibuja: function (gg, x, cy) {
          arista(gg, { de: [x, cy], a: [x + 22, cy], w: 1 });
          arista(gg, { de: [x + 114, cy], a: [x + 138, cy], w: W2 });
          modulo(gg, x + 22, cy, 92, 'Embedding');
        } }
      ]);
    }
  });

  /* =====================================================================
   * 8 · Autograd (torchviz)
   * ===================================================================== */
  window.NOTACIONES.push({
    n: 8,
    id: 'autograd',
    nombre: 'Autograd',
    convencion: 'El grafo de torchviz (make_dot): hojas con parámetros en azul, nodos grad_fn en gris, salida en verde.',
    enfatiza: 'El camino del gradiente: a qué parámetros llega y por qué operaciones pasa al volver.',
    render: function (svg) {
      var ID = 'autograd';
      var P = {
        bg: '#141921', borde: '#262E3A', pelo: '#2A323E',
        tinta: '#E7EBF1', tinta2: '#C2C9D3', tenue: '#8A94A3',
        fn: '#252C37', fnLinea: '#566172', fnTinta: '#DCE1E8',
        hoja: '#16324F', hojaLinea: '#5C9BDC', hojaTinta: '#CFE4FB',
        salida: '#163A2B', salidaLinea: '#56B585', salidaTinta: '#CFF1DE',
        atras: '#C7CED8', adelante: '#7C8695'
      };
      lamina(svg, P);
      var defs = el(svg, 'defs', {});
      punta(defs, ID + '-atras', P.atras, 7.5);
      punta(defs, ID + '-adelante', P.adelante, 7);
      cabecera(svg, P);

      /* clave: sentido de las flechas y colores */
      el(svg, 'path', { d: 'M474,30 H448', stroke: P.atras, 'stroke-width': 1.4, fill: 'none', 'marker-end': 'url(#' + ID + '-atras)' });
      tx(svg, 481, 34, 'backward · gradiente', { size: 11, fill: P.tinta2 });
      el(svg, 'path', { d: 'M610,30 H636', stroke: P.adelante, 'stroke-width': 1.2, 'stroke-dasharray': '3 3', fill: 'none', 'marker-end': 'url(#' + ID + '-adelante)' });
      tx(svg, 643, 34, 'forward · datos', { size: 11, fill: P.tenue });
      [['parámetro (hoja)', P.hoja, P.hojaLinea, 448], ['grad_fn (operación)', P.fn, P.fnLinea, 562], ['salida', P.salida, P.salidaLinea, 688]].forEach(function (k) {
        el(svg, 'rect', { x: k[3], y: 45, width: 9, height: 9, rx: 1.5, fill: k[1], stroke: k[2], 'stroke-width': 1 });
        tx(svg, k[3] + 14, 54, k[0], { size: 11, fill: P.tinta2 });
      });

      var g = el(svg, 'g', {});

      function atras(gg, d) {
        el(gg, 'path', { 'class': 'ar', d: d, fill: 'none', stroke: P.atras, 'stroke-width': 1.4, 'marker-end': 'url(#' + ID + '-atras)' });
      }
      /* caja: tipo 'fn' | 'hoja' | 'salida' | 'entrada'; una o dos líneas */
      function caja(gg, cx, cy, w, tipo, l1, l2, o) {
        o = o || {};
        var h = l2 ? 40 : 24;
        var fill = tipo === 'hoja' ? P.hoja : tipo === 'salida' ? P.salida : tipo === 'entrada' ? 'none' : P.fn;
        var linea = tipo === 'hoja' ? P.hojaLinea : tipo === 'salida' ? P.salidaLinea : tipo === 'entrada' ? P.tenue : P.fnLinea;
        var tinta = tipo === 'hoja' ? P.hojaTinta : tipo === 'salida' ? P.salidaTinta : tipo === 'entrada' ? P.tinta : P.fnTinta;
        el(gg, 'rect', { 'class': 'nd', x: cx - w / 2, y: cy - h / 2, width: w, height: h, rx: 3, fill: fill, stroke: linea, 'stroke-width': 1.1, 'stroke-dasharray': o.punteado ? '4 3' : null });
        var esFn = tipo === 'fn';
        if (l2) {
          tx(gg, cx, cy - 3.5, l1, { font: esFn ? MONO : SERIF, size: esFn ? 11 : 15, italic: !esFn, fill: tinta, anchor: 'middle', weight: esFn ? 600 : null });
          tx(gg, cx, cy + 12.5, l2, { font: MONO, size: 11, fill: tinta, anchor: 'middle' }).setAttribute('fill-opacity', 0.72);
        } else {
          tx(gg, cx, cy + 4, l1, { font: esFn ? MONO : SERIF, size: esFn ? 11 : 14, italic: !esFn, fill: tinta, anchor: 'middle', weight: esFn ? 600 : null });
        }
      }

      var k1 = 76, k2 = 231, k3 = 389, k4 = 547, k5 = 694;
      var yT = 124, yM = 202, yB = 280;

      /* flechas en sentido backward: de la salida hacia las hojas */
      atras(g, 'M656,' + yM + ' H593');
      atras(g, 'M' + k4 + ',' + (yM - 20) + ' V' + (yT + 21));
      atras(g, 'M502,' + yM + ' H438');
      atras(g, 'M' + k3 + ',' + (yM - 20) + ' V' + (yT + 21));
      atras(g, 'M' + k3 + ',' + (yM + 20) + ' V' + (yB - 8) + ' Q' + k3 + ',' + yB + ' ' + (k3 - 8) + ',' + yB + ' H277');
      atras(g, 'M338,' + yT + ' H277');
      atras(g, 'M186,' + yT + ' H125');
      atras(g, 'M186,' + yB + ' H125');
      atras(g, 'M212,' + (yT + 20) + ' C212,' + (yM - 26) + ' 176,' + (yM - 8) + ' 125,' + (yM - 8));
      atras(g, 'M212,' + (yB - 20) + ' C212,' + (yM + 26) + ' 176,' + (yM + 8) + ' 125,' + (yM + 8));

      /* nodos */
      var sP = '[2048, 8192]';
      caja(g, k1, yT, 96, 'hoja', 'W', sP);
      caja(g, k1, yM, 96, 'entrada', 'x', '[T, 2048]');
      caja(g, k1, yB, 96, 'hoja', 'V', sP);
      caja(g, k2, yT, 90, 'fn', 'MmBackward0', '[T, 8192]');
      caja(g, k2, yB, 90, 'fn', 'MmBackward0', '[T, 8192]');
      caja(g, k3, yT, 102, 'fn', 'SiluBackward0', '[T, 8192]');
      caja(g, k3, yM, 96, 'fn', 'MulBackward0', [{ t: 'h', font: SERIF, italic: true, size: 13 }, { t: NB + '[T, 8192]' }]);
      caja(g, k4, yT, 96, 'hoja', mv('W', '2', 15), '[8192, 2048]');
      caja(g, k4, yM, 90, 'fn', 'MmBackward0', '[T, 2048]');
      caja(g, k5, yM, 76, 'salida', 'y', '[T, 2048]');

      /* tira */
      function mini(gg, x, cy, hojaW, hojaTxt, fnW, fnTxt, punteado) {
        if (hojaW) {
          caja(gg, x + hojaW / 2, cy, hojaW, 'hoja', hojaTxt);
          atras(gg, 'M' + (x + hojaW + 22) + ',' + cy + ' H' + (x + hojaW + 1));
          caja(gg, x + hojaW + 22 + fnW / 2, cy, fnW, 'fn', fnTxt, null, { punteado: punteado });
        } else {
          caja(gg, x + fnW / 2, cy, fnW, 'fn', fnTxt, null, { punteado: punteado });
        }
      }
      tira(svg, P, [
        { pie: PIES[0], dibuja: function (gg, x, cy) { mini(gg, x, cy, 0, null, 98, 'AddBackward0'); } },
        { pie: PIES[1], dibuja: function (gg, x, cy) { mini(gg, x, cy, 26, 'γ', 66, 'RMSNorm', true); } },
        { pie: PIES[2], dibuja: function (gg, x, cy) { mini(gg, x, cy, 52, mv('W', 'qkvo', 14), 78, 'Attention', true); } },
        { pie: PIES[3], dibuja: function (gg, x, cy) { mini(gg, x, cy, 26, 'E', 132, 'EmbeddingBackward0'); } }
      ], 'borde punteado = varios grad_fn colapsados', [30, 180, 346, 550]);
    }
  });
})();
