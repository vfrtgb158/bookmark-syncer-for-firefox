// 语言：默认跟随浏览器（browser.i18n），也可在设置里手动指定
import storage from './storage.js';

const OPTIONS_NAME = 'options';
const SUPPORTED_LANGS = ['auto', 'zh', 'en'];

let currentLanguage = 'auto';
let dict = null;

export function getLanguage () {
  return currentLanguage;
}

export async function init () {
  try {
    const raw = await storage.getItem(OPTIONS_NAME);
    const opts = raw ? JSON.parse(raw) : null;
    const value = opts && opts.lang;
    currentLanguage = SUPPORTED_LANGS.includes(value) ? value : 'auto';
  } catch (e) {
    currentLanguage = 'auto';
  }
  if (currentLanguage !== 'auto') {
    await loadDict(currentLanguage);
  }
  return currentLanguage;
}

async function loadDict (locale) {
  if (dict && dict.locale === locale) return dict.messages;
  const res = await fetch(browser.runtime.getURL(`_locales/${locale}/messages.json`));
  const messages = await res.json();
  dict = { locale, messages };
  return messages;
}

// 手动指定语言时，按 messages.json 的 placeholders 替换 $NAME$
function applyPlaceholders (text, placeholders, args) {
  if (!placeholders || !args) return text;
  return Object.entries(placeholders).reduce((result, [name, def]) => {
    const index = Number(String(def.content).replace('$', '')) - 1;
    const value = args[index] == null ? '' : String(args[index]);
    return result.replace(new RegExp(`\\$${name}\\$`, 'gi'), value);
  }, text);
}

export function get (key, args) {
  if (currentLanguage === 'auto' || !dict) {
    return browser.i18n.getMessage(key, args) || '';
  }
  const entry = dict.messages[key];
  if (!entry) return '';
  return applyPlaceholders(entry.message, entry.placeholders, args);
}

// data-i18n 中的中划线占位符统一转成下划线，与 _locales 的 key 保持一致
const toKey = key => key.replace(/-/g, '_');

export function replace () {
  const els = document.querySelectorAll('[data-i18n]');
  Array.from(els).forEach(el => {
    el.innerText = get(toKey(el.getAttribute('data-i18n')));
  });
}
