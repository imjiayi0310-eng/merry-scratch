/**
 * link-store.js — 无后端的专属链接
 * 链接 id 就是编码后的内容（树、次数、奖品），刮奖进度存在接收者浏览器里
 */
const LinkStore = (() => {
  const VERSION = 1;
  const TOTAL_TREES = 4;
  const TOTAL_DISCS = 10;
  const MAX_CONTENT = 15;

  function encode(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(id) {
    const bin = atob(id.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0))));
  }

  function createLink({ treeId, prizes, maxScratches }) {
    const wins = prizes.filter(p => p.type === 'win' && p.content).map(p => [p.pos, p.content]);
    // 随机后缀：内容相同的两条链接，进度也互不影响
    const nonce = Math.random().toString(36).slice(2, 8);
    return encode([VERSION, treeId, maxScratches, wins, nonce]);
  }

  /** 链接来自外部，逐项校验；无效时返回 null */
  function getLink(id) {
    try {
      const [version, treeId, maxScratches, wins] = decode(id);
      const inRange = (n, max) => Number.isInteger(n) && n >= 1 && n <= max;
      if (version !== VERSION || !inRange(treeId, TOTAL_TREES) || !inRange(maxScratches, TOTAL_DISCS)) return null;
      const prizes = [];
      for (let pos = 1; pos <= TOTAL_DISCS; pos++) prizes.push({ pos, type: 'lose', content: '' });
      for (const [pos, content] of wins) {
        if (!inRange(pos, TOTAL_DISCS) || typeof content !== 'string') return null;
        prizes[pos - 1] = { pos, type: 'win', content: content.slice(0, MAX_CONTENT) };
      }
      return { treeId, maxScratches, prizes };
    } catch (err) {
      return null;
    }
  }

  const stateKey = id => 'merry_state_' + id;

  function getReceiverState(id) {
    try { return JSON.parse(localStorage.getItem(stateKey(id))); } catch (err) { return null; }
  }

  function saveReceiverState(id, state) {
    try { localStorage.setItem(stateKey(id), JSON.stringify(state)); } catch (err) { /* 无痕模式等：不保存进度 */ }
  }

  /** 支持粘贴完整链接，或只粘贴 id */
  function parseId(input) {
    const text = input.trim();
    const match = text.match(/[?&]id=([\w-]+)/);
    return match ? match[1] : text;
  }

  return { createLink, getLink, getReceiverState, saveReceiverState, parseId };
})();
