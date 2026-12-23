// 同步核心：不依赖 DOM，popup 与后台脚本共用
import gist from '../utils/gist.js';
import { get as i18nGet } from '../utils/i18n.js';
import bookmarkUtils from '../utils/bookmark.js';

class BookmarkSync {
  async getLocalBookmark () {
    const bookmarks = await bookmarkUtils.getTree();
    return { bookmarks };
  }

  async getRemoteBookmark () {
    return await gist.fetch();
  }

  // 远端格式与 Edge 版一致：{ bookmarks: [根节点] }，Edge 端按 remote.bookmarks[0] 读取
  async updateRemoteBookmark (bookmarks) {
    await gist.update(JSON.stringify(bookmarks, null, 2));
  }

  isBookmarkAvailable (bm) {
    return Boolean(bm && bm.bookmarks && bm.bookmarks.length && bm.bookmarks[0].children && bm.bookmarks[0].children.length);
  }

  isEmpty (bm) {
    if (!this.isBookmarkAvailable(bm)) return false;
    const bookmark = bookmarkUtils.findToolbar(bm.bookmarks[0]);
    return !(bookmark && bookmark.children && bookmark.children.length);
  }

  async clearBookmarks (nodes) {
    // 从后往前删除，避免遍历过程中索引变化
    for (const node of [...(nodes || [])].reverse()) {
      await bookmarkUtils.remove(node);
    }
  }

  // 在同一父节点下按「目录标题 / 书签 URL+标题」找可复用的本地节点
  findMatch (remoteNode, localChildren, matched) {
    const remoteIsFolder = bookmarkUtils.isFolder(remoteNode);
    const title = remoteNode.title || '';
    let sameUrlIndex = -1;
    for (let i = 0; i < localChildren.length; i++) {
      if (matched.has(i)) continue;
      const localNode = localChildren[i];
      if (bookmarkUtils.isFolder(localNode) !== remoteIsFolder) continue;
      if (remoteIsFolder) {
        if ((localNode.title || '') === title) return i;
        continue;
      }
      if (localNode.url !== remoteNode.url) continue;
      if ((localNode.title || '') === title) return i;
      if (sameUrlIndex === -1) sameUrlIndex = i;
    }
    return sameUrlIndex;
  }

  // 增量比对：只创建缺失、更新标题、删除多余、修正顺序，相同内容不做任何 API 调用
  async syncFolder (localFolder, remoteChildren, stats) {
    const localChildren = [...(localFolder.children || [])];
    const matched = new Set();
    const desiredIds = [];
    for (let index = 0; index < remoteChildren.length; index++) {
      const remoteNode = remoteChildren[index];
      const matchIndex = this.findMatch(remoteNode, localChildren, matched);
      if (matchIndex === -1) {
        const created = await bookmarkUtils.create(remoteNode, localFolder.id, { failed: [] });
        if (created) {
          stats.created++;
          desiredIds.push(created.id);
        } else {
          stats.failed++;
        }
        continue;
      }
      matched.add(matchIndex);
      const localNode = localChildren[matchIndex];
      desiredIds.push(localNode.id);
      if ((remoteNode.title || '') !== (localNode.title || '')) {
        await bookmarkUtils.update(localNode.id, { title: remoteNode.title || '' });
        stats.updated++;
      }
      if (bookmarkUtils.isFolder(remoteNode) && bookmarkUtils.isFolder(localNode)) {
        await this.syncFolder(localNode, remoteNode.children || [], stats);
      }
    }
    for (let index = 0; index < localChildren.length; index++) {
      if (matched.has(index)) continue;
      await bookmarkUtils.remove(localChildren[index]);
      stats.removed++;
    }
    await this.reorder(localFolder.id, desiredIds, stats);
  }

  // 把父节点下的子项顺序对齐到远端顺序：只移动位置不对的项
  async reorder (parentId, desiredIds, stats) {
    const children = await browser.bookmarks.getChildren(parentId);
    const currentIds = children.map(node => node.id);
    for (let index = 0; index < desiredIds.length; index++) {
      if (currentIds[index] === desiredIds[index]) continue;
      const from = currentIds.indexOf(desiredIds[index]);
      if (from === -1) continue;
      await bookmarkUtils.move(desiredIds[index], parentId, index);
      currentIds.splice(from, 1);
      currentIds.splice(index, 0, desiredIds[index]);
      stats.moved++;
    }
  }

  // 本地预检不需要网络，popup 可直接调用
  async inspectLocal () {
    const local = await this.getLocalBookmark();
    return { available: this.isBookmarkAvailable(local), empty: this.isEmpty(local) };
  }

  // remote => local：增量同步，只处理差异（WebExtension 无批量写接口，一条条调用是唯一途径）
  // force=true 表示用户已确认「远端为空仍要继续」，这样只需要下载一次远端数据
  async syncFromRemote (force = false) {
    const action = 'syncFromRemote';
    const remote = await this.getRemoteBookmark();
    if (!this.isBookmarkAvailable(remote)) return { action, status: 'no-remote' };
    if (!force && this.isEmpty(remote)) return { action, status: 'confirm-empty' };
    const local = await this.getLocalBookmark();
    if (!this.isBookmarkAvailable(local)) return { action, status: 'no-local' };
    // 只操作【书签栏】的书签，不处理【其他书签】
    const remoteBookmark = bookmarkUtils.findToolbar(remote.bookmarks[0]);
    const localBookmark = bookmarkUtils.findToolbar(local.bookmarks[0]);
    if (!remoteBookmark || !localBookmark) return { action, status: 'no-local' };
    const stats = { created: 0, updated: 0, removed: 0, moved: 0, failed: 0 };
    await this.syncFolder(localBookmark, remoteBookmark.children || [], stats);
    if (stats.failed) return { action, status: 'partial', count: stats.failed };
    return { action, status: 'ok' };
  }

  // local => remote
  async syncToRemote () {
    const action = 'syncToRemote';
    const local = await this.getLocalBookmark();
    await this.updateRemoteBookmark({ bookmarks: bookmarkUtils.toTransferable(local.bookmarks) });
    return { action, status: 'ok' };
  }

  async clearLocal () {
    const action = 'clearLocal';
    const local = await this.getLocalBookmark();
    if (!this.isBookmarkAvailable(local)) return { action, status: 'no-local' };
    const localBookmark = bookmarkUtils.findToolbar(local.bookmarks[0]);
    if (!localBookmark) return { action, status: 'no-local' };
    await this.clearBookmarks(localBookmark.children);
    return { action, status: 'ok' };
  }
}

export const bookmarkSync = new BookmarkSync();

// 结果 -> 提示文案（popup 与系统通知共用）
export function describeResult (result = {}) {
  switch (result.status) {
    case 'ok':
      if (result.action === 'syncFromRemote') return i18nGet('SYNC_FROM_REMOTE_SUCCESS');
      if (result.action === 'syncToRemote') return i18nGet('SYNC_TO_REMOTE_SUCCESS');
      return i18nGet('clear_success');
    case 'partial':
      return i18nGet('SYNC_PARTIAL_TIP', [String(result.count)]);
    case 'no-remote':
      return i18nGet('REMOTE_BOOKMARK_EMPTY_TIP');
    case 'error':
      return result.message || '';
    default:
      return '';
  }
}
