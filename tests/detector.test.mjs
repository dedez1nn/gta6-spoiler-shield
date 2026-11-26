// Roda com: node tests/detector.test.mjs
// Cada caso diz o que se espera em cada sensibilidade: [alta, media, baixa]. B = bloqueia, - = passa.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const D = require('../src/detector.js');

const cases = [
  // Menções diretas
  ['GTA 6 tá incrível, que jogo', {}, 'BBB'],
  ['gta vi gameplay vazou', {}, 'BBB'],
  ['G.T.A. 6 no fim de semana', {}, 'BBB'],
  ['#GTA6 #RockstarGames', {}, 'BBB'],
  ['GTAVI é goty', {}, 'BBB'],
  ['Grand Theft Auto VI', {}, 'BBB'],
  ['olha esse print de Leonida', {}, 'BBB'],
  ['https://www.rockstargames.com/VI/news', {}, 'BBB'],
  // Personagens
  ['Jason Duval é muito carismático', {}, 'BBB'],
  ['#LuciaCaminos rainha', {}, 'BBB'],
  ['Jason e Lucia são o melhor casal', {}, 'BBB'],
  ['não acredito no que o Cal fez no final', {}, 'B--'],
  ['o Cal é muito engraçado no jogo', {}, 'BB-'],
  ['Dre\'Quan e Boobie numa cutscene', {}, 'BBB'],
  ['Lucia nessa missão 😭', {}, 'BB-'],
  ['Lucia', { hasImage: true }, 'BB-'],
  ['Jason', { hasVideo: true }, 'BB-'],
  // Locais e missões
  ['to perdido em Port Gellhorn', {}, 'BBB'],
  ['Mount Kalaga de moto é lindo', {}, 'BBB'],
  ['acabei Boobie Time agora', {}, 'BBB'],
  ['Vice City é a melhor cidade', {}, 'BB-'],
  // gta genérico
  ['gta tá muito bom', {}, 'B--'],
  ['gta 5 ainda é bom', {}, '---'],
  ['GTA Online fora do ar', {}, '---'],
  // Autor
  ['olha isso', { author: 'GTA 6 News @GTAVInews' }, 'BB-'],
  ['olha isso', { author: 'GTA 6 News @GTAVInews', hasVideo: true }, 'BBB'],
  // Falsos positivos que NÃO devem bloquear
  ['Jason Momoa no novo filme', {}, 'B--'], // alta bloqueia qualquer Jason (pedido do usuário)
  ['Santa Lucia é uma ilha do Caribe', {}, 'B--'],
  ['comprei cal pra pintar o muro', {}, '---'],
  ['caminhão de cal virou na estrada', { hasImage: true }, '---'],
  ['Brian May tocou demais ontem', {}, '---'],
  ['bom dia pessoal, café passado', {}, '---'],
  ['lançou o trailer do filme novo', { hasVideo: true }, '---'],
  ['ambrosia é o doce da minha vó', {}, 'B--'],
];

const levels = ['alta', 'media', 'baixa'];
let fail = 0;
const rows = [];
for (const [text, extra, expect] of cases) {
  const got = levels
    .map((s) => (D.analyze({ text, ...extra }, { sensitivity: s }).block ? 'B' : '-'))
    .join('');
  const r = D.analyze({ text, ...extra }, { sensitivity: 'alta' });
  const ok = got === expect;
  if (!ok) fail++;
  rows.push(
    `${ok ? '✓' : '✗'} ${got} ${ok ? '   ' : '≠' + expect} score=${String(r.score).padStart(2)} ` +
      `[${r.hits.map((h) => h.term).join(', ')}${r.bonuses.length ? ' +' + r.bonuses.join('+') : ''}] ` +
      `${text}${Object.keys(extra).length ? ' ' + JSON.stringify(extra) : ''}`
  );
}
console.log('     alta/média/baixa');
console.log(rows.join('\n'));
console.log(`\n${cases.length - fail}/${cases.length} ok`);
process.exit(fail ? 1 : 0);
