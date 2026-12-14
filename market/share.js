/* 舞吉股市大亨：在「庫存」頁的總資產卡下方，新增「分享我的成績」。只新增，不改既有畫面。 */
(function () {
  'use strict';
  var URL_BASE = 'https://jialin3827-hue.github.io/wuji-tools/market/';
  function stats() {
    try {
      var m = S.acct, v = value(m), cap0 = initOf(m);
      var ret = v.tot / cap0 - 1;
      var d = m === 'us' ? 2 : 0;
      var cur = m === 'us' ? 'US$ ' : 'NT$ ';
      return {
        m: m, ret: ret, name: MK[m].short,
        tot: cur + nf(v.tot, d), cap: cur + nf(cap0, d),
        start: (S.start && S.start[m]) || ''
      };
    } catch (e) { return null; }
  }
  function getCard() {
    var s = stats();
    if (!s) return null;
    var up = s.ret > 0, down = s.ret < 0;
    var lines = ['總資產 ' + s.tot + '｜本金 ' + s.cap];
    if (s.start) lines.push('起跑日 ' + s.start + '，用真實收盤價模擬操盤。');
    else lines.push('用真實收盤價模擬操盤，跟 AI 對手比報酬率。');
    return {
      theme: { bg: '#1E1B4B', band: '#FFD54A', bandInk: '#1E1B4B', ink: '#F5F3FF', sub: '#C7D2FE', accent: '#FFD54A',
               big: up ? '#FF8A80' : down ? '#69F0AE' : '#C7D2FE', cta: '#FFD54A', badgeInk: '#1E1B4B', qrInk: '#1E1B4B' },
      kicker: '炭武吉工作室｜舞吉股市大亨', title: '我的模擬操盤成績',
      big: (up ? '+' : '') + (s.ret * 100).toFixed(2) + '%',
      badge: s.name + '帳戶｜總報酬',
      lines: lines, cta: '你贏得過 AI 嗎？免費來玩', url: URL_BASE, qrUrl: URL_BASE + '?utm_source=result_card',
      disclaimer: '模擬交易僅供學習，非投資建議，不推薦任何個股。'
    };
  }
  function inject() {
    var view = document.getElementById('view');
    if (!view || document.getElementById('wjsMarketShare')) return;
    var first = view.querySelector('.card');
    if (!first || !first.querySelector('.big') || first.textContent.indexOf('總資產') < 0 || first.textContent.indexOf('總報酬') < 0) return;
    var box = document.createElement('div');
    box.className = 'card';
    box.id = 'wjsMarketShare';
    var h = document.createElement('div');
    h.className = 'mu';
    h.style.cssText = 'font-size:12px;margin-bottom:2px';
    h.textContent = '把成績分享給朋友，看誰報酬率高';
    box.appendChild(h);
    first.parentNode.insertBefore(box, first.nextSibling);
    var btn = 'appearance:none;display:block;width:100%;margin-top:8px;padding:12px 14px;border-radius:14px;font:inherit;font-weight:800;font-size:15px;cursor:pointer;min-height:44px;';
    window.WujiShare.mount(box, {
      page: 'market', getCard: getCard, filename: 'wuji-market-result.png',
      btnClass: '', btnStyle: btn + 'border:1px solid rgba(99,102,241,.5);background:#fff;color:#1E1B4B;',
      shareUrl: URL_BASE + '?utm_source=share', shareTitle: '舞吉股市大亨｜你贏得過 AI 嗎？',
      shareText: '我在舞吉股市大亨的模擬成績，來挑戰看看（模擬交易，非投資建議）：'
    });
    var b1 = box.querySelector('#wjsSaveCard');
    if (b1) b1.style.cssText = btn + 'border:1px solid #1E1B4B;background:#FFD54A;color:#1E1B4B;';
    var b1l = b1; if (b1l) b1l.textContent = '分享我的成績（存成結果卡）';
  }
  function run() { try { if (window.WujiShare) inject(); } catch (e) {} }
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
  run();
})();
