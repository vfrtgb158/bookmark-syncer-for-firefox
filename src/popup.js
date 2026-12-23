import { bookmarkSync, describeResult } from './core/bookmarkSync.js';
import { HOME_PAGE } from './utils/constant.js';
import { get as i18nGet, init as i18nInit, replace as i18nReplace } from './utils/i18n.js';
import { confirmDialog, toast } from './ui.js';

// 与后台保持一个端口：同步在后台跑，popup 关闭时由后台发系统通知
const port = browser.runtime.connect({ name: 'popup' });
const pending = new Map();
let seq = 0;

// 语言设置（跟随浏览器 / 手动指定）就绪后再渲染文案
const ready = i18nInit().then(() => i18nReplace());

port.onMessage.addListener(({ id, result }) => {
  const done = pending.get(id);
  if (done) {
    pending.delete(id);
    done(result);
  }
});

function request (action, options) {
  const id = `${action}-${++seq}`;
  return new Promise(resolve => {
    pending.set(id, resolve);
    port.postMessage({ id, action, options });
  });
}

async function handle (task) {
  try {
    await ready;
    await task();
  } catch (e) {
    toast((e && e.message) || String(e));
  }
}

async function syncFromRemote () {
  if (!(await confirmDialog(i18nGet('SYNC_FROM_REMOTE_WRN')))) return;
  let result = await request('syncFromRemote');
  // 远端书签为空时由后台返回，需二次确认后再强制同步（避免重复下载远端数据）
  if (result.status === 'confirm-empty') {
    if (!(await confirmDialog(i18nGet('remote_empty_confirm')))) return;
    result = await request('syncFromRemote', { force: true });
  }
  toast(describeResult(result));
}

async function syncToRemote () {
  if (!(await confirmDialog(i18nGet('SYNC_TO_REMOTE_WRN')))) return;
  const local = await bookmarkSync.inspectLocal();
  if (local.empty && !(await confirmDialog(i18nGet('local_empty_confirm')))) return;
  toast(describeResult(await request('syncToRemote')));
}

async function clearLocal () {
  if (!(await confirmDialog(i18nGet('clear_local_confirm')))) return;
  toast(describeResult(await request('clearLocal')));
}

const ACTIONS = {
  'sync-from-remote': syncFromRemote,
  'sync-to-remote': syncToRemote,
  'clear-local': clearLocal,
  'show-options': () => browser.runtime.openOptionsPage(),
  'help': () => browser.tabs.create({ url: HOME_PAGE })
};

window.addEventListener('click', e => {
  const item = e.target.closest && e.target.closest('.bs-btn');
  if (!item) return;
  const action = ACTIONS[item.getAttribute('name')];
  if (!action) return;
  handle(action);
});
