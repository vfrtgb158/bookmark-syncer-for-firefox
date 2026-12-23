// 书签树读写：全部使用 Promise 版 browser API
import { TOOLBAR_IDS } from './constant.js';

// 兼容 Chromium（缺省 type，用 url/children 判断）与 Firefox（type 为字符串）的节点结构
export function isFolder (node) {
  if (node.type === 'folder' || node.type === 2) return true;
  if (node.type === 'bookmark' || node.type === 1) return false;
  return Boolean(node.children) || !node.url;
}

export default {
  isFolder,
  async getTree () {
    return await browser.bookmarks.getTree();
  },
  // 书签栏节点（本地树 / 远端 JSON 树均适用）
  findToolbar (root) {
    const children = (root && root.children) || [];
    return children.find(node => TOOLBAR_IDS.includes(node.id)) || children[0];
  },
  async getToolbar () {
    const [root] = await this.getTree();
    return this.findToolbar(root);
  },
  // 上传前转成 Chromium(Edge) 完全同构的结构，否则 Edge 端会出错：
  // 1) Edge 端固定取根节点 children[0] 当书签栏 -> Firefox 的 children[0] 是「书签菜单」
  // 2) Edge 端拿远端书签栏节点的 id 当本地 parentId -> 必须是从 "1" 开始的 Chromium 式 id
  // 3) 去掉 Firefox 独有的 type 字段，丢弃 Edge 无法表达的分隔符
  toTransferable (tree) {
    const [root] = tree || [];
    if (!root) return [];
    const childrenOf = node => (node.children || []).filter(child => child.type !== 'separator');
    const ordered = childrenOf(root);
    const toolbarIndex = ordered.findIndex(node => TOOLBAR_IDS.includes(node.id));
    if (toolbarIndex > 0) {
      ordered.unshift(ordered.splice(toolbarIndex, 1)[0]);
    }
    let seq = 0;
    const convert = (node, parentId) => {
      const id = String(++seq);
      const result = { id, title: node.title || '' };
      if (parentId) result.parentId = parentId;
      if (node.url) {
        result.url = node.url;
      } else {
        result.children = childrenOf(node).map(child => convert(child, id)).filter(Boolean);
      }
      return result;
    };
    return [{ id: '0', title: '', children: ordered.map(node => convert(node, '0')) }];
  },
  async remove (node) {
    const folder = isFolder(node);
    return folder
      ? await browser.bookmarks.removeTree(node.id)
      : await browser.bookmarks.remove(node.id);
  },
  async update (id, changes) {
    return await browser.bookmarks.update(id, changes);
  },
  async move (id, parentId, index) {
    return await browser.bookmarks.move(id, { parentId, index });
  },
  // parentId 必须是当前浏览器中真实存在的节点 id，不能使用远端树里的 id
  // ctx.failed 收集创建失败的节点，供上层决定是否回滚
  async create (node, parentId, ctx = { failed: [] }) {
    const payload = { parentId, title: node.title || '' };
    if (node.type === 'separator') {
      payload.type = 'separator';
    } else if (!isFolder(node)) {
      payload.url = node.url;
    }
    let created;
    try {
      created = await browser.bookmarks.create(payload);
    } catch (e) {
      // 单条失败（如非法 URL）不影响整体同步
      console.warn('[BookmarkSyncer] create bookmark failed', node, e);
      ctx.failed.push(node);
      return null;
    }
    // 子节点顺序创建：Firefox 的 bookmarks API 内部本就是串行落库，
    // 实测并发并不更快，反而会打乱书签顺序
    for (const child of node.children || []) {
      await this.create(child, created.id, ctx);
    }
    return created;
  }
};
