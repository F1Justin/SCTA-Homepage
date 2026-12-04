/**
 * Shared Demo Studio Bar (Switch between A/B/C + Blind Brand Test) & Original-Ratio Poster Lightbox
 */
(function () {
  function initStudio(activeKey) {
    // Inject minimal scoped styles for the floating Studio Switcher + Lightbox
    const style = document.createElement('style');
    style.textContent = `
      .scta-studio-bar {
        position: fixed;
        right: 14px;
        bottom: 12px;
        z-index: 9000;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px;
        padding: 5px 8px;
        background: rgba(20, 17, 24, 0.92);
        backdrop-filter: blur(8px);
        color: #FAF6EC;
        border: 1.5px solid rgba(250, 246, 236, 0.72);
        box-shadow: 0 6px 20px rgba(20, 17, 24, 0.25);
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
        font-size: 11.5px;
        line-height: 1;
        max-width: calc(100vw - 24px);
      }
      .scta-studio-bar.minimized a,
      .scta-studio-bar.minimized #sctaBlindToggle { display: none; }
      .scta-studio-bar a, .scta-studio-bar button {
        appearance: none;
        border: 1.5px solid rgba(250, 246, 236, 0.25);
        background: transparent;
        color: #FAF6EC;
        padding: 6px 10px;
        font-size: 12px;
        font-weight: 700;
        text-decoration: none;
        cursor: pointer;
        transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
      }
      .scta-studio-bar a:hover, .scta-studio-bar button:hover {
        border-color: #FFB310;
        color: #FFB310;
      }
      .scta-studio-bar a.active {
        background: #FFB310;
        color: #141118;
        border-color: #FFB310;
      }
      .scta-studio-bar button.blind-on {
        background: #990033;
        color: #FFFDF7;
        border-color: #990033;
      }
      .scta-studio-dot {
        display: inline-flex;
        gap: 3px;
        margin-right: 4px;
      }
      .scta-studio-dot i {
        width: 7px;
        height: 7px;
        display: block;
      }
      body.blind-brand-test [data-brand-mask] {
        position: relative !important;
        color: transparent !important;
        user-select: none;
      }
      body.blind-brand-test [data-brand-mask] * {
        opacity: 0 !important;
      }
      body.blind-brand-test [data-brand-mask]::after {
        content: "███ BRAND MASKED ███";
        position: absolute;
        inset: 0;
        display: grid;
        place-items: center;
        background: #141118;
        color: #FFB310;
        font: 700 11px/1 monospace;
        letter-spacing: 0.08em;
        opacity: 1 !important;
        z-index: 5;
        padding: 4px 8px;
      }

      /* Full-ratio Lightbox */
      .scta-lightbox {
        position: fixed;
        inset: 0;
        z-index: 9500;
        display: none;
        align-items: center;
        justify-content: center;
        background: rgba(16, 13, 20, 0.92);
        padding: clamp(14px, 3vw, 36px);
        backdrop-filter: blur(4px);
      }
      .scta-lightbox.open { display: flex; }
      .scta-lb-shell {
        width: min(1160px, 100%);
        max-height: 92vh;
        display: grid;
        grid-template-columns: minmax(0, 1.35fr) minmax(260px, 340px);
        background: #FAF6EC;
        color: #141118;
        border: 3px solid #141118;
        box-shadow: 10px 10px 0 #FFB310;
        overflow: hidden;
      }
      .scta-lb-stage {
        background: #1D1922;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        position: relative;
        min-height: 360px;
        max-height: 92vh;
        overflow: auto;
      }
      .scta-lb-stage img {
        max-width: 100%;
        max-height: calc(92vh - 44px);
        width: auto;
        height: auto;
        object-fit: contain;
        display: block;
        box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
      }
      .scta-lb-text-card {
        width: min(380px, 90%);
        aspect-ratio: 3 / 4;
        background: #FFB310;
        color: #141118;
        border: 3px solid #141118;
        padding: 28px;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        font-weight: 800;
      }
      .scta-lb-info {
        padding: 24px 22px;
        display: flex;
        flex-direction: column;
        gap: 14px;
        overflow-y: auto;
        border-left: 3px solid #141118;
        font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif;
      }
      .scta-lb-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
      }
      .scta-lb-ratio {
        font: 700 11px/1 monospace;
        background: #56A0D3;
        color: #141118;
        padding: 5px 8px;
        border: 1.5px solid #141118;
      }
      .scta-lb-close {
        background: #990033;
        color: #FFFDF7;
        border: 2px solid #141118;
        font-weight: 800;
        padding: 6px 12px;
        cursor: pointer;
      }
      .scta-lb-title {
        margin: 0;
        font-size: 22px;
        line-height: 1.25;
        font-weight: 900;
      }
      .scta-lb-meta {
        display: grid;
        gap: 8px;
        padding: 12px 0;
        border-block: 2px solid #141118;
        font-size: 13px;
      }
      .scta-lb-meta div { display: flex; justify-content: space-between; gap: 12px; }
      .scta-lb-meta span { color: #5C535A; font-weight: 600; flex-shrink: 0; }
      .scta-lb-meta strong { text-align: right; }
      .scta-lb-summary {
        margin: 0;
        font-size: 13.5px;
        line-height: 1.65;
        color: #2C262E;
      }
      .scta-lb-nav {
        margin-top: auto;
        display: flex;
        gap: 8px;
        padding-top: 12px;
      }
      .scta-lb-nav button, .scta-lb-nav a {
        flex: 1;
        text-align: center;
        padding: 9px 10px;
        font-size: 12.5px;
        font-weight: 800;
        border: 2px solid #141118;
        background: #FFFDF7;
        color: #141118;
        text-decoration: none;
        cursor: pointer;
      }
      .scta-lb-nav a { background: #FFB310; }
      .scta-lb-nav button:hover { background: #141118; color: #FFFDF7; }
      @media (max-width: 820px) {
        .scta-lb-shell { grid-template-columns: 1fr; }
        .scta-lb-stage { max-height: 50vh; min-height: 220px; }
        .scta-lb-info { border-left: 0; border-top: 3px solid #141118; max-height: 42vh; }
        .scta-studio-bar { left: 10px; right: 10px; bottom: 10px; justify-content: center; }
      }
    `;
    document.head.appendChild(style);

    // Floating switcher bar (omitted when ?clean=1 for publication-grade captures)
    if (!location.search.includes('clean=1')) {
      const bar = document.createElement('nav');
      bar.className = 'scta-studio-bar';
      bar.setAttribute('aria-label', '设计方案切换');
      bar.innerHTML = `
        <span class="scta-studio-dot" aria-hidden="true">
          <i style="background:#990033"></i><i style="background:#FFB310"></i><i style="background:#56A0D3"></i>
        </span>
        <a href="/index.html" class="${activeKey === 'index' ? 'active' : ''}">总览</a>
        <a href="/demo-a.html" class="${activeKey === 'a' ? 'active' : ''}">A · 律动格构</a>
        <a href="/demo-b.html" class="${activeKey === 'b' ? 'active' : ''}">B · 同人套印</a>
        <a href="/demo-c.html" class="${activeKey === 'c' ? 'active' : ''}">C · 波普墨点</a>
        <a href="/demo-d.html" class="${activeKey === 'd' ? 'active' : ''}">D · 学院波普</a>
        <a href="/demo-e.html" class="${activeKey === 'e' ? 'active' : ''}">E · 和洋点云</a>
        <a href="/point-field-lab.html" class="${activeKey === 'lab1' ? 'active' : ''}">Lab 1</a>
        <a href="/constellation/" class="${activeKey === 'constellation' ? 'active' : ''}">WebGL2 星图弧线 ★</a>
        <button type="button" id="sctaBlindToggle" title="遮盖站名与 Logo 检验品牌视觉辨识度">遮标盲测</button>
        <button type="button" id="sctaMinToggle" title="收起/展开切换栏">收起</button>
      `;
      document.body.appendChild(bar);

      const minBtn = bar.querySelector('#sctaMinToggle');
      minBtn.addEventListener('click', () => {
        const m = bar.classList.toggle('minimized');
        minBtn.textContent = m ? '切换方案' : '收起';
      });

      const blindBtn = bar.querySelector('#sctaBlindToggle');
      blindBtn.addEventListener('click', () => {
        const on = document.body.classList.toggle('blind-brand-test');
        blindBtn.classList.toggle('blind-on', on);
        blindBtn.textContent = on ? '恢复标名' : '遮标盲测';
      });
    }

    // Lightbox DOM
    const lb = document.createElement('div');
    lb.className = 'scta-lightbox';
    lb.setAttribute('role', 'dialog');
    lb.setAttribute('aria-modal', 'true');
    lb.innerHTML = `
      <div class="scta-lb-shell">
        <div class="scta-lb-stage" id="sctaLbStage"></div>
        <div class="scta-lb-info">
          <div class="scta-lb-top">
            <span class="scta-lb-ratio" id="sctaLbRatio"></span>
            <button type="button" class="scta-lb-close" id="sctaLbClose">关闭 ESC</button>
          </div>
          <h2 class="scta-lb-title" id="sctaLbTitle"></h2>
          <div class="scta-lb-meta" id="sctaLbMeta"></div>
          <p class="scta-lb-summary" id="sctaLbSummary"></p>
          <div class="scta-lb-nav">
            <button type="button" id="sctaLbPrev">← 上一张</button>
            <button type="button" id="sctaLbNext">下一张 →</button>
            <a id="sctaLbOrig" href="#" target="_blank" rel="noopener">查看原图 ↗</a>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(lb);

    let currentList = [];
    let currentIndex = 0;

    const shapeLabel = {
      portrait: '竖版海报',
      tall: '超长竖卷',
      landscape: '横幅宽画',
      square: '方形图版',
      'text-only': '文字史料（无海报）',
    };

    function renderLb() {
      const ev = currentList[currentIndex];
      if (!ev) return;
      const stage = lb.querySelector('#sctaLbStage');
      if (ev.poster) {
        stage.innerHTML = `<img src="${encodeURI(ev.fullPoster || ev.poster)}" alt="${escapeHtml(ev.title)}" />`;
      } else {
        stage.innerHTML = `<div class="scta-lb-text-card"><span>${ev.date}</span><div style="font-size:28px;line-height:1.15">${escapeHtml(ev.title)}</div><span>原始档案保留无海报状态</span></div>`;
      }
      lb.querySelector('#sctaLbRatio').textContent = ev.poster
        ? `${ev.width}×${ev.height} · 比例 ${ev.ratio.toFixed(2)} · ${shapeLabel[ev.shape] || ev.shape}`
        : shapeLabel['text-only'];
      lb.querySelector('#sctaLbTitle').textContent = ev.title;
      lb.querySelector('#sctaLbMeta').innerHTML = `
        <div><span>举办日期</span><strong>${ev.date}</strong></div>
        <div><span>活动类型</span><strong>${ev.category}</strong></div>
        <div><span>地点</span><strong>${escapeHtml(ev.venue)}</strong></div>
        ${ev.schools.length ? `<div><span>关联高校</span><strong>${escapeHtml(ev.schools.join(' / '))}</strong></div>` : ''}
      `;
      lb.querySelector('#sctaLbSummary').textContent = ev.summary || '历史活动档案记录。';
      const origLink = lb.querySelector('#sctaLbOrig');
      if (ev.fullPoster || ev.poster) {
        origLink.style.display = 'inline-block';
        origLink.href = encodeURI(ev.fullPoster || ev.poster);
      } else {
        origLink.style.display = 'none';
      }
    }

    function openLightbox(list, index) {
      currentList = list;
      currentIndex = index;
      renderLb();
      lb.classList.add('open');
      document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
      lb.classList.remove('open');
      document.body.style.overflow = '';
    }

    lb.querySelector('#sctaLbClose').addEventListener('click', closeLightbox);
    lb.addEventListener('click', (e) => {
      if (e.target === lb) closeLightbox();
    });
    lb.querySelector('#sctaLbPrev').addEventListener('click', () => {
      currentIndex = (currentIndex - 1 + currentList.length) % currentList.length;
      renderLb();
    });
    lb.querySelector('#sctaLbNext').addEventListener('click', () => {
      currentIndex = (currentIndex + 1) % currentList.length;
      renderLb();
    });
    window.addEventListener('keydown', (e) => {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') {
        currentIndex = (currentIndex - 1 + currentList.length) % currentList.length;
        renderLb();
      }
      if (e.key === 'ArrowRight') {
        currentIndex = (currentIndex + 1) % currentList.length;
        renderLb();
      }
    });

    window.SCTAStudio = { openLightbox, closeLightbox };
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  window.initSCTAStudio = initStudio;
  window.escapeHtml = escapeHtml;
})();
