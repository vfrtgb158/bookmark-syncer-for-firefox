import { toast } from './ui.js';
import options from './utils/options.js';
import { get as i18nGet, init as i18nInit, replace as i18nReplace } from './utils/i18n.js';

function setOptions (options = {}) {
  const opts = { ...options };
  const fields = Array.from(document.querySelectorAll('#options-wrapper input, #options-wrapper select'));
  fields.forEach(field => {
    if (field.type === 'radio') {
      field.checked = field.value === opts[field.name];
      return;
    }
    field.value = opts[field.name] || field.value;
  });
}

async function updateOptions (opts) {
  await options.update(opts);
  await i18nInit();
  i18nReplace();
  toast(i18nGet('OPTIONS_UPDATED'));
}

function save () {
  const form = document.getElementById('options-wrapper');
  const entries = new FormData(form).entries();
  let emptyField = '';
  const opts = Array.from(entries).reduce((acc, [name, value]) => {
    if (!value) {
      emptyField = name;
      return acc;
    }
    acc[name] = value;
    return acc;
  }, {});
  if (emptyField) {
    window.alert(`${i18nGet('CHECK_INPUT')}: ${emptyField}`);
    return;
  }
  updateOptions(opts).catch(err => window.alert((err && err.message) || String(err)));
}

window.addEventListener('click', e => {
  const saveBtn = e.target.closest && e.target.closest('.save-btn');
  if (saveBtn) save();
});

(async function () {
  await i18nInit();
  i18nReplace();
  try {
    await options.fetch();
    setOptions(options.options);
  } catch (e) {
    window.alert(e.message);
  }
})();
