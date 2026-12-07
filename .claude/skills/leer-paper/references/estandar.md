# Estándar del blueprint de paper

Cada paper se describe con el mismo archivo `blueprints/<citekey>.json`. La plantilla `assets/blueprint-template.html` lo convierte en la página, siempre con las mismas secciones y la misma gramática visual. Comparar papers es comparar los mismos campos.

## La idea

El blueprint sirve para **entender el paper**, y nada más: no habla de la tesis, de para qué sirve el paper ni de otros papers, salvo en la lista Papers, que dice qué trabajos usa el propio paper. Casi todo paper de ML es una de estas dos cosas:

1. **Un modelo** (casi siempre un LLM decoder): un *modelo base* que no cambia, más un *delta*, es decir lo que el paper agrega o reemplaza, más una o más *pérdidas*.
2. **Un sistema sin modelo propio** (benchmark, defensa por diseño, protocolo): una *tubería* de etapas.

El blueprint obliga a decir qué es el modelo base, qué es lo nuevo y cómo se mide, con cada número citado.

## Dos niveles y cinco fases

**Nivel 0, el blueprint.** Una lámina que se recorre por fases, siempre en el mismo orden, con un panel de explicación debajo. Cada fase revela una capa del diagrama y su texto:

| fase | clave en `fases` | qué se ve | pregunta que responde |
|---|---|---|---|
| 1 | `base` | el modelo base | ¿sobre qué está construido? |
| 2 | `entradas` | las filas de entrada | ¿qué datos y qué vistas entran? |
| 3 | `nuevo` | piezas, reemplazos y notas | ¿qué agrega o cambia el paper? |
| 4 | `perdida` | pérdidas y ecuación | ¿qué optimiza? |
| 5 | `resultado` | el número principal | ¿cuánto mejora y contra qué? |

En una tubería, las fases son un carril por vez (texto en `carriles[i].explicacion`), después `flujos` (las conexiones entre carriles) y `resultado`. Cada texto de fase tiene dos o tres oraciones, para alguien que ve el paper por primera vez. Una fase sin contenido se salta sola.

**Nivel 1, los zooms.** Los detalles van en `zooms`, un componente por zoom, y nunca en la lámina principal: el embedding (si es MiniLM, por ejemplo), la FFN, una máscara, la tabla de hiperparámetros. Cada zoom responde una sola pregunta (`pregunta`) y se abre desde un «+» sobre el componente. `de` dice sobre qué caja va: la etiqueta de la caja (o el `id` de la pieza o de la etapa), una lista de etiquetas si el componente está en varias cajas (`["RMSNorm 1", "RMSNorm 2", "Final RMSNorm"]`), o `"+"` para los círculos de la suma residual.

| `tipo` de zoom | para qué |
|---|---|
| `tabla` | hiperparámetros: `filas` = [parámetro, valor, fuente] |
| `mascara` | máscaras de atención: `bloques` = [nombre, cantidad, color], `mismo_bloque`, `causal` |
| `modelo` | un submodelo con la misma gramática que la lámina |
| `tuberia` | un componente por dentro, con carriles |

**Biblioteca de componentes.** Un zoom que sirve para varios papers (SwiGLU, bloque ViT, encoder EMA, MiniLM) se escribe una sola vez en `blueprints/componentes/<nombre>.json` y cada blueprint lo trae con `{"ref": "componentes/<nombre>.json", "de": "Feed forward"}`. Antes de escribir un zoom, fijate si ya está en la biblioteca.

## Tipo de contribución (`tipo`, uno solo)

| tipo | qué cambia | diagrama | ejemplos |
|---|---|---|---|
| `arquitectura` | el bloque o la red | modelo, con piezas reemplazadas | Transformer, MoE, atención diferencial |
| `objetivo` | la pérdida o el entrenamiento | modelo + ramas de pérdida | LLM-JEPA, LeJEPA, DPO |
| `deteccion` | un clasificador sobre el modelo | modelo + rama de detector | probes, TaskTracker, Attention Tracker |
| `defensa` | lo que rodea al modelo | tubería, o modelo si toca la entrada | Spotlighting, CaMeL, StruQ |
| `datos` | un dataset o benchmark | tubería | AgentDojo, InjecAgent, BIPIA |
| `analisis` | nada: mide o demuestra | modelo o tubería, según lo que mida | PRH, Sinha 2026 |

## Gramática visual (fija para todos los papers)

| elemento | significado |
|---|---|
| caja gris redondeada | el modelo base completo, tal como está en la galería de Raschka |
| bloque rosa con «N ×» | el bloque que se repite N veces |
| caja blanca con borde negro | componente del modelo base sin cambios |
| caja gris oscura | el operador central del bloque (atención) |
| **azul** | lo nuevo del paper (primera pieza o primera vista); en tuberías, lo confiable que propone el paper |
| **magenta** | segunda pieza o segunda vista, y las cifras destacadas; en tuberías, el dato no confiable o el atacante |
| gris oscuro chico | tokens especiales que agrega el paper (`[PRED]`, delimitadores) |
| línea punteada | anotación: cifras del modelo base a la izquierda, notas del paper a la derecha |
| abajo | entradas (una fila por pasada o vista) |
| arriba | salidas y pérdidas; la ecuación principal va en la caja punteada de arriba a la derecha |

Columnas: izquierda, cifras del modelo base (galería); centro, el modelo; derecha, el delta, las pérdidas y las notas del paper.

## Puntos de enganche (`desde`)

`entrada` (bajo el embedding) · `bloque` (costado del bloque repetido) · `atencion` (el operador de atención) · `final` (estado oculto de la última capa, antes de la capa de salida) · `salida` (logits).

## Campos

Pestañas de la página, siempre en este orden: **Organización · Abstract · Papers · Metodología · Datasets · Benchmarks · Resultados · Límites · Repaso**.

**Metodología** tiene siempre las mismas sub-pestañas, y cada una contesta una pregunta (la que no tiene contenido no aparece):

| sub-pestaña | pregunta | campo |
|---|---|---|
| Recorrido | ¿qué hace, en grande? | la lámina + `fases` + `que_cambia` + `costo` |
| Ecuación | ¿qué optimiza? | `ecuacion.tex` + `ecuacion.terminos` = [símbolo LaTeX, qué es, dónde, forma (opcional), pieza (opcional)] |
| Componentes | ¿qué hay dentro de cada caja? | `zooms` (un zoom por caja; sub-pestañas internas) |
| Algoritmo | ¿qué pasa en un paso de entrenamiento y al usarlo? | `algoritmo.entrenamiento` / `algoritmo.inferencia` = [[paso, dónde]] |
| Hiperparámetros | ¿con qué configuración salen los números? | `hiperparametros` = { filas: [parámetro, valor, fuente] } |
| Implementación | ¿dónde está cada pieza en el código y cómo se corre? | `implementacion` = { codigo, framework, computo, mapa: [pieza, archivo · función, dónde], correr: [[paso, fuente]] } |

**Resultados**: Principal (`evaluacion`: baseline y número principal), una sub-pestaña por experimento (`resultados.experimentos`) y Ablaciones (`resultados.ablaciones`). Cada tabla declara sus `columnas` y trae un valor por celda (ver «Campos opcionales», más abajo).

**Repaso** tiene dos bloques: *Conceptos básicos* (las piezas de la arquitectura que el paper da por sabidas) y *Este paper*. Los básicos salen del campo `cornell` de cada componente de la biblioteca, más `cornell_basico` del blueprint; así un paper sobre Llama trae solas las preguntas de embedding, RMSNorm, atención, residual y salida. Si el blueprint trae `quiz` (preguntas de opción múltiple, ver «Campos opcionales»), el bloque que tiene preguntas de `quiz` las muestra en lugar de esas tarjetas abiertas; el bloque sin preguntas de `quiz` sigue con sus tarjetas.

Papers, Datasets y Benchmarks son **listas**, no prosa: todo paper usa trabajos ajenos, datos y métricas, y una métrica puede aparecer en un experimento y no en otro. En vez de reconstruir ese contexto, cada fila dice qué es, qué rol cumple y dónde aparece (sección, tabla o figura, página).

Obligatorios en todo blueprint: `id`, `titulo`, `cita`, `tipo`, `una_linea`, `organizacion`, `abstract`, `papers`, `datasets`, `benchmarks`, `fases`, `que_cambia`, `evaluacion`, `limitaciones`, `cornell`, `fuentes`, y además `modelo` o `tuberia`. Los `zooms` son opcionales, pero todo detalle que no entra en la lámina va ahí; la tabla de hiperparámetros es casi siempre el primero.

```jsonc
{
  "id": "huang2025llmjepa",                 // citekey del repo: primer autor + año + palabra
  "titulo": "LLM-JEPA",
  "subtitulo": "sobre Llama 3.2 (1B)",
  "cita": { "autores": "Huang, LeCun y Balestriero", "anio": 2025, "venue": "arXiv", "arxiv": "2509.14252",
            "codigo": "https://github.com/...", "pesos": "no publicados", "licencia": "MIT" },
  "tipo": "objetivo",
  "una_linea": "Una frase: qué hace y por qué importa.",

  "organizacion": {                         // pestaña Organización
    "secciones": [ { "n": "§3.1", "titulo": "El objetivo LLM-JEPA", "paginas": "3–4",
                     "que": "Qué responde esa sección, en una frase.", "leer": "entera" } ],   // entera | rápido | saltar
    "lectura": "Orden de lectura sugerido.",
    "prerrequisitos": [ ["JEPA", "Qué es, en una o dos oraciones, en el nivel que hace falta para este paper."] ],
    "estado": "cifras verificadas contra arXiv … v2 el …"
  },
  "abstract": { "problema": "…", "propuesta": "…", "resultado": "…",
                "afirmaciones": [ ["Lo que el paper afirma, en limpio.", "§1, p. 2"] ] },
  // Tres listas planas, una fila por elemento, siempre con «donde» (sección, tabla o figura, página).
  "papers": [ { "cita": "I-JEPA (Assran et al., 2023)", "que": "qué es ese trabajo, una línea",
                "rol": "base del método",           // base del método | comparación | origen de datos | modelo usado | contexto
                "donde": "§1, p. 1", "url": "…" } ],
  "datasets": [ { "nombre": "NL-RX-SYNTH", "que": "qué contiene", "rol": "ajuste fino y evaluación",
                  "tamano": "tal cual el paper, o «no reportado»", "donde": "§4.1, p. 6; Tabla 12, p. 19", "url": "" } ],
  "benchmarks": [ { "nombre": "NL-RX-SYNTH", "metrica": "exact match de la regex generada (definición del paper)",
                    "que": "qué se mide", "donde": "§4.1, p. 6; Tablas 12–13" } ],

  "modelo": {                               // solo si el paper tiene un modelo
    "nombre": "Llama 3.2 (1B)",
    "galeria": "Llama 3.2 1B",              // nombre exacto en models.yml, o null
    "n": 16,                                // veces que se repite el bloque
    "subcapas": [                           // de ABAJO hacia ARRIBA, cada una con su residual
      { "norm": "RMSNorm 1", "op": ["Masked grouped-query", "attention"], "clase": "atencion" },
      { "norm": "RMSNorm 2", "op": "Feed forward", "clase": "ffn" }
    ],
    "abajo": ["Token embedding layer"],
    "arriba": ["Final RMSNorm", "Linear output layer"],   // de abajo hacia arriba
    "cifras": [                             // de la galería; "donde": salida | atencion | ffn | embedding
      { "donde": "salida", "texto": "Vocabulary size of", "valor": "128k" }
    ]
  },
  "reemplazos": [ { "op": "Feed forward", "por": "MoE (8 expertos)", "nota": "p. 4" } ],
  "piezas": [                               // lo que el paper agrega, máximo 4
    { "id": "pred", "label": "Pred(Enc(Text))", "color": "azul", "desde": "final" }
  ],
  "perdidas": [
    { "desde": "salida", "label": "Σ L_LLM", "sub": "pérdida del próximo token" },
    { "entre": ["pred", "enc"], "op": "cos", "label": "λ · (1 − cos)", "sub": "pérdida JEPA" }
  ],
  "ecuacion": { "tex": "\\mathcal{L} = \\sum_{\\ell=2}^{L} \\mathcal{L}_{\\text{LLM}} + \\lambda\\, d\\big(\\textcolor{azul}{\\mathrm{Pred}(\\mathrm{Enc}(\\text{Text}))},\\ \\textcolor{magenta}{\\mathrm{Enc}(\\text{Code})}\\big)",
                "ref": "ecuación (2), p. 3" },     // LaTeX; \\textcolor{azul|magenta}{…} pinta con los colores del estándar
  "entradas": [ { "nombre": "Pasada JEPA", "sub": "máscara por bloques",
                  "partes": [ { "t": "texto", "color": "azul" }, { "t": "[PRED]", "color": "oscuro" } ] } ],
  "notas": [ { "titulo": "Encoder = el mismo LLM", "texto": "estado oculto de la última capa en el último token", "apunta": "final" } ],

  "tuberia": {                              // solo si no hay modelo: carriles de izquierda a derecha
    "carriles": [ { "nombre": "Flujo de control (confiable)",
                    "etapas": [ { "id": "pllm", "label": "P-LLM", "color": "azul", "nota": "escribe el plan" } ] } ],
    "conexiones": [ { "de": "tool", "a": "qllm", "label": "datos no confiables" } ]   // flechas entre carriles
  },

  "fases": {                                // texto del panel para cada fase (2-3 oraciones)
    "base": "Llama 3.2 (1B) tal cual: 16 bloques de atención agrupada y FFN SwiGLU. LLM-JEPA no le agrega capas.",
    "entradas": "…", "nuevo": "…", "perdida": "…", "resultado": "…"
    // en tuberías: "flujos": "…", "resultado": "…" (y cada carril lleva su "explicacion")
  },
  "zooms": [
    { "id": "hiper", "titulo": "Hiperparámetros", "tipo": "tabla", "pregunta": "¿Con qué configuración salen los números?",
      "filas": [ ["λ", "1", "Tabla 12, p. 19"] ], "fuente": "…" },
    { "ref": "componentes/swiglu-ffn.json", "de": "Feed forward" }
  ],

  "que_cambia": [ "Viñetas cortas: qué agrega, qué reemplaza, qué cuesta." ],
  "evaluacion": { "baseline": "contra qué se compara el resultado principal",
                  "resultado": { "texto": "Llama-3.2-1B-Instruct, NL-RX-SYNTH", "antes": "57.29", "despues": "71.46",
                                 "unidad": "%", "ref": "Tabla 12, p. 17" } },
  "costo": "Una pasada extra al entrenar; nada al inferir.",
  "resultados": { "experimentos": [ { "id": "modelos", "titulo": "Por modelo", "pregunta": "…",
                                      "columnas": ["Modelo", "Solo L_LLM", "LLM-JEPA", "Fuente"],
                                      "filas": [ ["Llama-3.2-1B-Instruct", "57.29 ± 5.32", "71.46 ± 1.34", "Tabla 12, p. 19"] ] } ] },   // opcional: sub-pestañas de Resultados (ver «Campos opcionales»)
  "limitaciones": { "autores": ["..."], "mias": ["Observaciones de lectura: lo que no queda claro o el paper no prueba."] },
  "cornell": [ ["Pregunta", "Respuesta corta", "p. 3"] ],   // pestaña Repaso
  "fuentes": [ { "texto": "Huang et al. (2025), arXiv 2509.14252", "url": "https://arxiv.org/abs/2509.14252" } ]
}
```

En textos que van al diagrama, `_x` se dibuja como subíndice y `^x` como superíndice (`L_LLM`, `W^O`). Las ecuaciones van siempre en LaTeX (`ecuacion.tex`), con la notación del paper; la plantilla las dibuja con MathJax, en la lámina y en la ficha.

## Cómo encaja cada familia

- **LLM decoder** (LLM-JEPA, probes, LoRA): `modelo` con las subcapas de la galería; lo del paper en `piezas`, `reemplazos` y `perdidas`.
- **Encoder visual** (I-JEPA, V-JEPA): `modelo` = el ViT de contexto (LayerNorm, self-attention sin máscara, MLP); el encoder objetivo (EMA) y el predictor van como `piezas`, y la pérdida `entre` ellos.
- **Sistema o defensa** (CaMeL, Spotlighting, AgentDojo): `tuberia` con carriles; nada de `modelo`.

## Campos opcionales

Todo lo de esta sección es opcional: si el campo falta, esa parte de la página no se dibuja y nada falla. Sirven para que la arquitectura y los resultados se entiendan sin el PDF al lado. El detalle de cada mejora, con su criterio de aceptación, está en `references/mejoras-40.md`.

```jsonc
{
  "modelo": { "formas": { "entrada": "[T]", "embedding": "[T, 2048]", "bloque": "[T, 2048]", "final": "[T, 2048]", "salida": "[T, 128k]" } },
  "zooms": [ { "ref": "componentes/rmsnorm.json", "de": ["RMSNorm 1", "RMSNorm 2", "Final RMSNorm"],
               // «info» vale en un zoom, en un componente de la biblioteca, en una pieza o en una etapa
               "info": { "entra": "…", "sale": "…", "dims": "…", "parametros": "262 M", "parametros_nota": "cuenta: 128,256 × 2,048" } } ],
  "ecuacion": { "tex": "…", "ref": "…",
    "terminos": [ ["\\lambda", "qué es", "dónde", "forma (opcional)", "id de pieza o etiqueta de caja (opcional)"] ],
    "intuicion": ["tres oraciones: por qué esta pérdida o esta arquitectura funciona"],
    "ejemplo": { "tipo": "coseno", "titulo": "…", "a": [1, 0.5, 0], "b": [0.8, 0.6, 0.1],       // tipo: coseno | softmax | mse | atencion
                 "etiquetas": ["Pred(Enc(Text))", "Enc(Code)"], "lambda": 1, "nota": "…",
                 // softmax: "a" son los logits y "temperatura" la T inicial (1 si falta)
                 // atencion: "a" = Q y "b" = K, 3 filas × d (d ≤ 4; anidadas o planas; sin "b", K = Q); "causal": true tapa el futuro
                 "temperatura": 1, "causal": false } },
  "algoritmo": { "pseudocodigo": "10 a 15 líneas estilo PyTorch",
                 "pasadas": { "base": ["forward", "backward"], "metodo": ["forward", "forward (Text ‖ Code)", "backward"], "nota": "…" } },
  "resultados": {
    "experimentos": [ { "id": "modelos", "titulo": "Por modelo", "pregunta": "…",
        "conclusion": "Una oración: qué demuestra el experimento.",
        "lectura": "Qué mide la métrica, qué es el ±, cuántas corridas y si la cifra es la mejor de una búsqueda.",   // o una lista de viñetas
        "metrica": "Exactitud",                                              // nombre del eje de los gráficos (si falta, sale del benchmark)
        "benchmark": "nombre exacto de una fila de benchmarks",             // o una lista de nombres
        "columnas": ["Modelo", "Solo L_LLM", "LLM-JEPA", "p", "Fuente"],     // un encabezado por celda; la primera nombra la entidad
        "grupos_columnas": [["", 1], ["Sin ataque", 2], ["Bajo ataque", 2]], // encabezados agrupados: [título, cantidad de columnas]
        "comparar": [[1, 2]], "unidad": "%",                                 // pares (baseline, método) → columnas Δ y gráfico
        "filas": [ ["Llama-3.2-1B-Instruct", "57.29 ± 5.32", "71.46 ± 1.34", "1.0e−3", "Tabla 12, p. 19"] ] } ],
    "ablaciones": [ { "id": "diseno", "titulo": "Decisiones de diseño", "pregunta": "…", "conclusion": "…",
        "metrica": "Exactitud", "unidad": "%", "contexto": "dataset · modelo", "pie": "n corridas · configuración",
        "factores": [ { "nombre": "Distancia", "defecto": "coseno" } ],     // una columna de la matriz por factor
        "referencias": { "metodo": "etiqueta de fila", "baseline": "etiqueta de fila" }, "baseline_nota": "qué es el baseline",
        "filas": [ ["variante", "70.64 ± 2.05", "fuente", "factor (opcional)", "valor nuevo (opcional)"] ] } ] },
  "niveles": { "intuitivo": "…", "tecnico": "…", "matematico": "…" },       // la idea central en tres niveles (texto o lista de párrafos); $…$ y $$…$$ se dibujan como LaTeX
  "para_discutir": ["pregunta abierta de arquitectura"],                    // 5 a 8
  "confusiones": [ ["lo que uno suele creer", "lo que dice el paper", "dónde"] ],
  "dibujar": ["lo que hay que poder dibujar de memoria"],
  // Repaso de opción múltiple: reemplaza a las tarjetas abiertas del bloque que tenga preguntas acá
  "quiz": [ { "bloque": "basico" | "paper",
              "pregunta": "…", "opciones": ["…", "…", "…", "…"],   // de 3 a 5, en el orden en que se muestran (no se mezclan)
              "correcta": 2,                                        // índice desde 0 en «opciones»
              "explicacion": "por qué la correcta es correcta y la tentadora no (1 a 3 oraciones)",
              "fuente": "§3.2, p. 4",
              "zoom": "rmsnorm" } ]                                  // opcional: id de un zoom → «Ver el componente»
}
```

Qué agrega cada uno, por pestaña:

**Metodología**

- *Recorrido.* Clic o Enter en una caja abre su ficha en el panel de fases: sale del zoom de esa caja (`pregunta`, `texto`) y de `info`; `parametros` va con su origen, marcado «cuenta» si `parametros_nota` empieza con «cuenta:». Encima de la lámina: «Modelo base / Con el paper», «Mostrar dimensiones» (`modelo.formas`), «Seguir un token» y «Ampliar». En el panel, «Nuevo en esta fase»; debajo, la leyenda de la gramática visual y la tabla «Base contra paper» (las tres se calculan solas).
- *Ecuación.* Un chip por término, la columna «Forma» (cuarto elemento del término) y el resaltado entre el término y su pieza de la lámina (quinto elemento), más las tarjetas Intuición (`intuicion`) y Ejemplo numérico (`ejemplo`, con controles para mover los valores).
- *Algoritmo.* Pseudocódigo con botón de copiar (`pseudocodigo`) y Costo por paso (`pasadas`: una fila sin el método y otra con él).
- *Organización.* Idea central (`niveles`) arriba de todo; al final, Notación (glosario armado desde `ecuacion.terminos`) y Progreso de lectura.

**Resultados**

- Ninguna celda lleva más de un valor: `columnas` da un encabezado por celda, «media ± desvío» cuenta como un valor, lo que falta es «—» y `unidad` va al pie. Sin `columnas`, la tabla queda en el formato [parámetro, valor, fuente], que es solo para hiperparámetros y fichas.
- Con `comparar`, cada experimento suma las columnas Δ (marcadas «cuenta») y un gráfico antes → después con barras de error; si hay una columna «p», la marca de significancia.
- `conclusion` va arriba del gráfico y `lectura` en un recuadro; `benchmark` enlaza a su fila de la pestaña Benchmarks. El resultado principal (`evaluacion.resultado`) va en una tarjeta arriba de las sub-pestañas, que reemplaza a la sub-pestaña «Principal».
- Toda ablación usa el mismo gráfico (diseño de referencia: `references/grafico-ablacion.html`): matriz de `factores`, intervalo con las bandas del método y del baseline, Δ, ganancia conservada y veredicto.
- Papers, Datasets y Benchmarks tienen buscador y chips de rol.

**Repaso**

- Cada pregunta se marca «Lo sé» o «Repasar» y la tarjeta Avance lleva la cuenta. Las preguntas básicas que vienen de un componente enlazan a su zoom.
- Con `quiz`, elegir una opción es responder: se corrige en el momento (ícono y texto), se marca la correcta y aparecen la explicación, la fuente, «Ver el componente» (si trae `zoom`) y «Reintentar». Un acierto cuenta como «Lo sé» y un error como «Repasar»; la respuesta se guarda en el navegador. Los textos admiten `_sub`, `^sup` y TeX en línea entre `\(` y `\)`. Para escribirlas: más técnicas que las tarjetas abiertas, una sola opción defendible, distractores plausibles (el error típico de la primera lectura) y la posición de la correcta variada entre preguntas; toda cifra, tal cual y con su página.
- `para_discutir` (con «Copiar pregunta»), `confusiones` y `dibujar` (casillas) van al final. «Copiar ficha», junto al título, arma un resumen en texto plano.

**Navegación**

- El hash guarda la vista con «--» entre niveles (`#metodologia--componentes--rmsnorm`); «Copiar enlace» copia la dirección con ese hash. Las pestañas visitadas llevan un tilde (un aro si les faltan sub-pestañas).
- Todo se maneja con el teclado: flechas en las barras de pestañas y en las fases, 1 a 9 para ir a una fase, T para seguir un token, Esc para cerrar (la ayuda «Atajos» los lista), y «Ir a la lámina» como primer foco de la página. Cada caja de cada diagrama tiene título y recibe el foco.

Lo marcado, el progreso y las preferencias se guardan en el navegador, por blueprint; sin almacenamiento, valen por la visita.

## Validación

`build_blueprint.py` genera siempre la página y escribe una línea `AVISO:` por cada problema. Hay que dejarlo sin avisos. Además de los campos obligatorios y la forma de los datos, avisa:

- un zoom cuyo `de` no coincide con ninguna caja de la lámina (su «+» no se dibujaría);
- un experimento o una ablación sin `conclusion`;
- un `benchmark` de experimento que no es el `nombre` de ninguna fila de `benchmarks` (no enlazaría);
- `referencias` de una ablación que no son etiquetas de filas de su tabla (no habría gráfico);
- un término de `ecuacion.terminos` sin dónde, o una fila de `papers`, `datasets` o `benchmarks` sin `donde`;
- un título de zoom, experimento o ablación con paréntesis o en forma de pregunta;
- un campo de primer nivel que el estándar no conoce (casi siempre un error de tipeo; los que empiezan con «_» se dejan pasar);
- una pregunta de `quiz` sin alguno de sus campos, con menos de 3 o más de 5 opciones (o dos iguales), con `correcta` fuera de rango, con un `bloque` que no es `basico` ni `paper`, con un `zoom` que no es el id de ningún zoom o con un `\(` sin su `\)`. Si `quiz` trae preguntas del bloque `paper`, `cornell` deja de ser obligatorio.

`scripts/test_blueprint.js` abre la página a 1440 px en claro y a 390 px en oscuro, recorre todas las pestañas y sub-pestañas, las fases, cada «+» de zoom y cada botón visible, y falla si hay errores de consola, desborde horizontal o cajas sin `<title>`:

```bash
CDN_CACHE=<scratch>/cdn node scripts/test_blueprint.js blueprints/<citekey>.html
```

## Plantilla: núcleo y módulos

La plantilla es un núcleo (`assets/blueprint-template.html`) más los módulos de `assets/modulos/` (un `.js` y un `.css` por módulo, con prefijo de clases propio). El build los inserta todos, en orden alfabético; `--modulos a,b` inserta solo esos y `--modulos none`, ninguno. Un módulo usa solo la API `window.BPX` y los slots `<div data-slot="…">` del núcleo (contrato completo en `references/mejoras-40.md` y al final del script del núcleo), no dibuja nada si faltan sus campos y marca cada mejora con `data-mejora="N"`.

| Módulo | Mejoras | Qué hace |
|---|---|---|
| `a-lamina` (`ma-`) | 1–10 | ficha de cada caja, dimensiones, seguir un token, ecuación ↔ lámina, «Nuevo en esta fase», modelo base / con el paper, leyenda, ampliar, atajos |
| `b-resultados` (`mb-`) | 13–20 | gráfico antes → después, Δ y significancia, conclusión, gráfico de ablación, lectura, enlace al benchmark, resultado principal, filtros de listas |
| `c-matematica` (`mc-`) | 21–27 | ecuación clicable, ejemplo numérico, intuición, columna Forma, Notación, pseudocódigo, costo por paso |
| `d-repaso` (`md-`) | 28–35 | idea central en tres niveles, para discutir, confusiones, avance del Repaso, «Ver componente», «Copiar ficha», para dibujar, base contra paper |
| `e-navegacion` (`me-`) | 37–39 | progreso de lectura, «Copiar enlace», accesibilidad (salto a la lámina, foco en cada caja, contraste) |
| `z-ajustes` (solo CSS) | F1–F3 | escala al 75 % (87.5 % bajo 900 px), ancho completo y lámina de tamaño fijo; va último para ganarle a los demás |

El núcleo hace por sí mismo las mejoras 11 (badges «+» accesibles), 12 (un zoom para varias cajas), 36 (enlaces profundos), F5 (ecuación sin duplicar) y F7 (un valor por celda). Si cambiás el núcleo o un módulo, regenerá todos los blueprints.

## Reglas de contenido

- **Títulos estandarizados.** Los títulos de pestañas, tarjetas, fases y columnas los pone la plantilla y son iguales en todos los papers: sustantivos fijos (Prerrequisitos, Afirmaciones, Cambios, Ecuación, Términos, Intuición, Ejemplo numérico, Notación, Entrenamiento, Inferencia, Pseudocódigo, Costo por paso, Resultado principal, Limitaciones declaradas, Observaciones, Idea central, Avance, Confusiones comunes, Para discutir, Para dibujar, Progreso de lectura). Los títulos que escribe el blueprint (zooms, experimentos, ablaciones) siguen la misma regla: un sustantivo o nombre técnico, sin paréntesis explicativos ni frases conversacionales («Máscara por bloques», no «Cómo logra que no se vean»). La explicación va en el cuerpo, no en el título.

- Cada número que aparece en el blueprint figura en el PDF o en `models.yml`, copiado tal cual y con su página o tabla. Si el paper no lo dice, se escribe «no reportado».
- Lo que deducís vos va en `limitaciones.mias` o en `notas`, marcado como inferencia.
- Si dos versiones del paper difieren (arXiv contra la versión publicada), se usa la versión que leíste y se aclara en `fuentes`.
- Las cifras del modelo base salen de la galería de Raschka. El diagrama se redibuja; nunca se copia ni se publica su imagen.
- Máximo 4 piezas nuevas. Si el paper agrega más, se agrupan: el diagrama muestra la idea, no el código.
