import storage from './storage.js';
import options from './options.js';
import $api, { isGithub } from './api.js';
import { GIST_DESC, FILE_NAME } from './constant.js';

const Gist = {
  gist: null,
  async getGist () {
    if (this.gist) return this.gist;
    let gist = await storage.getItem('gist');
    gist = gist && JSON.parse(gist);
    if (gist) {
      this.gist = gist;
      return gist;
    }
    return await this.createGist();
  },
  async setGist (gist) {
    if (!gist) {
      this.gist = null;
      await storage.removeItem('gist');
      return;
    }
    // 仅缓存元信息，避免 sync 存储超限
    delete gist.files;
    delete gist.history;
    this.gist = gist;
    await storage.setItem('gist', JSON.stringify(gist));
  },
  async createGist () {
    // 先查询 gist 是否已存在
    const gists = await this.fetchGists();
    const gist = gists.find(g => g.files && g.files[FILE_NAME]);
    if (gist) {
      await this.setGist(gist);
      return gist;
    }
    // see: https://docs.github.com/en/rest/reference/gists#create-a-gist
    return await $api.post('/gists', {
      description: GIST_DESC,
      files: {
        [FILE_NAME]: {
          content: '{}'
        }
      },
      public: false
    }).then(async res => {
      if (res.status !== 201) throw new Error(res.statusText);
      const created = await res.json();
      await this.setGist(created);
      return created;
    });
  },
  async update (content) {
    const gist = await this.getGist();
    // see: https://docs.github.com/en/rest/reference/gists#update-a-gist
    const data = {
      files: {
        [FILE_NAME]: {
          content: !isGithub() ? encodeURIComponent(content) : content
        }
      }
    };
    return await $api.patch(`/gists/${gist.id}`, JSON.stringify(data))
      .then(async res => {
        if (res.status !== 200) throw new Error(res.statusText);
        const updated = await res.json();
        await this.setGist(updated);
        return updated;
      });
  },
  async fetch () {
    const gist = await this.getGist();
    // see: https://docs.github.com/en/rest/reference/gists#get-a-gist
    const res = await $api.get(`/gists/${gist.id}`);
    const data = await res.json();
    if (!data) return null;
    const gistFile = data.files[FILE_NAME];
    if (!gistFile) return null;
    // 文件过大时内容会被截断，需要走 raw_url 下载
    const fileContent = gistFile.truncated
      ? await fetch(gistFile.raw_url).then(r => r.text())
      : gistFile.content;
    if (!fileContent) return null;
    return JSON.parse(isGithub() ? fileContent : decodeURIComponent(fileContent));
  },
  async fetchGists () {
    // see: https://docs.github.com/en/rest/reference/gists#list-gists-for-the-authenticated-user
    return await $api.get('/gists').then(res => res.json());
  },
  async reset () {
    this.gist = null;
    await storage.removeItem('gist');
  }
};

options.onChange(Gist.reset.bind(Gist));

export default Gist;
