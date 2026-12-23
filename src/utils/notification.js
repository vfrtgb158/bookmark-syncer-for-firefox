// Firefox 的 popup / 后台页面不支持 window.alert，统一改用页面内浮层提示
import { toast } from '../ui.js';

export async function showNotification (msg) {
  toast(msg);
}
