// 后台脚本：同步在这里执行，popup 关闭也不会中断（否则会留下半份数据造成重复）
import { bookmarkSync, describeResult } from './core/bookmarkSync.js';
import { init as i18nInit } from './utils/i18n.js';

// 语言设置就绪后再生成通知文案
const ready = i18nInit();

const HANDLERS = {
  syncFromRemote: opts => bookmarkSync.syncFromRemote(Boolean(opts && opts.force)),
  syncToRemote: () => bookmarkSync.syncToRemote(),
  clearLocal: () => bookmarkSync.clearLocal()
};

async function run (action, opts) {
  const handler = HANDLERS[action];
  if (!handler) return { action, status: 'error', message: `unknown action: ${action}` };
  try {
    return await handler(opts);
  } catch (e) {
    return { action, status: 'error', message: (e && e.message) || String(e) };
  }
}

async function notify (result) {
  await ready;
  const message = describeResult(result);
  if (!message) return;
  browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('icon/48.png'),
    title: 'Bookmark Syncer',
    message
  });
}

browser.runtime.onConnect.addListener(port => {
  if (port.name !== 'popup') return;
  // popup 关掉后端口会断开，此时改用系统通知反馈结果
  let alive = true;
  port.onDisconnect.addListener(() => { alive = false; });
  port.onMessage.addListener(async msg => {
    const result = await run(msg.action, msg.options);
    if (alive) {
      port.postMessage({ id: msg.id, result });
    } else {
      notify(result);
    }
  });
});
