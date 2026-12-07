# 40 mejoras del blueprint (especificación)

Objetivo: que un estudiante de nivel básico-intermedio pueda entender la **arquitectura** y los **resultados** de un paper antes que cualquier otra cosa, y hablar de ellos con soltura. Todo lo nuevo va en la plantilla única (`assets/blueprint-template.html`) y, si necesita datos, en campos nuevos del estándar (`references/estandar.md`). Ninguna mejora es propia de un paper. Cada una lleva un criterio de aceptación verificable con Playwright.

## A. La lámina: entender la arquitectura (1–12)

1. **Panel de componente.** Clic (o Enter) en cualquier caja de la lámina abre, en el panel lateral de fases, una ficha: qué es, qué entra, qué sale y dimensiones. Los datos salen del zoom del componente (`pregunta`, `texto`) o, si no hay zoom, de un campo `info`. *Acepta:* clic en «RMSNorm 1» muestra su ficha sin cambiar de pestaña.
2. **Dimensiones en las flechas.** Botón «Mostrar dimensiones» que dibuja la forma del tensor junto a las flechas principales (por ejemplo `[T, 2048]`), con datos de `modelo.formas` = {entrada, oculto, salida}. *Acepta:* el botón alterna etiquetas visibles en el SVG.
3. **Seguir un token.** Botón «Seguir un token»: recorre el camino de abajo hacia arriba resaltando una caja por vez (unos 600 ms por paso; con reduced-motion, sin animación) y en el panel dice qué le pasa al vector en cada caja. *Acepta:* durante el recorrido hay exactamente una caja resaltada y el texto del panel cambia.
4. **Ecuación ↔ lámina.** Pasar el mouse o enfocar un término de la tabla «Término por término» resalta la pieza de la lámina correspondiente (campo opcional `pieza` en cada término), y viceversa. *Acepta:* el hover agrega la clase de resaltado a la pieza.
5. **Parámetros por componente.** La ficha del componente (mejora 1) muestra el conteo de parámetros si el componente trae `parametros` (marcado «cuenta» cuando es derivado). *Acepta:* la ficha del embedding muestra un número de parámetros con su origen.
6. **Qué cambió en esta fase.** El panel de fases muestra una línea «Nuevo en esta fase: …» con los elementos que aparecen respecto de la fase anterior (se calcula sola). *Acepta:* en la fase 3 nombra las piezas nuevas.
7. **Antes / después del paper.** Interruptor «Modelo base / Con el paper» encima de la lámina: el modo base oculta piezas, pérdidas nuevas y reemplazos, y repone las cajas originales. *Acepta:* en modo base no queda nada azul ni magenta en la lámina.
8. **Leyenda fija.** Una leyenda compacta de la gramática visual (gris = base, rosa = bloque N×, azul y magenta = lo nuevo, punteado = anotación, «+» = zoom) debajo de la lámina. *Acepta:* la leyenda existe y usa los mismos colores.
9. **Ampliar la lámina.** Botón «Ampliar» que muestra la lámina a pantalla completa dentro de la página (overlay con scroll y zoom con botones + y −). *Acepta:* abre y cierra con el botón y con Esc.
10. **Teclado.** Flechas izquierda y derecha para cambiar de fase, teclas 1–9 para ir a una fase, T para seguir un token y Esc para cerrar; una ayuda «Atajos» lo explica. *Acepta:* la tecla 3 lleva a la fase 3.
11. **Etiqueta del «+».** Cada «+» muestra al pasar el mouse el nombre del zoom (`<title>` en el SVG) y es accesible por teclado. *Acepta:* cada badge tiene `<title>`.
12. **«+» en todas las cajas con componente.** `de` acepta una lista de etiquetas (RMSNorm 1, RMSNorm 2, Final RMSNorm) y el valor especial «+» para los círculos de la residual; los círculos se registran como cajas. *Acepta:* con zooms de RMSNorm y residual aparecen 3 y 2 badges.

## B. Resultados: leerlos con criterio (13–20)

13. **Gráfico antes → después.** Cada experimento de `resultados.experimentos` que declara `comparar` (pares de columnas baseline, método; ver F7) se dibuja como gráfico de mancuernas con barras de error, una fila por entidad y un panel por par. *Acepta:* el SVG del experimento tiene un punto por cifra y una línea por fila.
14. **Δ y significancia.** Por cada par de `comparar`, la tabla suma una columna Δ (absoluta y relativa, calculadas y marcadas como cuenta) y, si hay una columna «p», una marca «p < 0.05» o «n.s.». *Acepta:* la fila de Llama muestra +14.17 puntos.
15. **Qué demuestra cada experimento.** Campo `conclusion` por experimento (una oración), visible arriba del gráfico. *Acepta:* cada experimento lo muestra.
16. **Gráfico estándar de ablación (v2).** Todas las ablaciones usan el mismo gráfico; la referencia de diseño, ya revisada con el usuario, es `references/grafico-ablacion.html` (copiá su geometría y sus reglas, no la reinventes). Una fila por variante, con estas columnas de izquierda a derecha:
    - **Variante** (nombre tal como lo llama el paper) y **matriz de configuración**: una columna por factor de `factores` ([{nombre, defecto}]); cada celda muestra el valor de ese factor en esa fila, atenuado si es el `defecto` y resaltado si es el que cambió. Cada fila de `filas` es [variante, «media ± desvío», fuente, factor (opcional), valor nuevo (opcional)]; las filas de `referencias.metodo` y `referencias.baseline` no llevan factor (la del baseline muestra `baseline_nota`).
    - **Intervalo**: punto = media, bigote = ± desvío. Foco + contexto: arriba una tira con el eje completo (0 al máximo) y la «lente» marcada; abajo el tramo en foco, con las variantes fuera de foco señaladas con flecha y su valor. Dos bandas verticales de ± 1 desvío: **método** (acento) y **baseline** (gris), con su línea y etiqueta. Conmutador de escala zoom / completa.
    - **Media ± desvío**, tabulada (mono, cifras tabulares, «±» alineado).
    - **Δ vs método**, en puntos, y **ganancia conservada** = (variante − baseline) / (método − baseline) con mini barra (100 % = método, 0 % = baseline, negativa = peor que el baseline). Las dos van marcadas como «cuenta».
    - **Veredicto**, siempre con texto además del color, por solapamiento de intervalos: «mejor que el método», «dentro del ruido» (se solapa con el método), «pierde parte» (entre ambos, sin solaparse con el método), «sin ganancia» (se solapa con el baseline), «peor que el baseline».
    - Orden conmutable: por impacto (Δ) o por factor. Al pie: `pie` (n corridas, configuración) y la definición de las dos cuentas. Vista de tabla equivalente disponible.
    *Acepta:* la ablación de LLM-JEPA muestra 7 filas, 3 columnas de factor, las dos bandas, y «ℓ2-norm» queda como «peor que el baseline» con ganancia conservada negativa.
17. **Cómo leer este resultado.** Recuadro por experimento (campo `lectura`): qué mide la métrica, qué es el ±, cuántas corridas y si la cifra es la mejor de una búsqueda (sesgo de selección). *Acepta:* aparece si el campo existe.
18. **Del número a su métrica.** El nombre del benchmark en Resultados enlaza a su fila en la pestaña Benchmarks (que se resalta un instante). *Acepta:* el clic cambia a Benchmarks y la fila queda visible.
19. **Resultado en una frase.** Tarjeta destacada al tope de Resultados con `evaluacion.resultado` y su contexto. *Acepta:* está antes de las sub-pestañas.
20. **Filtrar listas.** Papers, Datasets y Benchmarks tienen un buscador de texto y chips de rol que filtran las filas. *Acepta:* escribir «GSM» deja solo las filas que lo contienen.

## C. La matemática a mano (21–27)

21. **Ecuación clicable.** En la ecuación grande de la sub-pestaña Ecuación, al lado hay chips con cada término; clic en un chip muestra su explicación y su forma. *Acepta:* el chip abre la explicación.
22. **Ejemplo numérico de juguete.** Campo `ejemplo` con un cálculo pequeño y editable (sliders) que reproduce la operación central del paper; tipos genéricos: `coseno`, `softmax`, `atencion` o `mse`. *Acepta:* mover un slider cambia el resultado mostrado y la cuenta coincide con la fórmula.
23. **Intuición en tres pasos.** Campo `intuicion`: tres oraciones de «por qué esta pérdida o esta arquitectura funciona». *Acepta:* visible en la sub-pestaña Ecuación.
24. **Formas de cada término.** La tabla «Término por término» suma una columna «Forma» (por ejemplo, vector de 2,048) si el término la trae. *Acepta:* la columna aparece cuando hay datos.
25. **Notación de la página.** En Organización, un glosario de símbolos con LaTeX renderizado, armado automáticamente desde `ecuacion.terminos`. *Acepta:* muestra los símbolos renderizados.
26. **Pseudocódigo.** Campo `algoritmo.pseudocodigo` (10–15 líneas estilo PyTorch) con resaltado simple y botón de copiar. *Acepta:* el bloque existe y se copia.
27. **Costo por paso.** En Algoritmo, un diagrama mínimo de cuántas pasadas hacia adelante y hacia atrás tiene un paso de entrenamiento con y sin el método (campo `algoritmo.pasadas` = {base, metodo}). *Acepta:* el diagrama muestra las dos filas.

## D. Para conversar y repasar (28–35)

28. **Tres niveles.** Campo `niveles` = {intuitivo, tecnico, matematico}: la idea central contada en tres niveles, con pestañas chicas. *Acepta:* las tres versiones se alternan.
29. **Para discutir.** Campo `para_discutir`: 5–8 preguntas abiertas de arquitectura para conversar («¿qué pasaría si Enc fuera el promedio de tokens?»), cada una con botón «Copiar pregunta» para traerla al chat. *Acepta:* el botón copia el texto.
30. **Confusiones comunes.** Campo `confusiones`: lista de pares [lo que uno suele creer, lo que dice el paper] con referencia. *Acepta:* visible en Repaso.
31. **Autoevaluación.** Cada pregunta del Repaso tiene «Lo sé» o «Repasar»; un contador muestra el avance (se guarda en el navegador; la página funciona sin almacenamiento). *Acepta:* marcar actualiza el contador. Con el campo `quiz`, las preguntas son de opción múltiple y se marcan solas: un acierto es «Lo sé» y un error, «Repasar».
32. **De la pregunta al zoom.** Cada pregunta básica que viene de un componente enlaza a ese zoom. *Acepta:* el enlace abre el zoom correcto.
33. **Ficha para estudiar.** Botón «Copiar ficha» que arma un resumen en texto plano (una línea, arquitectura en 5 líneas, ecuación en TeX, resultado principal). *Acepta:* el botón produce un texto que incluye el TeX.
34. **Para dibujar de memoria.** Campo `dibujar`: checklist de lo que tenés que poder dibujar sin mirar, con casillas. *Acepta:* las casillas existen.
35. **Base contra paper.** Tabla comparativa automática «modelo base / con el paper» en Metodología → Recorrido: arquitectura, pérdida, entradas, pasadas, costo; sale de los campos existentes. *Acepta:* la tabla tiene al menos 4 filas.

## E. Navegación y calidad (36–40)

36. **Enlaces profundos.** El hash guarda pestaña y sub-pestaña con doble guion como separador (`#metodologia--componentes--rmsnorm`; el visor de artifacts solo deja pasar letras, dígitos y guiones), y al cargar la página se abre esa vista. *Acepta:* cargar con ese hash abre el zoom de RMSNorm.
37. **Progreso de lectura.** Las pestañas visitadas muestran una marca discreta. *Acepta:* después de visitar Abstract, su pestaña tiene la marca.
38. **Copiar enlace a esta vista.** Botón que copia el enlace con el hash actual, para pegarlo en el chat. *Acepta:* el texto copiado incluye el hash.
39. **Accesibilidad.** Pestañas con roles ARIA correctos y flechas del teclado, foco visible, cada caja del SVG con `<title>`, contraste correcto en modo oscuro. *Acepta:* revisión con Playwright sin cajas sin título.
40. **Validación y prueba automática.** `build_blueprint.py` avisa sobre zooms cuyo `de` no coincide con ninguna caja, sobre experimentos sin `conclusion` y sobre términos sin `donde`. `scripts/test_blueprint.js` recorre todas las pestañas, sub-pestañas, fases, badges y botones, y falla si hay errores de consola. *Acepta:* el script corre y termina sin errores en el blueprint de LLM-JEPA.

## F. Escala, ancho y defectos (requisitos del usuario, obligatorios para todos)

F1. **Escala al 75 %.** A zoom 100 % del navegador, el portal se ve como el diseño anterior al 75 % (el usuario probó 70 % y pidió un poco más): texto base de unos 12.75 px en escritorio. Todas las medidas del CSS (núcleo y módulos) van en `rem`, con `1rem` = 16 px del diseño anterior, y la raíz fija la escala: `:root { font-size: 75% }` desde 900 px de ancho y `87.5%` por debajo. Nada de `px` sueltos salvo bordes de 1 px.
F2. **Ancho completo.** La página no tiene ancho máximo: usa todo el ancho de la ventana (con el margen lateral mínimo). El texto corrido se limita por columna (unos 80 caracteres), no por página: las tarjetas se reparten en varias columnas.
F3. **La lámina entra en la pantalla.** En Metodología → Recorrido, la lámina se dimensiona por alto (`height` ≈ alto de la ventana menos la cabecera), no por ancho, así se ve entera sin scroll y su letra queda del tamaño del texto de la página. Lo mismo para los diagramas de zoom (alto máximo ≈ 70 % de la ventana).
F4. **Espacio de trabajo.** El ancho que sobra al lado de la lámina es un inspector, no aire: panel de fases fijo, ficha del componente seleccionado, ecuación con sus términos y la comparación modelo base / paper, en una o dos columnas según el ancho. Todo lo interactivo de la lámina (mejoras 1–7) actualiza ese inspector sin mover la lámina.
F5. **Ecuación duplicada.** MathJax agrega un MathML «asistivo» que hoy se ve como una segunda ecuación debajo de la primera. El núcleo lo oculta visualmente con CSS propio: `mjx-assistive-mml { position: absolute !important; width: 1px; height: 1px; overflow: hidden; clip: rect(1px, 1px, 1px, 1px); }`, y centra `mjx-container[display="true"]`. *Acepta:* ningún `mjx-assistive-mml` tiene área visible.
F7. **Tablas tabuladas: un valor por celda.** Ninguna tabla de resultados mete varios números en una celda. Cada tabla de `resultados.experimentos` declara sus columnas y trae una celda por columna:
    - `columnas`: un encabezado por celda; la primera nombra la entidad («Modelo», «Dataset», «Defensa»), nunca «Parámetro» o «Valor». `grupos_columnas` (opcional) agrega una fila de encabezados agrupados: [[título, cantidad de columnas], …]. `unidad` va en el pie de la tabla, no dentro de las celdas.
    - En las celdas no van flechas «a → b» (son dos columnas), ni barras «a / b / c» (son tres), ni «;». «media ± desvío» cuenta como un solo valor. Lo que falta es «—».
    - Los números se alinean a la derecha con cifras tabulares y el «±» alineado entre filas; el texto, a la izquierda. La fuente va una vez al pie (`fuente`) o como última columna «Fuente» si las filas vienen de tablas distintas.
    - `comparar` (opcional): pares de posiciones de columna [[1, 2], [3, 4]] = (baseline, método). Con eso la plantilla calcula las columnas Δ (marcadas como cuenta) y dibuja los gráficos de las mejoras 13 y 14. Sin `comparar`, la tabla se muestra tal cual.
    - El formato de tres columnas [parámetro, valor, fuente] queda solo para hiperparámetros y fichas, donde el valor es texto.
    *Acepta:* en la tabla «Utility por modelo» de CaMeL cada número está en su propia celda, bajo los grupos «Sin ataque» y «Bajo ataque».
F6. **Títulos estandarizados** (regla del estándar): sustantivos fijos, sin paréntesis ni preguntas, iguales en todos los papers.

## Contrato de implementación

### Módulos

La plantilla queda como **núcleo + módulos**. `build_blueprint.py` inserta en la página todos los archivos de `assets/modulos/*.css` y `assets/modulos/*.js` (orden alfabético) en los marcadores `/*MODULOS_CSS*/` y `/*MODULOS_JS*/` del núcleo. Cada módulo es un archivo propio y solo usa la API `window.BPX`; no edita el núcleo. Prefijo de clases CSS por módulo: `ma-` (lámina), `mb-` (resultados), `mc-` (matemática), `md-` (repaso), `me-` (navegación). Todo módulo tolera que falten sus campos (no dibuja nada y no lanza errores).

Cada mejora marca su elemento raíz o su control principal con `data-mejora="N"` (el número de la lista), para que la prueba automática lo encuentre sin conocer el módulo.

### API del núcleo (`window.BPX`)

```js
BPX.BP                      // el blueprint (objeto JSON, con los zooms ya resueltos)
BPX.C, BPX.COL              // colores de la lámina
BPX.esc(s), BPX.rich(s)     // escapar HTML; _sub y ^sup → <sub>/<sup>
BPX.svg(tag, attrs, parent) // crea un elemento SVG dentro de parent
BPX.fig()                   // el <svg id="fig"> de la lámina principal
BPX.boxes                   // cajas de la lámina principal: [{ label, x, y, w, h, g, fase, kind }] (g = <g> del SVG; kind: "box" | "plus")
BPX.pts                     // puntos de enganche de la lámina: { entrada, embedding, atencion, ffn, bloque, final, salida } → {x, y}
BPX.slot(name)              // contenedor vacío donde un módulo pone su HTML (ver lista)
BPX.tabs.open(group, id)    // grupos: "main", "met", "res", "comp"
BPX.tabs.path()             // ["metodologia", "componentes", "rmsnorm"]
BPX.tabs.go(pathArray)      // abre esa vista y actualiza el hash
BPX.tabs.on(cb)             // cb(path) cada vez que cambia la vista visible (no al cargar); devuelve la baja
BPX.tabs.hash()             // el hash de la vista actual, sin «#»
BPX.tabs.hide(group, id, v) // oculta (v ≠ false) o muestra una pestaña; si estaba elegida, abre la primera visible
BPX.zoom.open(id)           // abre Metodología → Componentes → ese zoom
BPX.zoom.get(id)            // datos del zoom
BPX.zoom.hash(id)           // hash de la vista de ese zoom ("metodologia--componentes--rmsnorm")
BPX.fases.list              // [{ k, t, x }] fases de la lámina
BPX.fases.cur(), BPX.fases.go(i), BPX.fases.all(bool), BPX.fases.on(cb)   // cb({ i, all, fase })
BPX.panel.show({ kicker, titulo, html, onClose })   // contenido propio en el panel lateral, con «Volver a la fase»; onClose("volver"|"fase"|"show")
BPX.panel.update({ kicker, titulo })        // cambia kicker o título del panel propio sin rehacerlo
BPX.panel.restore()
BPX.tex(tex, display)       // Promise<SVGElement | null> (MathJax)
BPX.copy(text, btn)         // copia al portapapeles con respaldo; avisa en el botón
BPX.store.get(k, def), BPX.store.set(k, v)   // localStorage con try/catch
BPX.quiz.list()             // preguntas de opción múltiple del Repaso: [li.qz-q]
BPX.quiz.get(li | q)        // { pregunta, opciones, correcta, explicacion, fuente, zoom, bloque, i, elegida } o null
BPX.quiz.set(li | q, j)     // marca la opción j como respondida (null: sin responder), sin emitir «bpx:quiz»
BPX.ready(cb)               // cb(BPX) cuando la página ya está dibujada
```

### Slots (`<div data-slot="…">` que deja el núcleo)

`header-tools` (junto al título) · `organizacion-top` (primero en Organización) · `organizacion-extra` · `recorrido-toolbar` (encima de la lámina) · `recorrido-below` (debajo de lámina y panel) · `ecuacion-card` (dentro de la tarjeta de la ecuación, bajo la referencia) · `ecuacion-extra` · `algoritmo-extra` · `resultados-top` · `exp-<id>` (encima de la tabla de cada experimento) · `abl-<id>` (encima de la tabla de cada ablación) · `repaso-top` · `repaso-extra`. Las tarjetas de listas tienen `id="lista-papers"`, `id="lista-datasets"`, `id="lista-benchmarks"`; cada fila de Benchmarks tiene `data-nombre`. Las preguntas básicas del Repaso que vienen de un componente tienen `data-zoom="<id>"`; cada pregunta tiene `data-q` con un índice estable.

Repaso de opción múltiple (campo `quiz`): el núcleo dibuja el bloque como `section.cornell.qz[data-quiz][data-bloque="basico|paper"]` (sin «Mostrar respuestas») con un `li.qz-q` por pregunta: `data-q` (el mismo índice de página que las tarjetas), `data-qz` (posición en `BP.quiz`), `data-zoom` si trae zoom y, una vez respondida, `data-resultado="bien|mal"` y `data-elegida`. Las opciones son `button.qz-op[role="radio"][data-op]` dentro de `.qz-ops[role="radiogroup"]` (foco itinerante: flechas, Inicio y Fin mueven el foco sin elegir; Enter o Espacio eligen); ya respondida, cada opción lleva `aria-disabled="true"` y la marcada `data-marca="bien|mal|correcta"`. La explicación es `.qz-fb` (con `.qz-veredicto`, `.qz-expl`, `button.qz-ver[data-mejora="32"]` y `button.qz-otra` «Reintentar»). El núcleo no guarda nada: al responder o reintentar, el `li.qz-q` emite el evento `bpx:quiz` (burbujea) con `detail = { q, qz, elegida, correcta, ok }` (`elegida` es null al reintentar); d-repaso (mejora 31) lo guarda en `BPX.store` («d-repaso:quiz» = { clave de la pregunta: índice elegido }; la clave sale de la pregunta, las opciones y `correcta`), lo repone al cargar con `BPX.quiz.set`, cuenta el acierto como «Lo sé» y el error como «Repasar» (`li.qz-q[data-estado]`), y lo incluye en «Solo para repasar» y en «Reiniciar»/«Deshacer».

Otros ganchos del núcleo: cada caja de cada diagrama es un `<g data-caja="<etiqueta>">` con `<title>`; cada «+» es `.zoom-badge[data-zoom-id][data-para="<etiqueta de su caja>"]`; los textos de título de la lámina llevan `fig-titulo` y `fig-sub`; la tarjeta «Resultado principal» del núcleo lleva `data-principal`; las celdas de las tablas F7 llevan `data-col` y, si son números, `data-v` y `data-sd`. Los SVG con elementos enfocables tienen `role="group"`.

Evento entre módulos: `bpx:resaltar` en `window`, con `detail = { pieza }` (id de pieza, etiqueta de caja, lista o `"+"`; `null` apaga). Lo emite c-matematica al elegir un término; a-lamina marca esas cajas un momento y pone `detail.atendido = true` para que el emisor no dibuje su propia marca.

### Estado (integración)

- Hechas y en la página: 1–40, F5, F6 y F7. El núcleo hace 11, 12 y 36; el resto vive en los módulos `a-lamina` (1–10), `b-resultados` (13–20), `c-matematica` (21–27), `d-repaso` (28–35) y `e-navegacion` (37–39); 40 son los AVISO de `scripts/build_blueprint.py` más `scripts/test_blueprint.js`.
- F1 y F2: `assets/modulos/z-ajustes.css` (escala 75 % / 87.5 %, ancho completo). Las rejillas del núcleo tienen tope de 2 y 3 columnas para que el ancho completo no las parta en columnas angostas.
- F3 parcial: la lámina tiene un ancho fijo en rem (66rem) en vez de dimensionarse por el alto de la ventana.
- F4 (inspector al lado de la lámina) no está hecha: el panel de fases sigue a la derecha y la ficha de cada caja se abre en él; la ecuación y «Base contra paper» quedan en su sub-pestaña y debajo de la lámina.

### Campos nuevos del blueprint (todos opcionales)

```jsonc
"modelo": { "formas": { "entrada": "[T]", "embedding": "[T, 2048]", "bloque": "[T, 2048]", "final": "[T, 2048]", "salida": "[T, 128k]" } },
// componente o zoom:
"de": "Feed forward" | ["RMSNorm 1", "RMSNorm 2", "Final RMSNorm"] | "+",
"info": { "entra": "…", "sale": "…", "dims": "…", "parametros": "262 M", "parametros_nota": "cuenta: 128,256 × 2,048" },
"cornell": [["pregunta básica", "respuesta", "fuente"]],
// ecuación:
"ecuacion": { "tex": "…", "ref": "…",
  "terminos": [["\\lambda", "qué es", "dónde", "forma (opcional)", "id de pieza o etiqueta de caja (opcional)"]],
  "intuicion": ["tres oraciones"],
  "ejemplo": { "tipo": "coseno" | "softmax" | "mse" | "atencion", "titulo": "…", "a": [1, 0.5, 0], "b": [0.8, 0.6, 0.1],
               "etiquetas": ["Pred(Enc(Text))", "Enc(Code)"], "lambda": 1, "nota": "…" } },
"algoritmo": { "entrenamiento": [["paso", "dónde"]], "inferencia": [["paso", "dónde"]],
  "pseudocodigo": "líneas estilo PyTorch",
  "pasadas": { "base": ["forward", "backward"], "metodo": ["forward", "forward (Text ‖ Code)", "backward"], "nota": "…" } },
"resultados": {
  "experimentos": [{ "id", "titulo", "pregunta", "conclusion": "una oración", "lectura": "qué mide, qué es el ±, sesgo de selección",
                     "benchmark": "nombre exacto de una fila de benchmarks", "unidad": "%",
                     "columnas": ["Modelo", "Solo L_LLM", "LLM-JEPA", "p", "Fuente"],          // F7: un valor por celda
                     "grupos_columnas": [["", 1], ["Sin ataque", 2], ["Bajo ataque", 2]],       // opcional
                     "comparar": [[1, 2]],                                                       // (baseline, método) → Δ y gráficos
                     "filas": [["Llama-3.2-1B-Instruct", "57.29 ± 5.32", "71.46 ± 1.34", "1.0e−3", "Tabla 12, p. 19"]],
                     "texto": ["notas"], "fuente": "…" }],
  "ablaciones": [{ "id", "titulo", "pregunta", "conclusion", "metrica": "Exactitud", "unidad": "%", "contexto": "dataset · modelo",
                   "factores": [{ "nombre": "Distancia", "defecto": "coseno" }],                              // una columna de la matriz por factor
                   "referencias": { "metodo": "etiqueta de fila", "baseline": "etiqueta de fila" }, "baseline_nota": "qué es el baseline",
                   "pie": "n corridas · configuración",
                   "filas": [["variante", "70.64 ± 2.05", "fuente", "factor (opcional)", "valor nuevo (opcional)"]] }] },   // mejora 16 (v2); ver references/grafico-ablacion.html
"niveles": { "intuitivo": "…", "tecnico": "…", "matematico": "…" },
"para_discutir": ["pregunta abierta de arquitectura"],
"confusiones": [["lo que uno suele creer", "lo que dice el paper", "dónde"]],
"dibujar": ["lo que hay que poder dibujar de memoria"],
"quiz": [{ "bloque": "basico" | "paper", "pregunta": "…", "opciones": ["…", "…", "…", "…"],   // 3 a 5, orden fijo
           "correcta": 2, "explicacion": "1 a 3 oraciones", "fuente": "§3.2, p. 4", "zoom": "rmsnorm" }]   // zoom opcional
```
