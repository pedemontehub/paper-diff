"""Extrae el texto de un PDF página por página, con marcadores para citar números de página.

Uso:
    python3 -I extract_pdf.py <paper.pdf> <salida.txt>

Cada página queda precedida por "===== PÁGINA N =====", así cualquier cifra se puede citar con su página.
"""

import sys

try:
    import pymupdf
except ImportError:  # instalar con: python3 -m pip install pymupdf
    sys.exit("Falta pymupdf: python3 -m pip install pymupdf")


def main(pdf_path: str, out_path: str) -> None:
    doc = pymupdf.open(pdf_path)
    with open(out_path, "w", encoding="utf-8") as out:
        for i, page in enumerate(doc):
            out.write(f"\n===== PÁGINA {i + 1} =====\n")
            out.write(page.get_text())
    print(f"{len(doc)} páginas → {out_path}")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
