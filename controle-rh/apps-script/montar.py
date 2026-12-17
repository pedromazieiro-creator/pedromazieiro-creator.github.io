"""Junta app/index.html, estilo.css e app.js num único Index.html para o Apps Script.

O Apps Script não serve arquivos separados, então a tela vai inteira num só HTML.
Uso: python apps-script/montar.py
"""
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
app = RAIZ / "app"
html = (app / "index.html").read_text(encoding="utf-8")
html = html.replace('<link rel="stylesheet" href="estilo.css">',
                    "<style>\n" + (app / "estilo.css").read_text(encoding="utf-8") + "</style>")
html = html.replace('<script src="dados.js"></script>\n', "")  # no Apps Script os dados vêm da planilha
html = html.replace('<script src="app.js"></script>',
                    "<script>\n" + (app / "app.js").read_text(encoding="utf-8") + "</script>")
(Path(__file__).parent / "Index.html").write_text(html, encoding="utf-8")
print("apps-script/Index.html gerado")
