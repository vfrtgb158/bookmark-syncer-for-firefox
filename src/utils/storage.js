// 配置与 gist 缓存统一存放在 storage.sync，便于多设备共用 token
export default {
  async setItem (key, value) {
    await browser.storage.sync.set({ [key]: value });
  },
  async getItem (key) {
    const result = await browser.storage.sync.get(key);
    return result ? result[key] : undefined;
  },
  async removeItem (key) {
    await browser.storage.sync.remove(key);
  }
};
