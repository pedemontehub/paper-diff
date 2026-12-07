/*
 * Opciones 1 «Línea fina» y 10 «Marca de agua».
 *
 * Las dos usan la misma familia de pictogramas (19 tipos de componente y 4 tipos de módulo), dibujados sobre una
 * retícula de 16 × 16 con un solo grosor de trazo (s/12: 1,83 px en el alfabeto y en la tarjeta), remates redondos y
 * solo tinta. Tres recursos:
 *   trazo  la operación en sí
 *   masa   lo elegido, lo tapado o lo que resulta (fila del embedding, escalera de la máscara, barras del softmax)
 *   tenue  la referencia contra la que se lee el trazo (ejes de una activación, la recta sin cuantizar, la serie
 *          ruidosa que la EMA suaviza); es la misma tinta con menos opacidad, nunca otro color
 * Las curvas de las activaciones se muestrean de la función real (ReLU, SiLU, GELU, sigmoide, tanh).
 *
 * Los cuatro módulos siguen la misma mano y se leen de izquierda a derecha, como el resto:
 *   encoder    un embudo que se estrecha; la punta, en masa, es la representación que resulta
 *   decoder    el embudo al revés: de un extremo angosto se abre hasta la salida, que es la masa
 *   bloque     la lámina en miniatura: atención (masa) abajo, feed forward (trazo) arriba y, a la derecha de cada
 *              una, su desvío residual (tenue: es la referencia a la que la subcapa le suma su corrección)
 *   predictor  dos parches visibles (masa), el que falta (hueco) y la flecha que lo predice
 *
 * La opción 1 va en la ficha de la esquina que dibuja base.js (cuadrado blanco de borde negro, glifo a 15 px): su
 * identidad es el dibujo en tinta, así que no define ficha ni muestra propias. A ese tamaño (s < 18) el pincel usa
 * una retícula más prieta, que lleva la tinta hasta el borde del cuadrado de lado s (trazo de 1,39 px a 15 px en vez
 * de 1,25), sube la opacidad de lo tenue (del 42 al 60 %) y cambia cuatro dibujos por una versión con menos detalle:
 * la convolución lleva solo la punta de la flecha, la regla de la posición tiene cuatro marcas en vez de cinco, la
 * serie de la EMA tres tramos en vez de cinco, y la sigmoide y la tanh van sin sus cotas.
 * La opción 10 lo agranda casi al alto de la caja, con un trazo algo más fino, y lo deja al 24–30 % de opacidad
 * debajo del rótulo; en el alfabeto las dos muestran el mismo pictograma a peso normal.
 */
(function () {
  "use strict";
  var B = window.BASE, C = B.C;
  var PESO = 16 / 12;
  var TENUE = { claro: 0.42, oscuro: 0.55 };
  // En la ficha de la esquina (s < 18) lo tenue sube: una línea de 1,4 px al 42 % casi no se ve a 1x.
  var TENUE_CHICO = { claro: 0.6, oscuro: 0.7 };
  var CHICO = 18;        // por debajo de este lado, el glifo de la opción 1 se dibuja en su versión de ficha
  var CAMPO_CHICO = 14.4; // unidades de retícula que entran en el lado s a ese tamaño (la tinta ocupa 14,33)

  function r2(v) { return Math.round(v * 100) / 100; }

  /* Pincel sobre la retícula de 16: todo lo que se dibuja queda en un cuadrado de lado s centrado en (cx, cy).
     peso es el grosor del trazo en unidades de retícula; los puntos se achican con él para no quedar pesados.
     chico pide la retícula prieta de la ficha: el centro (8, 8) sigue en (cx, cy), pero la tinta, que va de 0,83 a
     15,17, llega al borde del cuadrado en vez de dejar el margen de un dieciseisavo y medio. */
  function pincel(g, cx, cy, s, color, tenue, peso, chico) {
    var k = chico ? s / CAMPO_CHICO : s / 16, w = peso || PESO, kp = Math.pow(w / PESO, 0.6);
    var q = B.el(g, "g", {
      transform: "translate(" + r2(chico ? cx - 8 * k : cx - s / 2) + "," + r2(chico ? cy - 8 * k : cy - s / 2) + ") scale(" + (Math.round(k * 10000) / 10000) + ")",
      fill: "none", stroke: color, "stroke-width": r2(w), "stroke-linecap": "round", "stroke-linejoin": "round"
    });
    return {
      chico: !!chico,
      trazo: function (d) { return B.el(q, "path", { d: d }); },
      tenue: function (d) { return B.el(q, "path", { d: d, "stroke-opacity": tenue }); },
      masa: function (d) { return B.el(q, "path", { d: d, fill: color, stroke: "none" }); },
      punto: function (x, y, r) { return B.el(q, "circle", { cx: x, cy: y, r: r2(r * kp), fill: color, stroke: "none" }); },
      aro: function (x, y, r) { return B.el(q, "circle", { cx: x, cy: y, r: r }); },
      marco: function (x, y, w2, h, rx) { return B.el(q, "rect", { x: x, y: y, width: w2, height: h, rx: rx }); },
      bloque: function (x, y, w2, h, rx) { return B.el(q, "rect", { x: x, y: y, width: w2, height: h, rx: rx || 0, fill: color, stroke: "none" }); }
    };
  }

  /* Rectángulo redondeado como trazo de path, para poder unirlo a otras líneas tenues sin que se sumen opacidades. */
  function rr(x, y, w, h, r) {
    var a = " A" + r + "," + r + " 0 0 1 ", x1 = r2(x + w), y1 = r2(y + h);
    return "M" + r2(x + r) + "," + y + " H" + r2(x1 - r) + a + x1 + "," + r2(y + r) +
      " V" + r2(y1 - r) + a + r2(x1 - r) + "," + y1 +
      " H" + r2(x + r) + a + x + "," + r2(y1 - r) +
      " V" + r2(y + r) + a + r2(x + r) + "," + y + " Z";
  }

  /* ---------- funciones de activación reales ---------- */
  function sigma(x) { return 1 / (1 + Math.exp(-x)); }
  function erf(x) {
    var sg = x < 0 ? -1 : 1, a = Math.abs(x), t = 1 / (1 + 0.3275911 * a);
    var y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return sg * y;
  }
  function tanh(x) { var e = Math.exp(2 * x); return (e - 1) / (e + 1); }
  var FUN = {
    silu: function (x) { return x * sigma(x); },
    gelu: function (x) { return x * 0.5 * (1 + erf(x / Math.SQRT2)); },
    sigmoid: sigma,
    tanh: tanh
  };

  /* Curva y = f(x) con origen (ox, oy) y escalas kx, ky (unidades de retícula por unidad de la función).
     Se dibuja de x = 1,5 a 14,5 y se corta, interpolando, donde sale por arriba de la retícula. */
  function curva(f, ox, oy, kx, ky, techo) {
    var d = "", i, n = 72, gx, gy, px = null, py = null, t;
    for (i = 0; i <= n; i++) {
      gx = 1.5 + 13 * i / n;
      gy = oy - ky * f((gx - ox) / kx);
      if (gy < techo) {
        if (px !== null) { t = (py - techo) / (py - gy); d += " L" + r2(px + (gx - px) * t) + "," + r2(techo); }
        break;
      }
      d += (i ? " L" : "M") + r2(gx) + "," + r2(gy);
      px = gx; py = gy;
    }
    return d;
  }
  function ejes(p, ox, oy, extra) { p.tenue("M1.5," + oy + " H14.5 M" + ox + ",1.5 V14.5" + (extra || "")); }

  function activacion(p, variante) {
    var v = String(variante || "").toLowerCase();
    if (v === "relu") {
      // Cero exacto a la izquierda, identidad a la derecha (45°, misma escala en los dos ejes), quiebre en el origen.
      ejes(p, 7, 11.5);
      p.trazo("M1.5,11.5 H7 L14.5,4");
    } else if (v === "silu" || v === "swish" || v === "gelu") {
      // Eje y ampliado 2,5 veces respecto del x para que el valle (−0,28 en x ≈ −1,28 para SiLU) se vea a 16 px.
      ejes(p, 10.5, 10.5);
      p.trazo(curva(FUN[v === "gelu" ? "gelu" : "silu"], 10.5, 10.5, 2.3, 5.8, 2));
    } else if (v === "sigmoid" || v === "sigmoide") {
      // Toda la curva por encima del eje; la marca corta es la cota 1 (en la ficha no entra y se omite).
      ejes(p, 8, 13, p.chico ? "" : " M6.5,3 H9.5");
      p.trazo(curva(FUN.sigmoid, 8, 13, 1.4, 10, 1.5));
    } else {
      // Genérica: una S que satura a los dos lados. Para tanh es la misma S, con las cotas ±1 marcadas
      // (en la ficha las cotas no entran: tanh se dibuja como la S genérica).
      ejes(p, 8, 8, v === "tanh" && !p.chico ? " M6.5,2.8 H9.5 M6.5,13.2 H9.5" : "");
      p.trazo(curva(FUN.tanh, 8, 8, 2, 5.2, 1.5));
    }
  }

  function seno() {
    var d = "", i, n = 48, x;
    for (i = 0; i <= n; i++) {
      x = 1.5 + 13 * i / n;
      d += (i ? " L" : "M") + r2(x) + "," + r2(5.2 - 3.1 * Math.sin(2 * Math.PI * (x - 1.5) / 8.667));
    }
    return d;
  }

  /* ---------- los pictogramas: 4 módulos y 19 componentes ---------- */
  function dibuja(p, tipo, variante) {
    switch (tipo) {
      case "encoder":
        // Embudo: la entrada, ancha, se estrecha hasta una representación compacta (la punta en masa).
        p.trazo("M1.8,2 L14.5,6 V10 L1.8,14 Z");
        p.masa("M10,4.58 L14.5,6 V10 L10,11.42 Z");
        break;
      case "decoder":
        // El embudo al revés: de la representación, angosta, se abre hasta la salida que genera (la boca en masa).
        p.trazo("M1.5,6 L14.2,2 V14 L1.5,10 Z");
        p.masa("M10.4,3.2 L14.2,2 V14 L10.4,12.8 Z");
        break;
      case "bloque":
        // La lámina en miniatura: atención (caja oscura) abajo, feed forward (caja clara) arriba y, a la derecha
        // de cada subcapa, el desvío residual que la rodea de la entrada a la salida.
        p.marco(1.5, 1.5, 7.6, 4.8, 0.9);
        p.bloque(0.83, 9.03, 8.94, 6.14, 1.55);
        p.tenue("M10.4,1.5 H12.5 A2,2 0 0 1 14.5,3.5 V4.3 A2,2 0 0 1 12.5,6.3 H10.4" +
          " M10.4,9.7 H12.5 A2,2 0 0 1 14.5,11.7 V12.5 A2,2 0 0 1 12.5,14.5 H10.4");
        break;
      case "predictor":
        // Abajo, el contexto visible (dos parches en masa); arriba, la flecha que predice el parche que falta (hueco).
        p.bloque(1.1, 9, 5.9, 5.9, 1.4);
        p.bloque(9, 9, 5.9, 5.9, 1.4);
        p.marco(9.67, 1.77, 4.56, 4.56, 0.75);
        p.trazo("M1.6,4.05 H6.2 M4.1,1.85 L6.4,4.05 L4.1,6.25");
        break;
      case "embedding":
        // Tabla de tres filas; la del medio, elegida, sale por la derecha.
        p.marco(1.5, 2, 9, 12, 1.6);
        p.bloque(1.5, 6, 9, 4);
        p.trazo("M10.5,8 H14.3 M12.3,5.8 L14.5,8 L12.3,10.2");
        break;
      case "posicion":
        // Una senoide sobre una regla de posiciones.
        p.trazo(seno());
        if (p.chico) {
          // En la ficha, cuatro marcas en vez de cinco: a 15 px las cinco se empastan.
          p.trazo("M1.5,13.5 H14.5 M1.5,13.5 V11 M5.83,13.5 V11 M10.17,13.5 V11 M14.5,13.5 V11");
        } else {
          p.trazo("M1.5,13.5 H14.5 M1.5,13.5 V11.2 M4.75,13.5 V11.2 M8,13.5 V11.2 M11.25,13.5 V11.2 M14.5,13.5 V11.2");
        }
        break;
      case "lineal":
        // Dos entradas, dos salidas, todas conectadas: una matriz de pesos.
        p.trazo("M3,3.5 H13 M3,12.5 H13 M3,3.5 L13,12.5 M3,12.5 L13,3.5");
        p.punto(3, 3.5, 1.6); p.punto(3, 12.5, 1.6); p.punto(13, 3.5, 1.6); p.punto(13, 12.5, 1.6);
        break;
      case "conv":
        // La entrada (marco tenue) y un núcleo chico que se desliza sobre ella.
        p.tenue(rr(1.5, 1.5, 13, 13, 1.8));
        if (p.chico) {
          // En la ficha la flecha entera queda en un borrón: núcleo apenas más chico y solo la punta, más grande.
          p.marco(1.5, 1.5, 6, 6, 1.8);
          p.trazo("M10.4,2.6 L12.3,4.5 L10.4,6.4");
        } else {
          p.marco(1.5, 1.5, 6.5, 6.5, 1.8);
          p.trazo("M9.8,4.75 H12.4 M11,3.2 L12.6,4.75 L11,6.3");
        }
        break;
      case "mlp":
        // Red 1 → 3 → 1: dos capas lineales con una capa oculta más ancha en el medio.
        p.trazo("M2.5,8 L8,2.5 L13.5,8 L8,13.5 Z M2.5,8 H13.5");
        p.punto(2.5, 8, 1.6); p.punto(8, 2.5, 1.6); p.punto(8, 8, 1.6); p.punto(8, 13.5, 1.6); p.punto(13.5, 8, 1.6);
        break;
      case "atencion":
        // Tres posiciones y un arco por cada par.
        p.trazo("M2.6,12.4 C2.6,0.2 13.4,0.2 13.4,12.4 M2.6,12.4 C2.6,5.6 8,5.6 8,12.4 M8,12.4 C8,5.6 13.4,5.6 13.4,12.4");
        p.punto(2.6, 12.4, 1.6); p.punto(8, 12.4, 1.6); p.punto(13.4, 12.4, 1.6);
        break;
      case "activacion":
        activacion(p, variante);
        break;
      case "softmax":
        // Barras positivas sobre un eje: 0,20 + 0,55 + 0,25 = 1.
        p.trazo("M1.5,13 H14.5");
        p.bloque(2.2, 13 - 3.8, 2.8, 3.8); p.bloque(6.6, 13 - 10.45, 2.8, 10.45); p.bloque(11, 13 - 4.75, 2.8, 4.75);
        break;
      case "norma":
        // La notación de la norma, ‖·‖: se divide por el tamaño del vector.
        p.trazo("M1.8,2.5 V13.5 M4.6,2.5 V13.5 M11.4,2.5 V13.5 M14.2,2.5 V13.5");
        p.punto(8, 8, 1.4);
        break;
      case "suma":
        p.aro(8, 8, 6);
        p.trazo("M4.7,8 H11.3 M8,4.7 V11.3");
        break;
      case "producto":
        p.aro(8, 8, 6);
        p.punto(8, 8, 1.6);
        break;
      case "concat":
        // Un solo bloque hecho de dos tensores distintos, lado a lado: el segundo se agrega al final del primero.
        p.marco(1.5, 4, 13, 8, 1);
        p.masa("M9.4,4 H13.5 A1,1 0 0 1 14.5,5 V11 A1,1 0 0 1 13.5,12 H9.4 Z");
        break;
      case "pooling":
        // Una región de 2 × 2 (tenue) resumida en un solo valor.
        p.tenue(rr(1.5, 1.5, 13, 13, 1.6) + " M8,1.5 V14.5 M1.5,8 H14.5");
        p.bloque(5.4, 5.4, 5.2, 5.2, 1);
        break;
      case "mascara":
        // Máscara causal: el triángulo superior, en escalera, queda tapado.
        p.marco(2, 2, 12, 12, 1.6);
        p.masa("M6,2 H12.4 A1.6,1.6 0 0 1 14,3.6 V10 H10 V6 H6 Z");
        break;
      case "muestreo":
        // Un dado: sacar un valor al azar.
        p.marco(2, 2, 12, 12, 2.6);
        p.punto(5.2, 5.2, 1.25); p.punto(10.8, 5.2, 1.25); p.punto(8, 8, 1.25); p.punto(5.2, 10.8, 1.25); p.punto(10.8, 10.8, 1.25);
        break;
      case "cuantizacion":
        // La recta continua (tenue) y la escalera de niveles a la que se redondea.
        p.tenue("M2,14.23 L14,1.77");
        p.trazo("M1.5,12.5 H5.83 V8 H10.17 V3.5 H14.5");
        break;
      case "perdida":
        // Parábola del error: el mínimo, apoyado en el cero, es el objetivo; la bola es la predicción.
        p.tenue("M1.5,13.2 H14.5");
        p.trazo("M2.5,2.9 Q8,23.5 13.5,2.9");
        p.punto(4.1, 8.02, 1.9);
        break;
      case "stopgrad":
        // Arriba el valor pasa hacia adelante; abajo el gradiente vuelve y choca contra una pared.
        p.trazo("M1.5,4.5 H14.3 M11.5,1.9 L14.3,4.5 L11.5,7.1");
        p.trazo("M14.5,11.5 H8.6 M11.2,9 L8.6,11.5 L11.2,14");
        p.trazo(p.chico ? "M5.6,8.3 V14.5" : "M5.6,8.3 V14.7");   // en la ficha la pared no pasa del borde del cuadrado
        break;
      case "ema":
        // La serie ruidosa (tenue) y su promedio, que la sigue despacio.
        // En la ficha la serie tiene tres tramos en vez de cinco, para que se separe del promedio.
        p.tenue(p.chico ? "M1.5,12.5 L5.8,5.2 L10.2,11 L14.5,2.2" : "M1.5,12 L4.1,6.5 L6.7,11 L9.3,4 L11.9,8.5 L14.5,2.5");
        p.trazo("M1.5,11.3 C6,10.4 10,8.2 14.5,5.6");
        break;
      default:
        p.marco(3, 3, 10, 10, 2.5);
    }
  }

  function glifo(g, tipo, cx, cy, s, tono, variante) {
    var oscuro = tono === "oscuro";
    dibuja(pincel(g, cx, cy, s, oscuro ? C.white : C.ink, oscuro ? TENUE.oscuro : TENUE.claro), tipo, variante);
  }

  /* ---------- Opción 1 ---------- */
  /* El mismo dibujo, con la versión de ficha cuando el lado es chico (los 15 px de la esquina). */
  function glifoFino(g, tipo, cx, cy, s, tono, variante) {
    var oscuro = tono === "oscuro", chico = s < CHICO, t = chico ? TENUE_CHICO : TENUE;
    dibuja(pincel(g, cx, cy, s, oscuro ? C.white : C.ink, oscuro ? t.oscuro : t.claro, 0, chico), tipo, variante);
  }

  window.ICONOS.push({
    n: 1, id: "linea-fina", nombre: "Línea fina",
    idea: "Un pictograma de contorno, de un solo grosor y solo en tinta, que dibuja lo que hace la operación (una activación es su curva: ReLU con quiebre, SiLU con valle; un encoder es un embudo que se estrecha) y va en la ficha blanca de la esquina de la caja.",
    modulos: true,
    glifo: glifoFino
  });

  /* ---------- Opción 10 ---------- */
  var AGUA = { blanca: 0.24, gris: 0.27, zoom: 0.24, oscura: 0.3 };
  var PESO_AGUA = 1.1, MARGEN_AGUA = 3;

  /* Ancho real del rótulo si el SVG ya está en el documento; si no, una estimación por cantidad de letras. */
  function anchoTexto(g, b) {
    var m = 0, est = 0;
    (b.lineas || []).forEach(function (l) {
      est = Math.max(est, l.length * 11.5 * (b.negrita ? 0.6 : 0.53));
      try {
        var t = B.txt(g, 0, 0, l, { size: 11.5, weight: b.negrita ? 700 : 400 });
        m = Math.max(m, t.getComputedTextLength ? t.getComputedTextLength() : 0);
        g.removeChild(t);
      } catch (e) { /* SVG fuera del documento: vale la estimación */ }
    });
    return m > 0 ? m : est;
  }

  window.ICONOS.push({
    n: 10, id: "marca-de-agua", nombre: "Marca de agua",
    idea: "El mismo pictograma de la opción 1, agrandado casi al alto de la caja y muy tenue, como marca de agua en su extremo izquierdo, con el rótulo encima (centrado como hoy; en una caja angosta se corre apenas a la derecha).",
    glifo: glifo,
    caja: function (g, b) {
      if (!b.tipo) return B.cajaBase(g, b, {});
      var est = B.ESTILOS[b.estilo || "blanca"], oscuro = est.tono === "oscuro";
      // 1. La caja de siempre, sin rótulo.
      B.cajaBase(g, { x: b.x, y: b.y, w: b.w, h: b.h, lineas: [], estilo: b.estilo }, {});
      // 2. La marca de agua, recortada por el interior del borde.
      var s = Math.min(b.h * 1.07, 32), vis = s * 13 / 16;
      var cx = b.x + MARGEN_AGUA + vis / 2, cy = b.y + b.h / 2;
      var id = B.uid("marca-de-agua");
      var cp = B.el(g, "clipPath", { id: id });
      B.el(cp, "rect", { x: b.x + 0.75, y: b.y + 0.75, width: b.w - 1.5, height: b.h - 1.5, rx: (b.estilo === "tensor" ? b.h / 2 : 7) - 0.75 });
      var rec = B.el(g, "g", { "clip-path": "url(#" + id + ")" });
      var capa = B.el(rec, "g", { opacity: AGUA[b.estilo || "blanca"] || 0.15 });
      dibuja(pincel(capa, cx, cy, s, oscuro ? C.white : C.ink, 0.55, PESO_AGUA), b.tipo, b.variante);
      // 3. El rótulo encima, centrado como hoy. Solo se corre a la derecha lo justo para no pisar la marca,
      //    y nunca más de lo que deja 6 px de aire contra el borde derecho.
      var libre = (b.w - anchoTexto(g, b)) / 2, falta = MARGEN_AGUA + vis + 3 - libre;
      var d = Math.max(0, Math.min(falta, libre - 6));
      return B.cajaBase(g, b, { sinRect: true, padIzq: 2 * d });
    }
  });
})();
