// Genera los tres fixtures de ResNet a partir de la Tabla 1 y la Fig. 3 de He et al. (2015):
//   resnet34.json                 agrupado, con «× N» en los bloques que se repiten
//   resnet34-desenrollada.json    los 16 bloques uno por uno, con BN y ReLU como nodos (grafo pesado)
//   resnet50-desenrollada.json    los 16 bloques bottleneck uno por uno (más de 150 nodos)
//
//   node generar-resnet.js        (escribe en esta misma carpeta)
const fs = require("fs");
const path = require("path");

const ETAPAS = [
  { id: "conv2", nombre: "conv2\\_x", tam: "56×56", c: 64, n34: 3, n50: 3 },
  { id: "conv3", nombre: "conv3\\_x", tam: "28×28", c: 128, n34: 4, n50: 4 },
  { id: "conv4", nombre: "conv4\\_x", tam: "14×14", c: 256, n34: 6, n50: 6 },
  { id: "conv5", nombre: "conv5\\_x", tam: "7×7", c: 512, n34: 3, n50: 3 }
];
const FUENTE34 = "He et al. (2015), Fig. 3 (der.), p. 4, y Tabla 1, p. 5: conv1 7×7, 64, /2; max pool 3×3, /2; conv2_x ×3 (64), conv3_x ×4 (128), conv4_x ×6 (256), conv5_x ×3 (512); average pool, fc de 1000, softmax. Bloque de dos capas con ReLU después de la suma: Fig. 2, p. 2. BN después de cada convolución y antes de la activación: §3.4, p. 4. Atajos punteados (cambian de dimensión): opción A, identidad con ceros, u opción B, proyección 1×1 con stride 2 (§3.3, p. 4). Acá se dibuja la A, la que usa ResNet-34 en la Fig. 3, la Tabla 2 y la Fig. 4: «we use identity mapping for all shortcuts and zero-padding for increasing dimensions (option A). So they have no extra parameter» (p. 5).";
const NOTA_A = "Atajo punteado de la Fig. 3, opción A: identidad con stride 2 y canales nuevos en cero; no agrega parámetros, por eso la red sigue teniendo 34 capas con pesos (p. 5). La opción B (proyección W_s, conv 1×1 con stride 2, ec. 2) es la que usan ResNet-50/101/152; la Tabla 3 compara A, B y C.";
/* Atajo que cambia de dimensión. ResNet-34 usa la opción A (sin parámetros); ResNet-50, la B (proyección 1×1). */
const atajoA = (id, canales, grupo) => ({ id, tipo: "operacion", label: "identidad, /2", sub: `+ ceros hasta ${canales} canales`, grupo, fase: "dim", nuevo: "magenta", nota: NOTA_A });
const FASES = [
  { id: "tallo", titulo: "Entrada y tallo" },
  { id: "etapas", titulo: "Cuatro etapas de bloques residuales" },
  { id: "dim", titulo: "Atajos que cambian de dimensión" },
  { id: "cabeza", titulo: "Clasificador" }
];

function cabeza(g, prev, canales) {
  g.nodos.push({ id: "avg", tipo: "pool", label: "avg pool", sub: "global", fase: "cabeza" });
  g.nodos.push({ id: "fc", tipo: "lineal", label: "fc 1000", forma: canales + " → 1000", fase: "cabeza" });
  g.nodos.push({ id: "sm", tipo: "activacion", label: "softmax", fase: "cabeza" });
  g.nodos.push({ id: "out", tipo: "salida", label: "1000 clases", fase: "cabeza" });
  g.aristas.push({ de: prev, a: "avg", forma: "7×7×" + canales }, { de: "avg", a: "fc", forma: "1×1×" + canales }, { de: "fc", a: "sm" }, { de: "sm", a: "out" });
}

/* ---------- ResNet-34 agrupada: los bloques iguales se dibujan una vez, con «× N» ---------- */
function resnet34() {
  const g = { id: "resnet34", titulo: "ResNet-34", fuente: FUENTE34, direccion: "abajo-arriba", fases: FASES, grupos: [], nodos: [], aristas: [] };
  g.nodos.push({ id: "img", tipo: "entrada", label: "imagen", forma: "224×224×3", fase: "tallo" });
  g.nodos.push({ id: "conv1", tipo: "conv", label: "7×7 conv, 64, /2", sub: "BN, ReLU", fase: "tallo" });
  g.nodos.push({ id: "pool", tipo: "pool", label: "3×3 max pool, /2", fase: "tallo" });
  g.aristas.push({ de: "img", a: "conv1" }, { de: "conv1", a: "pool", forma: "112×112×64" });
  let prev = "pool", formaPrev = "56×56×64";
  ETAPAS.forEach((e, i) => {
    g.grupos.push({ id: e.id, titulo: `${e.nombre} · ${e.tam}`, fase: "etapas" });
    const bloque = (suf, titulo, repite, reduce) => {
      const b = `${e.id}${suf}`;
      g.grupos.push(Object.assign({ id: b, titulo, padre: e.id, fase: "etapas" }, repite ? { repite } : {}));
      g.nodos.push({ id: b + "_c1", tipo: "conv", label: `3×3 conv, ${e.c}${reduce ? ", /2" : ""}`, sub: "BN, ReLU", grupo: b });
      g.nodos.push({ id: b + "_c2", tipo: "conv", label: `3×3 conv, ${e.c}`, sub: "BN", grupo: b });
      g.nodos.push({ id: b + "_s", tipo: "elemento", label: "+", grupo: b, nuevo: "azul" });
      g.nodos.push({ id: b + "_r", tipo: "activacion", label: "ReLU", grupo: b });
      g.aristas.push(Object.assign({ de: prev, a: b + "_c1" }, formaPrev ? { forma: formaPrev } : {}), { de: b + "_c1", a: b + "_c2" }, { de: b + "_c2", a: b + "_s" });
      if (reduce) {
        g.nodos.push(atajoA(b + "_p", e.c, b));
        g.aristas.push({ de: prev, a: b + "_p", estilo: "residual", nuevo: "magenta", fase: "dim" }, { de: b + "_p", a: b + "_s", estilo: "residual", nuevo: "magenta", fase: "dim" });
      } else g.aristas.push({ de: prev, a: b + "_s", estilo: "residual", nuevo: "azul" });
      g.aristas.push({ de: b + "_s", a: b + "_r" });
      prev = b + "_r"; formaPrev = "";
    };
    if (i === 0) bloque("b", "Bloque residual", "× " + e.n34, false);
    else { bloque("a", "Primer bloque: reduce", "", true); bloque("b", "Bloque residual", "× " + (e.n34 - 1), false); }
    formaPrev = i + 1 < ETAPAS.length ? `${e.tam}×${e.c}` : "";
  });
  cabeza(g, prev, 512);
  return g;
}

/* ---------- desenrolladas: cada bloque por separado, BN y ReLU como nodos ---------- */
function desenrollada(profundidad) {
  const bott = profundidad === 50;
  const g = {
    id: `resnet${profundidad}-desenrollada`, titulo: `ResNet-${profundidad}, desenrollada`,
    fuente: bott
      ? "He et al. (2015), Tabla 1, p. 5 (columna de 50 capas) y Fig. 5 (der.), p. 6: bloques bottleneck 1×1, 3×3, 1×1; ResNet-50 usa la opción B, proyecciones solo donde crece la dimensión (§4.1, p. 6–7, y Tabla 3). El paper dice que conv3_1, conv4_1 y conv5_1 reducen con stride 2 (Tabla 1), pero no en cuál de las tres convoluciones: por eso el «/2» va en el título del bloque y en el atajo (§3.3). BN y ReLU como nodos: §3.4, p. 4."
      : FUENTE34 + " Acá los 16 bloques van uno por uno y BN y ReLU son nodos aparte.",
    direccion: "abajo-arriba", fases: FASES, grupos: [], nodos: [], aristas: []
  };
  const N = (o) => g.nodos.push(o), A = (o) => g.aristas.push(o);
  N({ id: "img", tipo: "entrada", label: "imagen", forma: "224×224×3", fase: "tallo" });
  N({ id: "conv1", tipo: "conv", label: "7×7 conv, 64, /2", fase: "tallo" });
  N({ id: "bn1", tipo: "norm", label: "BN", fase: "tallo" });
  N({ id: "relu1", tipo: "activacion", label: "ReLU", fase: "tallo" });
  N({ id: "pool", tipo: "pool", label: "3×3 max pool, /2", fase: "tallo" });
  A({ de: "img", a: "conv1" }); A({ de: "conv1", a: "bn1" }); A({ de: "bn1", a: "relu1" }); A({ de: "relu1", a: "pool", forma: "112×112×64" });
  let prev = "pool", formaPrev = "56×56×64", canalesPrev = 64;
  ETAPAS.forEach((e, i) => {
    g.grupos.push({ id: e.id, titulo: `${e.nombre} · ${e.tam}`, fase: "etapas" });
    const n = bott ? e.n50 : e.n34, sale = bott ? e.c * 4 : e.c;
    for (let k = 1; k <= n; k++) {
      const b = `${e.id}_${k}`, reduce = k === 1 && i > 0, proyecta = k === 1 && canalesPrev !== sale;
      g.grupos.push({ id: b, titulo: `${e.nombre.replace("x", String(k))}${reduce && bott ? " · /2" : ""}`, padre: e.id, fase: "etapas" });
      const capas = bott ? [["1×1", e.c], ["3×3", e.c], ["1×1", sale]] : [["3×3", e.c], ["3×3", e.c]];
      let p = prev;
      capas.forEach(([k2, c], j) => {
        const ult = j === capas.length - 1, id = `${b}_c${j + 1}`;
        N({ id, tipo: "conv", label: `${k2} conv, ${c}${reduce && !bott && j === 0 ? ", /2" : ""}`, grupo: b });
        N({ id: `${b}_n${j + 1}`, tipo: "norm", label: "BN", grupo: b });
        A(Object.assign({ de: p, a: id }, j === 0 && formaPrev ? { forma: formaPrev } : {})); A({ de: id, a: `${b}_n${j + 1}` });
        p = `${b}_n${j + 1}`;
        if (!ult) { N({ id: `${b}_r${j + 1}`, tipo: "activacion", label: "ReLU", grupo: b }); A({ de: p, a: `${b}_r${j + 1}` }); p = `${b}_r${j + 1}`; }
      });
      N({ id: `${b}_s`, tipo: "elemento", label: "+", grupo: b, nuevo: "azul" });
      A({ de: p, a: `${b}_s` });
      if (proyecta) {
        if (bott) N({ id: `${b}_p`, tipo: "conv", label: `1×1 conv, ${sale}${reduce ? ", /2" : ""}`, sub: "proyección W_s", grupo: b, fase: "dim", nuevo: "magenta",
          nota: "Opción B: proyección solo donde crece la dimensión (Tabla 3; «We use option B», p. 7). En conv2_1 crece de 64 a 256 sin cambiar el tamaño; el paper no enumera las proyecciones, se deduce de la Tabla 1." });
        else N(atajoA(`${b}_p`, sale, b));
        A({ de: prev, a: `${b}_p`, estilo: "residual", nuevo: "magenta", fase: "dim" }); A({ de: `${b}_p`, a: `${b}_s`, estilo: "residual", nuevo: "magenta", fase: "dim" });
      } else A({ de: prev, a: `${b}_s`, estilo: "residual", nuevo: "azul" });
      N({ id: `${b}_r`, tipo: "activacion", label: "ReLU", grupo: b });
      A({ de: `${b}_s`, a: `${b}_r` });
      prev = `${b}_r`; formaPrev = ""; canalesPrev = sale;
    }
    formaPrev = i + 1 < ETAPAS.length ? `${e.tam}×${sale}` : "";
  });
  cabeza(g, prev, bott ? 2048 : 512);
  return g;
}

for (const g of [resnet34(), desenrollada(34), desenrollada(50)]) {
  fs.writeFileSync(path.join(__dirname, g.id + ".json"), JSON.stringify(g, null, 1) + "\n");
  console.log(`${g.id}: ${g.nodos.length} nodos, ${g.aristas.length} aristas, ${g.grupos.length} grupos`);
}
