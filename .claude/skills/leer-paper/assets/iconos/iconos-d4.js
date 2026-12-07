/*
 * Opciones 5 y 8 de íconos por tipo de componente.
 *
 *   5 «Forma y letra»  una ficha compacta adentro de la caja, a la izquierda: la forma dice la familia
 *                      y la letra (o el signo) dice el miembro.
 *   8 «Silueta»        la caja misma cambia de silueta según el tipo; el rótulo sigue adentro como hoy.
 *
 * Las dos son monocromas (tinta y blanco) y no tocan relleno, borde, tipografía ni flechas de base.js.
 * En las dos el rótulo se queda centrado en la caja, como hoy, y solo se corre cuando chocaría con el ícono.
 */
(function () {
  "use strict";
  var B = window.BASE, C = B.C, el = B.el, txt = B.txt;

  function r2(v) { return Math.round(v * 100) / 100; }

  /* Polígono cerrado con las esquinas redondeadas con radio r. */
  function poli(pts, r) {
    var d = "", n = pts.length, i, p0, p1, p2, ax, ay, bx, by, la, lb, ang, t;
    for (i = 0; i < n; i++) {
      p0 = pts[(i + n - 1) % n]; p1 = pts[i]; p2 = pts[(i + 1) % n];
      ax = p0[0] - p1[0]; ay = p0[1] - p1[1]; bx = p2[0] - p1[0]; by = p2[1] - p1[1];
      la = Math.sqrt(ax * ax + ay * ay); lb = Math.sqrt(bx * bx + by * by);
      ang = Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb))));
      t = Math.min(r / Math.tan(ang / 2), la / 2, lb / 2);
      d += (i ? "L" : "M") + r2(p1[0] + ax / la * t) + "," + r2(p1[1] + ay / la * t) +
        " Q" + r2(p1[0]) + "," + r2(p1[1]) + " " + r2(p1[0] + bx / lb * t) + "," + r2(p1[1] + by / lb * t) + " ";
    }
    return d + "Z";
  }

  /* Rectángulo con un radio por esquina [arriba-izq, arriba-der, abajo-der, abajo-izq], recorrido en sentido
     horario desde el punto (sx, y) del borde de arriba (por defecto, donde termina la esquina de arriba a la izquierda). */
  function rect4(x, y, w, h, rs, sx) {
    var m = Math.min(w, h) / 2, a = Math.min(rs[0], m), b = Math.min(rs[1], m), c = Math.min(rs[2], m), e = Math.min(rs[3], m);
    function arco(r, px, py) { return r > 0 ? " A" + r2(r) + "," + r2(r) + " 0 0 1 " + r2(px) + "," + r2(py) : ""; }
    return "M" + r2(sx === undefined ? x + a : sx) + "," + r2(y) + " H" + r2(x + w - b) + arco(b, x + w, y + b) +
      " V" + r2(y + h - c) + arco(c, x + w - c, y + h) + " H" + r2(x + e) + arco(e, x, y + h - e) +
      " V" + r2(y + a) + arco(a, x + a, y) + (sx === undefined ? "" : " H" + r2(sx)) + " Z";
  }
  function rr(x, y, w, h, r, sx) { return rect4(x, y, w, h, [r, r, r, r], sx); }

  /* Rayas repartidas para que una caiga centrada en el arranque del trazo y otra a cada «tramo» de él:
     son los puntos donde las flechas tocan el borde, y ahí no puede haber un hueco. */
  function rayas(tramo, raya, hueco) {
    var m = Math.max(1, Math.round(tramo / (raya + hueco))), paso = tramo / m, a = paso * raya / (raya + hueco);
    return { "stroke-dasharray": r2(a) + " " + r2(paso - a), "stroke-dashoffset": r2(a / 2) };
  }

  /* Ancho del rótulo ya dibujado en g: el real si el SVG está en el documento, estimado si no. */
  function anchoRotulo(g, b) {
    var ts = g.getElementsByTagName("text"), i, w, max = 0;
    for (i = 0; i < ts.length; i++) {
      w = 0;
      try { w = ts[i].getComputedTextLength(); } catch (e) { w = 0; }
      if (!(w > 0)) w = (ts[i].textContent || "").length * 11.5 * (b.negrita ? 0.6 : 0.55);
      if (w > max) max = w;
    }
    return max;
  }
  /* El rótulo se queda donde está hoy (centrado en cx) salvo que se salga de la franja libre entre izq y der. */
  function acomodar(g, b, cx, izq, der) {
    var w = anchoRotulo(g, b), ts, i, nx;
    if (cx - w / 2 >= izq && cx + w / 2 <= der) return;
    nx = r2((izq + der) / 2);
    ts = g.getElementsByTagName("text");
    for (i = 0; i < ts.length; i++) ts[i].setAttribute("x", nx);
  }

  /* Ancho, en unidades de usuario, del SVG donde vive g: sirve para saber si la muestra va en una celda chica. */
  function anchoLienzo(g) {
    var s = null, vb = null;
    try {
      s = g && g.tagName && g.tagName.toLowerCase() === "svg" ? g : g.ownerSVGElement;
      vb = s && s.viewBox && s.viewBox.baseVal;
    } catch (e) { vb = null; }
    return vb && vb.width > 0 ? vb.width : B.W;
  }

  /* =====================================================================================================
   * 5. Forma y letra
   *
   *    La forma dice la familia:
   *      cuadrado          capa con pesos (una matriz)
   *      cuadrado negro    atención (la caja oscura de siempre, en chico)
   *      rombo             no linealidad
   *      hexágono          normalización
   *      círculo           operación sin pesos: es el círculo de suma que las láminas ya usan
   *      círculo punteado  azar o selección (oculta, sortea, elige)
   *      triángulo nabla   solo existe al entrenar
   *    La letra o el signo dice el miembro. Ninguno se repite, ni siquiera entre formas distintas.
   * ===================================================================================================== */
  var FORMA = {
    pesos: "cuadro", mezcla: "lleno", "no-lineal": "rombo", norma: "hexa",
    aritmetica: "circulo", azar: "punteado", entrenamiento: "nabla"
  };
  /* Medio ancho de cada forma con s = 16, para saber hasta dónde llega la ficha. */
  var MEDIO = { cuadro: 7, lleno: 7, rombo: 9.6, hexa: 8.4, circulo: 7.6, punteado: 7.6, nabla: 9.5 };
  var LETRA = {
    embedding: "E", posicion: "P", lineal: "L", conv: "C", mlp: "F", atencion: "A",
    softmax: "Σ", norma: "N", mascara: "M", cuantizacion: "Q", perdida: "J"
  };
  /* φ es «una función de activación cualquiera»; cada función concreta lleva su inicial. */
  var ACTIVACION = { relu: "R", silu: "S", gelu: "G", sigmoid: "σ", tanh: "T" };
  /* Altura de la línea base, en em, para centrar ópticamente las letras que no son mayúsculas. */
  var BASEEM = { "σ": 0.27, "φ": 0.27, "Q": 0.34 };

  function formaFicha(g, forma, cx, cy, u, a) {
    var o = { fill: a.fill, stroke: a.stroke, "stroke-width": a.sw, "stroke-linejoin": "round" }, R, hh;
    if (forma === "cuadro" || forma === "lleno") {
      o.x = r2(cx - 7 * u); o.y = r2(cy - 7 * u); o.width = r2(14 * u); o.height = r2(14 * u); o.rx = r2(3 * u);
      return el(g, "rect", o);
    }
    if (forma === "circulo" || forma === "punteado") {
      o.cx = r2(cx); o.cy = r2(cy); o.r = r2(7.6 * u);
      if (forma === "punteado" && a.dash) o["stroke-dasharray"] = a.dash;
      return el(g, "circle", o);
    }
    if (forma === "rombo") {
      o.d = poli([[cx, cy - 9.6 * u], [cx + 9.6 * u, cy], [cx, cy + 9.6 * u], [cx - 9.6 * u, cy]], 2 * u);
    } else if (forma === "hexa") {
      R = 8.4 * u; hh = 7.2 * u;
      o.d = poli([[cx - R, cy], [cx - R / 2, cy - hh], [cx + R / 2, cy - hh], [cx + R, cy], [cx + R / 2, cy + hh], [cx - R / 2, cy + hh]], 1.6 * u);
    } else {
      o.d = poli([[cx - 9.5 * u, cy - 6.7 * u], [cx + 9.5 * u, cy - 6.7 * u], [cx, cy + 9.75 * u]], 2 * u);
    }
    return el(g, "path", o);
  }

  function trazo(g, d, color, sw, tope) {
    return el(g, "path", { d: d, fill: "none", stroke: color, "stroke-width": sw, "stroke-linecap": tope || "round", "stroke-linejoin": "round" });
  }
  /* Una onda de medio ancho a centrada en (cx, cy): el signo ~ de «se sortea de». */
  function onda(cx, cy, a, alto) {
    return "M" + r2(cx - a) + "," + r2(cy + alto * 0.32) + " C" + r2(cx - a * 0.64) + "," + r2(cy - alto) + " " + r2(cx - a * 0.3) + "," + r2(cy - alto * 0.7) + " " + r2(cx) + "," + r2(cy) +
      " S" + r2(cx + a * 0.64) + "," + r2(cy + alto) + " " + r2(cx + a) + "," + r2(cy - alto * 0.32) + " ";
  }

  function ficha(g, tipo, cx, cy, s, tono, variante) {
    var u = s / 16, forma = FORMA[B.FAMILIA[tipo]] || "cuadro";
    var sw = r2(1.4 + (s - 16) * 0.04), oscuro = tono === "oscuro", lleno = forma === "lleno";
    var tinta = lleno ? C.white : C.ink, fs = r2(9.6 * u), paso = 2 * Math.PI * 7.6 * u / 8, ly, letra;
    // Sobre la caja oscura la ficha conserva su interior blanco y gana un filete blanco que la despega del fondo.
    if (oscuro && !lleno) formaFicha(g, forma, cx, cy, u, { fill: C.white, stroke: C.white, sw: r2(sw + 2.4) });
    formaFicha(g, forma, cx, cy, u, {
      fill: lleno ? C.ink : C.white, stroke: lleno && oscuro ? C.white : C.ink, sw: sw,
      dash: r2(paso * 0.6) + " " + r2(paso * 0.4)
    });
    // En el nabla la marca va en el baricentro, que queda un poco por encima del centro de la ficha.
    ly = forma === "nabla" ? cy - 1.3 * u : cy;

    switch (tipo) {
      case "suma":
        return trazo(g, "M" + r2(cx - 4.2 * u) + "," + r2(cy) + " H" + r2(cx + 4.2 * u) + " M" + r2(cx) + "," + r2(cy - 4.2 * u) + " V" + r2(cy + 4.2 * u), tinta, r2(sw + 0.1), "butt");
      case "producto":
        return el(g, "circle", { cx: r2(cx), cy: r2(cy), r: r2(1.75 * u), fill: tinta });
      case "concat":
        // Dos barras lado a lado, como en [a ‖ b].
        return trazo(g, "M" + r2(cx - 2.1 * u) + "," + r2(cy - 3.9 * u) + " V" + r2(cy + 3.9 * u) + " M" + r2(cx + 2.1 * u) + "," + r2(cy - 3.9 * u) + " V" + r2(cy + 3.9 * u), tinta, r2(sw + 0.1));
      case "pooling":
        // El símbolo de submuestreo de los diagramas de bloques: quedan menos valores.
        return trazo(g, "M" + r2(cx) + "," + r2(cy - 4.3 * u) + " V" + r2(cy + 3.7 * u) + " M" + r2(cx - 3.1 * u) + "," + r2(cy + 0.7 * u) + " L" + r2(cx) + "," + r2(cy + 3.9 * u) + " L" + r2(cx + 3.1 * u) + "," + r2(cy + 0.7 * u), tinta, sw);
      case "muestreo":
        // x ~ p: «se sortea de».
        return trazo(g, onda(cx, cy, 4.4 * u, 3.1 * u), tinta, r2(sw + 0.1));
      case "stopgrad":
        // Nabla con una cruz: por acá el gradiente no pasa.
        return trazo(g, "M" + r2(cx - 2.7 * u) + "," + r2(ly - 2.9 * u) + " L" + r2(cx + 2.7 * u) + "," + r2(ly + 2.5 * u) +
          " M" + r2(cx + 2.7 * u) + "," + r2(ly - 2.9 * u) + " L" + r2(cx - 2.7 * u) + "," + r2(ly + 2.5 * u), tinta, r2(sw + 0.1));
      case "ema":
        // «Casi igual»: una copia que sigue a los pesos de cerca y con suavidad.
        return trazo(g, onda(cx, ly - 1.9 * u, 3.2 * u, 1.9 * u) + onda(cx, ly + 1.1 * u, 3.2 * u, 1.9 * u), tinta, sw);
    }
    letra = tipo === "activacion" ? (ACTIVACION[variante] || "φ") : (LETRA[tipo] || "?");
    if (forma === "nabla") fs = r2(8.8 * u);
    if (forma === "rombo" || forma === "punteado") fs = r2(9.2 * u);
    return txt(g, r2(cx), r2(ly + fs * (BASEEM[letra] || 0.36)), letra, { size: fs, weight: 700, fill: tinta });
  }

  window.ICONOS.push({
    n: 5, id: "forma-y-letra", nombre: "Forma y letra",
    idea: "Una ficha de 16 px adentro de la caja, a la izquierda: la forma dice la familia (cuadrado = capa con pesos, cuadrado negro = atención, rombo = no linealidad, hexágono = normalización, círculo = operación sin pesos como el círculo de suma de siempre, círculo punteado = azar o selección, triángulo nabla = solo al entrenar) y la letra o el signo dice el miembro (φ una activación cualquiera, R ReLU, S SiLU).",
    glifo: ficha,
    /* Si la base monta el ícono a caballo de la esquina de la caja, la ficha va sola, sin otro marco alrededor,
       y con el filete blanco que la separa del borde que le pasa por detrás. */
    ficha: function (g, tipo, cx, cy, t, variante) { ficha(g, tipo, cx, cy, (t || 20) * 0.8, "oscuro", variante); },
    caja: function (g, b) {
      var r = B.cajaBase(g, b), cx, forma;
      if (!b.tipo) return r;
      forma = FORMA[B.FAMILIA[b.tipo]] || "cuadro";
      cx = b.x + 16;
      acomodar(g, b, r.cx, cx + MEDIO[forma] + 5, b.x + b.w - 6);
      ficha(g, b.tipo, cx, b.y + b.h / 2, 16, r.tono, b.variante);
      return r;
    }
  });

  /* =====================================================================================================
   * 8. Silueta
   *
   *    No hay pictograma: cambia el contorno de la caja. Todo lo que se agrega queda adentro del rectángulo
   *    de la caja (salvo la campana de «muestreo», que asoma 6 px por arriba, lejos del centro), y los cuatro
   *    puntos medios de los lados siguen sobre el borde, así que las flechas llegan igual que hoy.
   *
   *      caja de siempre                    lineal
   *      pila de fichas                     embedding (una fila de la tabla por token)
   *      regla graduada abajo               posición (marca el orden)
   *      ventana en la esquina              convolución (el kernel sobre la grilla)
   *      píldora adentro de la caja         feed forward (lineal, activación, lineal)
   *      doble borde                        atención
   *      píldora                            activación; cortada en seco a la izquierda si tiene quiebre (ReLU)
   *      píldora en porciones               softmax (reparte 1)
   *      esquinas limadas                   normalización
   *      dos piezas pegadas                 concatenación
   *      se angosta hacia la derecha        pooling
   *      borde a rayas                      máscara
   *      campana en el borde de arriba      muestreo
   *      esquinas en escalones              cuantización
   *      puntas a los lados                 pérdida (el rombo de «comparar»)
   *      base gruesa                        stop-gradient
   *      gemela punteada detrás             EMA
   *      círculo                            suma y producto, como hoy
   * ===================================================================================================== */
  function silueta(g, tipo, variante, x, y, w, h, o) {
    var k = o.k || Math.min(1, h / 28), R = 7 * k, sw = o.sw || 1.5, fino = o.fino || 1.3;
    var fill = o.fill, st = o.stroke, claro = o.tono === "oscuro" ? C.white : st;
    // izq/der/arr/aba achican la zona donde se centra el rótulo; libreIzq/libreDer es lo que el rótulo no debe pisar.
    var pad = { izq: 0, der: 0, arr: 0, aba: 0, libreIzq: 5, libreDer: 5 };
    var A = " A" + r2(R) + "," + r2(R) + " 0 0 1 ";
    var d, i, e, c, p, a, dx, dy, t, ix, iy, q, n;
    function forma(tr, extra) {
      var at = { d: tr, fill: fill, stroke: st, "stroke-width": sw, "stroke-linejoin": "round" }, z;
      for (z in extra || {}) at[z] = extra[z];
      return el(g, "path", at);
    }
    function linea(tr) {
      return el(g, "path", { d: tr, fill: "none", stroke: claro, "stroke-width": fino, "stroke-linejoin": "round" });
    }

    switch (tipo) {
      case "embedding":
        // Pila de fichas: una fila de la tabla por token; se saca una.
        d = Math.max(3, 3.4 * k);
        for (i = 2; i >= 0; i--) forma(rr(x + i * d, y + (2 - i) * d, w - 2 * d, h - 2 * d, R - 0.5));
        pad.der = 2 * d; pad.arr = 2 * d;
        break;
      case "posicion":
        // Regla graduada en el borde de abajo: marca el orden. Llega hasta donde empieza el rótulo, no más.
        forma(rr(x, y, w, h, R));
        a = o.rotulo ? (w - o.rotulo) / 2 - 5 : w * 0.44;
        n = Math.max(3, Math.min(7, Math.floor((Math.min(a, w * 0.44) - R - 2 * k) / (5.2 * k)) + 1));
        d = "";
        for (i = 0; i < n; i++) d += "M" + r2(x + R + 2 * k + i * 5.2 * k) + "," + r2(y + h) + " v" + r2(-(i % 2 ? 4.6 : 8) * k) + " ";
        linea(d);
        pad.libreIzq = R + 2 * k + (n - 1) * 5.2 * k + 4;
        break;
      case "conv":
        // Ventana chica en la esquina de una grilla más grande: el kernel.
        forma(rect4(x, y, w, h, [1.2 * k, R, R, R]));
        q = 11.5 * k;
        linea("M" + r2(x + q) + "," + r2(y) + " V" + r2(y + q) + " H" + r2(x));
        pad.libreIzq = q + 4;
        break;
      case "mlp":
        // Caja de pesos con una píldora adentro: lineal, activación, lineal.
        forma(rr(x, y, w, h, R));
        ix = Math.max(5, Math.min(13, w * 0.085)); iy = 3.5 * k;
        linea(rr(x + ix, y + iy, w - 2 * ix, h - 2 * iy, (h - 2 * iy) / 2));
        pad.libreIzq = ix + 5; pad.libreDer = ix + 5;
        break;
      case "atencion":
        // Doble borde.
        forma(rr(x, y, w, h, R));
        e = Math.max(3, 3.25 * k);
        linea(rr(x + e, y + e, w - 2 * e, h - 2 * e, Math.max(1.5, R - e)));
        pad.libreIzq = e + 4; pad.libreDer = e + 4;
        break;
      case "activacion":
        // Píldora. Si la función tiene quiebre (ReLU), el extremo izquierdo va cortado en seco.
        forma(variante === "relu" ? rect4(x, y, w, h, [1.5 * k, h / 2, h / 2, 1.5 * k]) : rr(x, y, w, h, h / 2));
        pad.libreIzq = 7; pad.libreDer = 7;
        break;
      case "softmax":
        // Píldora partida en porciones: reparte 1.
        forma(rr(x, y, w, h, h / 2));
        a = x + h * 0.44; c = a + h * 0.3;
        t = Math.sqrt(Math.max(0, h * h / 4 - Math.pow(h / 2 - (a - x), 2)));
        d = "M" + r2(a) + "," + r2(y + h / 2 - t) + " V" + r2(y + h / 2 + t);
        // En una caja muy angosta queda una sola división, para no comerse el rótulo.
        if (w >= 96 || o.sinRotulo) d += " M" + r2(c) + "," + r2(y) + " V" + r2(y + h); else c = a;
        linea(d);
        pad.libreIzq = c - x + 4; pad.libreDer = 7;
        break;
      case "norma":
        // Esquinas limadas.
        c = 6.5 * k;
        forma("M" + r2(x + c) + "," + r2(y) + " H" + r2(x + w - c) + " L" + r2(x + w) + "," + r2(y + c) + " V" + r2(y + h - c) + " L" + r2(x + w - c) + "," + r2(y + h) +
          " H" + r2(x + c) + " L" + r2(x) + "," + r2(y + h - c) + " V" + r2(y + c) + " Z");
        break;
      case "concat":
        // Dos piezas pegadas lado a lado.
        a = 14 * k; e = 4.5 * k;
        forma(rect4(x, y, a, h, [R, e, e, R]));
        forma(rect4(x + a, y, w - a, h, [e, R, R, e]));
        pad.libreIzq = a + 4;
        break;
      case "pooling":
        // Se angosta: muchos valores entran, sale uno.
        dx = Math.min(20 * k, w * 0.26); dy = (h - Math.max(9 * k, h * 0.34)) / 2;
        forma("M" + r2(x + R) + "," + r2(y) + " H" + r2(x + w - dx) + " L" + r2(x + w) + "," + r2(y + dy) + " V" + r2(y + h - dy) + " L" + r2(x + w - dx) + "," + r2(y + h) +
          " H" + r2(x + R) + A + r2(x) + "," + r2(y + h - R) + " V" + r2(y + R) + A + r2(x + R) + "," + r2(y) + " Z");
        pad.libreDer = dx * 0.6 + 3;
        break;
      case "mascara":
        // Borde a rayas: hay partes que no se ven. El trazo arranca arriba al centro para que las flechas caigan en raya.
        forma(rr(x, y, w, h, R, x + w / 2), rayas(w / 2 + h / 2 - 2 * R + Math.PI * R / 2, 5.5 * k, 3.5 * k));
        break;
      case "muestreo":
        // Campana sobre el borde de arriba: se sortea de una distribución.
        a = Math.min(13 * k, (w - 2 * R) / 2); t = Math.min(6.5 * k, a * 0.55); c = x + Math.max(R + a, Math.min(w * 0.2, 36));
        forma("M" + r2(x + R) + "," + r2(y) + " H" + r2(c - a) +
          " C" + r2(c - a * 0.5) + "," + r2(y) + " " + r2(c - a * 0.42) + "," + r2(y - t) + " " + r2(c) + "," + r2(y - t) +
          " C" + r2(c + a * 0.42) + "," + r2(y - t) + " " + r2(c + a * 0.5) + "," + r2(y) + " " + r2(c + a) + "," + r2(y) +
          " H" + r2(x + w - R) + A + r2(x + w) + "," + r2(y + R) + " V" + r2(y + h - R) + A + r2(x + w - R) + "," + r2(y + h) +
          " H" + r2(x + R) + A + r2(x) + "," + r2(y + h - R) + " V" + r2(y + R) + A + r2(x + R) + "," + r2(y) + " Z");
        break;
      case "cuantizacion":
        // Esquinas en escalones: la curva redondeada a una grilla.
        e = 3.5 * k;
        forma("M" + r2(x + 2 * e) + "," + r2(y) + " H" + r2(x + w - 2 * e) + " v" + r2(e) + " h" + r2(e) + " v" + r2(e) + " h" + r2(e) +
          " V" + r2(y + h - 2 * e) + " h" + r2(-e) + " v" + r2(e) + " h" + r2(-e) + " v" + r2(e) +
          " H" + r2(x + 2 * e) + " v" + r2(-e) + " h" + r2(-e) + " v" + r2(-e) + " h" + r2(-e) +
          " V" + r2(y + 2 * e) + " h" + r2(e) + " v" + r2(-e) + " h" + r2(e) + " Z", { "stroke-linejoin": "miter" });
        pad.libreIzq = 6; pad.libreDer = 6;
        break;
      case "perdida":
        // Puntas a los lados, como el rombo de decisión: compara predicción y objetivo.
        p = Math.min(9 * k, w * 0.16);
        forma("M" + r2(x + p) + "," + r2(y) + " H" + r2(x + w - p) + " L" + r2(x + w) + "," + r2(y + h / 2) + " L" + r2(x + w - p) + "," + r2(y + h) +
          " H" + r2(x + p) + " L" + r2(x) + "," + r2(y + h / 2) + " Z");
        pad.libreIzq = p * 0.6 + 3; pad.libreDer = p * 0.6 + 3;
        break;
      case "stopgrad":
        // Base gruesa: lo que sube pasa, el gradiente que baja se topa con una pared.
        forma(rr(x, y, w, h, R));
        t = 4.5 * k; dx = R - Math.sqrt(Math.max(0, R * R - (R - t) * (R - t)));
        el(g, "path", {
          d: "M" + r2(x + dx) + "," + r2(y + h - t) + " H" + r2(x + w - dx) + A + r2(x + w - R) + "," + r2(y + h) + " H" + r2(x + R) + A + r2(x + dx) + "," + r2(y + h - t) + " Z",
          fill: claro
        });
        pad.aba = t - 1;
        break;
      case "ema":
        // Gemela punteada detrás: una copia que se actualiza despacio. Las rayas caen justo arriba al centro y a la derecha al medio.
        d = 4.5 * k;
        forma(rr(x + d, y, w - d, h - d, R, x + w / 2), rayas(w / 2 + h / 2 - 2 * R + Math.PI * R / 2, 3.6 * k, 2.6 * k));
        forma(rr(x, y + d, w - d, h - d, R));
        pad.der = d; pad.arr = d;
        break;
      default:
        // lineal, suma, producto y cualquier tipo sin silueta propia: la caja de siempre.
        forma(rr(x, y, w, h, R));
    }
    return pad;
  }

  function operadorChico(g, tipo, cx, cy, r, tono) {
    var tinta = tono === "oscuro" ? C.white : C.ink;
    el(g, "circle", { cx: r2(cx), cy: r2(cy), r: r2(r), fill: tono === "oscuro" ? "none" : C.white, stroke: tinta, "stroke-width": 1.4 });
    if (tipo === "suma") {
      el(g, "path", { d: "M" + r2(cx - r * 0.55) + "," + r2(cy) + " H" + r2(cx + r * 0.55) + " M" + r2(cx) + "," + r2(cy - r * 0.55) + " V" + r2(cy + r * 0.55), stroke: tinta, "stroke-width": 1.4, fill: "none" });
    } else {
      el(g, "circle", { cx: r2(cx), cy: r2(cy), r: r2(Math.max(1.3, r * 0.22)), fill: tinta });
    }
  }

  /* Miniatura de la silueta, de ancho w, centrada en (cx, cy). */
  function mini(g, tipo, variante, cx, cy, w) {
    var h = w >= 50 ? 22 : r2(Math.min(20, w * 0.66)), y = cy - h / 2, est = B.ESTILOS[tipo === "atencion" ? "oscura" : "blanca"];
    if (tipo === "suma" || tipo === "producto") return B.operadorBase(g, tipo, cx, cy, Math.min(10, w * 0.3));
    if (tipo === "muestreo") { y += 3; h -= 3; }   // la campana asoma por arriba: se le hace lugar
    silueta(g, tipo, variante, cx - w / 2, y, w, h, { fill: est.fill, stroke: est.stroke, tono: est.tono, k: Math.max(0.62, h / 28), sinRotulo: true });
  }

  window.ICONOS.push({
    n: 8, id: "silueta", nombre: "Silueta",
    idea: "Sin pictograma: el contorno de la caja dice el tipo (píldora = activación, cortada en seco a la izquierda si tiene quiebre como ReLU; esquinas limadas = normalización; doble borde = atención; pila de fichas = embedding) y el rótulo queda adentro como hoy, aunque la silueta no distingue entre activaciones suaves (SiLU, GELU): eso lo sigue diciendo el rótulo.",
    /* Sin caja alrededor, el ícono es la misma silueta en miniatura. */
    glifo: function (g, tipo, cx, cy, s, tono, variante) {
      var w = s, h = r2(s * 0.7), oscuro = tono === "oscuro";
      if (tipo === "suma" || tipo === "producto") return operadorChico(g, tipo, cx, cy, s * 0.45, tono);
      silueta(g, tipo, variante, cx - w / 2, cy - h / 2, w, h, {
        fill: oscuro ? C.dark : C.white, stroke: oscuro ? C.white : C.ink, tono: tono, sw: 1.3, fino: 1.2, k: Math.max(0.56, h / 28), sinRotulo: true
      });
    },
    caja: function (g, b) {
      var est = B.ESTILOS[b.estilo || "blanca"], pad, r, largo = 0;
      if (!b.tipo || b.estilo === "tensor") return B.cajaBase(g, b);
      (b.lineas || []).forEach(function (l) { largo = Math.max(largo, l.length); });
      pad = silueta(g, b.tipo, b.variante, b.x, b.y, b.w, b.h, { fill: est.fill, stroke: est.stroke, tono: est.tono, rotulo: largo * 11.5 * (b.negrita ? 0.6 : 0.56) });
      // Suma y producto casi nunca van en caja; si van, llevan su círculo de siempre adentro, a la izquierda.
      if (b.tipo === "suma" || b.tipo === "producto") { operadorChico(g, b.tipo, b.x + 15, b.y + b.h / 2, 7, est.tono); pad.libreIzq = 26; }
      r = B.cajaBase(g, b, { sinRect: true, padIzq: pad.izq, padDer: pad.der, padArr: pad.arr, padAba: pad.aba });
      acomodar(g, b, r.cx, b.x + pad.izq + pad.libreIzq, b.x + b.w - pad.der - pad.libreDer);
      return r;
    },
    /* Una caja en miniatura: 54 × 22 en el alfabeto; si el lienzo es una celda chica, lo que entre en ella. */
    muestra: function (g, t, cx, cy) { mini(g, t.id, t.variante, cx, cy, Math.min(54, anchoLienzo(g) - 4)); },
    /* Si la base monta el ícono en la esquina de la caja en vez de llamar a caja(), va la misma miniatura como etiqueta. */
    ficha: function (g, tipo, cx, cy, t, variante) { mini(g, tipo, variante, cx, cy, (t || 20) * 1.25); }
  });
})();
