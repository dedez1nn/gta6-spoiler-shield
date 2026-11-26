# GTA 6 Spoiler Shield

Extensão (Manifest V3) para X/Twitter que borra ou apaga (fundo preto) tweets que falam de GTA 6 enquanto você rola o feed. Também cobre os "Assuntos do momento".

## Instalação

1. Abra `chrome://extensions` e ative o **Modo do desenvolvedor**.
2. Clique em **Carregar sem compactação** e selecione a pasta `src/`.
3. Recarregue a aba do X.

Depois de mudar o código: clique em ⟳ no card da extensão e recarregue a aba.

## Como o algoritmo decide

Cada tweet vira uma pontuação (`src/detector.js`). Ela é montada a partir de:

- o texto do tweet, do tweet citado e do card de link;
- o alt das imagens, as hashtags e os links externos;
- o nome e o @ do autor.

| Sinal | Peso |
|---|---|
| "GTA 6" em qualquer grafia (`gta6`, `GTA VI`, `G.T.A 6`, `#GTAVI`, `gta seis`), "Leonida", link `rockstargames.com/VI` | 10 |
| Nome completo de personagem (Jason Duval, Lucia Caminos, Cal Hampton, Boobie Ike, Dre'Quan Priest, Real Dimez, Raul Bautista, Brian/Lori Heder...) | 10 |
| Nomes de capítulo/missão distintos (Boobie Time, Meet the Heders, Operation Savage Glory...) | 7-10 |
| Locais de Leonida (Port Gellhorn, Mount Kalaga, Grassrivers, Vice-Dale, Key Lento...) | 2-8 |
| Personagens secundários (Yasmani, Papa Audacity, Pilot Pete, Mother Dodo...) | 3-8 |
| Autor com "GTA 6", "Rockstar", "Vice City" no nome/@ | 6 |
| "gta" sozinho (ignora GTA 5/V/Online/SA) | 4 |
| Jason, Lucia | 3 |
| Cal (com maiúscula; minúsculo vale 2, por causa da cal de construção) | 3 |

Bônus: **+4** para dois personagens diferentes juntos, **+3** para contexto de jogo ("trailer", "missão", "zerei", "cutscene"...), **+2 foto / +3 vídeo** quando já existe um sinal de peso ≥ 3.

| Sensibilidade | Bloqueia com |
|---|---|
| Alta (padrão) | ≥ 3: qualquer Jason/Lucia já esconde |
| Média | ≥ 5: nome solto precisa de contexto ou mídia |
| Baixa | ≥ 8: só menções claras |

Tweets novos ficam invisíveis até serem analisados, então o spoiler não aparece nem por um instante.

## Popup

Pelo popup dá para ligar e desligar a extensão e escolher:

- modo: borrar ou preto;
- sensibilidade;
- rigor extra com mídia;
- se os Assuntos do momento também são escondidos;
- termos extras: um por linha, com `termo=peso` para um peso diferente de 10.

O popup também mostra quantos tweets foram escondidos.

## Testes

```
node tests/detector.test.mjs
```

O script compara os casos nas três sensibilidades, mostrando score, termos encontrados e bônus de cada um.
