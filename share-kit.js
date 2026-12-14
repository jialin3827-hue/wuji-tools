/* 舞吉工具站｜結果卡與分享（純前端、無外部套件）。只新增功能，不影響既有頁面。 */
(function () {
  'use strict';
  if (window.WujiShare) return;
  var FONT = '"Noto Sans TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei","Heiti TC",system-ui,sans-serif';

  function track(name, title) {
    try {
      if (typeof window.wujiTrack === 'function') {
        window.wujiTrack(name, { title: title || name, dedupeKey: name + '-' + Date.now() });
      }
    } catch (e) {}
  }

  function wrap(ctx, text, maxW) {
    var lines = [], line = '';
    Array.from(String(text || '')).forEach(function (ch) {
      var t = line + ch;
      if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = ch; } else { line = t; }
    });
    if (line) lines.push(line);
    return lines;
  }

  function fit(ctx, text, weight, size, maxW, min) {
    while (size > (min || 24)) {
      ctx.font = weight + ' ' + size + 'px ' + FONT;
      if (ctx.measureText(text).width <= maxW) break;
      size -= 4;
    }
    ctx.font = weight + ' ' + size + 'px ' + FONT;
    return size;
  }

  function drawQr(ctx, x, y, size, text, ink) {
    if (typeof window.qrcode !== 'function') return false;
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(text, 'Byte');
      qr.make();
      var n = qr.getModuleCount(), quiet = 4, total = n + quiet * 2;
      var cell = Math.floor(size / total);
      if (cell < 3) return false;
      var drawn = cell * total, ox = x + Math.floor((size - drawn) / 2), oy = y + Math.floor((size - drawn) / 2);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x, y, size, size);
      ctx.fillStyle = ink;
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect(ox + (c + quiet) * cell, oy + (r + quiet) * cell, cell, cell);
      }
      ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.strokeRect(x, y, size, size);
      return true;
    } catch (e) { return false; }
  }

  /* o: {theme, kicker, title, big, badge, lines[], cta, url, qrUrl, disclaimer} -> canvas 1080x1350 */
  function drawCard(o) {
    var W = 1080, H = 1350;
    var th = o.theme || {};
    var bg = th.bg || '#FFF8F2', band = th.band || '#F26522', ink = th.ink || '#111111',
        sub = th.sub || '#333333', accent = th.accent || '#F26522', bandInk = th.bandInk || ink;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 頂部色帶（斜切）
    ctx.fillStyle = band;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, 300); ctx.lineTo(0, 360); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(0, 360); ctx.lineTo(W, 300); ctx.stroke();
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    ctx.fillStyle = bandInk;
    ctx.font = '900 34px ' + FONT;
    ctx.fillText(o.kicker || '', 72, 104);
    fit(ctx, o.title || '', 900, 92, W - 144, 48);
    ctx.fillText(o.title || '', 72, 214);
    // 大字結果
    ctx.textAlign = 'center'; ctx.fillStyle = th.big || ink;
    fit(ctx, o.big || '', 900, 230, W - 140, 90);
    ctx.fillText(o.big || '', W / 2, 600);
    // 徽章
    if (o.badge) {
      ctx.font = '900 46px ' + FONT;
      var bw = Math.min(W - 140, ctx.measureText(o.badge).width + 72), bh = 82, bx = (W - bw) / 2, by = 660;
      ctx.fillStyle = accent; ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = ink; ctx.lineWidth = 5; ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = th.badgeInk || ink; ctx.textBaseline = 'middle';
      ctx.fillText(o.badge, W / 2, by + bh / 2 + 2);
      ctx.textBaseline = 'alphabetic';
    }
    // 說明文字
    ctx.textAlign = 'left'; ctx.fillStyle = sub; ctx.font = '700 40px ' + FONT;
    var y = 830, all = [];
    (o.lines || []).forEach(function (t) { all = all.concat(wrap(ctx, t, 880)); });
    all = all.slice(0, 6);
    if (all.length) {
      ctx.fillStyle = accent; ctx.fillRect(72, y - 38, 10, all.length * 58 - 8);
      ctx.fillStyle = sub;
      all.forEach(function (t, i) { ctx.fillText(t, 106, y + i * 58); });
    }
    // 底部
    ctx.strokeStyle = ink; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(72, 1100); ctx.lineTo(W - 72, 1100); ctx.stroke();
    var qrSize = 200, qrX = W - 72 - qrSize, qrY = 1120;
    var hasQr = drawQr(ctx, qrX, qrY, qrSize, o.qrUrl || o.url || '', th.qrInk || '#111111');
    var textMax = (hasQr ? qrX - 40 : W - 72) - 72;
    ctx.textAlign = 'left'; ctx.fillStyle = th.cta || th.big || ink;
    fit(ctx, o.cta || '', 900, 44, textMax, 28);
    ctx.fillText(o.cta || '', 72, 1176);
    ctx.fillStyle = sub;
    fit(ctx, (o.url || '').replace(/^https?:\/\//, '').replace(/\/$/, ''), 700, 28, textMax, 18);
    ctx.fillText((o.url || '').replace(/^https?:\/\//, '').replace(/\/$/, ''), 72, 1228);
    ctx.font = '700 24px ' + FONT;
    wrap(ctx, o.disclaimer || '', hasQr ? textMax : W - 144).slice(0, 2).forEach(function (t, i) { ctx.fillText(t, 72, 1296 + i * 30); });
    return cv;
  }

  function toBlob(cv) {
    return new Promise(function (res, rej) { cv.toBlob(function (b) { b ? res(b) : rej(new Error('toBlob')); }, 'image/png'); });
  }

  async function saveCard(o, filename) {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) {}
    var cv = drawCard(o);
    var blob = await toBlob(cv);
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    window.__wujiLastCard = cv; // 供自檢取用
    return cv;
  }

  async function share(o) {
    var url = o.url;
    if (navigator.share) {
      try { await navigator.share({ title: o.title, text: o.text, url: url }); return 'shared'; }
      catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(url); return 'copied'; }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = url; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-999px;top:0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy'); ta.remove();
      if (ok) return 'copied';
    } catch (e) {}
    window.prompt('複製這個連結分享給朋友：', url);
    return 'prompt';
  }

  /* 在 container 末端加一列「存成結果卡」「分享」。opts: {page, btnClass, getCard(), shareUrl, shareTitle, shareText, filename} */
  function mount(container, opts) {
    if (!container || container.querySelector('.wjs-row')) return;
    var row = document.createElement('div');
    row.className = 'wjs-row';
    row.style.cssText = 'margin-top:.9rem';
    var b1 = document.createElement('button'), b2 = document.createElement('button'), st = document.createElement('p');
    [b1, b2].forEach(function (b) { b.type = 'button'; b.className = opts.btnClass || ''; if (opts.btnStyle) b.style.cssText = opts.btnStyle; });
    b1.id = 'wjsSaveCard'; b2.id = 'wjsShare';
    b1.textContent = '存成結果卡'; b2.textContent = '分享給朋友';
    st.setAttribute('role', 'status'); st.className = 'wjs-status';
    st.style.cssText = 'margin:.5rem 0 0;font-size:.9rem;min-height:1.2em';
    function say(t) { st.textContent = t; }
    b1.addEventListener('click', async function () {
      var o = opts.getCard();
      if (!o) { say('先查詢一次，才能存結果卡。'); return; }
      track('event/save-card-' + opts.page, '存成結果卡');
      try { await saveCard(o, opts.filename); say('已存成圖片（1080×1350），可貼到 Threads、IG 限動。'); }
      catch (e) { say('這個瀏覽器暫時存不了圖，請改用分享連結。'); }
    });
    b2.addEventListener('click', async function () {
      track('event/share-' + opts.page, '分享');
      var r = await share({ url: opts.shareUrl, title: opts.shareTitle, text: opts.shareText });
      say(r === 'copied' ? '連結已複製，貼給朋友就能查。' : r === 'shared' ? '已開啟分享。' : r === 'prompt' ? '' : '');
    });
    row.appendChild(b1); row.appendChild(b2); row.appendChild(st);
    container.appendChild(row);
  }

  window.WujiShare = { drawCard: drawCard, saveCard: saveCard, share: share, mount: mount, track: track, FONT: FONT };
})();
