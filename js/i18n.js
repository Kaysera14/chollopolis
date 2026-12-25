/* Idiomas. El inglés es el idioma base: las claves son los propios textos en inglés.
   es.js traduce cada clave. Una clave puede llevar «##contexto» si el mismo texto tiene dos sentidos. */
(function (root) {
  'use strict';
  const CLAVE = 'chollopolis-lang', LISTA = { en: 'English', es: 'Español' };
  const web = typeof window !== 'undefined';
  let pref = web ? '' : process.env.GAME_LANG || ''; if (web) try { pref = root.localStorage.getItem(CLAVE) || ''; } catch { }
  if (!LISTA[pref]) pref = '';
  const nav = web ? root.navigator : {}, sistema = [...(nav.languages || []), nav.language || ''].map(l => String(l).slice(0, 2).toLowerCase()).find(l => LISTA[l]) || 'en';
  const lang = pref || sistema, loc = lang === 'es' ? 'es-ES' : 'en-US', dic = lang === 'es' ? root.IDIOMA_ES || {} : null;
  const tr = (k, ...a) => (dic && dic[k] || k.replace(/##.*$/, '')).replace(/\{(\d)\}/g, (_, i) => a[i]);
  const fmt = (v, d) => v.toLocaleString(loc, { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
  const GRANDES = lang === 'es' ? [' M', ' mil M', ' B', ' mil B', ' T'] : ['M', 'B', 'T', 'Qa', 'Qi'];
  function cifra(x, dec) { // 1,234 hasta diez millones; después, 12.50M
    if (!isFinite(x)) return '0'; const neg = x < 0 ? '−' : ''; x = Math.abs(x);
    if (x < 1e7) return neg + fmt(x, dec ?? (x < 100 && Math.abs(x - Math.round(x)) > .004 ? 2 : 0));
    let e = 6; for (const n of GRANDES) { const v = x / 10 ** e; if (v < 999.5) return neg + fmt(v, v < 100 ? 2 : 1) + n; e += 3; }
    return neg + x.toExponential(2).replace('.', fmt(1.1, 1)[1]);
  }
  const eur = x => { const n = cifra(Math.abs(x), x && Math.abs(x) < 100 ? 2 : undefined); return (x < 0 ? '−' : '') + (lang === 'es' ? n + '\u00a0€' : '€' + n); };
  const pct = (x, d = 0) => (x * 100).toLocaleString(loc, { maximumFractionDigits: d }) + (lang === 'es' ? '\u00a0%' : '%');
  tr.lang = lang; tr.dec = n => String(n).replace('.', fmt(1.1, 1)[1]);
  const lee = s => parseFloat(lang === 'es' ? String(s).replace(/\./g, '').replace(',', '.') : String(s).replace(/,/g, '')); // lo que se teclea
  root.I18n = { tr, eur, pct, cifra, lee, lang, pref, sistema, LISTA, fija(l) { try { l ? root.localStorage.setItem(CLAVE, l) : root.localStorage.removeItem(CLAVE); } catch { } } };
  if (typeof module !== 'undefined') module.exports = root.I18n;
})(typeof window !== 'undefined' ? window : globalThis);
