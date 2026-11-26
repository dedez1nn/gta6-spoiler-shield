/*
 * Content script do X/Twitter.
 *
 * Tweets novos (rolagem, timeline carregando, tweet abrindo) ficam
 * invisíveis via CSS até serem analisados. Isso evita o "flash" do
 * spoiler antes do borrão. Depois da análise, o tweet é liberado
 * (data-gss="ok") ou bloqueado (data-gss="blocked").
 */
(() => {
  'use strict';

  const D = globalThis.GtaDetector;
  const html = document.documentElement;
  html.classList.add('gss-on');

  const DEFAULTS = {
    enabled: true,
    mode: 'blur', // 'blur' | 'black'
    sensitivity: 'alta',
    mediaBoost: true,
    trends: true,
    extraTerms: '',
  };

  let settings = { ...DEFAULTS };
  let extraCompiled = [];
  const revealed = new Set(); // assinaturas de tweets que o usuário escolheu ver
  const cache = new WeakMap(); // elemento -> { sig, result }

  const TWEET_SEL = 'article[data-testid="tweet"]';
  const TREND_SEL = '[data-testid="trend"]';

  const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;

  // ---------- coleta de texto ----------

  function collectText(el) {
    const parts = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(n) {
        if (n.nodeType === 1) {
          if (n.classList.contains('gss-overlay')) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let n;
    while ((n = walker.nextNode())) parts.push(n.nodeValue);
    // alt das imagens (às vezes descrevem o print), links externos e emojis em <img>
    el.querySelectorAll('img[alt]').forEach((img) => {
      if (img.alt && img.alt !== 'Image' && img.alt !== 'Imagem') parts.push(img.alt);
    });
    el.querySelectorAll('a[href]').forEach((a) => {
      const h = a.getAttribute('href');
      if (h && /^https?:/.test(h) && !/t\.co\//.test(h)) parts.push(h);
      if (h && h.startsWith('/hashtag/')) parts.push('#' + decodeURIComponent(h.slice(9).split('?')[0]));
    });
    return parts.join(' ');
  }

  function mediaInfo(el) {
    const hasVideo = !!el.querySelector(
      'video, [data-testid="videoPlayer"], [data-testid="videoComponent"], [data-testid="playButton"]'
    );
    const hasImage =
      !!el.querySelector('[data-testid="tweetPhoto"], [data-testid="card.layoutLarge.media"], [data-testid="card.layoutSmall.media"]') ||
      !!el.querySelector('img[src*="pbs.twimg.com/media"], img[src*="pbs.twimg.com/card_img"]');
    return { hasVideo, hasImage };
  }

  // ---------- UI de bloqueio ----------

  const CAT_LABEL = {
    jogo: 'GTA 6',
    personagem: 'personagem',
    nome: 'nome',
    local: 'local',
    missao: 'missão/capítulo',
    autor: 'conta de GTA',
    custom: 'termo seu',
  };

  function reasonText(result) {
    const cats = result.categories.map((c) => CAT_LABEL[c] || c);
    const extra = result.bonuses
      .filter((b) => b === 'video' || b === 'foto')
      .map((b) => (b === 'video' ? 'vídeo' : 'foto'));
    return [...new Set(cats.concat(extra))].join(' · ');
  }

  function ensureOverlay(el, result, sig, compact) {
    let ov = el.querySelector(':scope > .gss-overlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'gss-overlay' + (compact ? ' gss-compact' : '');
      ov.innerHTML =
        '<div class="gss-box">' +
        '<div class="gss-title">Possível spoiler de GTA 6</div>' +
        '<div class="gss-reason"></div>' +
        '<button type="button" class="gss-btn">Mostrar mesmo assim</button>' +
        '</div>';
      const stop = (e) => {
        e.stopPropagation();
      };
      ov.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.target.closest('.gss-btn')) {
          revealed.add(sig);
          el.setAttribute('data-gss', 'revealed');
          ov.remove();
        }
      });
      ov.addEventListener('mousedown', stop);
      ov.addEventListener('pointerdown', stop);
      el.appendChild(ov);
    }
    ov.querySelector('.gss-reason').textContent = reasonText(result);
    return ov;
  }

  function silenceVideos(el) {
    el.querySelectorAll('video').forEach((v) => {
      try {
        v.pause();
        v.muted = true;
      } catch (_) {}
      if (!v.__gssHooked) {
        v.__gssHooked = true;
        v.addEventListener('play', () => {
          if (el.getAttribute('data-gss') === 'blocked') v.pause();
        });
      }
    });
  }

  // ---------- processamento ----------

  let blockedSinceFlush = 0;

  function signature(text, media) {
    return text.length + '|' + (media.hasVideo ? 'v' : '') + (media.hasImage ? 'i' : '') + '|' + text.slice(0, 300);
  }

  function processEl(el, compact) {
    try {
      if (!settings.enabled) {
        el.setAttribute('data-gss', 'ok');
        return;
      }
      const text = collectText(el);
      const media = compact ? { hasImage: false, hasVideo: false } : mediaInfo(el);
      const sig = signature(text, media);
      const prev = cache.get(el);
      if (prev && prev.sig === sig) {
        if (el.getAttribute('data-gss') === 'blocked') silenceVideos(el);
        return;
      }

      const userName = compact ? '' : (el.querySelector('[data-testid="User-Name"]') || {}).textContent || '';
      const result = D.analyze(
        { text, author: userName, ...media },
        { sensitivity: settings.sensitivity, mediaBoost: settings.mediaBoost, extraTerms: extraCompiled }
      );
      cache.set(el, { sig, result });

      if (result.block && !revealed.has(sig)) {
        const wasBlocked = el.getAttribute('data-gss') === 'blocked';
        el.setAttribute('data-gss', 'blocked');
        el.setAttribute('data-gss-mode', settings.mode);
        ensureOverlay(el, result, sig, compact);
        silenceVideos(el);
        if (!wasBlocked) blockedSinceFlush++;
      } else {
        el.setAttribute('data-gss', result.block ? 'revealed' : 'ok');
        const ov = el.querySelector(':scope > .gss-overlay');
        if (ov) ov.remove();
      }
      if (globalThis.__GSS_DEBUG) el.setAttribute('data-gss-score', result.score + '/' + result.threshold);
    } catch (err) {
      console.warn('[gta6-shield] erro ao analisar', err);
      el.setAttribute('data-gss', 'ok');
    }
  }

  function scanAll(force) {
    if (force) {
      document.querySelectorAll(TWEET_SEL + ',' + TREND_SEL).forEach((el) => cache.delete(el));
    }
    document.querySelectorAll(TWEET_SEL).forEach((el) => processEl(el, false));
    if (settings.trends) document.querySelectorAll(TREND_SEL).forEach((el) => processEl(el, true));
    else
      document.querySelectorAll(TREND_SEL).forEach((el) => {
        el.setAttribute('data-gss', 'ok');
        const ov = el.querySelector(':scope > .gss-overlay');
        if (ov) ov.remove();
      });
  }

  const pending = new Set();
  let scheduled = false;

  function queue(el) {
    pending.add(el);
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(flush);
    }
  }

  function flush() {
    scheduled = false;
    const items = [...pending];
    pending.clear();
    for (const el of items) {
      if (!el.isConnected) continue;
      const isTrend = el.matches(TREND_SEL);
      if (isTrend && !settings.trends) {
        el.setAttribute('data-gss', 'ok');
        continue;
      }
      processEl(el, isTrend);
    }
  }

  function handleNode(node) {
    if (node.nodeType !== 1) {
      node = node.parentElement;
      if (!node) return;
    }
    if (node.classList && node.classList.contains('gss-overlay')) return;
    const owner = node.closest(TWEET_SEL + ',' + TREND_SEL);
    if (owner) queue(owner);
    if (node.querySelectorAll) node.querySelectorAll(TWEET_SEL + ',' + TREND_SEL).forEach(queue);
  }

  const observer = new MutationObserver((muts) => {
    for (const m of muts) {
      if (m.type === 'characterData') {
        handleNode(m.target);
        continue;
      }
      if (m.target.closest && m.target.closest('.gss-overlay')) continue;
      let relevant = false;
      for (const n of m.addedNodes) {
        if (n.nodeType === 1 && n.classList.contains('gss-overlay')) continue;
        relevant = true;
        handleNode(n);
      }
      if (!relevant && m.removedNodes.length) handleNode(m.target);
      if (relevant) handleNode(m.target);
    }
  });

  observer.observe(html, { childList: true, subtree: true, characterData: true });

  // ---------- configurações ----------

  function applySettings(s) {
    settings = { ...DEFAULTS, ...s };
    extraCompiled = D.compileExtra(settings.extraTerms);
    html.classList.toggle('gss-on', settings.enabled);
    html.classList.toggle('gss-trends', !!settings.trends);
    html.setAttribute('data-gss-mode', settings.mode);
    scanAll(true);
  }

  function flushStats() {
    if (!blockedSinceFlush || !hasChrome) return;
    const n = blockedSinceFlush;
    blockedSinceFlush = 0;
    chrome.storage.local.get({ blockedCount: 0 }, (r) => {
      chrome.storage.local.set({ blockedCount: (r.blockedCount || 0) + n });
    });
  }
  setInterval(flushStats, 3000);

  if (hasChrome) {
    chrome.storage.sync.get(DEFAULTS, applySettings);
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync') return;
      const next = { ...settings };
      for (const k in changes) next[k] = changes[k].newValue;
      applySettings(next);
    });
  } else {
    applySettings(globalThis.__GSS_SETTINGS || {});
  }

  // API de depuração (usada nos testes no navegador)
  globalThis.__GSS = {
    rescan: () => scanAll(true),
    set: (s) => applySettings({ ...settings, ...s }),
    stats: () => ({
      tweets: document.querySelectorAll(TWEET_SEL).length,
      blocked: document.querySelectorAll(TWEET_SEL + '[data-gss="blocked"]').length,
      trendsBlocked: document.querySelectorAll(TREND_SEL + '[data-gss="blocked"]').length,
    }),
    explain: (el) => (cache.get(el) || {}).result,
  };
})();
