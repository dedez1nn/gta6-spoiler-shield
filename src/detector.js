/*
 * Detector de menções a GTA 6.
 *
 * Funciona por pontuação: cada termo encontrado soma um peso, e há bônus
 * por combinação (dois personagens juntos), por contexto de jogo
 * ("trailer", "missão", "zerei"...) e por mídia (foto/vídeo). Se a soma
 * passar do limite da sensibilidade escolhida, o tweet é bloqueado.
 *
 * Roda no navegador (globalThis.GtaDetector) e no Node (testes).
 */
(function (root) {
  'use strict';

  // Pesos: 10 = bloqueia sozinho em qualquer sensibilidade.
  //        5-6 = forte, bloqueia sozinho na sensibilidade média.
  //        2-4 = fraco/ambíguo, precisa de contexto, mídia ou combinação.
  const TERMS = [
    // --- Jogo ---
    ['grand theft auto vi', 10, 'jogo'],
    ['grand theft auto 6', 10, 'jogo'],
    ['grand theft auto six', 10, 'jogo'],
    ['leonida', 10, 'jogo'],
    ['vice city', 7, 'jogo'],
    ['rockstargames', 8, 'jogo'],
    ['rockstar games', 5, 'jogo'],
    ['rockstar', 3, 'jogo'],
    ['take two', 2, 'jogo'],

    // --- Personagens principais (nome completo) ---
    ['jason duval', 10, 'personagem'],
    ['lucia caminos', 10, 'personagem'],
    ['cal hampton', 10, 'personagem'],
    ['boobie ike', 10, 'personagem'],
    ["dre'quan priest", 10, 'personagem'],
    ["dre'quan", 7, 'personagem'],
    ['real dimez', 10, 'personagem'],
    ['bae luxe', 8, 'personagem'],
    ['raul bautista', 10, 'personagem'],
    ['brian heder', 10, 'personagem'],
    ['lori heder', 10, 'personagem'],
    ['mia caminos', 10, 'personagem'],
    ['tomas caminos', 10, 'personagem'],

    // --- Personagens secundários ---
    ['papa audacity', 8, 'personagem'],
    ['pilot pete', 6, 'personagem'],
    ['mister mangrove', 8, 'personagem'],
    ['mr mangrove', 8, 'personagem'],
    ['macca the gator', 8, 'personagem'],
    ['mother dodo', 8, 'personagem'],
    ['kordell grant', 8, 'personagem'],
    ['yasmani', 6, 'personagem'],
    ['alvan west', 6, 'personagem'],
    ['benedict halifax', 8, 'personagem'],
    ['bret vogel', 8, 'personagem'],
    ['eddie acosta', 6, 'personagem'],
    ['evelyn andrews', 5, 'personagem'],
    ['frankie delight', 8, 'personagem'],
    ['giorgio gallo', 6, 'personagem'],
    ['katerina rosselli', 8, 'personagem'],
    ['vinny capsik', 8, 'personagem'],
    ['mattia tauro', 8, 'personagem'],
    ['petra navarro', 6, 'personagem'],
    ['stefanie gates', 5, 'personagem'],
    ['cisco delgado', 6, 'personagem'],
    ['jose bermudez', 4, 'personagem'],
    ['abe gonzalez', 3, 'personagem'],
    ['andres de leon', 4, 'personagem'],
    ['dr merle', 4, 'personagem'],
    ['doctor bill', 3, 'personagem'],
    ['jay norris', 4, 'personagem'],
    ['niko bellic', 5, 'personagem'],
    ['thrillbilly', 6, 'personagem'],
    ['thrillbillies', 6, 'personagem'],

    // --- Nomes soltos (ambíguos) ---
    ['jason', 3, 'nome'],
    ['lucia', 3, 'nome'],
    ['caminos', 4, 'nome'],
    ['duval', 3, 'nome'],
    ['heder', 5, 'nome'],
    ['heders', 5, 'nome'],
    ['boobie', 4, 'nome'],
    ['bautista', 2, 'nome'],
    ['cal', 2, 'nome'],
    ['raul', 2, 'nome'],
    ['brian', 1, 'nome'],
    ['lori', 1, 'nome'],

    // --- Locais de Leonida ---
    ['port gellhorn', 8, 'local'],
    ['gellhorn', 7, 'local'],
    ['mount kalaga', 8, 'local'],
    ['kalaga', 6, 'local'],
    ['grassrivers', 8, 'local'],
    ['ambrosia', 3, 'local'],
    ['kelly county', 5, 'local'],
    ['vice dale', 7, 'local'],
    ['key lento', 6, 'local'],
    ['waning sands', 7, 'local'],
    ['buckskin swamp', 7, 'local'],
    ['cottonmouth lake', 6, 'local'],
    ['lummox county', 7, 'local'],
    ['mariana county', 5, 'local'],
    ['leonard county', 4, 'local'],
    ['shoeless keys', 6, 'local'],
    ['abismo key', 6, 'local'],
    ['maroon key', 4, 'local'],
    ['gambit bay', 5, 'local'],
    ['wetman bay', 6, 'local'],
    ['waxman island', 6, 'local'],
    ['peacock bay', 4, 'local'],
    ['pelican valley', 3, 'local'],
    ['little cuba', 2, 'local'],
    ['mile zero', 2, 'local'],
    ['vespucci', 3, 'local'],
    ['ocean beach', 2, 'local'],
    ['starlet motel', 5, 'local'],

    // --- Capítulos e missões (só os nomes distintos; genéricos ficam de fora) ---
    ['just like paradise', 7, 'missao'],
    ['tits ass drug money', 10, 'missao'],
    ['vice city baby', 10, 'missao'],
    ['top of the world ma', 8, 'missao'],
    ['boobie time', 10, 'missao'],
    ['cartel heist', 7, 'missao'],
    ['vcia', 7, 'missao'],
    ['operation savage glory', 10, 'missao'],
    ['sinfrontera', 8, 'missao'],
    ['welcome to vice city', 8, 'missao'],
    ['meet the heders', 10, 'missao'],
    ['south leonida real estate', 10, 'missao'],
    ['skunk ape', 3, 'missao'],
    ['audacity stunts', 8, 'missao'],
    ['cellerica', 6, 'missao'],
    ['cellerichain', 8, 'missao'],
    ['zorruso', 6, 'missao'],
    ['strangers and freaks', 4, 'missao'],
  ];

  // Palavras de contexto: sozinhas não bloqueiam, mas reforçam um termo
  // ambíguo ("Jason" + "trailer" quase certamente é GTA 6).
  const CONTEXT = [
    'game', 'games', 'jogo', 'jogos', 'gameplay', 'trailer', 'spoiler', 'spoilers',
    'spoilar', 'spoilado', 'missao', 'missoes', 'mission', 'missions', 'capitulo',
    'chapter', 'ending', 'zerei', 'zerado', 'zerar', 'platinei', 'campanha',
    'protagonista', 'protagonistas', 'personagem', 'personagens', 'mapa', 'map',
    'leak', 'leaks', 'vazou', 'vazamento', 'dlc', 'ps5', 'xbox', 'playstation',
    'easter egg', 'side quest', 'sidequest', 'cutscene', 'boss', 'heist', 'assalto',
    'bonnie and clyde', 'casal', 'final do jogo', 'final mission', 'ultima missao',
    'r*', 'npc', 'npcs', 'florida', 'miami',
  ];

  const SENSITIVITY = { alta: 3, media: 5, baixa: 8 };

  function normalize(s) {
    return String(s || '')
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[’‘`´]/g, "'");
  }

  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // "dre'quan priest" casa com "drequan priest", "dre quan", "#DreQuanPriest"...
  function termRegex(term) {
    const parts = normalize(term).split(/[\s'\-.]+/).filter(Boolean).map(escapeRe);
    return new RegExp('(?<![a-z0-9])' + parts.join("[\\s'\\-_.]*") + '(?![a-z0-9])');
  }

  // GTA 6 em todas as grafias: gta6, GTA VI, G.T.A 6, gta-vi, gta seis, GT4 6...
  const GTA6_RE = /(?<![a-z0-9])g\W{0,2}[t7]\W{0,2}[a4@]\W{0,3}(?:6|vi|six|seis|vl|v1)(?![a-z0-9])/;
  // "gta" sozinho, exceto quando claramente é outro jogo da série.
  const GTA_ANY_RE = /(?<![a-z0-9])gta(?![a-z0-9])(?!\W{0,3}(?:5|v|iv|4|online|sa|san andreas|3|iii|vc stories|trilogy)(?![a-z0-9]))/;
  const CAL_NAME_RE = /(?<![A-Za-z0-9])(?:Cal|CAL)(?![A-Za-z0-9])/;
  const ROCKSTAR_VI_URL = /rockstargames\.com\/(?:[a-z-]+\/)?vi\b/;

  function compile(list) {
    return list.map(([term, weight, cat]) => ({ term, weight, cat, re: termRegex(term) }));
  }

  const COMPILED_TERMS = compile(TERMS);
  const COMPILED_CONTEXT = CONTEXT.map((t) => termRegex(t));

  function parseExtraTerms(text) {
    if (!text) return [];
    return String(text)
      .split(/\r?\n|,/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => {
        const m = l.match(/^(.*?)\s*=\s*(\d+)$/);
        return m ? [m[1], Number(m[2]), 'custom'] : [l, 10, 'custom'];
      });
  }

  /**
   * @param {object} input
   * @param {string} input.text     texto do tweet (inclui citado, card, alt das imagens)
   * @param {string} [input.author] nome + @ do autor
   * @param {boolean} [input.hasImage]
   * @param {boolean} [input.hasVideo]
   * @param {object} [opts]
   * @param {'alta'|'media'|'baixa'} [opts.sensitivity]
   * @param {boolean} [opts.mediaBoost]
   * @param {Array} [opts.extraTerms] compilados via compileExtra
   */
  function analyze(input, opts = {}) {
    const text = normalize(input.text);
    const author = normalize(input.author);
    const sensitivity = opts.sensitivity in SENSITIVITY ? opts.sensitivity : 'alta';
    const threshold = SENSITIVITY[sensitivity];
    const mediaBoost = opts.mediaBoost !== false;

    const hits = [];
    let score = 0;

    if (GTA6_RE.test(text)) {
      hits.push({ term: 'gta 6', weight: 10, cat: 'jogo' });
      score += 10;
    } else if (GTA_ANY_RE.test(text)) {
      hits.push({ term: 'gta', weight: 4, cat: 'jogo' });
      score += 4;
    }
    if (ROCKSTAR_VI_URL.test(text)) {
      hits.push({ term: 'rockstargames.com/VI', weight: 10, cat: 'jogo' });
      score += 10;
    }

    const all = opts.extraTerms ? COMPILED_TERMS.concat(opts.extraTerms) : COMPILED_TERMS;
    for (const t of all) {
      if (t.re.test(text)) {
        let w = t.weight;
        // "Cal" com maiúscula é nome; "cal" minúsculo costuma ser o material.
        if (t.term === 'cal' && CAL_NAME_RE.test(String(input.text || ''))) w = 3;
        hits.push({ term: t.term, weight: w, cat: t.cat });
        score += w;
      }
    }

    // Autor: contas de fã/notícia de GTA 6 ou a própria Rockstar.
    if (author && (GTA6_RE.test(author) || /rockstar|leonida|vice ?city/.test(author))) {
      hits.push({ term: '(autor)', weight: 6, cat: 'autor' });
      score += 6;
    }

    const hasSignal = score > 0;
    const bonuses = [];

    // Dois ou mais personagens diferentes juntos ("Jason e Lucia").
    const people = new Set(
      hits.filter((h) => h.cat === 'nome' || h.cat === 'personagem').map((h) => h.term.split(' ')[0])
    );
    if (people.size >= 2) {
      score += 4;
      bonuses.push('combinacao');
    }

    if (hasSignal && COMPILED_CONTEXT.some((re) => re.test(text))) {
      score += 3;
      bonuses.push('contexto');
    }

    const maxWeight = hits.reduce((m, h) => Math.max(m, h.weight), 0);
    if (maxWeight >= 3 && mediaBoost && (input.hasImage || input.hasVideo)) {
      score += input.hasVideo ? 3 : 2;
      bonuses.push(input.hasVideo ? 'video' : 'foto');
    }

    const categories = [...new Set(hits.map((h) => h.cat))];
    return { block: score >= threshold, score, threshold, hits, bonuses, categories };
  }

  function compileExtra(text) {
    return compile(parseExtraTerms(text));
  }

  const api = { analyze, normalize, compileExtra, SENSITIVITY, TERMS, CONTEXT };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GtaDetector = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
