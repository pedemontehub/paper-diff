/*
 * Íconos por tipo de componente, tanda e5: dos familias dibujadas.
 *
 *   29 «Analogía»    objetos conocidos en contorno limpio (un lápiz, una lupa, un engranaje, un embudo...)
 *   30 «Señalética»  pictogramas macizos de cartel, cada uno con el mecanismo del componente
 *
 * Las dos dibujan los 23 tipos de BASE.TIPOS dentro del cuadrado de lado s centrado en (cx, cy). Cada glifo está
 * definido en una retícula de 15 unidades (de -7.5 a 7.5) y se escala con s; en la 29 el grosor del trazo no se
 * escala (1.3 px en la ficha de 15 px, 1.5 px en el alfabeto), en la 30 las formas son macizas y escalan enteras.
 * Sin rellenos blancos: los huecos son huecos de verdad (evenodd), así el glifo sirve sobre cualquier fondo.
 */
(function () {
  "use strict";

  var B = window.BASE, el = B.el, INK = B.C.ink;
  var GRIS = "#A4A4AE";
  var RAD = Math.PI / 180;

  function n2(v) { return Math.round(v * 100) / 100; }

  /* ---------- geometría compartida ---------- */

  function rr(x0, y0, x1, y1, r) {
    r = r || 0;
    return "M" + n2(x0 + r) + "," + y0 + " H" + n2(x1 - r) + (r ? " A" + r + "," + r + " 0 0 1 " + x1 + "," + n2(y0 + r) : "") +
      " V" + n2(y1 - r) + (r ? " A" + r + "," + r + " 0 0 1 " + n2(x1 - r) + "," + y1 : "") +
      " H" + n2(x0 + r) + (r ? " A" + r + "," + r + " 0 0 1 " + x0 + "," + n2(y1 - r) : "") +
      " V" + n2(y0 + r) + (r ? " A" + r + "," + r + " 0 0 1 " + n2(x0 + r) + "," + y0 : "") + " Z ";
  }
  function disco(x, y, r) {
    return "M" + n2(x - r) + "," + y + " A" + r + "," + r + " 0 1 0 " + n2(x + r) + "," + y + " A" + r + "," + r + " 0 1 0 " + n2(x - r) + "," + y + " Z ";
  }
  function polar(x, y, r, grados) { return n2(x + r * Math.cos(grados * RAD)) + "," + n2(y + r * Math.sin(grados * RAD)); }

  /* Funciones de activación de verdad: los glifos las grafican, no las imitan. */
  function sigmoide(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) {
    var t = 1 / (1 + 0.3275911 * Math.abs(x));
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return x >= 0 ? y : -y;
  }
  var FUNC = {
    relu: function (x) { return x > 0 ? x : 0; },
    silu: function (x) { return x * sigmoide(x); },
    gelu: function (x) { return x * 0.5 * (1 + erf(x / Math.SQRT2)); },
    sigmoid: sigmoide,
    tanh: function (x) { return (Math.exp(x) - Math.exp(-x)) / (Math.exp(x) + Math.exp(-x)); }
  };
  /* Ventana de cada gráfica: tramo de x que se ve, origen (ox, oy) y escala de cada eje en unidades del glifo.
     ReLU va con ejes iguales (pendiente de 45 grados); en SiLU y GELU el eje y va estirado para que el valle
     bajo cero (mínimo de SiLU: -0.28 en x = -1.28) se llegue a ver en 15 px. */
  var VENTANA = {
    relu: { x0: -5.0, x1: 8.0, ox: -1.6, oy: 4.1, sx: 1, sy: 1 },
    silu: { x0: -5.2, x1: 1.9, ox: 3.0, oy: 3.4, sx: 1.83, sy: 5.0 },
    gelu: { x0: -3.6, x1: 1.75, ox: 2.9, oy: 3.6, sx: 2.6, sy: 5.2 },
    sigmoid: { x0: -6, x1: 6, ox: 0, oy: 4.4, sx: 1.08, sy: 8.8 },
    tanh: { x0: -3, x1: 3, ox: 0, oy: 0, sx: 2.16, sy: 4.4 }
  };
  function variantear(v) {
    v = String(v || "").toLowerCase();
    if (v === "swish") v = "silu";
    return FUNC[v] ? v : "";
  }
  function grafica(v) {
    var f = FUNC[v], w = VENTANA[v], d = "", i, x, n = 48;
    if (v === "relu") {
      return "M" + n2(w.ox + w.x0 * w.sx) + "," + w.oy + " L" + w.ox + "," + w.oy + " L" + n2(w.ox + w.x1 * w.sx) + "," + n2(w.oy - w.x1 * w.sy);
    }
    for (i = 0; i <= n; i++) {
      x = w.x0 + (w.x1 - w.x0) * i / n;
      d += (i ? " L" : "M") + n2(w.ox + x * w.sx) + "," + n2(w.oy - f(x) * w.sy);
    }
    return d;
  }

  /* Lienzo de un glifo: grupo trasladado y escalado a la retícula de 15 unidades. */
  function lienzo(g, cx, cy, s, trazo) {
    var k = s / 15;
    var grp = el(g, "g", { transform: "translate(" + n2(cx) + "," + n2(cy) + ") scale(" + Math.round(k * 10000) / 10000 + ")" });
    var K = {
      rico: s >= 18,
      /* línea de contorno; w en px reales (no escala) */
      L: function (d, w, o) {
        o = o || {};
        return el(grp, "path", { d: d, fill: "none", stroke: o.color || INK, "stroke-width": n2((w || trazo) / k),
          "stroke-linecap": o.cap || "round", "stroke-linejoin": o.join || "round", transform: o.giro ? "rotate(" + o.giro + ")" : null });
      },
      /* línea gruesa; w en unidades del glifo (escala con s) */
      T: function (d, w, o) {
        o = o || {};
        return el(grp, "path", { d: d, fill: "none", stroke: INK, "stroke-width": w,
          "stroke-linecap": o.cap || "butt", "stroke-linejoin": o.join || "miter", "stroke-miterlimit": 6 });
      },
      /* forma maciza; los subtrazados interiores son huecos */
      S: function (d) { return el(grp, "path", { d: d, fill: INK, "fill-rule": "evenodd" }); },
      D: function (x, y, r) { return el(grp, "circle", { cx: x, cy: y, r: r, fill: INK }); },
      O: function (x, y, r, w) { return el(grp, "circle", { cx: x, cy: y, r: r, fill: "none", stroke: INK, "stroke-width": n2((w || trazo) / k) }); }
    };
    return K;
  }

  /* =====================================================================================================
   * 29. ANALOGÍA: objetos conocidos en contorno
   * ===================================================================================================== */

  function engranaje(n, ro, rb, a1, a2) {
    var d = "", i, a;
    for (i = 0; i < n; i++) {
      a = -90 + i * 360 / n;
      d += (i ? " L" : "M") + polar(0, 0, rb, a - a2) + " L" + polar(0, 0, ro, a - a1) + " L" + polar(0, 0, ro, a + a1) + " L" + polar(0, 0, rb, a + a2) +
        " A" + rb + "," + rb + " 0 0 1 " + polar(0, 0, rb, a + 360 / n - a2);
    }
    return d + " Z";
  }
  function espiral(x, y, r0, r1, a0, vueltas) {
    var d = "", i, t, n = 44;
    for (i = 0; i <= n; i++) {
      t = i / n;
      d += (i ? " L" : "M") + polar(x, y, r0 + (r1 - r0) * t, a0 - vueltas * 360 * t);
    }
    return d;
  }
  function copo(r, t, l) {
    var d = "", i, a;
    for (i = 0; i < 6; i++) {
      a = -90 + 60 * i;
      d += "M0,0 L" + polar(0, 0, r, a) + " ";
      if (l) {
        d += "M" + polar(0, 0, t, a) + " L" + polar(t * Math.cos(a * RAD), t * Math.sin(a * RAD), l, a - 55) + " ";
        d += "M" + polar(0, 0, t, a) + " L" + polar(t * Math.cos(a * RAD), t * Math.sin(a * RAD), l, a + 55) + " ";
      }
    }
    return d;
  }

  var A = {
    /* Ojo: lee la entrada. */
    encoder: function (K) {
      K.L("M-6.9,0 Q0,-7.7 6.9,0 Q0,7.7 -6.9,0 Z");
      if (K.rico) { K.O(0, 0, 2.5); K.D(0, 0, 1.0); } else { K.D(0, 0, 2.0); }
    },
    /* Lápiz que escribe un renglón: genera la salida. */
    decoder: function (K) {
      K.L("M-6.3,6 L-2.62,5.01 L6.07,-3.69 L3.39,-6.37 L-5.31,2.32 Z M-2.62,5.01 L-5.31,2.32");
      if (K.rico) K.L("M4.3,-1.92 L1.62,-4.6");
      K.L("M0.4,6.3 H6.4");
    },
    /* Ladrillo de encastre: la pieza que se apila N veces. */
    bloque: function (K) {
      K.L("M-6.6,-2.3 H-4.7 V-5.6 H-1.3 V-2.3 H1.3 V-5.6 H4.7 V-2.3 H6.6 V5.9 H-6.6 Z");
    },
    /* Bola de cristal: adivina lo que no se ve. */
    predictor: function (K) {
      K.O(0, -1.7, 5.1);
      K.L("M-2.6,3.1 L-3.7,6.4 M2.6,3.1 L3.7,6.4 M-5.2,6.4 H5.2");
      K.L("M" + polar(0, -1.7, 2.7, 185) + " A2.7,2.7 0 0 1 " + polar(0, -1.7, 2.7, 262));
    },
    /* Engranaje: la maquinaria que procesa cada token por separado. */
    mlp: function (K) {
      K.L(engranaje(6, 6.7, 4.7, 13, 21));
      K.O(0, 0, 1.75);
    },
    /* Fichero con un cajón afuera: saca una fila de la tabla. */
    embedding: function (K) {
      K.L(rr(-6.6, -6.4, 3.4, -2.2, 0.5) + rr(-6.6, 2.2, 3.4, 6.4, 0.5) + "M-6.6,-2.2 V2.2");
      K.S(rr(-3.2, -2.2, 6.9, 2.2, 0.5));
    },
    /* Chinche de mapa sobre una regla: marca el lugar en la secuencia. */
    posicion: function (K) {
      K.L("M0,3.5 C-1.5,1.2 -3.8,-0.5 -3.8,-2.9 A3.8,3.8 0 1 1 3.8,-2.9 C3.8,-0.5 1.5,1.2 0,3.5 Z");
      K.D(0, -2.9, 1.25);
      K.L("M-6.6,6.4 H6.6 M-4.6,6.4 V4.5 M4.6,6.4 V4.5");
    },
    /* Perillas de una consola: los pesos que se ajustan al entrenar. */
    lineal: function (K) {
      K.L("M-4.7,-6.5 V6.5 M0,-6.5 V6.5 M4.7,-6.5 V6.5");
      K.S(rr(-6.5, 1.3, -2.9, 4.1, 0.7) + rr(-1.8, -4.4, 1.8, -1.6, 0.7) + rr(2.9, -0.9, 6.5, 1.9, 0.7));
    },
    /* Rodillo de pintor: pasa el mismo patrón chico por toda la superficie. */
    conv: function (K) {
      K.L(rr(-6.7, -6.4, 3.6, -2.2, 1.1) + "M3.6,-4.3 H6.5 V0.3 H-1.4 V2.6");
      K.S(rr(-2.8, 2.4, 0, 6.8, 0.8));
    },
    /* Lupa: enfoca lo que importa. */
    atencion: function (K) {
      K.O(-1.5, -1.5, 4.7);
      K.L("M2.3,2.3 L6,6", 2.2);
      if (K.rico) K.L("M" + polar(-1.5, -1.5, 2.5, 190) + " A2.5,2.5 0 0 1 " + polar(-1.5, -1.5, 2.5, 265));
    },
    /* Barrera con bisagra: el brazo dibuja la función. Genérica: brazo que gira; ReLU: piso y rampa recta; SiLU: brazo curvo. */
    activacion: function (K, variante) {
      var v = variantear(variante), w;
      if (!v) {
        K.L("M-6.8,3.7 H-2.2 L" + polar(-2.2, 3.7, 9, -55));
        K.L("M6.8,3.7 A9,9 0 0 0 " + polar(-2.2, 3.7, 9, -55), 1, { color: GRIS });
        K.D(-2.2, 3.7, 1.55);
        return;
      }
      w = VENTANA[v];
      if (K.rico && v !== "relu") K.L("M-6.6," + w.oy + " H6.6", 1, { color: GRIS, cap: "butt" });
      K.L(grafica(v), null, { join: v === "relu" ? "miter" : "round" });
      K.D(w.ox, n2(w.oy - FUNC[v](0) * w.sy), 1.55);
    },
    /* Torta cortada en porciones desiguales: partes que suman el total. */
    softmax: function (K) {
      K.O(0, 0, 6.3);
      K.S("M0,0 L0,-6.3 A6.3,6.3 0 0 1 " + polar(0, 0, 6.3, -90 + 151) + " Z");
      K.L("M0,0 L-6.3,0");
    },
    /* Nivel de burbuja: lleva todo a la misma escala. */
    norma: function (K) {
      K.L(rr(-6.9, -3.1, 6.9, 3.1, 1) + "M-3.1,-3.1 V3.1 M3.1,-3.1 V3.1");
      K.D(0, 0, 1.45);
    },
    /* Ábaco: suma. */
    suma: function (K) {
      K.L(rr(-6.6, -6.2, 6.6, 6.2, 1));
      if (K.rico) {
        K.L("M-6.6,-3.4 H6.6 M-6.6,0 H6.6 M-6.6,3.4 H6.6", 1);
        K.S(disco(-4.4, -3.4, 1.25) + disco(-1.6, -3.4, 1.25) + disco(4.4, -3.4, 1.25) + disco(-4.4, 0, 1.25) + disco(1.6, 0, 1.25) + disco(4.4, 0, 1.25) +
          disco(-4.4, 3.4, 1.25) + disco(-1.6, 3.4, 1.25) + disco(1.2, 3.4, 1.25));
      } else {
        K.L("M-6.6,-2.6 H6.6 M-6.6,2.6 H6.6", 1);
        K.S(disco(-4.1, -2.6, 1.5) + disco(-0.9, -2.6, 1.5) + disco(4.1, -2.6, 1.5) + disco(-4.1, 2.6, 1.5) + disco(0.9, 2.6, 1.5) + disco(4.1, 2.6, 1.5));
      }
    },
    /* Perilla de ganancia: multiplica la señal por un factor. */
    producto: function (K) {
      K.O(0, 1.6, 4.1);
      K.L("M0,1.6 L" + polar(0, 1.6, 4.1, -48));
      K.L("M" + polar(0, 1.6, 6.9, 200) + " A6.9,6.9 0 0 1 " + polar(0, 1.6, 6.9, 340), 1);
    },
    /* Eslabones de cadena: une tensores uno al lado del otro. */
    concat: function (K) {
      K.L("M-1.6,-3.3 H-4.4 A3.3,3.3 0 0 0 -4.4,3.3 H-1.6 M1.6,-3.3 H4.4 A3.3,3.3 0 0 1 4.4,3.3 H1.6 M-3.4,0 H3.4", null, { giro: -45 });
    },
    /* Embudo: entra mucho, sale un valor. */
    pooling: function (K) {
      K.L("M-6.6,-5.9 H6.6 L1.6,0.4 V6.3 H-1.6 V0.4 Z");
    },
    /* Antifaz: tapa una parte. */
    mascara: function (K) {
      K.S("M-7.3,-2.7 C-5,-5.8 -1.9,-4.9 0,-3.3 C1.9,-4.9 5,-5.8 7.3,-2.7 C7.5,2.2 5.4,5.2 3.3,5.2 C1.5,5.2 1.1,2.5 0,2.1 C-1.1,2.5 -1.5,5.2 -3.3,5.2 C-5.4,5.2 -7.5,2.2 -7.3,-2.7 Z " +
        "M-5.3,-0.1 Q-3.5,-2.6 -1.6,0.5 Q-3.5,2.1 -5.3,-0.1 Z M5.3,-0.1 Q3.5,-2.6 1.6,0.5 Q3.5,2.1 5.3,-0.1 Z");
    },
    /* Dado: tira al azar. */
    muestreo: function (K) {
      K.L(rr(-6, -6, 6, 6, 2.2));
      K.S(disco(-2.9, -2.9, 1.2) + disco(0, 0, 1.2) + disco(2.9, 2.9, 1.2));
    },
    /* Escalera con una bolita apoyada: el valor cae al escalón más cercano. */
    cuantizacion: function (K) {
      K.L("M-6.8,4.6 H-2.4 V0.4 H2 V-3.8 H6.8", null, { join: "miter" });
      K.D(-0.4, -1.95, 1.7);
    },
    /* Diana con un dardo que no dio en el centro: compara lo predicho con el objetivo. */
    perdida: function (K) {
      K.O(-1.1, 1.1, 5.7);
      if (K.rico) K.O(-1.1, 1.1, 3.1, 1.1);
      K.D(-1.1, 1.1, K.rico ? 1.1 : 1.5);
      K.L("M" + (K.rico ? "0.6,-0.6" : "1.2,-1.2") + " L6.6,-6.6 M4.3,-6.8 V-4.3 H6.8");
    },
    /* Copo de nieve: congelado, el gradiente no pasa. */
    stopgrad: function (K) {
      K.L(K.rico ? copo(6.8, 4.3, 2.3) : copo(6.7, 4.2, 2.2));
    },
    /* Caracol: la copia que avanza despacio. */
    ema: function (K) {
      K.L(espiral(-1.4, -0.5, 4.7, 1.2, 75, 1.55));
      K.L("M-6.8,4.9 H3.2 C5.1,4.9 5.8,3.6 5.8,2");
      K.D(5.8, 1.5, 1.35);
      K.L("M6.3,0.6 L7,-1.7" + (K.rico ? " M5.3,0.6 L4.7,-1.6" : ""), 1);
    }
  };

  window.ICONOS.push({
    n: 29, modulos: true, id: "analogia", nombre: "Analogía de objetos",
    idea: "Cada tipo es un objeto conocido dibujado en contorno fino con algún acento macizo: lo que el objeto hace en la vida real es lo que el componente hace en la red.",
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      var f = A[tipo];
      if (!f) return;
      f(lienzo(g, cx, cy, s, s < 18 ? 1.3 : 1.5), variante);
    }
  });

  /* =====================================================================================================
   * 30. SEÑALÉTICA: pictogramas macizos con el mecanismo del componente
   * ===================================================================================================== */

  var P = {
    /* De ancho a angosto, hasta un punto: la entrada se vuelve una representación. */
    encoder: function (K) {
      K.S("M-7.2,-6.4 L1.2,-2.3 V2.3 L-7.2,6.4 Z");
      K.D(5.1, 0, 2.3);
    },
    /* Del punto a lo ancho: la representación se vuelve salida. */
    decoder: function (K) {
      K.D(-5.1, 0, 2.3);
      K.S("M7.2,-6.4 L-1.2,-2.3 V2.3 L7.2,6.4 Z");
    },
    /* Un marco con dos subcapas adentro. */
    bloque: function (K) {
      K.S(rr(-7.2, -7.2, 7.2, 7.2, 2.2) + rr(-5.4, -5.4, 5.4, 5.4, 0.8) + rr(-3.4, -3.4, 3.4, -1, 0.4) + rr(-3.4, 1, 3.4, 3.4, 0.4));
    },
    /* Tres partes visibles y una hueca: la que hay que predecir. */
    predictor: function (K) {
      K.S(rr(-7.2, -7.2, -0.9, -0.9, 0.9) + rr(-7.2, 0.9, -0.9, 7.2, 0.9) + rr(0.9, 0.9, 7.2, 7.2, 0.9) +
        rr(0.9, -7.2, 7.2, -0.9, 0.9) + rr(2.7, -5.4, 5.4, -2.7, 0.3));
    },
    /* Se ensancha, pasa por el corte de la activación y se vuelve a angostar. */
    mlp: function (K) {
      K.S("M-7.3,-3.3 L-1.1,-7 V7 L-7.3,3.3 Z M7.3,-3.3 L1.1,-7 V7 L7.3,3.3 Z");
    },
    /* Tabla de filas: la del medio sale. */
    embedding: function (K) {
      K.S(rr(-7.2, -7, 1.3, -3.8, 0.5) + rr(-7.2, 3.8, 1.3, 7, 0.5) + "M-7.2,-1.6 H3.1 V-4.1 L7.5,0 L3.1,4.1 V1.6 H-7.2 Z");
    },
    /* Un marcador sobre una fila de lugares. */
    posicion: function (K) {
      K.S("M0,1.5 C-1.2,-0.6 -3.2,-1.9 -3.2,-4 A3.2,3.2 0 1 1 3.2,-4 C3.2,-1.9 1.2,-0.6 0,1.5 Z " + disco(0, -4, 1.2));
      K.S(rr(-7, 3.8, -3.4, 7.2, 0.5) + rr(-1.8, 3.8, 1.8, 7.2, 0.5) + rr(3.4, 3.8, 7, 7.2, 0.5));
    },
    /* Una matriz de pesos entre corchetes. */
    lineal: function (K) {
      K.S("M-7.2,-7.2 H-3.9 V-5.3 H-5.3 V5.3 H-3.9 V7.2 H-7.2 Z M7.2,-7.2 H3.9 V-5.3 H5.3 V5.3 H3.9 V7.2 H7.2 Z");
      K.S(rr(-3.3, -3.3, -0.75, -0.75, 0.3) + rr(0.75, -3.3, 3.3, -0.75, 0.3) + rr(-3.3, 0.75, -0.75, 3.3, 0.3) + rr(0.75, 0.75, 3.3, 3.3, 0.3));
    },
    /* Un núcleo macizo sobre la grilla que le falta recorrer. */
    conv: function (K) {
      K.S(rr(-7.2, -7.2, 1.7, 1.7, 0.8));
      K.S(rr(3.6, -6.2, 6.4, -3.4, 0.3) + rr(3.6, -1.4, 6.4, 1.4, 0.3) + rr(3.6, 3.6, 6.4, 6.4, 0.3) + rr(-1.4, 3.6, 1.4, 6.4, 0.3) + rr(-6.2, 3.6, -3.4, 6.4, 0.3));
    },
    /* Ojo: cada posición mira a las demás y decide cuánto tomar de cada una. Es el único que es metáfora y no mecanismo. */
    atencion: function (K) {
      K.S("M-7.5,0 Q0,-8.8 7.5,0 Q0,8.8 -7.5,0 Z " + disco(0, 0, 3.3));
      K.D(0, 0, 1.5);
    },
    /* La gráfica de la función en trazo grueso. Genérica: una S; ReLU: piso y rampa recta con quiebre; SiLU: con su valle. */
    activacion: function (K, variante) {
      var v = variantear(variante);
      if (!v) { K.T("M-6.6,4.6 C0.4,4.6 -0.4,-4.6 6.6,-4.6", 2.3, { cap: "round", join: "round" }); return; }
      if (v === "relu") { K.T(grafica(v), 2.3); return; }
      K.T(grafica(v), 2.2, { cap: "round", join: "round" });
    },
    /* Barras positivas de una distribución: una domina. */
    softmax: function (K) {
      K.S(rr(-7, 1.9, -3.4, 7, 0.4) + rr(-1.8, -7, 1.8, 7, 0.4) + rr(3.4, 3.9, 7, 7, 0.4));
    },
    /* Una doble flecha entre dos topes fijos: solo cambia de escala, hasta la medida estándar. */
    norma: function (K) {
      K.S(rr(-6.6, -7.5, 6.6, -5.8, 0.4) + rr(-6.6, 5.8, 6.6, 7.5, 0.4));
      K.S("M0,-4.7 L3.4,-1.5 H1.1 V1.5 H3.4 L0,4.7 L-3.4,1.5 H-1.1 V-1.5 H-3.4 Z");
    },
    /* Dos caminos que se juntan en uno: el desvío vuelve a la ruta. */
    suma: function (K) {
      K.T("M-1.9,7.2 V-3", 2.4);
      K.T("M4.6,7.2 V4.4 C4.6,1.4 -1.9,2 -1.9,-1.6", 2.4);
      K.S("M-5.9,-2.4 L-1.9,-7.4 L2.1,-2.4 Z");
    },
    /* Dos filas de elementos y el signo de por entre ellas: cada uno con su par. */
    producto: function (K) {
      K.S(rr(-7, -7, -3.2, -4.2, 0.4) + rr(-1.9, -7, 1.9, -4.2, 0.4) + rr(3.2, -7, 7, -4.2, 0.4) +
        rr(-7, 4.2, -3.2, 7, 0.4) + rr(-1.9, 4.2, 1.9, 7, 0.4) + rr(3.2, 4.2, 7, 7, 0.4));
      K.T("M-2,-2 L2,2 M2,-2 L-2,2", 1.9);
    },
    /* Una pieza maciza y una hueca, de la misma altura, una al lado de la otra. */
    concat: function (K) {
      K.S(rr(-7.4, -5, -0.8, 5, 0.5) + rr(0.8, -5, 7.4, 5, 0.5) + rr(2.6, -3.2, 5.6, 3.2, 0.2));
    },
    /* Cuatro valores de una región pasan a ser uno. */
    pooling: function (K) {
      K.S(rr(-7.5, -4.2, -4, -0.7, 0.3) + rr(-2.6, -4.2, 0.9, -0.7, 0.3) + rr(-7.5, 0.7, -4, 4.2, 0.3) + rr(-2.6, 0.7, 0.9, 4.2, 0.3));
      K.S("M1.7,-2.6 L3.9,0 L1.7,2.6 Z");
      K.S(rr(4.4, -1.6, 7.6, 1.6, 0.3));
    },
    /* Plantilla perforada: por los agujeros pasa, lo demás queda tapado. */
    mascara: function (K) {
      K.S(rr(-7.2, -7.2, 7.2, 7.2, 1.8) + rr(-4.8, -4.8, -1, -1, 0.3) + rr(1, 1, 4.8, 4.8, 0.3));
    },
    /* Una campana de probabilidad y el punto que salió sorteado. */
    muestreo: function (K) {
      K.S("M-7.5,0.8 C-3.5,0.8 -3.2,-7.2 0,-7.2 C3.2,-7.2 3.5,0.8 7.5,0.8 Z");
      K.D(-3.6, 4.2, 1.5); K.D(0.9, 5.9, 1.5); K.D(4.3, 3.6, 1.5);
    },
    /* Escalones: solo existen algunos niveles. */
    cuantizacion: function (K) {
      K.S("M-7.2,7.2 V2.6 H-2.4 V-2.2 H2.4 V-7 H7.2 V7.2 Z");
    },
    /* Diana: el objetivo contra el que se mide. */
    perdida: function (K) {
      K.S(disco(0, 0, 7.3) + disco(0, 0, 5.2) + disco(0, 0, 2.7));
    },
    /* La flecha de ida pasa; la de vuelta choca contra una pared. */
    stopgrad: function (K) {
      K.S("M-7.3,-5.1 H2.4 V-7 L7.5,-3.9 L2.4,-0.8 V-2.7 H-7.3 Z");
      K.S("M7.3,2.9 H3.8 V1 L0.2,4.1 L3.8,7.2 V5.3 H7.3 Z");
      K.S(rr(-3.6, 0.8, -1.5, 7.4, 0.3));
    },
    /* Una serie con ruido y, debajo, su promedio suave. */
    ema: function (K) {
      K.T("M-6.6,-0.9 L-4,-5.6 L-1.2,-1.5 L1.6,-5.6 L4.2,-1.8 L6.4,-4.8", 1.9, { cap: "round", join: "round" });
      K.T("M-6.6,5.6 C-2.4,5.6 -1.2,3.5 6.6,3.3", 2.2, { cap: "round" });
    }
  };

  window.ICONOS.push({
    n: 30, modulos: true, id: "senaletica", nombre: "Señalética maciza",
    idea: "Pictogramas macizos de cartel de aeropuerto, en tinta y sin trazos finos, que muestran con dos o tres formas gruesas qué le hace el componente a los datos.",
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      var f = P[tipo];
      if (!f) return;
      f(lienzo(g, cx, cy, s, 2), variante);
    }
  });
})();
