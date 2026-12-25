/* Languages. English is the base language: the keys are the English texts themselves.
   lang/es.js translates each key. A key can end in "##context" when the same text has two meanings. */
(function (root) {
  'use strict';
  const STORAGE_KEY = 'chollopolis-lang',
    LANGUAGES = { en: 'English', es: 'Español' };
  const web = typeof window !== 'undefined';
  let pref = web ? '' : process.env.GAME_LANG || '';
  if (web)
    try {
      pref = root.localStorage.getItem(STORAGE_KEY) || '';
    } catch {}
  if (!LANGUAGES[pref]) pref = '';
  const nav = web ? root.navigator : {},
    system =
      [...(nav.languages || []), nav.language || '']
        .map(l => String(l).slice(0, 2).toLowerCase())
        .find(l => LANGUAGES[l]) || 'en';
  const lang = pref || system,
    loc = lang === 'es' ? 'es-ES' : 'en-US',
    dictionary = lang === 'es' ? root.LANG_ES || {} : null;
  const tr = (k, ...a) =>
    ((dictionary && dictionary[k]) || k.replace(/##.*$/, '')).replace(/\{(\d)\}/g, (_, i) => a[i]);
  const fmt = (v, d) =>
    v.toLocaleString(loc, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
  const LARGE_UNITS = lang === 'es' ? [' M', ' mil M', ' B', ' mil B', ' T'] : ['M', 'B', 'T', 'Qa', 'Qi'];
  function formatNumber(x, dec) {
    // 1,234 up to ten million, then 12.50M
    if (!isFinite(x)) return '0';
    const neg = x < 0 ? '−' : '';
    x = Math.abs(x);
    if (x < 1e7) return neg + fmt(x, dec ?? (x < 100 && Math.abs(x - Math.round(x)) > 0.004 ? 2 : 0));
    let e = 6;
    for (const n of LARGE_UNITS) {
      const v = x / 10 ** e;
      if (v < 999.5) return neg + fmt(v, v < 100 ? 2 : 1) + n;
      e += 3;
    }
    return neg + x.toExponential(2).replace('.', fmt(1.1, 1)[1]);
  }
  const eur = x => {
    const n = formatNumber(Math.abs(x), x && Math.abs(x) < 100 ? 2 : undefined);
    return (x < 0 ? '−' : '') + (lang === 'es' ? n + '\u00a0€' : '€' + n);
  };
  const pct = (x, d = 0) =>
    (x * 100).toLocaleString(loc, { maximumFractionDigits: d }) + (lang === 'es' ? '\u00a0%' : '%');
  tr.lang = lang;
  tr.dec = n => String(n).replace('.', fmt(1.1, 1)[1]);
  const parseAmount = s =>
    parseFloat(lang === 'es' ? String(s).replace(/\./g, '').replace(',', '.') : String(s).replace(/,/g, '')); // for typed amounts
  root.I18n = {
    tr,
    eur,
    pct,
    formatNumber,
    parseAmount,
    lang,
    pref,
    system,
    LANGUAGES,
    setLanguage(l) {
      try {
        l ? root.localStorage.setItem(STORAGE_KEY, l) : root.localStorage.removeItem(STORAGE_KEY);
      } catch {}
    },
  };
  if (typeof module !== 'undefined') module.exports = root.I18n;
})(typeof window !== 'undefined' ? window : globalThis);
