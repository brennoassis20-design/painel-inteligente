# Sons do Chama Acesa

Os MP3 de `public/chama-acesa/sons` são mixados por `sons.py` (camadas) e `mix.py` (mesa), a partir de gravações reais CC0 (domínio público, uso comercial livre, sem crédito obrigatório):

- Madeira, fechadura, moedas, fogo e outros: OpenGameArt, pacotes `100-cc0-metal-and-wood-sfx`, `75-cc0-breaking-falling-hit-sfx`, `100-cc0-sfx`, `100-cc0-sfx-2`, `80-cc0-rpg-sfx` (rubberduck) e `50-rpg-sound-effects` (Kenney).
- Instrumentos: VSCO 2 Community Edition (github.com/sgossner/VSCO-2-CE).

Para refazer: baixar os pacotes em `banco/` (instrumentos em `banco/vs/`, `#` do nome vira `s`), `python sons.py [nome]` com numpy e scipy, e converter com `ffmpeg -c:a libmp3lame -q:a 4`. `bauAbreA` (orquestra) e `bauAbreB` (festa) são duas versões da abertura; a escolhida vira `bauAbre.mp3`.
