import options from './options.js';
import { get as i18nGet } from './i18n.js';
import { GITHUB_URL, GITEE_URL } from './constant.js';

let resolve, reject, store, access_token;

const isInit = new Promise((r, j) => {
  resolve = r;
  reject = j;
});

async function init () {
  try {
    const opts = await options.fetch();
    store = opts.store;
    access_token = opts.access_token;
    resolve();
  } catch (e) {
    reject(e);
  }
}

init();
// 未配置时 init 会 reject，调用方 await 时仍能拿到错误，这里只是避免 unhandled rejection 噪音
isInit.catch(() => {});

const commonHeaders = () => ({
  'Content-Type': 'application/json;charset=UTF-8',
  'Authorization': `token ${access_token || ''}`,
  'Accept': store === 'github' ? 'application/vnd.github.v3+json' : 'application/json'
});

// Gitee 仅支持通过 query 参数鉴权，Github 走 Authorization 头
const getUrl = url => {
  const full = (store === 'github' ? GITHUB_URL : GITEE_URL) + url;
  if (store === 'github' || !access_token) return full;
  const sep = full.includes('?') ? '&' : '?';
  return `${full}${sep}access_token=${encodeURIComponent(access_token)}`;
};

export const isGithub = () => store === 'github';

const handleResponse = response => {
  const isSuccess = /^2\d{2}/.test(response.status + '');
  if (isSuccess) return response;
  if (response.status === 404) throw new Error(i18nGet('GIST_NOT_FOUND'));
  throw new Error(response.statusText || `HTTP ${response.status}`);
};

export default {
  async get (url, customHeaders = {}) {
    await isInit;
    return fetch(getUrl(url), {
      method: 'GET',
      headers: {
        ...commonHeaders(),
        ...customHeaders
      }
    }).then(handleResponse);
  },
  async post (url, data, customHeaders = {}) {
    await isInit;
    return fetch(getUrl(url), {
      method: 'POST',
      body: JSON.stringify(data),
      headers: {
        ...commonHeaders(),
        ...customHeaders
      }
    }).then(handleResponse);
  },
  async patch (url, data, customHeaders = {}) {
    await isInit;
    return fetch(getUrl(url), {
      method: 'PATCH',
      body: data,
      headers: {
        ...commonHeaders(),
        ...customHeaders
      }
    }).then(handleResponse);
  }
};
