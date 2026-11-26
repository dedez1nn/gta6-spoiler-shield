const DEFAULTS = {
  enabled: true,
  mode: 'blur',
  sensitivity: 'alta',
  mediaBoost: true,
  trends: true,
  extraTerms: '',
};

const HINTS = {
  alta: 'Qualquer menção a Jason, Lucia, "gta" ou um local já esconde.',
  media: 'Nomes soltos precisam de contexto (trailer, missão...) ou mídia.',
  baixa: 'Só esconde menções claras: "GTA 6", nome completo, Leonida.',
};

const $ = (id) => document.getElementById(id);

function paint(s) {
  $('enabled').checked = s.enabled;
  $('mediaBoost').checked = s.mediaBoost;
  $('trends').checked = s.trends;
  if (document.activeElement !== $('extraTerms')) $('extraTerms').value = s.extraTerms;
  document.querySelectorAll('.seg').forEach((seg) => {
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === s[seg.dataset.key]));
  });
  $('sensHint').textContent = HINTS[s.sensitivity];
}

const save = (patch) => chrome.storage.sync.set(patch);

chrome.storage.sync.get(DEFAULTS, paint);
chrome.storage.onChanged.addListener((_, area) => {
  if (area === 'sync') chrome.storage.sync.get(DEFAULTS, paint);
  if (area === 'local') showCount();
});

['enabled', 'mediaBoost', 'trends'].forEach((k) => $(k).addEventListener('change', (e) => save({ [k]: e.target.checked })));

document.querySelectorAll('.seg').forEach((seg) =>
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) save({ [seg.dataset.key]: b.dataset.v });
  })
);

let t;
$('extraTerms').addEventListener('input', (e) => {
  clearTimeout(t);
  t = setTimeout(() => save({ extraTerms: e.target.value }), 400);
});

function showCount() {
  chrome.storage.local.get({ blockedCount: 0 }, (r) => {
    $('count').textContent = `${r.blockedCount} tweet${r.blockedCount === 1 ? '' : 's'} escondido${r.blockedCount === 1 ? '' : 's'}`;
  });
}
showCount();
$('reset').addEventListener('click', () => chrome.storage.local.set({ blockedCount: 0 }));
