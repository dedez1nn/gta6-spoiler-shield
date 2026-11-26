# GTA 6 Spoiler Shield

Extensão (Manifest V3) para X/Twitter que borra ou apaga (fundo preto) tweets que falam de GTA 6 enquanto você rola o feed. Também cobre os "Assuntos do momento".

## Instalação

### Chrome, Brave e outros Chromium (Edge, Vivaldi, Opera)

1. Abra a página de extensões: `chrome://extensions`, `brave://extensions` ou `edge://extensions`.
2. Ative o **Modo do desenvolvedor** (canto superior direito).
3. Clique em **Carregar sem compactação** e selecione a pasta `src/` (onde está o `manifest.json`, não a raiz do projeto).
4. Recarregue a aba do X.
5. Opcional: fixe o ícone pelo botão de quebra-cabeça para ter o popup à mão.

A extensão fica instalada mesmo depois de fechar o navegador ou reiniciar o PC, e as configurações continuam salvas. Ela só para de funcionar se a pasta `src/` for movida ou apagada, ou se o Modo do desenvolvedor for desligado. O navegador lê os arquivos direto dessa pasta.

Depois de mudar o código: clique em ⟳ no card da extensão e recarregue a aba do X.

No Brave, se os tweets não forem borrados, confira se o Brave Shields não está bloqueando scripts no x.com.

### Firefox (128+)

1. Abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar extensão temporária...** e selecione `src/manifest.json`.
3. Recarregue a aba do X.

A extensão temporária **some quando o Firefox fecha** e precisa ser carregada de novo a cada vez que ele abre. Para atualizar depois de mudar o código, use o botão **Recarregar** na mesma página.

Se os tweets não forem borrados, clique no ícone de quebra-cabeça, abra o menu da extensão e marque **"Sempre permitir em x.com"**. No Firefox, a permissão de site de extensões MV3 às vezes vem desligada.

Para instalar de forma permanente, há duas opções:

- **Assinar pela Mozilla (grátis):** envie a extensão em [addons.mozilla.org/developers](https://addons.mozilla.org/developers/) como **não listada** ("On your own"). A assinatura é automática, ela não aparece na loja e você recebe um `.xpi` para instalar arrastando para o Firefox.
- **Sem assinatura:** só no Firefox Developer Edition ou Nightly, com `xpinstall.signatures.required` = `false` em `about:config`.

O `manifest.json` traz um ID fixo (`gta6-spoiler-shield@local`), necessário para o Firefox salvar as configurações do popup. Chrome e Brave só mostram um aviso inofensivo por causa dessa chave.

### Celular

Extensões não rodam no app do X. Como complemento, use as **palavras silenciadas** nativas (Configurações > Privacidade e segurança > Silenciar e bloquear > Palavras silenciadas). Sugestões: `GTA 6`, `GTAVI`, `GTA VI`, `Leonida`, `Jason Duval`, `Lucia Caminos`. Elas só comparam a palavra exata, sem pontuação nem regra de mídia.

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
