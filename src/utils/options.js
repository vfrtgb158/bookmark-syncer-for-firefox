import storage from './storage.js';
import { get as i18nGet } from './i18n.js';

const OPTIONS_NAME = 'options';

const OPTS = {
  options: null,
  changeCbs: [],
  async fetch () {
    if (this.options) return this.options;
    const raw = await storage.getItem(OPTIONS_NAME);
    if (raw) {
      this.options = JSON.parse(raw);
      return this.options;
    }
    throw new Error(i18nGet('NO_OPTIONS_MSG'));
  },
  async update (options) {
    if (!options) return;
    // 只有存储服务 / token 变化才需要让下游（如 gist 缓存）失效，切语言不影响
    const prev = this.options;
    const credentialsChanged = prev && (prev.store !== options.store || prev.access_token !== options.access_token);
    if (credentialsChanged) {
      this.changeCbs.forEach(cb => cb && cb());
    }
    this.options = options;
    await storage.setItem(OPTIONS_NAME, JSON.stringify(options));
  },
  async clear () {
    this.options = null;
    await storage.removeItem(OPTIONS_NAME);
  },
  onChange (cb) {
    if (typeof cb === 'function') this.changeCbs.push(cb);
  }
};

OPTS.fetch().catch(() => {});

export default OPTS;
