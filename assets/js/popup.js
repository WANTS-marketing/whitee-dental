/* ==========================================================================
   메인 레이어 팝업 (index.html 전용, 2026-12-07) — 관리자 '팝업 관리'와 연결
   - 데이터: API.getPopups({ device }) — 켜짐 · 게시 기간 안 · 노출 기기 맞는 팝업만 order 순 (api.js)
     시안: 기본 0개(assets/data/popups.json 빈 배열) · ?mockPopup=N = 더미 N개(회색 자리표시 '팝업 예시 1-1')
     0개면(또는 모두 '오늘 하루 보지 않기') 아무것도 만들지 않고 끝
   - 페이지가 열리고 0.5초 뒤. 이용 안내(코치마크)·다른 팝업이 떠 있으면 닫힌 뒤에
   - 뒤 배경 rgba(0,0,0,0.5) · 떠 있는 동안 html.is-popup-open → 스크롤 잠금(main.css) + 한 화면씩 넘기기 잠금(fullpage.js)
   - PC: 최대 3개 가로로 화면 가운데, 폭 500px(이미지 비율 유지 — 화면 높이·폭을 넘으면 줄임), 간격 24px. 닫으면 남은 팝업이 이어서
     모바일(768px 이하): 한 번에 하나, 화면 폭 90%, 닫으면 다음 팝업
   - 팝업 하나: 이미지(여러 장이면 ‹ › · 밀어서 넘김 · 4초 자동 넘김, 마우스를 올리거나 포커스가 있으면 멈춤 / 동작 줄이기 설정이면 자동 넘김 없음)
     → 이미지 2장 이상일 때만 탭 줄 → 남색 바 [오늘 하루 보지 않기 | 닫기]
   - '오늘 하루 보지 않기': localStorage 'witee-popup-hide' = { 팝업id: 'YYYY-MM-DD' } → 그날 자정까지 그 팝업만 숨김
   - 접근성: role="dialog" aria-modal · ESC = 포커스가 있는 팝업 닫기 · 열릴 때 첫 버튼 포커스 · Tab 은 팝업 안에서만 · 이미지 alt
   스타일: main.css '메인 레이어 팝업'
   ========================================================================== */
(function () {
  const KEY = 'witee-popup-hide';
  const SHOW_DELAY = 500;
  const AUTO_MS = 4000;
  const MAX_W = 500;
  const GAP = 24;
  const EDGE = 32;      // 화면 위아래 여백
  const EDGE_X = 24;    // 화면 좌우 여백 (1600px 화면에서 3개 × 500px 가 들어가게)
  const PC_MAX = 3;
  const mobile = window.matchMedia('(max-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const html = document.documentElement;
  const root = html.dataset.root || '.';

  const pad = (n) => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const readHidden = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } };
  function hideToday(id) {
    try {
      const m = readHidden();
      const t = today();
      Object.keys(m).forEach((k) => { if (m[k] !== t) delete m[k]; }); // 지난 날짜는 정리
      m[id] = t;
      localStorage.setItem(KEY, JSON.stringify(m));
    } catch (e) { /* 저장 못 함 — 이번만 닫힘 */ }
  }
  /** 이미지 주소 — 전체 URL·data:·blob: 은 그대로, 사이트 안 파일 이름은 assets/images/ 기준(확장자 없으면 .webp) */
  const imgSrc = (p) => {
    const s = String(p || '');
    if (/^(blob:|data:|https?:|\/)/.test(s)) return s;
    return `${root}/assets/images/${s}${/\.[a-z0-9]{3,4}$/i.test(s) ? '' : '.webp'}`;
  };
  /** 링크 — 사이트 안 주소는 현재 페이지 기준으로, https 는 새 창. 그 밖(javascript: 등)은 쓰지 않음 */
  const linkOf = (l) => {
    const s = String(l || '').trim();
    if (!s) return null;
    if (/^https:\/\//i.test(s)) return { href: s, external: true };
    if (/^[a-z][a-z0-9+.-]*:/i.test(s) || s.startsWith('//')) return null;
    return { href: s.startsWith('/') || s.startsWith('#') ? s : `${root}/${s.replace(/^\.\//, '')}`, external: false };
  };

  let wrap = null;      // .mpop
  let stage = null;     // role="dialog"
  let queue = [];       // 아직 닫지 않은 팝업 (앞에서부터 보임)
  let items = [];       // 지금 보이는 팝업 { data, el, timer, ... }
  let opener = null;

  /* ---------- 시작 ---------- */
  async function start() {
    if (!window.API?.getPopups) return;
    let list = [];
    try { list = await window.API.getPopups({ device: mobile.matches ? 'mobile' : 'pc' }); } catch (e) { return; }
    const hidden = readHidden();
    const t = today();
    queue = (list || []).filter((p) => (p.images || []).some((x) => x && x.src) && hidden[p.id] !== t);
    if (!queue.length) return;
    setTimeout(() => whenFree(open), SHOW_DELAY);
  }

  // 이용 안내(코치마크)·약력 팝업·사이트 팝업이 떠 있으면 닫힌 뒤에
  const busy = () => ['is-coach', 'is-modal-open', 'is-dialog-open'].some((c) => html.classList.contains(c));
  function whenFree(fn) {
    if (!busy()) { fn(); return; }
    const mo = new MutationObserver(() => { if (!busy()) { mo.disconnect(); fn(); } });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
  }

  function open() {
    opener = document.activeElement;
    wrap = document.createElement('div');
    wrap.className = 'mpop';
    wrap.innerHTML = '<div class="mpop__dim" aria-hidden="true"></div><div class="mpop__stage" role="dialog" aria-modal="true" aria-label="화이트e치과 안내" tabindex="-1"></div>';
    stage = wrap.querySelector('.mpop__stage');
    document.body.appendChild(wrap);
    html.classList.add('is-popup-open');
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', layout);
    mobile.addEventListener('change', render);
    render();
    requestAnimationFrame(() => wrap?.classList.add('is-open'));
    focusFirst();
  }

  function teardown() {
    items.forEach(stopAuto);
    items = [];
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', layout);
    mobile.removeEventListener('change', render);
    html.classList.remove('is-popup-open');
    wrap.remove();
    wrap = stage = null;
    if (opener && document.contains(opener) && opener !== document.body) opener.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent('popup:closed'));
  }

  /* ---------- 그리기 ---------- */
  function render() {
    items.forEach(stopAuto);
    const shown = queue.slice(0, mobile.matches ? 1 : PC_MAX);
    stage.innerHTML = '';
    stage.setAttribute('aria-label', shown.length > 1 ? `화이트e치과 안내 ${shown.length}개` : '화이트e치과 안내');
    items = shown.map((p, i) => build(p, i, shown.length));
    items.forEach((it) => stage.appendChild(it.el));
    layout();
  }

  function build(p, i, n) {
    const imgs = (p.images || []).filter((x) => x && x.src);
    const multi = imgs.length > 1;
    const id = `mpop-${i}`;
    const el = document.createElement('section');
    el.className = 'mpop__item';
    el.setAttribute('aria-label', n > 1 ? `안내 ${i + 1} / ${n}` : '안내');
    el.innerHTML = `
      <div class="mpop__view">
        <div class="mpop__track">${imgs.map((x, k) => {
          const l = linkOf(x.link);
          const img = `<img src="${esc(imgSrc(x.src))}" alt="${esc(x.alt || '')}" draggable="false"${k ? ' loading="lazy"' : ''}>`;
          return `<div class="mpop__slide" id="${id}-s${k}"${multi ? ` role="tabpanel" aria-labelledby="${id}-t${k}"` : ''}>${l ? `<a href="${esc(l.href)}"${l.external ? ' target="_blank" rel="noopener"' : ''}>${img}${l.external ? '<span class="sr-only">(새 창)</span>' : ''}</a>` : img}</div>`;
        }).join('')}</div>
        ${multi ? `<button type="button" class="mpop__arrow mpop__arrow--prev" data-dir="-1" aria-label="이전 이미지"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button type="button" class="mpop__arrow mpop__arrow--next" data-dir="1" aria-label="다음 이미지"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` : ''}
      </div>
      ${multi ? `<div class="mpop__tabs" role="tablist" aria-label="이미지 선택">${imgs.map((x, k) => `<button type="button" role="tab" id="${id}-t${k}" aria-controls="${id}-s${k}" data-tab="${k}">${esc(x.tab || `안내 ${k + 1}`)}</button>`).join('')}</div>` : ''}
      <div class="mpop__bar">
        <button type="button" data-today>오늘 하루 보지 않기</button>
        <button type="button" data-close>닫기</button>
      </div>`;
    const it = { data: p, el, count: imgs.length, index: 0, timer: null, paused: false, ratio: 6 / 5 };

    // 첫 이미지 비율로 이미지 칸 크기를 정한다 (다른 장은 같은 칸 안에 비율 유지)
    const first = el.querySelector('img');
    const setRatio = () => { if (first.naturalWidth) { it.ratio = first.naturalHeight / first.naturalWidth; layout(); } };
    if (first.complete) setRatio(); else first.addEventListener('load', setRatio, { once: true });

    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) close(it);
      else if (e.target.closest('[data-today]')) { hideToday(p.id); close(it); }
      else if (e.target.closest('[data-dir]')) go(it, it.index + Number(e.target.closest('[data-dir]').dataset.dir));
      else if (e.target.closest('[data-tab]')) go(it, Number(e.target.closest('[data-tab]').dataset.tab));
    });
    if (multi) {
      // 탭: ←→ 로 이동(선택된 탭만 Tab 순서에 — 로빙 탭인덱스)
      el.querySelector('.mpop__tabs').addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const k = e.key === 'Home' ? 0 : e.key === 'End' ? it.count - 1 : it.index + (e.key === 'ArrowRight' ? 1 : -1);
        go(it, k);
        el.querySelector(`[data-tab="${it.index}"]`).focus();
      });
      // 마우스를 올리거나 포커스가 안에 있으면 자동 넘김 멈춤
      el.addEventListener('mouseenter', () => { it.paused = true; });
      el.addEventListener('mouseleave', () => { it.paused = false; });
      el.addEventListener('focusin', () => { it.paused = true; });
      el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) it.paused = false; });
      // 터치로 밀어서 넘기기
      const view = el.querySelector('.mpop__view');
      let sx = null; let sy = 0;
      view.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; it.paused = true; }, { passive: true });
      view.addEventListener('touchend', (e) => {
        if (sx === null) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        sx = null;
        it.paused = false;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) go(it, it.index + (dx < 0 ? 1 : -1));
      });
      if (!reduce.matches) it.timer = setInterval(() => { if (!it.paused && !document.hidden) go(it, it.index + 1); }, AUTO_MS);
    }
    go(it, 0);
    return it;
  }

  function go(it, k) {
    const n = it.count;
    it.index = ((k % n) + n) % n;
    it.el.querySelector('.mpop__track').style.transform = `translateX(${-it.index * 100}%)`;
    it.el.querySelectorAll('.mpop__slide').forEach((s, i) => {
      const on = i === it.index;
      s.inert = !on; // 화면 밖 이미지의 링크로 Tab 이 가지 않게
      s.setAttribute('aria-hidden', String(!on));
    });
    it.el.querySelectorAll('[data-tab]').forEach((b, i) => {
      const on = i === it.index;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
    });
  }
  const stopAuto = (it) => { clearInterval(it.timer); it.timer = null; };

  /** 크기: 폭 500px 기준, 화면 폭(PC는 개수만큼 나눔)·화면 높이를 넘으면 줄임 — 이미지 비율 유지 */
  function layout() {
    if (!stage || !items.length) return;
    const vw = html.clientWidth;
    const vh = window.innerHeight;
    const n = items.length;
    const isMobile = mobile.matches;
    stage.style.gap = `${GAP}px`;
    items.forEach((it) => {
      const view = it.el.querySelector('.mpop__view');
      const chrome = it.el.offsetHeight - view.offsetHeight; // 탭 줄 + 남색 바 높이 (글자 크기 단계에 따라 달라짐)
      const byWidth = isMobile ? vw * 0.9 : Math.min(MAX_W, (vw - EDGE_X * 2 - GAP * (n - 1)) / n);
      const byHeight = (vh - EDGE * 2 - chrome) / it.ratio;
      const w = Math.max(160, Math.floor(Math.min(byWidth, byHeight)));
      it.el.style.width = `${w}px`;
      view.style.height = `${Math.round(w * it.ratio)}px`;
    });
  }

  /* ---------- 닫기 ---------- */
  function close(it) {
    const wasFocused = it.el.contains(document.activeElement);
    stopAuto(it);
    queue = queue.filter((p) => p !== it.data);
    if (!queue.length) { teardown(); return; }
    const pos = items.indexOf(it);
    render(); // 남은 팝업 (PC: 다음 팝업이 뒤에 붙음 / 모바일: 다음 팝업)
    if (wasFocused || !stage.contains(document.activeElement)) focusFirst(Math.min(pos, items.length - 1));
  }

  function focusFirst(i = 0) {
    const b = items[i]?.el.querySelector('button');
    if (b) b.focus({ preventScroll: true, focusVisible: false }); else stage.focus({ preventScroll: true });
  }

  /* ---------- 키보드: ESC 닫기 · Tab 가두기 ---------- */
  function onKey(e) {
    if (!wrap) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      const it = items.find((x) => x.el.contains(document.activeElement)) || items[0];
      close(it);
      return;
    }
    if (e.key !== 'Tab') return;
    const els = [...stage.querySelectorAll('a[href], button')].filter((x) => !x.closest('[inert]') && x.tabIndex !== -1 && x.offsetParent !== null);
    if (!els.length) { e.preventDefault(); return; }
    const firstEl = els[0];
    const lastEl = els[els.length - 1];
    if (!stage.contains(document.activeElement)) { e.preventDefault(); firstEl.focus(); return; }
    if (e.shiftKey && (document.activeElement === firstEl || document.activeElement === stage)) { e.preventDefault(); lastEl.focus(); }
    else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
