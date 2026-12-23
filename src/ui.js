// 页面内确认框与轻提示：替代 Firefox 中不可用的 window.confirm / window.alert
import { get as i18nGet } from './utils/i18n.js';

let maskEl = null;
let toastEl = null;
let toastTimer = null;

function getMask () {
  if (maskEl) return maskEl;
  maskEl = document.createElement('div');
  maskEl.className = 'bs-mask';
  maskEl.hidden = true;
  document.body.appendChild(maskEl);
  return maskEl;
}

function createButton (text, primary) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = primary ? 'bs-action bs-action-primary' : 'bs-action';
  btn.textContent = text;
  return btn;
}

export function confirmDialog (message) {
  return new Promise(resolve => {
    const mask = getMask();
    mask.innerHTML = '';

    const dialog = document.createElement('div');
    dialog.className = 'bs-dialog';

    const msg = document.createElement('p');
    msg.className = 'bs-dialog-msg';
    msg.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'bs-dialog-actions';

    const done = value => {
      mask.hidden = true;
      mask.innerHTML = '';
      resolve(value);
    };

    const okBtn = createButton(i18nGet('confirm') || 'OK', true);
    const cancelBtn = createButton(i18nGet('cancel') || 'Cancel', false);
    okBtn.addEventListener('click', () => done(true));
    cancelBtn.addEventListener('click', () => done(false));

    actions.append(okBtn, cancelBtn);
    dialog.append(msg, actions);
    mask.append(dialog);
    mask.hidden = false;
  });
}

export function toast (message, duration = 2500) {
  if (!toastEl) {
    toastEl = document.createElement('div');
    toastEl.className = 'bs-toast';
    toastEl.hidden = true;
    document.body.appendChild(toastEl);
  }
  toastEl.textContent = message;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.hidden = true;
  }, duration);
}
