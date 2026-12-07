---
name: leer-paper
description: Convierte cualquier paper (ID de arXiv, URL o PDF) en un blueprint estándar para entenderlo, blueprints/<citekey>.json más su página, con pestañas fijas (Organización, Abstract, Papers, Metodología, Datasets, Benchmarks, Resultados, Límites, Repaso), una lámina por fases al estilo de la LLM Architecture Gallery de Raschka, ecuaciones en LaTeX, zooms de componentes y cifras verificadas contra el PDF con número de página. Usala siempre que Diego pida leer, analizar, explicar, resumir, graficar, diagramar o comparar un paper o un modelo (por ejemplo «grafica lo que propone 2509.14252», «hacé el blueprint de CaMeL», «explicame V-JEPA», «profundizá en el embedding de este modelo»), aunque no diga «blueprint» ni «skill», y también para actualizar un blueprint o agregarle un zoom. No reemplaza las notas de notes/ con el esquema de CLAUDE.md; las complementa.
---

# Leer un paper con el estándar blueprint

Todo paper se trata igual. El contenido va en un JSON con campos fijos y una sola plantilla lo dibuja, así nunca hay páginas hechas a mano y comparar papers es comparar los mismos campos. El conocimiento va por niveles:

- **Nivel 0, el blueprint:** siempre las mismas pestañas. La lámina se recorre en cinco fases: modelo base, entradas, lo nuevo, pérdida y resultado.
- **Nivel 1, los zooms:** sub-pestañas de Metodología, un componente por zoom (hiperparámetros, máscaras, FFN, embedding).
- **Biblioteca de componentes:** lo que se repite entre papers vive una sola vez en `blueprints/componentes/`.

Leé `references/estandar.md` antes de escribir cualquier blueprint: tiene los campos, la gramática de colores, las familias (LLM, encoder visual, sistema) y las reglas de contenido.

## Pasos

1. **¿Ya existe?** Buscá `blueprints/<citekey>.json`. Si existe, actualizalo; no hagas otro. El citekey es el del repo: apellido del primer autor + año + palabra clave (`huang2025llmjepa`). Si hay nota en `notes/<citekey>.md`, usala para orientarte, pero verificá todo contra el PDF.

2. **PDF a texto con páginas.** En una carpeta nueva del scratchpad:
   ```bash
   curl -sSL https://arxiv.org/pdf/<id> -o <scratch>/<citekey>/paper.pdf
   python3 -I scripts/extract_pdf.py <scratch>/<citekey>/paper.pdf <scratch>/<citekey>/paper.txt
   ```
   Cada página queda marcada con «===== PÁGINA N =====». Toda cifra del blueprint sale de ahí, copiada tal cual y con su página o tabla.

3. **Familia y modelo base.** Decidí si es `modelo` (LLM o encoder visual) o `tuberia` (sistema, defensa, benchmark). Si el modelo base es un LLM, buscá su ficha en la galería:
   ```bash
   python3 -I scripts/gallery_lookup.py "llama 3.2 1b" --cache <scratch>/galeria
   ```
   Las cifras del modelo base salen de la galería o del paper. La imagen de la galería se puede mirar como referencia (`--image`, y `node scripts/check_page.js --webp` para verla), pero nunca se copia ni se publica.

4. **Escribí el JSON** siguiendo el estándar y los ejemplos de `blueprints/`: `huang2025llmjepa.json` (LLM), `bardes2024vjepa.json` (encoder visual) y `debenedetti2025camel.json` (tubería). Orden de trabajo:
   - Organización: mapa de secciones con páginas, qué responde cada una y si conviene leerla entera, rápido o saltarla.
   - Abstract.
   - Las tres listas: Papers (trabajos que usa, con rol), Datasets (con rol y tamaño) y Benchmarks (con la métrica tal como la define el paper). Cada fila lleva «donde»: sección, tabla o figura y página. Son listas para consultar, no prosa.
   - La lámina: `modelo` o `tuberia`, `piezas`, `perdidas`, `entradas` y `notas`.
   - La ecuación en LaTeX, con `\textcolor{azul}{…}` y `\textcolor{magenta}{…}` para las piezas.
   - Los textos de `fases`.
   - Las sub-pestañas de Metodología: `ecuacion.terminos` (cada símbolo de la ecuación), `algoritmo` (un paso de entrenamiento y la inferencia), `hiperparametros` e `implementacion` (repo, framework, cómputo y mapa de paper a código). Mirá el código del repo para el mapa, sin ejecutarlo.
   - Un zoom por cada caja de la lámina. Las del modelo base suelen estar en la biblioteca (`componentes/`). Cada componente nuevo lleva 2–3 preguntas `cornell` de nivel básico, que alimentan el bloque «Conceptos básicos» del Repaso de todos los papers que lo usan.
   - `resultados`: experimentos y ablaciones como tablas con fuente por fila.
   - Los zooms, siempre con una tabla de hiperparámetros. Antes de escribir un zoom, fijate si ya existe en `blueprints/componentes/`; si el componente sirve para otros papers, crealo ahí.
   - Resultados, Límites (los de los autores y tus observaciones de lectura, marcadas como inferencia), Repaso (preguntas Cornell) y fuentes.

   El blueprint es para entender el paper. No lo relaciones con la tesis ni con otros papers del repo, salvo en la lista Papers, que dice qué trabajos usa el propio paper.

   Si algo no está en el paper, escribí «no reportado». Hiperparámetros y detalles van a zooms, nunca a la lámina principal: la lámina responde qué es y qué cambia, no cómo se configura.

5. **Campos opcionales.** Completá los que el paper permita, como indica la sección «Campos opcionales» del estándar: en cada experimento `conclusion`, `lectura`, `benchmark` y `comparar`; en cada ablación `conclusion`, `factores` y `referencias`; `modelo.formas`; `info` en los componentes; forma y pieza en `ecuacion.terminos`; `intuicion`, `ejemplo`, `algoritmo.pseudocodigo` y `algoritmo.pasadas`; `niveles`, `para_discutir`, `confusiones` y `dibujar`. Lo que el paper no dice no se inventa: el campo se omite. Con la página generada (paso 7), corré la prueba automática.

6. **Verificá.** Repasá cada número y cada afirmación sobre el método contra `paper.txt` (con `grep`). En un paper largo o difícil, pedile a un subagente que lo verifique de forma independiente contra el PDF y corrija el JSON.

7. **Generá y revisá la página.**
   ```bash
   python3 -I scripts/build_blueprint.py blueprints/<citekey>.json blueprints/<citekey>.html
   curl -sS -o <scratch>/cdn/tex-svg-full.js https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-svg-full.js
   CDN_CACHE=<scratch>/cdn node scripts/check_page.js blueprints/<citekey>.html <scratch>/capturas
   CDN_CACHE=<scratch>/cdn node scripts/test_blueprint.js blueprints/<citekey>.html
   ```
   Resolvé todos los AVISO del build (campos que faltan, un `de` que no coincide con ninguna caja, experimentos sin `conclusion`, filas sin `donde`, títulos con paréntesis o en pregunta, campos mal escritos). La prueba automática recorre pestañas, fases, «+» y botones, y tiene que terminar sin errores. Mirá una vez `lamina-escritorio.png`: textos que se pisan, líneas que cruzan cajas, algo que se sale. Corregí en el JSON (textos más cortos, otra `apunta`) antes que tocar la plantilla. Si cambiás la plantilla, regenerá todos los blueprints.

8. **Publicá y guardá.** Publicá la página con la herramienta Artifact (icono `diagram`). Si el paper ya tenía un artifact, usá el mismo `url`. Después:
   ```bash
   git add blueprints/<citekey>.json blueprints/<citekey>.html blueprints/componentes/
   git commit -m "Add <citekey> blueprint"
   git push origin HEAD:main
   ```
   Diego trabaja directo sobre `main`.

9. **Respondé corto, en español:** el link y tres viñetas (qué propone, cómo funciona en una frase, el número principal).

## Archivos

- `references/estandar.md`: el estándar completo. Leelo siempre.
- `assets/blueprint-template.html`: el núcleo de la plantilla única. No la copies por paper.
- `assets/modulos/`: los módulos de la plantilla (`a-lamina`, `b-resultados`, `c-matematica`, `d-repaso`, `e-navegacion` y `z-ajustes`, la escala y el ancho); el build los inserta solos, en orden alfabético. Qué hace cada uno: «Plantilla: núcleo y módulos» en el estándar; la API `window.BPX`, los slots y el estado de las 40 mejoras: `references/mejoras-40.md`.
- `scripts/extract_pdf.py`: PDF a texto con páginas.
- `scripts/gallery_lookup.py`: ficha de un modelo en la LLM Architecture Gallery.
- `scripts/build_blueprint.py`: JSON a HTML (núcleo + módulos), con validación del estándar y resolución de componentes.
- `scripts/test_blueprint.js`: prueba automática de la página (recorre pestañas, fases, «+» y botones a 1440 px claro y 390 px oscuro; falla si hay errores de consola, desborde o cajas sin título).
- `scripts/check_page.js`: errores, desborde y capturas en escritorio y celular, claro y oscuro.
