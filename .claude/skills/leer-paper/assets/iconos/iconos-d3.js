/*
 * Opciones 3 «Curva real» y 4 «Símbolo matemático».
 *
 * La 3 sigue el contrato nuevo de la base: declara modulos (dibuja encoder, decoder, bloque y predictor) y define
 * ficha, que pone su pantalla de 20 px a caballo de la esquina superior izquierda de cada caja y de cada contenedor.
 * La 4 no define ficha: en la esquina usa la que dibuja la base, con su glifo a 15 px.
 *
 * El montaje propio (caja), que es el de antes de la esquina, es igual en las dos: un cuadrado blanco de 20 px
 * adentro de la caja, pegado a su extremo izquierdo y concéntrico con la esquina. El rótulo sigue centrado en la
 * caja mientras no se acerque al cuadrado; si la caja es angosta se centra en el espacio que queda. El cuadrado es
 * blanco sobre cualquier fondo (caja blanca, gris, bloque rosa, caja oscura), así el ícono es siempre el mismo.
 * Lo que cambia es qué lleva adentro.
 *
 *   3. Curva real          una figura mínima de lo que la operación hace: la curva de su función sobre ejes o un
 *                          esquema. Las curvas se muestrean de la fórmula (ReLU, SiLU, GELU, sigmoide, tanh, seno,
 *                          gaussiana, softmax, redondeo, parábola, media móvil). Retícula de 14 unidades; trazo de
 *                          1,4 en tinta para lo que la operación produce y de 1,2 en gris para la referencia (ejes,
 *                          la distribución de antes, la recta sin cuantizar, la serie sin promediar). Marco gris.
 *                          Los módulos son esquemas en la misma mano: en gris lo que reciben (la entrada, la
 *                          representación de la que parten, el contexto visible, el desvío residual), en tinta lo
 *                          que producen.
 *   4. Símbolo matemático  el símbolo con que la operación aparece en las ecuaciones de los papers. Las letras son
 *                          contornos de Computer Modern en negrita (fuentes de KaTeX, licencia SIL OFL 1.1)
 *                          guardados como trazos: se ven igual en cualquier teléfono y no se carga ninguna fuente.
 *                          Variables en itálica y nombres de operador en redonda, como en LaTeX; los operadores
 *                          (⊕, ⊙, ∗, ‖, corchetes, flecha, ∼, ∞) se dibujan con un trazo de 1,5. Marco de tinta.
 *
 * Solo tinta y grises. Ningún glifo usa <defs>.
 */
(function () {
  "use strict";
  var B = window.BASE, C = B.C;
  var INK = C.ink, BLANCO = C.white;
  var REF = "#9C9C9C";      // referencia: ejes, lo de antes
  var MEDIO = "#8A8A8A";    // celdas bajo la ventana, lo que no pasa
  var CLARO = "#CDCDCD";    // celdas en reposo

  var LADO = 20;            // lado del cuadrado dentro de una caja
  var MARGEN = 4;           // del borde de la caja al cuadrado: con cajas de 28 queda concéntrico (radio 7 - 4 = 3)
  var AIRE = 4;             // mínimo entre el cuadrado y el rótulo

  function r2(v) { return Math.round(v * 100) / 100; }
  function r4(v) { return Math.round(v * 10000) / 10000; }

  /* Ancho estimado de un rótulo en Helvetica o Arial (em por carácter, por clases). No se mide el DOM para que el
     montaje no dependa de si la lámina está visible al dibujarse. */
  function anchoRotulo(s, size, negrita) {
    var w = 0, i, c;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if ("iljI.,:;'|!".indexOf(c) >= 0) w += 0.26;
      else if ("ftr ()[]-/".indexOf(c) >= 0) w += 0.33;
      else if ("mwMW".indexOf(c) >= 0) w += 0.86;
      else if (c >= "A" && c <= "Z") w += 0.7;
      else w += 0.56;
    }
    return w * size * (negrita ? 1.1 : 1.03);
  }

  /* Montaje común: la caja con el estilo actual y el cuadrado a la izquierda. tabla dice qué tipos conoce la opción;
     un tipo desconocido deja la caja como está hoy. */
  function montar(g, b, op, tabla) {
    if (!b.tipo || !tabla[b.tipo]) return B.cajaBase(g, b);
    var lado = Math.max(12, Math.min(LADO, b.h - 2 * MARGEN));
    var borde = MARGEN + lado, cuerpo = 11.5, libre = b.w - borde - AIRE - 5, ancho = 0, r, ts, i, cx;
    (b.lineas || []).forEach(function (l) { ancho = Math.max(ancho, anchoRotulo(l, cuerpo, b.negrita)); });
    if (ancho > libre) { cuerpo = Math.max(9.5, cuerpo * libre / ancho); ancho = libre; } // caja muy angosta: cede el rótulo
    r = B.cajaBase(g, b, { size: r2(cuerpo) });
    if (b.w / 2 - ancho / 2 < borde + AIRE) {
      cx = r2(b.x + (borde + b.w) / 2);
      ts = g.getElementsByTagName("text");
      for (i = 0; i < ts.length; i++) ts[i].setAttribute("x", cx);
      r.cx = cx;
    }
    op.glifo(g, b.tipo, b.x + MARGEN + lado / 2, b.y + b.h / 2, lado, r.tono, b.variante);
    return r;
  }

  /* El cuadrado: siempre blanco, así el ícono se ve igual sobre la caja blanca, la gris, el bloque rosa y la oscura. */
  function cuadrado(g, cx, cy, s, borde) {
    return B.el(g, "rect", {
      x: r2(cx - s / 2 + 0.6), y: r2(cy - s / 2 + 0.6), width: r2(s - 1.2), height: r2(s - 1.2), rx: r2(s * 0.15 - 0.6),
      fill: BLANCO, stroke: borde, "stroke-width": 1.2
    });
  }

  /* ================================ 3. Curva real ================================ */

  /* Pincel sobre una retícula de 14 unidades centrada en la pantalla; 1 unidad = s/20 px, o k px si se pide otra escala. */
  function pincel(g, cx, cy, s, k) {
    k = k || s / 20;
    var w = Math.max(1.4, 1.2 / k), wr = Math.max(1.2, 1.2 / k);
    var q = B.el(g, "g", {
      transform: "translate(" + r2(cx - 7 * k) + "," + r2(cy - 7 * k) + ") scale(" + r4(k) + ")",
      fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round"
    });
    return {
      w: w,
      trazo: function (d, o) { o = o || {}; return B.el(q, "path", { d: d, stroke: o.color || INK, "stroke-width": r2(o.w || w), "stroke-linejoin": o.join || null, "stroke-linecap": o.cap || null }); },
      ref: function (d, o) { o = o || {}; return B.el(q, "path", { d: d, stroke: o.color || REF, "stroke-width": r2(wr), "stroke-linejoin": o.join || null, "stroke-linecap": o.cap || "butt" }); },
      masa: function (d, fill) { return B.el(q, "path", { d: d, fill: fill || INK }); },
      celda: function (x, y, w2, h, fill, op) { return B.el(q, "rect", { x: r2(x), y: r2(y), width: r2(w2), height: r2(h), rx: 0.5, fill: fill || INK, "fill-opacity": op === undefined ? null : r2(op) }); },
      punto: function (x, y, r, fill) { return B.el(q, "circle", { cx: r2(x), cy: r2(y), r: r2(r), fill: fill || INK }); },
      marco: function (x, y, w2, h, rx) { return B.el(q, "rect", { x: r2(x), y: r2(y), width: r2(w2), height: r2(h), rx: rx, stroke: INK, "stroke-width": r2(w) }); },
      aro: function (x, y, r, o) { o = o || {}; return B.el(q, "circle", { cx: r2(x), cy: r2(y), r: r2(r), fill: o.fill || "none", stroke: o.color || INK, "stroke-width": r2(o.w || w) }); }
    };
  }

  /* Muestrea f en la ventana v = [x0, x1, y0, y1], la recorta contra ella y devuelve el trazo en la retícula. */
  function curva(f, v, cortes) {
    var n = 60, xs = [], i, d = "", abierto = false, p = null;
    for (i = 0; i <= n; i++) xs.push(v[0] + (v[1] - v[0]) * i / n);
    (cortes || []).forEach(function (c) { if (c > v[0] && c < v[1]) xs.push(c); });
    xs.sort(function (a, b2) { return a - b2; });
    function gx(x) { return r2((x - v[0]) / (v[1] - v[0]) * 14); }
    function gy(y) { return r2(14 - (y - v[2]) / (v[3] - v[2]) * 14); }
    xs.forEach(function (x) {
      var y = f(x), ok = y >= v[2] && y <= v[3], lim, t;
      if (p && ok !== p.ok) {
        lim = (ok ? p.y : y) < v[2] ? v[2] : v[3];
        t = (lim - p.y) / (y - p.y);
        d += (ok ? "M" : "L") + gx(p.x + (x - p.x) * t) + "," + gy(lim);
        abierto = ok;
      }
      if (ok) { d += (abierto ? "L" : "M") + gx(x) + "," + gy(y); abierto = true; }
      p = { x: x, y: y, ok: ok };
    });
    return d;
  }
  function ejes(q, v) {
    var x0 = r2(-v[0] / (v[1] - v[0]) * 14), y0 = r2(14 + v[2] / (v[3] - v[2]) * 14);
    q.ref("M0," + y0 + " H14 M" + x0 + ",0 V14");
  }

  function sigmoide(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) { // Abramowitz y Stegun 7.1.26
    var s = x < 0 ? -1 : 1, t = 1 / (1 + 0.3275911 * Math.abs(x));
    return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x));
  }
  function tanh(x) { var a = Math.exp(x), b2 = Math.exp(-x); return (a - b2) / (a + b2); }
  function softmax(z) {
    var e = z.map(function (v) { return Math.exp(v); }), s = e.reduce(function (a, b2) { return a + b2; }, 0);
    return e.map(function (v) { return v / s; });
  }

  /* Ventanas. Las rectificadoras comparten una, con el eje vertical estirado, para que se vea que ReLU es cero
     exacto a la izquierda y que SiLU baja de cero (mínimo -0,278 en x = -1,278) y vuelve a él desde abajo. */
  var V_RECT = [-4, 2, -0.6, 1.8], V_S = [-3, 3, -1.25, 1.25], V_SIG = [-5, 5, -0.3, 1.3];
  var ACTIVACIONES = {
    relu: { f: function (x) { return Math.max(0, x); }, v: V_RECT, join: "miter" },
    silu: { f: function (x) { return x * sigmoide(x); }, v: V_RECT },
    gelu: { f: function (x) { return x * 0.5 * (1 + erf(x / Math.SQRT2)); }, v: V_RECT },
    sigmoid: { f: sigmoide, v: V_SIG },
    tanh: { f: tanh, v: V_S }
  };

  var CELDA = 3.6, PASO = 5.2; // matriz de 3 × 3: tres celdas de 3,6 con 1,6 de aire

  var FIGURAS = {
    /* Embudo: la entrada (gris, alta) se estrecha hasta una representación compacta (tinta). */
    encoder: function (q) {
      q.trazo("M2.5,0.63 L11.5,4.38 M2.5,13.37 L11.5,9.62");
      q.celda(0, 0, 2.8, 14, MEDIO);
      q.celda(11.2, 3.5, 2.8, 7, INK);
    },
    /* El embudo al revés: de una representación compacta (gris) se abre la salida entera (tinta). */
    decoder: function (q) {
      q.trazo("M2.5,4.38 L11.5,0.63 M2.5,9.62 L11.5,13.37");
      q.celda(0, 3.5, 2.8, 7, MEDIO);
      q.celda(11.2, 0, 2.8, 14, INK);
    },
    /* El bloque de la lámina en miniatura: sobre el tronco, la atención (caja oscura, abajo) y la feed forward (caja
       gris, arriba); a la derecha, en gris de referencia, el desvío residual de cada una. */
    bloque: function (q) {
      q.ref("M4.1,13.7 H10.9 Q12.9,13.7 12.9,11.7 V2.3 Q12.9,0.3 10.9,0.3 H4.1 M4.1,7 H12.9", { cap: "round" });
      q.trazo("M4.1,13.8 V0.2");
      q.celda(0, 8.4, 8.2, 3.8, INK);
      q.celda(0, 1.8, 8.2, 3.8, MEDIO);
    },
    /* Tres partes visibles (gris) y la que falta: el predictor la dibuja sin haberla visto (hueca, en tinta). */
    predictor: function (q) {
      q.celda(0, 0, 6, 6, MEDIO); q.celda(8, 0, 6, 6, MEDIO); q.celda(0, 8, 6, 6, MEDIO);
      q.marco(8.7, 8.7, 4.6, 4.6, 0.8);
    },
    /* Tabla de filas; un índice elige una. */
    embedding: function (q) {
      [0, 3.8, 7.6, 11.4].forEach(function (y, i) { q.celda(4.9, y, 9.1, 2.6, i === 1 ? INK : CLARO); });
      q.masa("M0.3,2.9 L3.6,5.1 L0.3,7.3 Z");
    },
    /* sin(3πt): la codificación sinusoidal a lo largo de las posiciones. */
    posicion: function (q) {
      q.ref("M0,7 H14");
      var d = "", i, t;
      for (i = 0; i <= 48; i++) { t = i / 48; d += (i ? "L" : "M") + r2(0.4 + 13.2 * t) + "," + r2(7 - 4.9 * Math.sin(3 * Math.PI * t)); }
      q.trazo(d);
    },
    /* y = w·x: una recta, sin quiebre. */
    lineal: function (q) {
      ejes(q, [-1, 1, -1, 1]);
      q.trazo(curva(function (x) { return 0.9 * x; }, [-1.06, 1.06, -1, 1]));
    },
    /* Un núcleo de 2 × 2 apoyado sobre la grilla de entrada. */
    conv: function (q) {
      var i, j;
      for (i = 0; i < 3; i++) for (j = 0; j < 3; j++) q.celda(1 + j * 4.8, 1 + i * 4.8, 3.4, 3.4, i < 2 && j < 2 ? MEDIO : CLARO);
      q.marco(0.1, 0.1, 10, 10, 1.5);
    },
    /* Red 1-3-1: se abre a una capa oculta más ancha y vuelve. */
    mlp: function (q) {
      var h = [1.7, 7, 12.3];
      h.forEach(function (y) { q.trazo("M1.7,7 L7," + y + " L12.3,7", { w: q.w * 0.9 }); });
      q.punto(1.7, 7, 1.7); q.punto(12.3, 7, 1.7);
      h.forEach(function (y) { q.punto(7, y, 1.7); });
    },
    /* Matriz de pesos: cada fila es un softmax, cuanto más oscuro más peso. */
    atencion: function (q) {
      [[2.0, 0.6, 0.0], [0.5, 1.6, 0.6], [0.0, 0.9, 1.9]].forEach(function (z, i) {
        softmax(z).forEach(function (p, j) { q.celda(j * PASO, i * PASO, CELDA, CELDA, INK, Math.min(1, 0.1 + 1.25 * p)); });
      });
    },
    activacion: function (q, variante) {
      var a = ACTIVACIONES[variante] || ACTIVACIONES.tanh;
      ejes(q, a.v);
      q.trazo(curva(a.f, a.v, [0]), { join: a.join });
    },
    /* Tres probabilidades que salen de un softmax real: positivas y suman uno. */
    softmax: function (q) {
      var p = softmax([1.6, 0.4, 0.9]), max = Math.max.apply(null, p);
      q.ref("M0,13.3 H14");
      p.forEach(function (v, i) { var h = 12.2 * v / max; q.celda(0.7 + i * 4.9, 12.9 - h, 3.4, h, INK); });
    },
    /* La misma distribución antes (ancha, gris) y después (escala unitaria, tinta): mismo centro, otra escala. */
    norma: function (q) {
      function campana(sd, alto) { return curva(function (x) { return alto * Math.exp(-x * x / (2 * sd * sd)); }, [-7, 7, 0, 14]); }
      q.ref("M0,13.3 H14");
      q.ref(campana(3.0, 6.2), { cap: "round" });
      q.trazo(campana(1.55, 6.2 * 3.0 / 1.55));
    },
    /* La conexión residual en miniatura: la rama saltea la capa y vuelve a sumarse. */
    suma: function (q) {
      q.trazo("M4.6,13.8 V0.2 M4.6,12 H10.1 Q12.7,12 12.7,9.4 V8 Q12.7,5.4 10.1,5.4 H8");
      q.aro(4.6, 5.4, 3.5, { fill: BLANCO });
      q.trazo("M2.4,5.4 H6.8 M4.6,3.2 V7.6", { cap: "butt" });
    },
    /* Dos ramas que se encuentran y se multiplican elemento a elemento. */
    producto: function (q) {
      q.trazo("M0.4,1.7 H6.8 Q9.2,1.7 9.2,4.1 M0.4,12.3 H6.8 Q9.2,12.3 9.2,9.9 M12.7,7 H13.7");
      q.aro(9.2, 7, 3.5, { fill: BLANCO });
      q.punto(9.2, 7, 1.35);
    },
    /* Dos tensores uno al lado del otro: las longitudes se suman, los valores no. */
    concat: function (q) {
      q.marco(0.7, 3.6, 12.6, 6.8, 0.6);
      q.masa("M5.9,3.6 H12.7 Q13.3,3.6 13.3,4.2 V9.8 Q13.3,10.4 12.7,10.4 H5.9 Z");
    },
    /* Una región de 2 × 2 se reduce a un valor (aquí, el mayor). */
    pooling: function (q) {
      var c = 3.4, p = 4.9, y0 = 2.85;
      q.celda(0, y0, c, c, CLARO); q.celda(p, y0, c, c, INK); q.celda(0, y0 + p, c, c, CLARO); q.celda(p, y0 + p, c, c, CLARO);
      q.ref("M8.9," + y0 + " L10.2,5.3 M8.9," + r2(y0 + p + c) + " L10.2,8.7", { cap: "round" });
      q.celda(10.6, 5.3, c, c, INK);
    },
    /* Máscara causal: las posiciones j > i quedan tapadas. */
    mascara: function (q) {
      var i, j;
      for (i = 0; i < 3; i++) for (j = 0; j <= i; j++) q.celda(j * PASO, i * PASO, CELDA, CELDA, CLARO);
      q.masa("M5.2,0.5 Q5.2,0 5.7,0 H13.5 Q14,0 14,0.5 V8.3 Q14,8.8 13.5,8.8 H10.4 V3.6 H5.2 Z");
    },
    /* Muestras de una gaussiana (Box-Muller con semilla fija). */
    muestreo: function (q) {
      var semilla = 7, pts = [], x, y, u, v, m, ok, n = 0;
      function azar() { semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; }
      while (pts.length < 7 && n < 400) {
        n += 1;
        u = azar(); v = azar(); m = Math.sqrt(-2 * Math.log(u));
        x = 7 + 2.9 * m * Math.cos(2 * Math.PI * v); y = 7 + 2.9 * m * Math.sin(2 * Math.PI * v);
        ok = x > 1.3 && x < 12.7 && y > 1.3 && y < 12.7;
        pts.forEach(function (p) { if (Math.pow(p[0] - x, 2) + Math.pow(p[1] - y, 2) < 4.1 * 4.1) ok = false; });
        if (ok) pts.push([x, y]);
      }
      pts.forEach(function (p) { q.punto(p[0], p[1], 1.3); });
    },
    /* y = round(x) contra y = x: cada valor salta al nivel más cercano. */
    cuantizacion: function (q) {
      var u = 13 / 3, d = "", x, y;
      q.ref("M0.5,13.5 L13.5,0.5");
      function gx(v) { return r2(7 + v * u); }
      function gy(v) { return r2(7 - v * u); }
      d = "M" + gx(-1.5) + "," + gy(-1);
      for (y = -1; y <= 1; y++) { x = y + 0.5; d += " H" + gx(Math.min(x, 1.5)); if (y < 1) d += " V" + gy(y + 1); }
      q.trazo(d, { join: "miter" });
    },
    /* L(e) = e²: cero cuando la predicción coincide con el objetivo; el punto es el error actual. */
    perdida: function (q) {
      q.ref("M0,13.3 H14");
      q.trazo(curva(function (e) { return e * e; }, [-1.13, 1.13, -0.11, 1.21]));
      var e = 0.62;
      q.punto(7 + e * 14 / 2.26, 14 - (e * e + 0.11) / 1.32 * 14, 2.1);
    },
    /* Hacia adelante el valor pasa; hacia atrás el gradiente se detiene. */
    stopgrad: function (q) {
      q.trazo("M0.7,3.9 H10.6");
      q.masa("M13.7,3.9 L10,1.5 V6.3 Z");
      q.trazo("M13.3,10.1 H9.6", { color: MEDIO });
      q.masa("M6.5,10.1 L10.2,7.7 V12.5 Z", MEDIO);
      q.trazo("M4.4,7 V13.2", { w: 1.7, cap: "butt" });
    },
    /* θ ruidosa (gris) y su media móvil exponencial (tinta), calculada con β = 0,85. */
    ema: function (q) {
      var ruido = [3.8, -4.0, 3.2, -3.6, 4.0, -3.0, 3.4], beta = 0.85, m = 8.6, a = "", b2 = "";
      ruido.forEach(function (r, i) {
        var x = r2(0.55 + i * 2.15), y = 8.6 - 0.5 * i + r;
        m = beta * m + (1 - beta) * y;
        a += (i ? "L" : "M") + x + "," + r2(y);
        b2 += (i ? "L" : "M") + x + "," + r2(m);
      });
      q.ref(a, { cap: "round", join: "round" });
      q.trazo(b2);
    }
  };

  /* La pantalla entera: fondo blanco, marco gris y la figura. Es también la ficha de la esquina (t = 20): la figura
     conserva ahí sus 14 px y su trazo de 1,4, en vez de achicarse a 15 px dentro de una ficha ajena. */
  function pantalla(g, tipo, cx, cy, s, variante) {
    if (!FIGURAS[tipo]) return;
    cuadrado(g, cx, cy, s, MEDIO);
    FIGURAS[tipo](pincel(g, cx, cy, s), variante);
  }

  /* Por debajo de 18 px no hay lugar para el marco: queda el fondo blanco y la figura ocupa todo el cuadrado, casi al
     tamaño que tiene en la pantalla de 20 (a 15 px, 1 unidad = 0,97 px). Así entra en una ficha que ya trae su borde. */
  function glifoCurva(g, tipo, cx, cy, s, tono, variante) {
    if (!FIGURAS[tipo]) return;
    if (s >= 18) { pantalla(g, tipo, cx, cy, s, variante); return; }
    B.el(g, "rect", { x: r2(cx - s / 2), y: r2(cy - s / 2), width: r2(s), height: r2(s), rx: r2(s * 0.15), fill: BLANCO });
    FIGURAS[tipo](pincel(g, cx, cy, s, s / 15.4), variante);
  }

  /* ================================ 4. Símbolo matemático ================================ */

  /* Contornos en 1/250 de em, línea de base en y = 0: [avance, tinta x0, x1, y0, y1, trazo].
     Itálicas (E P W x z e p q i j σ ϕ θ α Φ) de Math-BoldItalic, redondas (F s g Σ 2) de Main-Bold, L de Caligraphic-Bold. */
  var GL = {
    E: [203, 11, 206, -170, 0, "m41-15v-1q0-1 17-69q17-69 17-69q0 0-11 0q-11 0-12-1q-2-1-2-4q0-1 1-5q1-3 1-4q1-1 3-2h148q3 1 3 4q0 1-3 29q-2 28-3 29q-2 2-7 2q-6 0-7-2q-1-1-1-7q1-6 1-11q0-14-5-20q-6-6-19-8q-2 0-26 0h-22q-1 3-8 30q-6 27-6 28q0 0 9 0q13 0 17-2q6-2 9-7q3-5 6-14q1-4 2-5q1-1 6-1q4 0 5 0q2 1 3 4q0 1-9 34q-8 33-9 34q-1 2-6 2q-5 0-7-1q-1-1-1-3q0-2 1-4q1-7 1-11q0-7-6-9q-3-1-15-1h-10q-3 10-9 32q-5 21-8 32q0 1 19 1q22 0 29-1q21-3 33-15q10-10 21-34q1-2 1-3q1-2 1-2q0-1 1-1q1-1 2-1q2 0 4 0q6 0 7 2q1 1 1 2q0 1-7 18q-7 17-14 32l-7 16q-1 1-3 2h-152q-3-1-4-4q0-1 1-5q1-5 3-6q1 0 13 0h13z"],
    P: [181, 11, 212, -171, 0, "m28-15h13q0-2 9-37q8-35 17-69q9-34 9-35q0 0-11 0q-11 0-13 0q-2-1-2-4q0-1 1-4q1-4 1-5q1-1 2-2q1 0 56 0q57 0 61 1q1 0 2 0q18 3 28 12q11 10 11 26q0 16-11 31q-17 22-50 28q-8 1-34 1h-24l-6 28q-2 6-4 14q-2 7-3 11l-1 3q0 1 11 1q12 0 14 1q1 1 1 3q0 4-2 9q-1 1-3 2h-11q-6 0-33 0q-10 0-22 0q-13 0-18 0q-5 0-5-4q0-2 1-4q1-4 1-5q1-1 2-2q1 0 13 0zm126-140q-1-1-22-1h-19q-11 42-18 70h20q21 0 27-1q13-3 18-10q6-6 10-23q3-14 3-19q0-6-4-10q-5-5-15-6z"],
    W: [273, 15, 302, -171, 4, "m273-171q7 0 14 0q8 0 11 0q1 0 3 2q1 1 0 6q-1 5-3 6q-1 1-7 1q-13 1-16 2q-1 2-49 78q-47 77-49 78q0 0-2 2q-2 0-7 0q-5 0-6 0q-1-1-2-2l-15-112q0-1-34 55q-35 55-36 57q-1 0-3 2q-2 0-6 0q-5 0-6 0q-3-1-3-3q-1-1-10-79l-10-77v-1h-9q-9 0-10 0q-3-1-3-4q0-5 3-9q1-2 2-2q1 0 5 0q10 0 35 0q6 0 18 0q12 0 18 0q6 0 6 4q0 4-2 9q-1 1-2 2q-1 0-11 0h-6q-4 0-4 1q0 3 6 54q7 51 7 52q12-19 26-42l27-42l-2-11l-1-11v-1h-9q-9 0-10 0q-3-2-3-4q0-5 2-9q2-2 3-2h9q6 0 29 0q9 0 21 0q12 0 17 0q6 0 6 4q0 5-3 9q-2 2-4 2q0 0-3 0q-2 0-5 0q-10 0-10 1q0 3 6 54q7 52 7 52q0 1 16-26q17-26 33-53l17-27q-3-1-17-1q-6 0-6-4q0-1 1-5q1-4 1-5q1-1 3-1h9q5 0 23 0z"],
    x: [165, 11, 150, -113, 2, "m72-91q0-9-13-9q-11 0-19 7q-9 7-13 18q-1 3-2 4q-1 1-6 1q-6 0-6-1q-2-1-2-3q0 0 1-3q6-21 28-31q11-5 19-5q28 0 37 13l2-2q11-11 23-11q20 0 27 16q2 4 2 11q0 9-6 16q-6 6-15 6q-6 0-10-3q-3-4-3-10q0-6 4-12q4-5 9-7h1q0-1-3-2q-3-2-7-2q-3 0-4 1q-9 3-12 14q-1 2-7 27q-7 26-7 30q-1 4-1 8q0 9 12 9q10 0 19-6q10-7 14-18q1-4 2-5q1 0 6 0q5 0 6 0q2 1 2 3q0 3-4 10q-6 12-18 21q-13 8-29 8q-20 0-32-11l-2-2q-11 13-26 13q-22 0-27-19q-1-3-1-7q0-9 5-16q6-7 15-7q6 0 10 4q4 3 4 9q0 6-4 12q-4 5-9 7h-1q0 2 3 3q4 1 6 1q6 0 10-4q5-5 7-11q0-1 7-27q6-26 7-29q1-5 1-9z"],
    z: [139, 9, 135, -113, 2, "m62-113q1 0 4 0q5 0 8 1q6 1 16 8q11 6 17 6q2 0 4-2q2-2 8-9q1-3 2-3q0-1 2-1h4q8 0 8 3q0 3-7 11q-5 7-13 16q-12 11-37 31q-21 16-30 24l-2 2h3q5 0 20-2q16-1 22-1q13-1 19-3q5-2 7-7q1-1 2-2q1 0 5 0q6 0 7 1q2 1 1 5q-3 12-13 21q-9 10-21 14q-7 2-14 2q-4 0-7-1q-5-1-14-7q-10-6-16-7q-1 0-3 0q-6 0-12 5q-4 2-8 7q-3 3-4 3h-3q-6 0-8-1q0-1 0-2q0-2 2-5q6-9 18-21q12-12 37-31q20-16 29-25l2-2h-2q-13 3-36 4q-14 0-16 1q-1 1-5 1q-7 0-8-1q-1-2 0-5q3-11 12-18q9-7 20-10z"],
    e: [139, 11, 127, -113, 2, "m43-31q0 20 23 20q32 0 48-15q4-4 6-3q7 5 7 8q0 2-3 5q-18 18-59 18q-23 0-37-10q-15-9-17-28q0-2 0-6q0-23 13-41q20-27 60-30q1 0 7 0q15 0 25 7q10 6 10 18q0 3-1 4q-3 14-14 22q-16 9-55 9h-10q0 1-1 4q-2 13-2 18zm64-56q0-6-5-10q-6-3-13-3q-13 0-23 7q-10 7-15 24q-1 3-2 3q0 1 10 1q23-1 32-4q16-6 16-18z"],
    p: [150, -6, 148, -113, 49, "m76 2q-14 0-24-7q0 0-5 19q-4 19-4 19q0 0 7 0q7 0 8 1q2 1 2 4q0 1-1 4q-1 4-1 5q-1 2-5 2q-4 0-13-1q-10 0-16 0q-6 0-14 0q-8 1-11 1q-5 0-5-5q0-4 3-9q1-2 4-2h4h6l15-60q2-9 4-19q3-9 5-16q2-8 3-14q1-5 2-9l1-3q0-1 0-5q0-7-4-7q-4 0-7 4q-3 4-5 8q-1 4-2 11q-2 5-3 6q0 1-5 1h-1q-5 0-6-1q-2-1-2-3q0-1 2-8q9-27 26-30q3-1 5-1q9 0 17 3q8 4 12 9q17-12 34-12q22 0 34 11q12 11 12 31q0 3-1 11q-4 26-24 44q-19 18-47 18zm40-87q0-7-4-11q-4-4-11-4q-11 0-21 7q-2 2-5 4q-3 3-3 4q0 1-8 31l-7 31q5 12 20 12q3 0 7-1q13-4 19-17q3-8 8-27q5-21 5-29z"],
    q: [136, 10, 138, -113, 49, "m55 2q-21 0-33-11q-12-11-12-31q0-5 1-10q4-26 21-43q21-20 50-20q13 0 25 9q4-4 14-6q11-3 12-3q2 0 3 1q2 2 2 3q0 2-18 72q-17 70-17 70q0 0 6 0q7 0 8 1q3 1 3 4q0 1-1 4q-1 4-2 5q0 2-4 2q-4 0-14-1q-9 0-16 0q-19 0-23 0q-7 1-8 0q-2-1-3-3q0-1 1-5q2-5 3-6q1-1 8-1h10l4-18l5-19q0 0-2 1q-12 5-23 5zm44-93q-6-9-18-9q-17 0-26 18q-4 8-8 28q-5 19-5 27q0 16 15 16q8 0 15-4q8-4 12-9q1-1 9-31q8-31 8-33q0-1-2-3z"],
    i: [101, 6, 92, -173, 2, "m65-140q-6 0-10-4q-4-4-4-10q0-7 5-12q5-5 11-7q2 0 4 0q6 0 10 3q4 4 4 10q0 8-7 14q-6 6-13 6zm-18 27q12 0 21 6q9 6 9 17q0 2 0 5q-1 0-13 32q-12 31-12 31q-1 5-1 8q0 4 3 4q2 0 5-2q4-2 5-4q8-7 12-19q1-4 2-5q1 0 5 0h1q5 0 6 0q2 1 2 3q0 2-3 9q-5 12-15 21q-11 9-24 9q-10 0-18-5q-8-4-10-12q-1-2-1-6q0-2 0-4q1-1 13-33q12-31 12-31q1-5 1-8q0-3-3-3q-2 0-5 2q-4 2-5 3q-8 7-12 19q-1 4-2 5q-1 1-5 1h-1q-5 0-6-1q-2-1-2-3q0-2 3-8q5-13 15-22q10-9 23-9z"],
    j: [118, -3, 114, -173, 51, "m80-154q0-7 6-13q6-6 14-6q6 0 10 3q4 4 4 10q0 7-6 13q-6 7-14 7q-6 0-10-4q-4-4-4-10zm-58 205q-11 0-18-5q-7-5-7-15q0-7 6-14q6-6 14-6q6 0 10 3q4 4 4 9q0 7-4 13q-2 2-1 2q2 0 6-2q11-6 16-20q1-2 13-50q12-48 13-52q0-4 0-7q0-4-1-6q-1-1-4-1q-12 1-22 13q-4 5-7 11q-2 4-3 5q-1 1-5 1h-1q-5 0-6-1q-2-1-2-3q1-4 7-13q10-16 27-23q6-3 13-3q29 0 35 19q0 2 0 6v3l-12 50q-13 50-13 51q-4 13-17 22q-14 9-31 12q-4 1-10 1z"],
    a: [158, 10, 152, -113, 2, "m56 2q-22 0-34-11q-12-10-12-30q0-9 2-18q4-18 17-32q12-14 29-20q12-4 24-4q16 0 25 8q1 2 2 1l1-1q5-4 12-4q5 0 9 4q4 3 4 9q0 2-4 17q-4 16-9 33q-4 18-5 23q0 1 0 5q0 7 4 7q5 0 8-5q3-6 6-15q0-2 0-2q2-6 3-7q1 0 5 0h1q5 0 6 0q2 1 2 3q0 1-2 8q-9 27-27 31q-3 0-4 0q-9 0-18-3q-8-4-11-9q-17 12-34 12zm38-59l7-31q-5-12-20-12q-3 0-7 1q-13 4-19 17q-3 8-8 27q-5 21-5 29q0 7 4 11q4 4 11 4q12 0 21-7q2-1 5-4q3-3 3-4q0 0 8-31z"],
    b: [130, 11, 128, -173, 2, "m55 2q-20 0-32-11q-12-10-12-30q0-5 1-9q1-4 14-58l12-49h-1q0 0-1-1q-1 0-3 0q-1 0-2 0q-2 0-3 0q-2 0-3 0q-1 0-1 0q-3-1-3-4q0-2 1-5q1-4 2-5q1-1 3-1q3-1 19-1q19-1 22-1q5 0 5 3q0 1-7 32l-8 31q0 0 2-1q12-5 23-5q21 0 33 11q12 11 12 31q0 6-1 11q-4 24-20 41q-21 21-52 21zm41-86q0-16-16-16q-12 0-23 10q-3 3-4 5q-1 2-5 18q-7 27-7 32q0 2 0 7q0 17 16 17q11 0 19-8q5-5 9-16q3-8 6-21q5-20 5-28z"],
    sigma: [172, 9, 169, -111, 2, "m57 2q-22 0-35-10q-13-10-13-30q0-7 2-14q6-24 23-40q17-16 43-19q0 0 2 0q3 0 7 0q4 0 9 0q5 0 11 0q7 0 13 0q33 0 38 0q5 0 7 1q5 4 5 10q0 11-9 15q-4 2-19 2q-13 0-13 0q1 2 1 8q1 2 1 7q0 30-20 50q-21 20-53 20zm42-71q0-9-5-12q-5-2-18-2q-13 0-20 5q-7 5-11 17q-7 20-7 32q0 18 21 18q21 0 30-20q3-5 6-19q4-13 4-19z"],
    phi: [178, 13, 173, -173, 51, "m116-173q0 0 6 0q5 0 6 0q1 1 1 3v4q-1 4-3 11q-2 7-4 14l-7 28h2q24 2 39 13q17 12 17 34q0 3 0 5q-3 24-24 41q-23 20-61 22h-1l-6 23q-1 3-2 8q-1 5-2 7q0 2-1 5q-1 2-1 4q-1 1-2 1q-1 1-6 1q-5 0-6-1q-1-1-1-3q0 0 5-23l6-22h-2q-48-4-56-38q0-2 0-8v-3q0-4 1-9q6-25 30-40q23-15 54-17h1l8-29q1-4 2-10q2-5 2-8q1-3 2-6q1-3 1-5q1-2 2-2zm0 74l-4-1l-22 88q0 1 2 1q11-1 21-6q10-5 16-13q10-12 14-34q1-3 1-10q0-10-6-16q-8-8-22-9zm-42 88l22-88q0-1-1-1q0 0-7 1q-24 5-34 22q-12 18-12 40q0 10 6 17q4 3 11 6q7 3 15 3z"],
    theta: [141, 10, 139, -175, 2, "m53 2q-20 0-32-14q-11-15-11-38q0-26 11-57q10-27 26-45q20-20 43-23q1 0 3 0q1 0 2 0q16 0 27 9q17 14 17 45q0 5-1 10q-3 25-12 49q-9 23-23 39q-18 21-42 25q-4 0-8 0zm55-142q0-10-3-16q-4-7-11-7q-8 0-15 8q-8 7-12 17q-5 10-10 25q-1 3-3 10q-2 8-2 9h48q8-32 8-46zm-68 105q0 11 4 17q3 7 10 7q8 0 16-7q8-8 13-20q6-11 12-34q1-6 1-7q0 0-24 0h-24v2q-7 29-8 42z"],
    alpha: [190, 10, 178, -113, 2, "m63 2q-24 0-39-11q-14-11-14-32q0-16 9-33q10-18 28-28q18-11 44-11q20 0 33 9q14 9 20 24q3 8 3 13v1q2-2 7-15q2-5 5-14q1-4 2-5q1 0 6 0q6 0 6 0q2 1 2 3q0 2-3 10q-7 22-21 40l-3 4l1 5q1 19 4 27h2q7 0 8-4q0-3 5-3h3q7 0 7 3q0 2 0 2q-2 7-9 11q-8 4-18 4q-5 0-6 0q-16-4-24-18l-1-1l-3 2q-13 9-25 13q-13 4-29 4zm40-97q-5-5-14-5q-16 0-28 11q-5 7-8 14q-3 6-6 20q-4 17-4 24q0 20 22 20q24 0 49-17q3-2 2-3l-3-38q-2-18-10-26z"],
    Phi: [192, 7, 184, -171, 0, "m45-15h15q7-24 7-27q0 0-1 0q-1 0-5 0q-21-3-35-10q-13-7-17-18q-2-4-2-9q0-12 10-23q20-22 65-27q4 0 5 0q1 0 1 0l1-1q0 0 3-13q3-12 3-13q0 0-14 0q-14 0-16 0q-1-1-2-4q0-1 1-5q1-5 3-6q1 0 6 0q14 0 46 0q8 0 22 0q14 0 21 0q6 0 6 4q0 1-1 5q-1 4-2 4q-1 1-1 2q-1 0-17 0h-16q-4 18-6 26q0 0 5 1q13 1 24 5q11 3 20 10q8 8 10 17q0 1 0 4q0 7-3 14q-5 11-19 20q-21 14-55 17h-4l-3 13q-3 13-3 13l-1 1h15q14 0 15 0q3 1 3 4q0 1-1 5q-1 4-2 4q0 1-2 2h-12q-8 0-37 0q-11 0-26 0q-14 0-19 0q-5 0-6-4q0-1 1-5q1-5 3-6q1 0 17 0zm41-101q-1-1-1-1q-3 0-9 2q-18 5-25 18q-6 12-6 23q0 8 4 11q5 4 12 7q8 1 8 1h1q0 0 8-30q8-31 8-31zm41 0l-4-1h-1l-8 31q-3 11-5 18q-1 8-2 10q-1 3 0 3q1 0 2 0q16-2 25-11q8-8 11-24q1-2 1-7q0-9-5-13q-5-4-14-6z"],
    F: [181, 10, 169, -170, 0, "m110 0h-4q-5-1-49-1q-39 0-44 1h-3v-15h27v-139h-27v-16h151v1q0 1 4 31q4 31 4 31v1h-16q0-2-2-13q-2-15-9-23q-6-8-18-10q-8-2-32-2h-16v61h7q15 0 20-5q6-5 6-19v-5h16v74h-16v-5q0-14-6-19q-5-5-20-5h-7v62h34v15z"],
    s: [114, 10, 104, -113, 2, "m58-11q25 0 25-16q0-9-12-13q-3-2-17-4q-16-3-23-6q-18-9-21-25q0-1 0-4q0-10 5-19q10-15 41-15q13 0 24 4l5-2l4-2h3q2 0 3 0q1 1 1 3q1 2 1 13q0 12-1 14q0 2-1 2q-1 1-6 1q-5 0-6-1q-2-1-2-4q-1-8-7-12q-7-4-18-4q-25 0-25 13q0 6 13 11q1 1 13 3q13 2 14 3q26 6 32 28q1 3 1 8q0 37-46 37q-19 0-29-7q-6 3-12 7h-2q-3 0-4-1q-1-1-1-3q0-2 0-16q0-14 0-16q0-3 1-3q1-1 6-1q5 0 6 0q1 1 3 5q3 11 11 16q7 6 21 6z"],
    g: [144, 8, 140, -114, 50, "m24-3l1-1q-8-11-8-22q0-12 6-21l1-2l-2-2q-9-10-9-24q0-14 10-24q14-13 41-13q18 0 30 6l3 1q12-9 25-9q5 0 9 2q9 5 9 15q0 5-4 9q-3 3-9 3q-5 0-8-2q-3-3-4-7q-1-4 1-6q0 0-1 0q0 0-1 0q-7 2-7 3q0 0 1 2q2 2 2 2q1 1 1 3q1 1 2 2q0 1 1 3q0 1 1 3q0 1 0 3q0 2 0 4q0 15-10 25q-14 13-43 13q-16 0-28-6q-2 3-2 6q0 5 3 9q3 4 8 5q1 0 23 0q24 1 26 1q21 2 33 11q11 9 11 28q0 11-9 19q-17 14-55 14q-38 0-55-14q-9-7-9-18q0-4 0-5q2-5 6-10q5-4 10-6zm97-98h2q0 0-1 0q-1 0-1 0zm-37 15q-3-14-20-14q-17 0-20 14q0 2 0 11v3q0 13 5 17q5 5 15 5q17 0 20-13q0-4 0-12q0-8 0-11zm1 91h-8q-8 0-14 0h-11q-8 0-13 2q-6 3-6 10q0 8 8 14q12 7 31 7q24 0 34-10q5-5 5-10q0-6-6-9q-6-3-20-4z"],
    Sigma: [208, 16, 192, -171, 0, "m192-69v1l-8 67v1h-82q-83 0-84-1q-2-1-2-3q0-2 5-6q4-4 32-29l37-33q0 0-10-12q-10-12-26-31q-37-43-37-44q-1 0-1-5q0-6 3-7q1 0 83 0h82v1q0 0 4 30q3 31 4 32v1h-8q-8 0-8-1q0-1 0-3q-4-21-14-32q-10-10-31-12q-9-1-38-1h-23l29 34q28 33 29 34q1 3 0 5q0 0-18 15q-18 16-35 31q-17 16-17 17q0 0 33 0q36-1 37-1q24-2 33-11q11-11 15-33v-3q0-1 8-1h8z"],
    dos: [144, 14, 129, -163, 0, "m54-127q0 9-6 14q-5 6-14 6q-12 0-17-10q-2-4-2-11q0-9 3-14q6-10 18-16q13-5 29-5q17 0 31 4q15 6 23 15q10 13 10 29q0 17-14 31q-7 7-23 19q-7 4-26 19l-13 11h16q35 0 38-1q3-1 5-12q0 0 1-3q0-3 0-5q1-3 1-3h15v1q0 1-4 29q-3 28-3 28v1h-108v-6q0-7 1-7q0-1 12-14q13-12 27-26q14-15 18-20q12-13 17-27q2-7 2-14q0-15-9-25q-9-9-24-9q-5 0-6 0q-8 2-8 3q1 1 2 2q8 5 8 16z"],
    L: [197, 10, 188, -176, 4, "m16 4q-6 0-6-4q0-2 1-3q3-5 10-10q4-3 7-8q5-9 10-32q4-13 8-26q12-36 31-59q13-16 31-26q18-10 35-11q1-1 7 0q10 0 16 6q6 6 6 16q0 6-1 9q-2 7-13 13q-11 7-20 7q-5 0-5-4q0-1 0-3q0-2 0-3q0-7-3-11q-3-4-10-4h-2q-3 0-6 3q-3 3-8 10q-16 24-26 66q-7 25-13 36l-1 3h7q14 0 45 5q20 3 30 4h3q2-7 13-14q11-7 20-7q6 0 6 4q0 1-1 3q-4 14-21 25q-17 12-35 15q-2 0-11 0q-14 0-35-3q-30-5-42-5h-4l-3 2q-11 6-20 6z"]
  };

  /* Pluma sobre una retícula de 20 unidades con el origen en el centro de la ficha; 1 unidad = s/20 px. */
  function pluma(g, cx, cy, s, color) {
    var k = s / 20, w = Math.max(1.5, 1.2 / k);
    var q = B.el(g, "g", { transform: "translate(" + r2(cx) + "," + r2(cy) + ") scale(" + r4(k) + ")", fill: color });
    return {
      w: w,
      /* Fila de glifos [clave, cuerpo, dy, ajuste] con la tinta centrada en x = dx y la línea de base en y. */
      fila: function (items, y, dx) {
        var pen = 0, pos = [], izq = 0, der = 0, x0;
        items.forEach(function (it, i) {
          var G = GL[it[0]], e = it[1] / 250;
          pos.push(pen);
          if (i === 0) izq = G[1] * e;
          der = pen + G[2] * e;
          pen += G[0] * e + (it[3] || 0);
        });
        x0 = (dx || 0) - (izq + der) / 2;
        items.forEach(function (it, i) {
          B.el(q, "path", { d: GL[it[0]][5], transform: "translate(" + r2(x0 + pos[i]) + "," + r2(y + (it[2] || 0)) + ") scale(" + r4(it[1] / 250) + ")" });
        });
        return { izq: x0 + izq, der: x0 + der };
      },
      trazo: function (d, o) {
        o = o || {};
        return B.el(q, "path", { d: d, fill: "none", stroke: color, "stroke-width": r2(o.w || w), "stroke-linecap": o.cap || "round", "stroke-linejoin": o.join || "round" });
      },
      punto: function (x, y, r) { return B.el(q, "circle", { cx: x, cy: y, r: r }); },
      aro: function (x, y, r) { return B.el(q, "circle", { cx: x, cy: y, r: r, fill: "none", stroke: color, "stroke-width": r2(w) }); }
    };
  }

  var SIMBOLOS = {
    /* E: la matriz de embeddings. */
    embedding: function (p) { p.fila([["E", 12.8]], 4.4); },
    /* PE: la codificación posicional de Vaswani et al. */
    posicion: function (p) { p.fila([["P", 9.8, 0, -0.5], ["E", 9.8]], 3.35); },
    /* W: la matriz de pesos de y = Wx + b. */
    lineal: function (p) { p.fila([["W", 12.2]], 4.2); },
    /* ∗: el operador de convolución. */
    conv: function (p) { p.trazo("M0,-5.8 V5.8 M-5.02,-2.9 L5.02,2.9 M-5.02,2.9 L5.02,-2.9"); },
    /* FF: la red feed-forward. */
    mlp: function (p) { p.fila([["F", 10.4, 0, -0.8], ["F", 10.4]], 3.55); },
    /* α con subíndice ij: el peso de atención de la posición i sobre la j. */
    atencion: function (p) { p.fila([["alpha", 12.2, 0, -0.5], ["i", 8.2, 2.9, -0.2], ["j", 8.2, 2.9]], 2.3); },
    /* ϕ para una activación cualquiera; cada variante con la marca de su fórmula. */
    activacion: function (p, variante) {
      var t;
      if (variante === "relu") {            // x⁺ = max(0, x)
        t = p.fila([["x", 13.4]], 4.1, -2.5);
        p.trazo("M" + r2(t.der + 1) + ",-2.7 h4.4 m-2.2,-2.2 v4.4", { cap: "butt", w: 1.4 });
      } else if (variante === "silu") {     // x · σ(x)
        p.fila([["x", 11.6, 0, -0.3], ["sigma", 11.6]], 2.7);
      } else if (variante === "gelu") {     // x · Φ(x)
        p.fila([["x", 10.6, 0, -0.1], ["Phi", 10.6]], 3.65);
      } else if (variante === "sigmoid") {  // σ(x)
        p.fila([["sigma", 15]], 3.4);
      } else {
        p.fila([["phi", 12.8]], 3.15);
      }
    },
    /* e sobre Σ: la exponencial de cada entrada dividida por la suma de todas. */
    softmax: function (p) {
      p.fila([["e", 10.8]], -2.4);
      p.trazo("M-4.8,-0.5 H4.8", { cap: "butt", w: 1.4 });
      p.fila([["Sigma", 9.6]], 7.6);
    },
    /* ‖x‖: la norma por la que se divide. */
    norma: function (p) {
      p.fila([["x", 9.8]], 2.2);
      p.trazo("M-6.65,-5.6 V5.6 M-4.15,-5.6 V5.6 M4.15,-5.6 V5.6 M6.65,-5.6 V5.6", { cap: "butt", w: 1.25 });
    },
    /* ⊕ */
    suma: function (p) { p.aro(0, 0, 6.4); p.trazo("M-6.4,0 H6.4 M0,-6.4 V6.4", { cap: "butt" }); },
    /* ⊙ */
    producto: function (p) { p.aro(0, 0, 6.4); p.punto(0, 0, 1.8); },
    /* [ ; ]: los corchetes con que se escribe la concatenación de vectores. */
    concat: function (p) {
      p.trazo("M-3.4,-6.2 H-5.9 V6.2 H-3.4 M3.4,-6.2 H5.9 V6.2 H3.4", { cap: "butt", join: "miter" });
      p.punto(0, -1.9, 1.3); p.punto(0, 2.9, 1.3);
      p.trazo("M0.3,3.2 Q0.4,5 -1,6", { w: 1.2 });
    },
    /* ↓2: submuestreo por dos. */
    pooling: function (p) {
      p.trazo("M-3.55,-5.6 V5 M-6.35,2.4 L-3.55,5.4 L-0.75,2.4");
      p.fila([["dos", 12.4]], 4.05, 3.5);
    },
    /* −∞: el valor que la máscara suma a las posiciones tapadas antes del softmax. */
    mascara: function (p) {
      var d = "", i, t;
      for (i = 0; i <= 40; i++) { t = 2 * Math.PI * i / 40; d += (i ? "L" : "M") + r2(2.5 + 4.9 * Math.cos(t)) + "," + r2(2.75 * Math.sin(2 * t)); }
      p.trazo(d + "Z", { w: 1.4 });
      p.trazo("M-7.5,0 H-3.5", { cap: "butt", w: 1.4 });
    },
    /* ∼ p: «se muestrea de p». */
    muestreo: function (p) {
      p.trazo("M-7.3,-0.1 C-6.4,-2.9 -5,-2.9 -4.3,-1.3 S-2.2,0.3 -1.3,-2.5");
      p.fila([["p", 12.4]], 1.7, 3.55);
    },
    /* z con subíndice q: el latente cuantizado de VQ-VAE. */
    cuantizacion: function (p) { p.fila([["z", 13.2, 0, 0.2], ["q", 8.8, 3.0]], 2.5); },
    /* L caligráfica. */
    perdida: function (p) { p.fila([["L", 14.4]], 5.0); },
    /* sg: el operador stop-gradient. */
    stopgrad: function (p) { p.fila([["s", 13.4, 0, 0.3], ["g", 13.4]], 2.5); },
    /* θ con barra: los pesos promediados. */
    ema: function (p) {
      var t = p.fila([["theta", 12.8]], 5.7);
      p.trazo("M" + r2(t.izq + 1.5) + ",-5.4 H" + r2(t.der + 0.9), { cap: "butt", w: 1.4 });
    }
  };

  function glifoSimbolo(g, tipo, cx, cy, s, tono, variante) {
    if (!SIMBOLOS[tipo]) return;
    cuadrado(g, cx, cy, s, INK);
    SIMBOLOS[tipo](pluma(g, cx, cy, s, INK), variante);
  }

  /* ================================ Opciones ================================ */

  var curvaReal = {
    n: 3, id: "curva-real", nombre: "Curva real",
    idea: "Una pantalla blanca de 20 px en la esquina de la caja muestra la figura real de la operación: la curva de su función sobre ejes, muestreada de la fórmula (cada activación la suya), o un esquema mínimo de lo que hace. En gris va la referencia (los ejes, lo que entra); en tinta, lo que la operación produce.",
    modulos: true,
    glifo: glifoCurva,
    ficha: pantalla,
    caja: function (g, b) { return montar(g, b, curvaReal, FIGURAS); }
  };
  var simbolo = {
    n: 4, id: "simbolo-matematico", nombre: "Símbolo matemático",
    idea: "Una ficha blanca de 20 px en el extremo izquierdo de la caja lleva el símbolo con que la operación se escribe en las ecuaciones de los papers, en Computer Modern (cada activación con la marca de su fórmula: x⁺ para ReLU, xσ para SiLU).",
    glifo: glifoSimbolo,
    caja: function (g, b) { return montar(g, b, simbolo, SIMBOLOS); }
  };
  window.ICONOS.push(curvaReal, simbolo);
})();
