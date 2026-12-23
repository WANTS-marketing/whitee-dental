/* ==========================================================================
   서브페이지 동작 — <body data-page="..."> 값에 따라 필요한 것만 실행
   상담문의 폼([data-inquiry-form])은 어느 페이지에 있든 동작
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  const run = {
    doctors: renderDoctorsPage,
    clinic: renderClinic,
    treatment: renderTreatmentPage,
    notice: () => window.Board.list('notice'),
    news: () => window.Board.list('news'),
    cases: () => window.Board.list('cases'),
    'news-view': () => window.Board.view('news'),
    'notice-view': () => window.Board.view('notice'),
    'case-view': () => window.Board.view('cases'),
    faq: renderFaqList,
    encyclopedia: initEncyclopedia, // FAQ > 치과 백과사전 목록 (2026-12-23)
    'encyclopedia-term': () => { const box = document.querySelector('[data-ency-faq]'); if (box) window.UI.accordion(box); }, // 용어 페이지
    fee: renderFeePage,
    contact: () => window.InquiryBoard?.init(), // 상담문의 목록 (inquiry.js)
    intro: renderIntroPage, // 치과소개 브랜드 페이지 (2026-11-10)
    activities: renderActivitiesPage, // 커뮤니티 > 치과 활동 (2026-12-04)
  }[page];
  run?.();
  document.querySelectorAll('[data-inquiry-form]').forEach((f) => window.UI.inquiryForm(f)); // common.js
  /* demo:start */
  initLoginReturn();
  initMemberForms();
  initMemberFind();
  initSocial(); // 간편 가입·로그인 (카카오 · 네이버)
  /* demo:end */
});

/* ---------- 이미지 칸 채우기 (진료과목 추가 블록 · 치과소개 공용) ----------
   [data-slot="treatment/implant/implant-photo-01"] → assets/images/ 아래 .webp → .jpg → .png 순서로 찾아 있으면 사진을 넣고,
   없으면 자리표시('파일명 · 권장 크기') 그대로 — 깨진 이미지 아이콘이 생기지 않게 미리 불러 본 뒤에만 넣는다. 파일 목록: docs/IMAGE-SLOTS.md */
function findSlotImage(base, exts = ['webp', 'jpg', 'png']) {
  const root = document.documentElement.dataset.root || '.';
  return new Promise((resolve) => {
    let i = 0;
    const next = () => {
      if (i >= exts.length) { resolve(null); return; }
      const src = `${root}/assets/images/${base}.${exts[i++]}`;
      const probe = new Image();
      probe.onload = () => resolve(src);
      probe.onerror = next;
      probe.src = src;
    };
    next();
  });
}
function fillSlots(scope = document) {
  scope.querySelectorAll('[data-slot]:not([data-slot-done])').forEach(async (el) => {
    el.dataset.slotDone = '';
    const src = await findSlotImage(el.dataset.slot);
    if (!src) return;
    const img = document.createElement('img');
    img.src = src;
    img.alt = el.dataset.slotAlt || '';
    img.loading = 'lazy';
    el.appendChild(img);
    el.classList.add('is-loaded');
  });
}

/* ---------- 치과 활동 카드 + 사진 크게 보기 (2026-12-04) — community/activities.html 목록 · 치과소개 OUR COMMUNITY 대표 3개 공용 ----------
   데이터 = API.getActivities (api.js). 카드 = 사진 4:3(첫 장, 세로 사진은 가운데 기준으로 잘라 보임) + 활동명 + 날짜·설명·활동 목록(points — 있을 때만). 크게 보기는 원본 비율 그대로. 스타일 sub.css '.act-*'
   카드를 누르면 그 활동의 사진들을 크게 보기: 좌우 버튼·키보드 ←→·밀기로 넘김, 활동명·설명·몇 번째 사진, Esc·바깥 클릭·닫기 버튼으로 닫고 누른 카드로 포커스 복귀
   사진 = 파일 이름(확장자 없음 → assets/images/ 에서 webp·jpg·png 순서로 찾고 없으면 회색 자리표시) 또는 전체 URL */
const ACT_SIZE = '1200×900';
const actIsUrl = (s) => /^(https?:|data:|blob:|\/)/.test(s) || /\.(jpe?g|png|webp|gif|avif)$/i.test(s);
const actUrl = (s) => (/^(https?:|data:|blob:|\/)/.test(s) ? s : `${document.documentElement.dataset.root || '.'}/assets/images/${s}`);
const actDate = (iso) => { if (!iso) return ''; const d = new Date(iso); if (Number.isNaN(d.getTime())) return ''; const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`; };
function activityCard(a, i) {
  const { esc } = window.UI;
  const src = a.images[0];
  const photo = actIsUrl(src)
    ? `<span class="act-card__photo t-slot is-loaded"><img src="${esc(actUrl(src))}" alt="" loading="lazy" decoding="async"></span>`
    : `<span class="act-card__photo t-slot" data-slot="${esc(src)}"><span class="t-slot__ph" aria-hidden="true">${esc(src)} · ${ACT_SIZE}</span></span>`;
  const date = actDate(a.date);
  return `<li class="act-card">
    <button type="button" class="act-card__btn" data-act="${i}" aria-haspopup="dialog" aria-label="${esc(a.title)} — 사진 ${a.images.length}장 크게 보기">
      ${photo}
      <span class="act-card__body">
        <span class="act-card__title">${esc(a.title)}</span>
        ${date ? `<span class="act-card__meta"><time datetime="${esc(a.date)}">${date}</time></span>` : ''}
        ${a.summary ? `<span class="act-card__meta">${esc(a.summary)}</span>` : ''}
        ${a.points?.length ? `<span class="act-card__points">${a.points.map((t) => `<span class="act-card__point">${esc(t)}</span>`).join('')}</span>` : ''}
      </span>
    </button>
  </li>`;
}
/** list 를 카드 목록(ul)으로 그려 넣고 카드 클릭 → 사진 크게 보기 연결 */
function mountActivityCards(ul, list) {
  ul.innerHTML = list.map(activityCard).join('');
  fillSlots(ul);
  ul.onclick = (e) => { const b = e.target.closest('[data-act]'); if (b) openActivityViewer(list[Number(b.dataset.act)], b); };
}
let actViewer = null;
function openActivityViewer(act, opener) {
  const { esc } = window.UI;
  if (!actViewer) {
    const box = document.createElement('div');
    box.className = 'lightbox act-lb';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.tabIndex = -1;
    box.innerHTML = `
      <figure class="lightbox__figure act-lb__figure"><div class="act-lb__frame"><div class="act-lb__media"></div>
        <button type="button" class="lightbox__btn lightbox__prev" aria-label="이전 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg></button>
        <button type="button" class="lightbox__btn lightbox__next" aria-label="다음 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg></button></div>
        <figcaption class="act-lb__cap"><strong class="act-lb__title"></strong><span class="act-lb__sum"></span><span class="act-lb__points"></span><span class="act-lb__count" aria-live="polite"></span></figcaption></figure>
      <button type="button" class="lightbox__btn lightbox__close" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M19 5L5 19"/></svg></button>`;
    document.body.appendChild(box);
    const v = { box, act: null, k: 0, opener: null, token: 0 };
    const media = box.querySelector('.act-lb__media');
    v.show = async (k) => {
      const imgs = v.act.images;
      v.k = (k + imgs.length) % imgs.length;
      const name = imgs[v.k];
      const t = ++v.token;
      box.querySelector('.act-lb__count').textContent = imgs.length > 1 ? `${v.k + 1} / ${imgs.length}` : '';
      const src = actIsUrl(name) ? actUrl(name) : await findSlotImage(name);
      if (t !== v.token) return; // 그 사이 다른 사진으로 넘김
      media.innerHTML = src
        ? `<img class="lightbox__img" src="${esc(src)}" alt="${esc(`${v.act.title} 사진 ${v.k + 1}`)}">`
        : `<div class="act-lb__ph" role="img" aria-label="${esc(`${v.act.title} 사진 ${v.k + 1} (준비 중)`)}">${esc(name)} · ${ACT_SIZE}</div>`;
    };
    v.close = () => {
      box.classList.remove('is-open');
      document.body.classList.remove('is-locked');
      v.opener?.focus({ preventScroll: true });
    };
    box.querySelector('.lightbox__close').addEventListener('click', v.close);
    box.querySelector('.lightbox__prev').addEventListener('click', () => v.show(v.k - 1));
    box.querySelector('.lightbox__next').addEventListener('click', () => v.show(v.k + 1));
    box.addEventListener('click', (e) => { if (e.target === box || e.target === box.querySelector('.act-lb__figure')) v.close(); });
    document.addEventListener('keydown', (e) => {
      if (!box.classList.contains('is-open')) return;
      if (e.key === 'Escape') v.close();
      else if (e.key === 'ArrowLeft' && v.act.images.length > 1) v.show(v.k - 1);
      else if (e.key === 'ArrowRight' && v.act.images.length > 1) v.show(v.k + 1);
    });
    // 터치: 좌우로 밀어 넘기기
    let sx = null;
    media.addEventListener('pointerdown', (e) => { sx = e.clientX; });
    media.addEventListener('pointerup', (e) => { if (sx === null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 40 && v.act.images.length > 1) v.show(v.k + (dx < 0 ? 1 : -1)); });
    actViewer = v;
  }
  const v = actViewer;
  v.act = act;
  v.opener = opener;
  v.box.setAttribute('aria-label', `${act.title} 사진 크게 보기`);
  v.box.querySelector('.act-lb__title').textContent = act.title;
  const sum = [actDate(act.date), act.summary].filter(Boolean).join(' · ');
  v.box.querySelector('.act-lb__sum').textContent = sum;
  v.box.querySelector('.act-lb__sum').hidden = !sum;
  const pts = v.box.querySelector('.act-lb__points');
  pts.innerHTML = (act.points || []).map((t) => `<span>${esc(t)}</span>`).join('');
  pts.hidden = !act.points?.length;
  v.box.classList.toggle('is-single', act.images.length < 2);
  v.show(0);
  v.box.classList.add('is-open');
  document.body.classList.add('is-locked');
  v.box.focus({ preventScroll: true });
}

/* 커뮤니티 > 치과 활동 (community/activities.html) — 사진 카드 그리드(데스크톱 3열 · 태블릿 2열 · 모바일 1열), 12개 넘으면 페이지 번호(?page=N), 0건 = 빈 상태 */
async function renderActivitiesPage() {
  const box = document.querySelector('[data-activities]');
  if (!box) return;
  const PER = 12;
  let list = [];
  try { list = await window.API.getActivities(); } catch (err) { console.error(err); }
  if (!list.length) { box.innerHTML = '<p class="board-list__empty act-empty">등록된 활동이 없습니다.</p>'; return; }
  box.innerHTML = '<ul class="act-grid" aria-label="치과 활동 목록"></ul><nav class="pager" aria-label="페이지" data-act-pager></nav>';
  const ul = box.querySelector('.act-grid');
  const pager = box.querySelector('[data-act-pager]');
  const pages = Math.ceil(list.length / PER);
  const draw = (page, scroll) => {
    page = Math.min(Math.max(1, page), pages);
    const start = (page - 1) * PER;
    const slice = list.slice(start, start + PER);
    mountActivityCards(ul, slice);
    pager.innerHTML = pages > 1 ? Array.from({ length: pages }, (_, i) => `<button type="button" class="pager__btn${i + 1 === page ? ' is-current' : ''}" data-act-page="${i + 1}"${i + 1 === page ? ' aria-current="page"' : ''}>${i + 1}</button>`).join('') : '';
    const u = new URL(location.href);
    if (page > 1) u.searchParams.set('page', page); else u.searchParams.delete('page');
    history.replaceState(null, '', u);
    if (scroll) {
      const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
      window.scrollTo({ top: Math.max(0, box.getBoundingClientRect().top + window.scrollY - headerH - 24) });
    }
  };
  pager.addEventListener('click', (e) => { const b = e.target.closest('[data-act-page]'); if (b) draw(Number(b.dataset.actPage), true); });
  draw(parseInt(new URLSearchParams(location.search).get('page'), 10) || 1, false);
}

/* 진료과목 페이지 '많이 묻는 질문' (2026-12-08) — FAQ 데이터(api.js getFaqs)에서: 분류 = 이 페이지 키(ul[data-t-faq="implant"]) · 진료 페이지 노출 · 게시 중
   순서대로 앞 FAQ_TREATMENT_MAX(6)개. 지점 분류는 진료 페이지에 넣지 않음. 모양은 예전 그대로(Q 표시 · 첫 번째만 열림)
   목록 아래 'FAQ 더보기'(faq/index.html?cat=키)는 HTML 에 고정 — 문항이 적어도 항상 보임
   HTML 에는 md-to-faq.js 가 같은 목록을 미리 써 둠(검색엔진용) → 데이터와 질문·답변이 같으면 그대로 두고(깜빡임·열림 상태 유지), 다를 때만(관리자 수정) 다시 그림 */
async function renderTreatmentFaq() {
  const box = document.querySelector('[data-t-faq]');
  if (!box) return;
  const { esc, answerHtml, accordion } = window.UI;
  const cat = box.dataset.tFaq;
  accordion(box);
  try {
    const list = ['changwon', 'masan'].includes(cat) ? [] : (await window.API.getFaqs({ treatment: true, category: cat })).slice(0, window.API.FAQ_TREATMENT_MAX || 6);
    const now = [...box.querySelectorAll('.accordion__item')].map((li) => `${li.querySelector('.accordion__q')?.textContent}\n${li.querySelector('.accordion__a')?.textContent}`);
    const next = list.map((f) => `${f.question}\n${f.answer || '답변 준비 중입니다.'}`);
    if (now.length === next.length && now.every((t, i) => t === next[i]) && (list.length || box.querySelector('.t-faq__empty'))) return; // 미리 써 둔 HTML 과 같음
    box.innerHTML = list.length ? list.map((f, i) => `
            <li class="accordion__item">
              <button class="accordion__btn" type="button" id="t-faq-q${i}" aria-expanded="${i === 0}" aria-controls="t-faq-a${i}"><span class="accordion__no" aria-hidden="true">Q</span><span class="accordion__q">${esc(f.question)}</span><span class="accordion__icon" aria-hidden="true"></span></button>
              <div class="accordion__panel" id="t-faq-a${i}" role="region" aria-labelledby="t-faq-q${i}"${i === 0 ? ' style="height: auto"' : ''}><p class="accordion__a">${answerHtml(f.answer)}</p></div>
            </li>`).join('') : '<li class="t-faq__empty">등록된 질문이 없습니다.</li>';
  } catch (err) {
    console.error(err);
    box.innerHTML = '<li class="t-faq__empty">질문을 불러오지 못했습니다.</li>';
  }
}

/* ---------- 진료과목 6개 (treatment/*.html — scripts/content/build-treatments.js 가 만든 정적 HTML) ----------
   FAQ 아코디언(renderTreatmentFaq — FAQ 데이터에서, 첫 번째 열림) + '지점 안내'(원고 '진료 연결') 지점 탭
   지점 안내(원고 '진료 연결', 2026-11-10 간소화): 탭 [창원점 | 마산점](지점 색은 탭 앞 점에만) → 선택 지점 흰 카드
     [주소·전화(tel:) | 진료시간 | 버튼(상담문의 / 네이버예약)] 한 줄(1025px 이상, 2026-11-30 주소·전화 한 칸) — 1024px 이하 버튼은 아래 줄, 768px 이하 세로 쌓기(sub.css)
     담당 의료진 · 지도 · 전화하기 버튼은 뺌 — 의료진 변동 가능성 때문에 진료 페이지에 담당 의료진을 표시하지 않음(treatments.json specialties 는 데이터로만 남김) */
/* 3D 디지털 시스템 공통 블록 [data-dsys="진료 slug"] — 데이터·HTML = site-data.js SITE.digitalSystem / digitalSystemHtml (2026-12-08)
   HTML 에는 build-digital.js 가 같은 내용을 미리 써 둠 → 같으면 그대로(사진 다시 안 읽음), 데이터를 고쳤는데 HTML 을 안 다시 만들었으면 여기서 다시 그림 */
function renderDigitalSystem() {
  document.querySelectorAll('[data-dsys]').forEach((sec) => {
    if (!window.SITE?.digitalSystemHtml) return;
    const html = window.SITE.digitalSystemHtml(sec.dataset.dsys);
    if (sec.innerHTML.trim() !== html.trim()) sec.innerHTML = html;
  });
}

function renderTreatmentPage() {
  renderTreatmentFaq();
  renderDigitalSystem();
  document.querySelectorAll('[data-t-gal]').forEach(initTreatmentGallery);
  // 페이지 안 바로가기(예: 치아교정 단계 2 '장치별 비교 보기 ↓' → #t-devices): 고정 헤더 아래 24px 에 오도록 부드럽게 (동작 줄이기면 즉시)
  document.querySelectorAll('[data-t-jump]').forEach((a) => a.addEventListener('click', (e) => {
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
    window.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - headerH - 24), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    history.replaceState(null, '', a.getAttribute('href'));
  }));
  fillSlots(document); // 이미지 칸(추가 블록) — 아래 fillSlots
  const sec = document.querySelector('[data-t-connect]');
  const box = sec?.querySelector('[data-t-connect-box]');
  const S = window.SITE;
  if (!box || !S) return;
  const { esc, telHref } = window.UI;
  const B = S.branches || [];
  const tabs = B.map((b, i) => `<button type="button" class="t-connect__tab" role="tab" id="t-tab-${b.id}" aria-controls="t-panel-${b.id}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}><i class="t-connect__dot t-connect__dot--${b.id}" aria-hidden="true"></i>${esc(b.name)}</button>`).join('');
  // 진료시간: 한 줄에 하나씩 [요일 | 시간](4줄 — 평일 · 토요일 · 공휴일(평일) · 공휴일(토요일)) + 대체공휴일 안내 (site-data.js hours · hoursNote)
  const hoursLines = (hs, note) => `<span class="t-connect__hours">${hs.map((h) => `<span class="t-connect__hour-day">${esc(h.label)}</span><span class="t-connect__hour-time">${esc(h.time)}</span>`).join('')}</span>${note ? `<span class="t-connect__holiday">${esc(note)}</span>` : ''}`;
  const panel = (b, i) => {
    const booking = b.naverBooking || b.naverMap;
    return `<div class="t-connect__panel" role="tabpanel" id="t-panel-${b.id}" aria-labelledby="t-tab-${b.id}"${i ? ' hidden' : ''}>
      <dl class="t-connect__cell t-connect__cell--contact">
        <div class="t-connect__addr"><dt>주소</dt><dd>${esc(b.address)}</dd></div>
        <div class="t-connect__tel"><dt>전화</dt><dd><a href="${telHref(b.tel)}">${esc(b.tel)}</a></dd></div>
      </dl>
      <dl class="t-connect__cell t-connect__cell--hours">
        <div><dt>진료시간</dt><dd>${hoursLines(b.hours || [], b.hoursNote)}</dd></div>
      </dl>
      <p class="t-connect__btns">
        <a class="t-btn t-btn--fill" href="../faq/contact-write.html">상담문의</a>
        ${booking ? `<a class="t-btn" href="${esc(booking)}" target="_blank" rel="noopener">네이버예약</a>` : ''}
      </p>
    </div>`;
  };
  box.innerHTML = `<div class="t-connect__tabs" role="tablist" aria-label="지점 선택">${tabs}</div>${B.map(panel).join('')}`;
  const tabEls = [...box.querySelectorAll('[role="tab"]')];
  const select = (t, focus) => {
    tabEls.forEach((x) => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; document.getElementById(x.getAttribute('aria-controls')).hidden = !on; });
    if (focus) t.focus();
  };
  tabEls.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      select(tabEls[(i + (e.key === 'ArrowRight' ? 1 : tabEls.length - 1)) % tabEls.length], true);
    });
  });
}

/* ---------- 진료과목 '이런 경우에도 상담해 보세요' 가로형 카드 갤러리 ([data-t-gal] — build-treatments.js, 모양: sub.css .t-gal) ----------
   Swiper 14.5.0(assets/vendor/swiper/, MIT — 'Pagination progress' 방식): 한 번에 카드 1장 · 사이 32px · 카드 위 진행 막대 · 좌우 화살표
     loop 없음(진행 막대가 처음·끝을 그대로 보여줌, 처음·끝에서 그쪽 화살표 비활성) · 키보드 좌우 · a11y(한국어 안내) · 자동 넘김 없음
     전환 500ms(동작 줄이기면 0) · 768px 이하 = 카드마다 높이 내용만큼(autoHeight) — 그 위는 가장 긴 카드 높이(같은 줄 flex stretch)
   글자 탭 ↔ 슬라이드: 탭 클릭 = slideTo, 넘기면 탭 선택도 따라감(탭 위에서 방향키로 넘겼으면 포커스도 새 탭으로) · 탭 위 Home/End
   보이지 않는 카드는 inert(링크에 Tab 으로 들어가지 않게 — 탭 패널처럼 선택 카드만)
   화살표 자리: 카드 양옆 바깥(세로 가운데) — 양옆에 화살표 + 플로팅 퀵메뉴 자리가 없으면 카드 아래 가운데(.is-nav-below, 크기 바뀔 때마다 다시 잼) */
/** 갤러리 화살표를 박스 양옆 바깥에 둘 자리가 있는지 — 왼쪽은 화면 끝, 오른쪽은 플로팅 퀵메뉴(없으면 화면 끝)와 16px 이상 떨어져야 함
    need = 박스와 화살표 사이 간격 + 화살표 폭. 진료과목 갤러리(initTreatmentGallery) · 의료진 소개 사진(initDocGallery) 공용 */
function navFitsOutside(frame, need) {
  const r = frame.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  const q = document.querySelector('.quick--float');
  const qr = q && q.offsetWidth ? q.getBoundingClientRect() : null;
  const rightLimit = qr && qr.width ? qr.left - 16 : vw - 16;
  return r.left - need >= 16 && r.right + need <= rightLimit;
}

function initTreatmentGallery(root) {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const tabList = root.querySelector('[role="tablist"]');
  const el = root.querySelector('[data-t-gal-swiper]');
  const slides = el ? [...el.querySelectorAll('.swiper-slide')] : [];
  const prevBtn = root.querySelector('[data-t-gal-prev]');
  const nextBtn = root.querySelector('[data-t-gal-next]');
  if (!el || !tabs.length || tabs.length !== slides.length || typeof window.Swiper !== 'function') return;
  const N = slides.length;
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mqMobile = window.matchMedia('(max-width: 768px)');
  // 주소 #cases-N (2026-11-10, 일반진료 틀니 → 임플란트 '틀니 임플란트' 4번): N번 슬라이드로 시작하고 갤러리 섹션을 헤더 아래 24px 에
  const hit = location.hash.match(/^#cases-(\d+)$/);
  const jump = hit && slides[Number(hit[1]) - 1] ? Number(hit[1]) - 1 : -1;
  let tabFocus = false; // 탭 위에서 방향키로 넘겼을 때만 포커스를 새 탭으로

  const scrollTabIntoView = (i) => {
    if (tabList.scrollWidth <= tabList.clientWidth) return;
    const tab = tabs[i];
    tabList.scrollTo({ left: tab.offsetLeft - tabList.firstElementChild.offsetLeft - (tabList.clientWidth - tab.offsetWidth) / 2, behavior: mqReduce.matches ? 'auto' : 'smooth' });
  };
  const mark = (i) => {
    tabs.forEach((t, k) => { const on = k === i; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; });
    slides.forEach((s, k) => { s.inert = k !== i; });
    root.style.setProperty('--gal-p', String((i + 1) / N)); // 진행 막대 채움 폭(sub.css — 둥근 끝 유지를 위해 scale 대신 폭)
    scrollTabIntoView(i);
    if (tabFocus) tabs[i].focus({ preventScroll: true });
    tabFocus = false;
  };

  const swiper = new window.Swiper(el, {
    slidesPerView: 1,
    spaceBetween: 32,
    speed: mqReduce.matches ? 0 : 500,
    initialSlide: Math.max(0, jump),
    autoHeight: mqMobile.matches,
    loop: false,
    pagination: { el: root.querySelector('[data-t-gal-progress]'), type: 'progressbar' },
    navigation: { prevEl: prevBtn, nextEl: nextBtn },
    keyboard: { enabled: true, onlyInViewport: true, pageUpDown: false }, // 좌우 방향키만 — PageUp/PageDown 은 페이지 스크롤 그대로(Swiper 기본값은 갤러리가 보이면 넘김)
    a11y: {
      enabled: true,
      prevSlideMessage: '이전 항목',
      nextSlideMessage: '다음 항목',
      firstSlideMessage: '첫 번째 항목입니다',
      lastSlideMessage: '마지막 항목입니다',
      slideRole: 'tabpanel', // 글자 탭(role=tab)과 짝 — 이름은 aria-labelledby(탭 글자)
      slideLabelMessage: '{{index}} / {{slidesLength}}',
      containerMessage: null,
      containerRoleDescriptionMessage: null,
      itemRoleDescriptionMessage: null,
    },
    on: {
      init: (s) => mark(s.activeIndex),
      slideChange: (s) => mark(s.activeIndex),
    },
  });

  tabs.forEach((t, k) => t.addEventListener('click', () => swiper.slideTo(k)));
  // 탭 위 방향키: 넘기기는 Swiper keyboard 가 맡고(같은 키를 두 번 처리하지 않게), 여기서는 포커스만 새 탭으로 옮기라고 표시 + Home/End
  tabList.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { tabFocus = true; return; }
    if (e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    tabFocus = true;
    swiper.slideTo(e.key === 'Home' ? 0 : N - 1);
  });
  // 동작 줄이기 · 768px 이하 autoHeight 는 화면 설정이 바뀌면 다시 적용
  mqReduce.addEventListener?.('change', () => { swiper.params.speed = mqReduce.matches ? 0 : 500; });
  mqMobile.addEventListener?.('change', () => {
    swiper.params.autoHeight = mqMobile.matches;
    if (!mqMobile.matches) swiper.wrapperEl.style.removeProperty('height');
    swiper.update();
  });
  // 화살표 자리: 카드 양옆 바깥에 [24px + 화살표 48px] 이 들어가고, 오른쪽 화살표가 플로팅 퀵메뉴와 16px 이상 떨어져 있어야 바깥
  const frame = root.querySelector('.t-gal__frame');
  const placeNav = () => {
    if (!frame || !prevBtn) return;
    root.classList.toggle('is-nav-below', !navFitsOutside(frame, 24 + 48));
  };
  placeNav();
  let rt = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(placeNav); });
  document.addEventListener('components:loaded', placeNav); // 퀵메뉴(include)가 들어온 뒤
  window.addEventListener('load', () => { placeNav(); swiper.update(); }, { once: true }); // 이미지·글꼴로 카드 높이가 바뀐 뒤

  if (jump >= 0) {
    const go = () => {
      const sec = root.closest('section') || root;
      const headerH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
      window.scrollTo({ top: Math.max(0, sec.getBoundingClientRect().top + window.scrollY - headerH - 24), behavior: 'auto' });
    };
    requestAnimationFrame(go);
    window.addEventListener('load', () => requestAnimationFrame(go), { once: true }); // 이미지·글꼴로 위쪽 높이가 바뀐 뒤 한 번 더
  }
}

  /* demo:start */
/* ---------- 로그인 후 돌아갈 곳 (member/login.html?return=community/case-view.html?id=case-18) ----------
   치료사례 상세의 '로그인 후 확인해보세요'가 return 을 붙여 보낸다. 사이트 안 주소(폴더/파일.html?…)만 받는다(다른 사이트로 보내기 방지)
   로그인 성공 후 이동은 서버 연결 때 — api.js signInWithKakao(returnUrl) · 이메일 로그인에서 이 주소로 보낼 것
   시안: 안내 문구 + '시안 확인용: 로그인한 것처럼 보기' 링크(그 글 + ?login=1 — api.js isLoggedIn) */
function loginReturnUrl() {
  const r = new URLSearchParams(location.search).get('return') || '';
  return /^(community|about|treatment|faq)\/[a-z-]+\.html(\?[\w=&%.-]*)?$/.test(r) ? `${document.documentElement.dataset.root || '.'}/${r}` : null;
}
function initLoginReturn() {
  const box = document.querySelector('[data-login-return]');
  const url = loginReturnUrl();
  if (!box || !url) return;
  box.innerHTML = `로그인하면 보시던 치료사례로 돌아갑니다. <a class="member__return-demo" href="${url}${url.includes('?') ? '&' : '?'}login=1">시안 확인용: 로그인한 것처럼 보기 →</a>`;
  box.hidden = false;
}

/* ---------- 회원가입·로그인 폼 (member/join.html · login.html, 2026-12-07) ----------
   API.signUp · API.signIn (⚠️ 시연용 브라우저 저장 — 관리자 '회원 관리'와 같은 데이터). 오류는 폼 위 한 줄 + 그 칸으로 포커스
   성공하면 ?return= 글(치료사례 등) 또는 홈으로 */
function initMemberForms() {
  const bind = (form, submit) => {
    const msg = form.querySelector('[data-member-msg]');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('[type="submit"]');
      msg.hidden = true;
      btn.disabled = true;
      const res = await submit(form);
      btn.disabled = false;
      if (res.ok) { location.href = loginReturnUrl() || `${document.documentElement.dataset.root || '.'}/index.html`; return; }
      msg.textContent = res.error.message;
      msg.hidden = false;
      // 필수 동의 누락(agree) → 체크 안 된 첫 동의 칸으로
      const firstAgree = form.querySelector('[data-agree]:not(:checked)')?.name || 'agreeTerms';
      const field = { id: 'id', loginId: 'loginId', name: 'name', email: 'email', password: 'password', phone: 'phone', agree: firstAgree }[res.error.field];
      (field && form.elements.namedItem(field) || msg).focus?.();
      if (!field) msg.scrollIntoView({ block: 'center' });
    });
  };
  const join = document.querySelector('[data-member-join]');
  // 전체 동의 ↔ 개별 동의 (일부만 체크면 '전체 동의'는 중간 상태). 동의 4개 = 모두 필수 — 이용약관 · 개인정보 수집·이용 · 두 지점 공동 이용 · 만 14세 이상 (원고 docs/content/terms-privacy.md 2번)
  const agreeOf = (v) => ({ agreeTerms: !!v('agreeTerms')?.checked, agreePrivacy: !!v('agreePrivacy')?.checked, agreeShare: !!v('agreeShare')?.checked, agreeAge: !!v('agreeAge')?.checked });
  const all = join?.querySelector('[data-agree-all]');
  if (all) {
    const items = [...join.querySelectorAll('[data-agree]')];
    const sync = () => { const n = items.filter((x) => x.checked).length; all.checked = n === items.length; all.indeterminate = n > 0 && n < items.length; };
    all.addEventListener('change', () => { items.forEach((x) => { x.checked = all.checked; }); sync(); });
    items.forEach((x) => x.addEventListener('change', sync));
  }
  if (join) bind(join, async (f) => {
    const v = (k) => f.elements.namedItem(k);
    const res = await window.API.signUp({
      loginId: v('loginId').value, name: v('name').value, email: v('email').value, password: v('password').value, phone: v('phone').value,
      ...agreeOf(v),
    });
    if (res.ok) await window.UI.alert(`${res.data.member.name} 님, 가입되었습니다. (시안 — 이 브라우저에만 저장)`, { title: '회원가입' });
    return res;
  });
  const login = document.querySelector('[data-member-login]');
  if (login) bind(login, (f) => window.API.signIn(f.elements.namedItem('id').value, f.elements.namedItem('password').value));
  // 간편가입 '추가 정보 입력' (initSocial 이 연결 뒤 이 폼을 연다)
  const extra = document.querySelector('[data-social-extra]');
  if (extra) bind(extra, async (f) => {
    const v = (k) => f.elements.namedItem(k);
    const res = await window.API.socialSignUp({
      name: v('name').value, phone: v('phone').value,
      ...agreeOf(v), // 동의 묶음은 가입 폼에서 이 폼으로 옮겨 온 것 (initSocial openExtra)
    });
    if (res.ok) await window.UI.alert(`${res.data.member.name} 님, 가입되었습니다. (시안 — 이 브라우저에만 저장)`, { title: '회원가입' });
    else if (res.error.code === 'EXPIRED') { await window.UI.alert(res.error.message); location.reload(); }
    return res;
  });
}

/* ---------- 간편 가입·로그인 (member/join.html · login.html — common.css .u402) ----------
   누르면: 누른 버튼만 남아 가운데 동그라미로 모임(나머지 접힘) → 스피너(API.socialLogin) → 체크 '연결됐어요' → 다음 단계
   가입 화면: 처음 연결 → '추가 정보 입력'(이름·휴대폰 + 위 가입 폼의 약관 동의 묶음을 옮겨 씀) / 이미 가입한 계정 → 로그인
   로그인 화면: 가입한 계정 → 로그인 / 없으면 '가입되지 않은 계정입니다 — 회원가입으로' 안내 후 버튼 원래대로
   ⚠️ 시연용 — 서버 연결 시 socialLogin 이 OAuth 화면으로 이동하고, 돌아온 뒤 이 흐름을 잇는다 */
function initSocial() {
  const box = document.querySelector('[data-social]');
  if (!box) return;
  const mode = box.dataset.social; // join | login
  const msg = box.querySelector('[data-social-msg]');
  const status = box.querySelector('[data-social-status]');
  const items = [...box.querySelectorAll('.u402__item')];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // 시간 순서 (원본): '연결 중…' 1500ms → '연결됐어요' (미가입이면 1200ms 뒤 복귀 → 800ms 뒤 상태 정리). 모션 줄이기 500 / 800 / 0
  const T = calm ? { connect: 500, hold: 800, settle: 0 } : { connect: 1500, hold: 1200, settle: 800 };
  const NEXT = calm ? 800 : 900; // 성공: '연결됐어요'를 보여 준 뒤 다음 화면으로
  const root = document.documentElement.dataset.root || '..';
  // 등장(u402-in)이 끝나면 애니메이션을 떼어 낸다 — 누른 뒤 이동과 겹치지 않게 (마지막 버튼 지연 + 0.7s)
  const ready = () => box.classList.add('is-ready');
  const readyTimer = setTimeout(ready, calm ? 0 : (items.length - 1) * 70 + 80 + 700);
  const setD = (li, d) => li.style.setProperty('--u402-d', String(d));
  // 누른 버튼: 묶음 세로 가운데로 = (묶음 높이 − 버튼 높이) / 2 − 그 버튼 위치. 나머지: (가운데 − 자기 위치) × 0.55. 지연용 거리 = 칸 수
  const gather = (picked) => {
    const list = box.querySelector('.u402__list').getBoundingClientRect();
    const p = items.indexOf(picked);
    items.forEach((li, i) => {
      const r = li.getBoundingClientRect();
      const top = r.top - list.top;
      const center = (list.height - r.height) / 2;
      const dy = li === picked ? center - top : (center - top) * 0.55;
      li.style.setProperty('--u402-dy', `${dy.toFixed(1)}px`);
      setD(li, Math.abs(i - p));
      if (li !== picked) li.inert = true; // 사라진 버튼은 클릭·포커스 안 됨
    });
  };
  // 미가입 안내 때만: 제자리 복귀(기본 전환 .6s spring, 지연 max(0, 거리 − 1) × 50ms) → 800ms 뒤 상태 정리
  const restore = async () => {
    items.forEach((li) => { setD(li, Math.max(0, Number(li.style.getPropertyValue('--u402-d') || 0) - 1)); li.inert = false; });
    box.classList.remove('is-busy');
    await wait(T.settle);
    box.classList.remove('is-connecting', 'is-done');
    items.forEach((li) => { li.classList.remove('is-picked'); setD(li, 0); });
    status.textContent = '';
  };
  box.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-provider]');
    if (!btn || box.classList.contains('is-busy') || box.classList.contains('is-connecting')) return;
    clearTimeout(readyTimer); ready();
    const provider = btn.dataset.provider;
    const li = btn.closest('.u402__item');
    msg.hidden = true;
    gather(li);
    li.classList.add('is-picked');
    box.classList.add('is-busy', 'is-connecting');
    btn.setAttribute('aria-busy', 'true');
    status.textContent = `${window.API.JOIN_PATHS[provider]} 계정 연결 중…`;
    const [res] = await Promise.all([window.API.socialLogin(provider, { mode }), wait(T.connect)]);
    btn.removeAttribute('aria-busy');
    const linked = res.ok || res.error.code === 'NOT_REGISTERED' || res.error.code === 'SUSPENDED'; // 회사 쪽 연결은 된 경우
    if (linked) { box.classList.add('is-done'); status.textContent = '연결됐어요'; }
    if (res.ok && res.data.status === 'signedIn') {
      await wait(NEXT);
      if (mode === 'join') await window.UI.alert(`이미 가입된 계정이라 로그인했습니다. ${res.data.member.name} 님, 반갑습니다.`, { title: '간편가입' });
      location.href = loginReturnUrl() || `${root}/index.html`;
      return;
    }
    if (res.ok && res.data.status === 'needSignUp') { await wait(NEXT); openExtra(provider); return; }
    if (linked) await wait(T.hold);
    msg.innerHTML = res.error.code === 'NOT_REGISTERED'
      ? `${window.UI.esc(res.error.message.replace(/\.$/, ''))} — <a href="${root}/member/join.html">회원가입으로</a>`
      : window.UI.esc(res.error.message);
    msg.hidden = false;
    await restore();
    btn.focus();
  });

  // 가입 화면: 추가 정보 입력으로 바꾸기 / 되돌리기
  const extra = document.querySelector('[data-social-extra]');
  if (!extra) return;
  const agree = document.querySelector('[data-join-agree]');
  const agreeHome = agree && { parent: agree.parentNode, next: agree.nextSibling };
  const others = [box, document.querySelector('[data-social-divider]'), document.querySelector('[data-member-join]'), document.querySelector('[data-join-links]')].filter(Boolean);
  function openExtra(provider) {
    extra.querySelector('[data-social-name]').textContent = window.API.JOIN_PATHS[provider];
    if (agree) extra.querySelector('[data-agree-slot]').append(agree);
    others.forEach((el) => { el.hidden = true; });
    extra.hidden = false;
    box.classList.remove('is-busy', 'is-connecting', 'is-done');
    items.forEach((li) => { li.classList.remove('is-picked'); li.inert = false; setD(li, 0); });
    status.textContent = '';
    fadeIn(extra);
    extra.querySelector('.u402-extra__title').focus();
    window.scrollTo({ top: Math.max(0, extra.getBoundingClientRect().top + window.scrollY - 120), behavior: calm ? 'auto' : 'smooth' });
  }
  extra.querySelector('[data-social-cancel]').addEventListener('click', () => {
    try { sessionStorage.removeItem('witee-social-pending'); } catch (err) { /* 없음 */ }
    if (agree && agreeHome) agreeHome.parent.insertBefore(agree, agreeHome.next);
    extra.hidden = true;
    others.forEach((el) => { el.hidden = false; });
    box.querySelector('[data-provider]').focus();
  });
}

  /* demo:end */
/** 페이지 안에서 내용이 바뀔 때 서서히 나타나기 (common.css .is-fade-in — 서브페이지 열 때와 같은 효과) */
function fadeIn(el) {
  if (!el) return;
  el.classList.remove('is-fade-in');
  void el.offsetWidth; // 다시 붙여도 애니메이션이 처음부터 돌게
  el.classList.add('is-fade-in');
  el.addEventListener('animationend', () => el.classList.remove('is-fade-in'), { once: true });
}

/* ---------- 의료진 소개 (about/doctors.html) ----------
   위: 소개 블록(doctors.html 에 직접 — 왼쪽 네이비 문구 | 오른쪽 원내 사진 흑백)
   지점별 묶음: [지점 색 작은 라벨 + '창원점 의료진'] 아래 원장 — 겸직 원장(김영우)은 두 지점 모두, 이름 아래 [창원점][마산점] 지점 색 태그 두 개
   원장(원장 사이 가는 가로선, 위아래 간격 일정): 모두 같은 방향(사진 왼쪽) — 2026-11-09 구조 변경
     [사진(크기 고정, 아래 끝 = 상자 아래 끝, 상자보다 높으면 위로 솟음) | 옅은 파랑 상자(높이 480px 고정, 넘치면 내용만큼)
        상자 안 위에서부터: 이름 52px 굵게 + 직함 ······ 학회·학교 로고(site-data.js logos)
                         진료과 태그(지점 색 면) + 주요 진료(site-data.js focus) + 겸직 지점 태그
                         (28~36px) 약력 1열(항목 4개 이상 = 2열, 왼쪽 열 먼저) — [이름~약력] 묶음 세로 가운데]
   약력: 지금 데이터 순서 그대로가 아니라 분류 순서 — 전문의 → 학력 → 경력 → 연수·학회 활동, 색·굵기는 모두 같음 (site-data.js SITE.classifyCareer · isTraining)
   사진: 원장별 보정값(site-data.js photoScale·photoOffsetY·photoOffsetX → --ps·--py·--px), 흰 배경 사진(photoBlend 켜진 원장)도 이 페이지에서는 multiply 를 쓰지 않음 — 흰 가운·얼굴로 상자 색이 비쳐서. 대신 .is-whitebg 가장자리만 녹임 (메인 의료진은 그대로 multiply)
     스타일: common.css '의료진 소개'. 1024px 이하 = 사진 위 · 정보 아래, 이름 36px, 약력 1열
   지점 이동 버튼(.doc-branch-nav): 화면 아래 고정 [창원점 N][마산점 N] — 누르면 그 지점 제목이 헤더 + 24px 아래에 오게 스크롤, 스크롤 위치로 현재 지점 표시(aria-current),
     배너 구간에서는 숨기고 의료진 목록에 들어오면 나타나며 푸터에 닿으면 사라짐. 주소 해시 #changwon / #masan 반영(이 주소로 들어오면 그 지점으로 바로) */
/* ---------- 의료진 소개 — 소개 블록 사진 갤러리 ([data-doc-gal], 2026-12-07 — doctors.html · 모양: common.css '.doc-gal') ----------
   Swiper 14.5.0: 큰 사진(박스 오른쪽 칸) 1장씩 · loop 없음 · 자동 넘김 없음 · 전환 600ms(동작 줄이기면 0) · 키보드 좌우 · a11y(한국어)
   작은 미리보기(박스 아래): Swiper thumbs 로 연결 — 큰 사진을 넘기면 선택(swiper-slide-thumb-active)도 따라감, 누르면(버튼 · 키보드 Enter 포함) 그 장으로
     한 줄을 넘치면 옆으로 넘김(freeMode), 넘치지 않으면 가운데(centerInsufficientSlides)
   화살표: 박스 양옆 바깥(세로 가운데) — 자리가 없으면 사진 칸 안 좌우로 옮김(.is-nav-inside, 버튼을 사진 칸으로 옮김). 768px 이하는 숨김(손가락으로 넘김) */
function initDocGallery() {
  const root = document.querySelector('[data-doc-gal]');
  const mainEl = root?.querySelector('[data-doc-gal-main]');
  const thumbsEl = root?.querySelector('[data-doc-gal-thumbs]');
  if (!mainEl || !thumbsEl || typeof window.Swiper !== 'function') return;
  const frame = root.querySelector('.doc-gal__frame');
  const photo = root.querySelector('.doc-intro__photo');
  const prevBtn = root.querySelector('[data-doc-gal-prev]');
  const nextBtn = root.querySelector('[data-doc-gal-next]');
  const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const speed = () => (mqReduce.matches ? 0 : 600);

  const thumbs = new window.Swiper(thumbsEl, {
    slidesPerView: 'auto',
    spaceBetween: 12,
    freeMode: true,
    watchSlidesProgress: true,
    centerInsufficientSlides: true,
    speed: speed(),
  });
  const thumbBtns = [...thumbsEl.querySelectorAll('.doc-gal__thumb-btn')];
  const main = new window.Swiper(mainEl, {
    slidesPerView: 1,
    speed: speed(),
    loop: false,
    navigation: { prevEl: prevBtn, nextEl: nextBtn },
    thumbs: { swiper: thumbs },
    keyboard: { enabled: true, onlyInViewport: true, pageUpDown: false },
    a11y: {
      enabled: true,
      prevSlideMessage: '이전 사진',
      nextSlideMessage: '다음 사진',
      firstSlideMessage: '첫 번째 사진입니다',
      lastSlideMessage: '마지막 사진입니다',
      slideLabelMessage: '{{index}} / {{slidesLength}}',
      containerMessage: null,
      containerRoleDescriptionMessage: null,
      itemRoleDescriptionMessage: null,
    },
    on: {
      init: (s) => thumbBtns.forEach((b, k) => b.setAttribute('aria-current', String(k === s.activeIndex))),
      slideChange: (s) => thumbBtns.forEach((b, k) => b.setAttribute('aria-current', String(k === s.activeIndex))),
    },
  });
  // 미리보기 버튼: Swiper thumbs 는 마우스·터치 탭만 받으므로 키보드 Enter·Space 도 되게 직접 연결
  thumbBtns.forEach((b, k) => b.addEventListener('click', () => main.slideTo(k)));
  mqReduce.addEventListener?.('change', () => { main.params.speed = speed(); thumbs.params.speed = speed(); });

  // 화살표 자리: 박스 양옆 바깥에 [16px + 화살표 44px] 이 들어가면 바깥(frame), 아니면 사진 칸 안
  const placeNav = () => {
    const inside = !navFitsOutside(frame, 16 + 44);
    root.classList.toggle('is-nav-inside', inside);
    const host = inside ? photo : frame;
    if (prevBtn.parentElement !== host) host.append(prevBtn, nextBtn);
    // 사진 칸 안일 때 플로팅 퀵메뉴가 사진 오른쪽 끝을 덮으면(태블릿 너비) 오른쪽 화살표를 퀵메뉴 왼쪽으로 비켜 둠
    const q = document.querySelector('.quick--float');
    const ql = q && q.offsetWidth ? q.getBoundingClientRect().left : Infinity;
    const cover = inside ? Math.max(0, photo.getBoundingClientRect().right - ql) : 0;
    root.style.setProperty('--doc-gal-next-shift', cover ? `${Math.ceil(cover) + 8}px` : '0px');
  };
  placeNav();
  let rt = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(rt); rt = requestAnimationFrame(placeNav); });
  document.addEventListener('components:loaded', placeNav); // 퀵메뉴(include)가 들어온 뒤
  window.addEventListener('load', () => { placeNav(); main.update(); thumbs.update(); }, { once: true });
}

function renderDoctorsPage() {
  initDocGallery();
  const box = document.querySelector('[data-doctors-page]');
  if (!box) return;
  const { esc, img } = window.UI;
  const S = window.SITE;
  const EN = { changwon: 'CHANGWON', masan: 'MASAN' };
  const groups = S.branches.map((b) => ({ b, docs: S.getDoctorsByBranch(b.id) }));
  /* 약력: 순서는 분류 순서 — 전문의 → 학력 → 경력 → 연수 → 학회 활동. 글자 색·굵기는 모두 같음
     (2026-11-09 예전 '전문의·학력·경력 = 네이비 굵게 / 연수·학회 = 기본' 구분 삭제)
     항목 4개 이상 = 2열(.is-2col): 왼쪽 열을 위→아래로 먼저 채우고 오른쪽 열로 (행 수 = 올림(항목 ÷ 2) → --career-rows, grid-auto-flow: column). 3개 이하 = 1열
     행 수(1열 = 항목 수, 2열 = 왼쪽 열 항목 수)로 크기 단계: 3행 이하 rows-s · 4~5행 rows-m · 6행 이상 rows-l (article 클래스, common.css) */
  const CAREER_2COL_MIN = 4;
  const careerOf = (d) => {
    const by = { cert: [], edu: [], career: [], training: [], society: [] };
    (d.career || []).forEach((c) => { const k = S.classifyCareer(c); by[k === 'career' && S.isTraining(c) ? 'training' : k].push(c); });
    const all = [...by.cert, ...by.edu, ...by.career, ...by.training, ...by.society].map((c) => `<li>${esc(c)}</li>`);
    const two = all.length >= CAREER_2COL_MIN;
    const rows = two ? Math.ceil(all.length / 2) : all.length;
    return { rows, html: `<div class="doctor-profile__career${two ? ' is-2col' : ''}"><ul class="doctor-profile__list" style="--career-rows:${rows}">${all.join('')}</ul></div>` };
  };
  const rowsClass = (rows) => (rows <= 3 ? 'rows-s' : rows <= 5 ? 'rows-m' : 'rows-l');
  box.innerHTML = groups.map(({ b, docs }) => `
    <section class="doctor-group" id="${b.id}" data-branch="${b.id}" aria-labelledby="doctor-group-${b.id}">
      <div class="doctor-group__head" data-reveal="fade-up">
        <p class="doctor-group__label" aria-hidden="true">${EN[b.id] || ''}</p>
        <h2 class="doctor-group__title" id="doctor-group-${b.id}"><span class="text-${b.id}">${esc(b.name)}</span> 의료진</h2>
      </div>
      <div class="doctor-profiles">
        ${docs.map((d) => {
          /* 사진 크롭 (site-data.js staffCrop — 김영우 원장 구도 기준, 메인 의료진 값과 따로)
             사진 틀 = 높이 --ph0 고정, 상자 아래 끝에 붙음. 사진 높이 = 틀 × scale, 정수리(y)를 틀 위 끝에, 얼굴 가운데(x)를 틀 가운데에. 아래는 틀 아래 끝에서 잘림 */
          const c = d.staffCrop || {};
          const ht = Math.min(0.4, Math.max(0, Number(c.y ?? d.photoHeadTop) || 0));
          const fix = `--cs:${Number(c.scale) || (1 / (1 - ht)).toFixed(4)};--cx:${Number(c.x) || 0.5};--cy:${ht}`;
          const both = d.branches.length > 1;
          const logos = (d.logos || []).filter((l) => l && l.src);
          const car = (d.career || []).length ? careerOf(d) : null;
          return `
          <article data-reveal="fade-up" class="doctor-profile ${rowsClass(car ? car.rows : 0)}" id="${b.id}-${S.doctorSlug(d)}" style="${fix}">
            <div class="doctor-profile__box">
            <div class="doctor-profile__head">
              <div class="doctor-profile__id">
                <h3 class="doctor-profile__name"><strong>${esc(d.name)}</strong> <span>${esc(d.title)}</span></h3>
                <p class="doctor-profile__tags">${d.dept ? `<span class="doctor-profile__dept">${esc(d.dept)}</span>` : ''}${d.focus ? `<span class="doctor-profile__focus">${esc(d.focus)}</span>` : ''}${both ? `<span class="doctor-profile__both">${d.branches.map((id) => `<span class="doctor-profile__branch" data-branch="${id}">${esc(S.branches.find((x) => x.id === id)?.name || id)}</span>`).join('')}<span class="sr-only">겸직</span></span>` : ''}</p>
              </div>
              ${logos.length ? `<ul class="doctor-profile__logos">${logos.map((l) => `<li><img src="${img(l.src)}" alt="${esc(l.alt || '')}" loading="lazy"></li>`).join('')}</ul>` : ''}
            </div>
            ${car ? car.html : ''}
            </div>
            <div class="doctor-profile__photo${d.photoBlend === false ? '' : ' is-whitebg'}"><img class="doctor-profile__img" src="${img(String(d.photo || '').replace(/\.[a-z]+$/i, '-cut.png'))}" alt="${esc(d.name)} ${esc(d.title)} 사진" loading="lazy"></div>
          </article>`;
        }).join('')}
      </div>
    </section>`).join('');
  box.querySelectorAll('.doctor-profile__img').forEach((im) => im.addEventListener('error', () => im.classList.add('is-missing'), { once: true }));
  window.UI.reveal(box); // 지점 제목·원장 블록 등장 효과(common.js data-reveal — 치과소개와 같은 fade-up)
  /* 가로 배치: 위쪽 묶음(.sub-layout)과 원장 목록(.doc-list)이 같은 가운데 단일 폭(최대 1200px) — CSS 만으로(common.css '서브 레이아웃', 2026-11-30 예전 1600px 폭 계산 삭제)
     약력이 길면 상자는 내용대로 길어지고 사진 칸도 따라 길어지지만, 사진은 크기 고정(--ph0 기준) + 칸 아래 끝에 붙음 — 늘어난 만큼 위가 빈다 (common.css) */
  initDoctorBranchNav(groups);
}

function initDoctorBranchNav(groups) {
  const sections = groups.map(({ b }) => document.getElementById(b.id)).filter(Boolean);
  if (!sections.length) return;
  const { esc } = window.UI;
  const nav = document.createElement('nav');
  nav.className = 'doc-branch-nav';
  nav.setAttribute('aria-label', '지점별 의료진 바로가기');
  nav.innerHTML = groups.map(({ b, docs }) => `<a class="doc-branch-nav__btn" href="#${b.id}" data-branch="${b.id}">${esc(b.name)} <span class="doc-branch-nav__n">${docs.length}</span></a>`).join('');
  document.body.appendChild(nav); // main 안에 두면 서브페이지 등장 효과(opacity) 동안 쌓임 순서가 흔들릴 수 있어 body 바로 아래
  const btns = [...nav.querySelectorAll('[data-branch]')];
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const headerH = () => parseFloat(getComputedStyle(root).getPropertyValue('--header-h')) || 0;
  const topOf = (sec) => sec.getBoundingClientRect().top + window.scrollY - headerH() - 24; // 지점 제목이 헤더 + 24px 아래
  let lockUntil = 0; // 버튼으로 부드럽게 스크롤하는 동안은 누른 지점을 현재로 고정 (지나가는 지점으로 깜빡이지 않게)
  let current = '';

  const setCurrent = (id) => {
    if (id === current) return;
    current = id;
    btns.forEach((a) => { if (a.dataset.branch === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  };
  // 가로 위치: 본문(.sub-body) 가운데. 모바일에서 오른쪽 아래 '+' 버튼과 겹치면 왼쪽으로 비킨다
  function place() {
    const body = (document.querySelector('.doc-list [data-doctors-page]') || document.querySelector('.sub-body'))?.getBoundingClientRect(); // 원장 목록 가운데 (= 화면 가운데, 여백이 좌우 같음)
    if (!body) return;
    let x = body.left + body.width / 2;
    const plus = document.querySelector('.quick__toggle');
    const pr = plus && getComputedStyle(plus).display !== 'none' ? plus.getBoundingClientRect() : null;
    const half = nav.offsetWidth / 2;
    if (pr && pr.width && x + half > pr.left - 12) x = Math.max(half + 8, pr.left - 12 - half);
    nav.style.setProperty('--nav-x', `${Math.round(x)}px`);
  }
  function update() {
    const y = window.scrollY;
    // 현재 지점: 지점 묶음 위 끝이 (헤더 아래) 화면 40% 선을 지났는지
    const line = y + headerH() + window.innerHeight * 0.4;
    let id = sections[0].id;
    sections.forEach((s) => { if (s.getBoundingClientRect().top + y <= line) id = s.id; });
    if (Date.now() > lockUntil) setCurrent(id);
    // 보이기: 의료진 목록 위 끝이 화면 가운데(50%) 선 위로 올라왔고 (배너 구간·첫 화면에서는 숨김), 푸터 위 끝이 버튼 아래 끝 + 16px 보다 아래일 때
    const listTop = sections[0].getBoundingClientRect().top;
    const footer = document.querySelector('.footer');
    const navBottom = window.innerHeight - (parseFloat(getComputedStyle(nav).bottom) || 32);
    const footerHit = footer && footer.getBoundingClientRect().top < navBottom + 16;
    nav.classList.toggle('is-visible', listTop < window.innerHeight * 0.5 && !footerHit);
  }
  function go(id, { smooth = true } = {}) {
    const sec = document.getElementById(id);
    if (!sec) return;
    setCurrent(id);
    const anim = smooth && !reduce.matches;
    lockUntil = anim ? Date.now() + 1000 : 0;
    window.scrollTo({ top: Math.max(0, topOf(sec)), behavior: anim ? 'smooth' : 'instant' });
  }
  nav.addEventListener('click', (e) => {
    const a = e.target.closest('[data-branch]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
    e.preventDefault();
    history.replaceState(null, '', `#${a.dataset.branch}`);
    go(a.dataset.branch);
  });
  // 스크롤로 지점이 바뀌면 주소 해시도 맞춘다 (뒤로가기 기록은 남기지 않음, 원장 카드 해시 #changwon-lee-eunju 는 건드리지 않음)
  let hashTimer = 0;
  const syncHash = () => {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      if (!nav.classList.contains('is-visible') || !current || location.hash === `#${current}` || /^#(changwon|masan)-/.test(location.hash)) return;
      history.replaceState(null, '', `#${current}`);
    }, 250);
  };
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; update(); syncHash(); });
  }, { passive: true });
  window.addEventListener('resize', () => { place(); update(); });
  document.addEventListener('components:loaded', () => { place(); update(); });
  // 처음 위치: #changwon / #masan → 그 지점 바로, #changwon-lee-eunju(메인 '의료진 자세히 보기') → 그 원장 카드
  const hash = decodeURIComponent(location.hash.slice(1));
  requestAnimationFrame(() => {
    place();
    if (groups.some(({ b }) => b.id === hash)) go(hash, { smooth: false });
    else if (hash) {
      const el = document.getElementById(hash);
      if (el) window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerH() - 24), behavior: 'instant' });
    }
    update();
  });
}

/* ---------- 병원소개 (about/clinic.html) = 예전 병원 둘러보기 + 오시는길 ----------
   지점 탭(창원점·마산점): 선택한 지점 패널만 보이고 주소 해시가 #changwon / #masan 으로 바뀐다(직접 링크·뒤로가기 가능)
   패널마다 ① 지점명 ② 내부 둘러보기(갤러리 + 라이트박스) ③ 오시는길(카카오맵 + 주소·전화·이메일·진료시간) ④ 교통·주차 안내
   지도: .loc__map 안의 카카오맵 '지도 퍼가기' 코드는 페이지를 읽는 동안 실행돼야 해서 HTML 에 그대로 둔다(API 키 불필요).
   숨긴 패널은 display:none 이 아니라 화면 밖에 같은 너비로 두므로(sub.css .clinic-panel) 지도가 처음부터 제 크기로 그려지고,
   탭이 열릴 때 relayout(지도 다시 맞추기)도 한 번 더 한다 */
function renderClinic() {
  const DAY_LABEL = { 토: '토요일', 일: '일요일' }; // 오시는길 진료시간 — 요일 라벨을 '토요일'처럼 풀어 쓴다 (site-data.js hours.label 은 다른 곳에서 짧게 씀)
  const panels = [...document.querySelectorAll('.clinic-panel')];
  if (!panels.length) return;
  const { esc, telHref, img } = window.UI;
  const DOT = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4" fill="currentColor"/></svg>';

  // ③ 지점 정보 · ④ 교통·주차
  window.SITE.branches.forEach((b) => {
    const info = document.querySelector(`[data-loc-info="${b.id}"]`);
    if (info) {
      info.innerHTML = `
        <dl>
          <dt>주소</dt><dd class="loc__lines">${(b.addressLines || [b.address]).map((l, i, arr) => `<strong class="loc__line">${esc(l)}${i === arr.length - 1 && b.addressNote ? ` (${esc(b.addressNote)})` : ''}</strong>`).join('')}${b.landmark ? `<span class="loc__line loc__sub">${esc(b.landmark)}</span>` : ''}</dd>
          <dt class="loc__dt--mid">전화</dt><dd><a class="loc__tel" href="${telHref(b.tel)}">${esc(b.tel)}</a></dd>
          <dt>이메일</dt><dd>${esc(b.email)}</dd>
          <dt>진료시간</dt><dd class="loc__lines">${b.hours.map((x) => `<span class="loc__line loc__hour${/휴진/.test(x.time) ? ' is-off' : ''}"><span class="loc__day">${esc(DAY_LABEL[x.label] || x.label)}</span><span class="loc__time">${esc(x.time)}</span></span>`).join('')}${b.hoursNote ? `<span class="loc__line loc__holiday">${esc(b.hoursNote)}</span>` : ''}</dd>
        </dl>`;
    }
    const transit = document.querySelector(`[data-loc-transit="${b.id}"]`);
    if (transit) {
      const rows = [
        { type: '주차', lines: [].concat(b.parking || '주차 가능 · 자세한 안내는 전화로 문의해 주세요') }, // parking: 문자열 또는 줄 배열
        ...b.transit,
      ];
      transit.innerHTML = `
        <ul class="transit__list">
          ${rows.map((t) => `<li class="transit__item"><strong>${esc(t.type)}</strong><div>${t.lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div></li>`).join('')}
        </ul>
        <ul class="amenities clinic-amenities" aria-label="이용안내">${b.amenities.map((a) => `<li>${DOT}${esc(a)}</li>`).join('')}</ul>`;
    }
  });

  // ② 내부 둘러보기: 지점별 갤러리
  const galleries = [...document.querySelectorAll('[data-tour-gallery]')];
  galleries.forEach((g) => {
    const photos = window.SITE.tour[g.dataset.tourGallery] || [];
    g.innerHTML = photos.map((p, i) => `
      <button type="button" class="gallery__item img-ph" data-index="${i}" aria-label="${esc(p.caption)} 크게 보기">
        <img src="${img(p.file)}" alt="${esc(p.caption)}" loading="lazy">
        <span class="gallery__cap">${esc(p.caption)}</span>
      </button>`).join('');
  });

  // 지점 탭 (+ 주소 해시)
  const tabs = [...document.querySelectorAll('.branch-tabs [role="tab"]')];
  const ids = tabs.map((t) => t.dataset.branch);
  function relayoutMaps(panel) {
    // 카카오맵이 숨겨졌다 보일 때 깨지지 않게 다시 맞춘다 — 퍼가기 지도는 창 크기 변화(resize)를 받아 다시 그린다
    requestAnimationFrame(() => {
      window.dispatchEvent(new Event('resize'));
      panel.querySelectorAll('.root_daum_roughmap').forEach((m) => { m.style.width = '99.9%'; requestAnimationFrame(() => { m.style.width = ''; }); });
    });
  }
  function select(branch, { focus = false, push = false } = {}) {
    if (!ids.includes(branch)) branch = ids[0];
    const changed = !panels.find((p) => p.dataset.branch === branch)?.classList.contains('is-active');
    tabs.forEach((t) => {
      const on = t.dataset.branch === branch;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    panels.forEach((p) => {
      const on = p.dataset.branch === branch;
      p.classList.toggle('is-active', on);
      p.inert = !on;
      p.setAttribute('aria-hidden', String(!on));
      if (on) relayoutMaps(p);
      if (on && changed) fadeIn(p); // 지점 탭을 바꿀 때 서서히
    });
    const hash = `#${branch}`;
    if (location.hash !== hash) history[push ? 'pushState' : 'replaceState'](null, '', hash);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab.dataset.branch, { push: true }));
    tab.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      select(tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length].dataset.branch, { focus: true, push: true });
    });
  });
  window.addEventListener('popstate', () => select(location.hash.slice(1)));
  window.addEventListener('hashchange', () => select(location.hash.slice(1)));
  select(location.hash.slice(1));

  // 라이트박스 (두 지점 갤러리 공용 — 연 갤러리의 사진만 넘긴다)
  const box = document.createElement('div');
  box.className = 'lightbox';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', '사진 크게 보기');
  box.tabIndex = -1; // 열릴 때 포커스는 라이트박스 자체로(테두리 없음) — 키보드는 Tab 으로 닫기·이전·다음
  box.innerHTML = `
    <figure class="lightbox__figure"><img class="lightbox__img" alt=""><figcaption class="lightbox__cap"></figcaption></figure>
    <button type="button" class="lightbox__btn lightbox__close" aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    <button type="button" class="lightbox__btn lightbox__prev" aria-label="이전 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button type="button" class="lightbox__btn lightbox__next" aria-label="다음 사진"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 5l7 7-7 7"/></svg></button>`;
  document.body.appendChild(box);
  const lbImg = box.querySelector('.lightbox__img');
  const lbCap = box.querySelector('.lightbox__cap');
  let gallery = null;
  let photos = [];
  let index = 0;
  let opener = null;

  function open(i) {
    index = (i + photos.length) % photos.length;
    const p = photos[index];
    // 갤러리에서 실제로 표시된 주소(temp 대체 포함)를 그대로 사용
    lbImg.src = gallery.querySelector(`[data-index="${index}"] img`)?.currentSrc || img(p.file);
    lbImg.alt = p.caption;
    lbCap.textContent = `${p.caption} (${index + 1} / ${photos.length})`;
    if (!box.classList.contains('is-open')) {
      box.classList.add('is-open');
      document.body.classList.add('is-locked');
      box.focus({ preventScroll: true });
    }
  }
  function close() {
    box.classList.remove('is-open');
    document.body.classList.remove('is-locked');
    opener?.focus();
  }
  galleries.forEach((g) => g.addEventListener('click', (e) => {
    const item = e.target.closest('.gallery__item');
    if (!item) return;
    gallery = g;
    photos = window.SITE.tour[g.dataset.tourGallery] || [];
    opener = item;
    open(Number(item.dataset.index));
  }));
  box.querySelector('.lightbox__close').addEventListener('click', close);
  box.querySelector('.lightbox__prev').addEventListener('click', () => open(index - 1));
  box.querySelector('.lightbox__next').addEventListener('click', () => open(index + 1));
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  document.addEventListener('keydown', (e) => {
    if (!box.classList.contains('is-open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') open(index - 1);
    if (e.key === 'ArrowRight') open(index + 1);
  });
}

/* 목록을 그린 뒤 주소 해시의 글로 이동 + 잠깐 강조 (내용이 늦게 그려져 브라우저 기본 이동이 안 되므로) */
/* ---------- 커뮤니티 게시판 (치과소식·공지사항·치료사례 목록 + 상세) — assets/js/board.js ---------- */

/* ---------- 자주 묻는 질문 ---------- */
/* FAQ 게시판 — 분류 탭('전체' + 진료 6개 + 창원점 · 마산점) + 아코디언 (2026-12-07 FAQ 50문항 · 2026-12-08 분류 8개)
   분류 = api.js FAQ_CATEGORIES (데이터 category 키) · 주소 ?cat=changwon 처럼 열면 그 탭으로 시작, 탭을 누르면 주소도 바뀜(뒤로 가기 X — replaceState)
   예전 키(?cat=main · treatment)나 모르는 키는 '전체' · 탭 줄이 넘치면 가로 스크롤, 선택한 탭이 보이게 스크롤
   진료 탭과 지점 탭 사이 얇은 구분선(첫 지점 탭 li.is-branch-start) · 창원점·마산점 탭은 지점색 점만(글자·바탕은 다른 탭과 같음) · 처음엔 모두 닫힘 · 답변 안 전화번호는 tel: 링크 · 검색 없음 (2026-12-07)
   구조화 데이터(FAQPage)는 faq/index.html 에 정적으로 — scripts/content/md-to-faq.js 가 faq.json 과 함께 만든다 */
/* 칩 줄이 넘칠 때: 오른쪽 끝 흐림(.is-fade-end) — 끝까지 밀면 없앰 (FAQ · 치과 백과사전 공용, 다시 계산하는 함수를 돌려줌) */
function chipRowFade(wrap) {
  const fade = () => {
    const over = wrap.scrollWidth > wrap.clientWidth + 1;
    wrap.classList.toggle('is-fade-end', over && wrap.scrollLeft + wrap.clientWidth < wrap.scrollWidth - 2);
    wrap.classList.toggle('is-fade-start', over && wrap.scrollLeft > 2);
  };
  wrap.addEventListener('scroll', fade, { passive: true });
  window.addEventListener('resize', fade);
  new ResizeObserver(fade).observe(wrap);
  return fade;
}
/* 선택한 칩이 줄 밖에 있으면 보이게 스크롤 (60px = 끝 흐림 56px 에 가리지 않게) */
function showChip(wrap, chip, behavior = 'smooth') {
  const r = chip.getBoundingClientRect(), w = wrap.getBoundingClientRect();
  if (r.left < w.left || r.right > w.right) wrap.scrollBy({ left: r.left < w.left ? r.left - w.left - 60 : r.right - w.right + 60, behavior });
}

async function renderFaqList() {
  const box = document.querySelector('[data-faq-list]');
  if (!box) return;
  const catsEl = document.querySelector('[data-faq-cats]');
  const catsWrap = document.querySelector('[data-faq-cats-wrap]');
  const countEl = document.querySelector('[data-faq-count]');
  const CATS = [['all', '전체'], ...Object.entries(window.API.FAQ_CATEGORIES || {})];
  const BRANCH_TABS = ['changwon', 'masan'];
  const fadeEdge = chipRowFade(catsWrap);
  const { esc } = window.UI;
  const chevron = '<svg class="faq-item__arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg>';
  let rows = [];
  const fromUrl = new URLSearchParams(location.search).get('cat');
  let cat = CATS.some(([k]) => k === fromUrl) ? fromUrl : 'all';

  const item = (f, i) => `
    <li class="faq-item">
      <button class="accordion__btn faq-item__btn" type="button" id="faq-q${i}" aria-expanded="false" aria-controls="faq-a${i}">
        <span class="faq-item__mark" aria-hidden="true">Q</span>
        <span class="faq-item__cat">${esc(f.categoryName || '')}</span>
        <span class="faq-item__text">${esc(f.question)}</span>
        ${chevron}
      </button>
      <div class="accordion__panel" id="faq-a${i}" role="region" aria-labelledby="faq-q${i}">
        <div class="faq-item__answer">
          <span class="faq-item__mark" aria-hidden="true">A</span>
          <p class="faq-item__a">${window.UI.answerHtml(f.answer)}</p>
        </div>
      </div>
    </li>`;

  const inCat = (c) => (c === 'all' ? rows : rows.filter((r) => r.category === c));
  // 분류 칩 (커뮤니티 게시판 분류 칩과 같은 .board-cats__btn) — 옆 숫자 = 질문 수, 지점 탭은 앞에 지점색 점
  function drawCats() {
    catsEl.innerHTML = CATS.map(([k, name]) => `<li${k === BRANCH_TABS[0] ? ' class="is-branch-start"' : ''}><button type="button" class="board-cats__btn" data-faq-cat="${esc(k)}" aria-pressed="${k === cat}">${BRANCH_TABS.includes(k) ? `<i class="faq-cats__dot faq-cats__dot--${esc(k)}" aria-hidden="true"></i>` : ''}${esc(name)} <span class="board-cats__n">${inCat(k).length}</span></button></li>`).join('');
  }
  function draw() {
    const list = inCat(cat);
    drawCats();
    countEl.innerHTML = `총 <b>${list.length}</b>개 질문`;
    fadeEdge();
    box.innerHTML = list.length ? list.map(item).join('') : '<li class="faq-list__empty">등록된 질문이 없습니다.</li>';
  }

  catsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-faq-cat]');
    if (!btn) return;
    cat = btn.dataset.faqCat;
    const url = new URL(location.href);
    if (cat === 'all') url.searchParams.delete('cat'); else url.searchParams.set('cat', cat);
    history.replaceState(history.state, '', url);
    draw();
    const cur = catsEl.querySelector(`[data-faq-cat="${CSS.escape(cat)}"]`);
    cur?.focus({ preventScroll: true }); // 칩을 다시 그려도 키보드 위치 유지
    if (cur) showChip(catsWrap, cur);
    fadeIn(box);
  });
  window.UI.accordion(box); // 목록을 다시 그려도 위임 방식이라 그대로 동작

  drawCats();
  try {
    rows = await window.API.getFaqs();
    draw();
    const cur = catsEl.querySelector('[aria-pressed="true"]');
    if (cur && cat !== 'all') catsWrap.scrollLeft += cur.getBoundingClientRect().left - catsWrap.getBoundingClientRect().left - 24; // ?cat= 으로 열었을 때 그 칩이 보이게 (왼쪽 24px 여유)
  } catch (err) {
    console.error(err);
    box.innerHTML = '<li class="faq-list__empty">질문을 불러오지 못했습니다.</li>';
  }
}

/* ---------- 치과 백과사전 목록 (encyclopedia/index.html, 2026-12-23) ----------
   카드 120개는 HTML 에 들어 있고(scripts/content/build-encyclopedia.js 가 만듦) 여기서는 숨기고 보여 주기만 한다
   분류 칩 × 가나다 칩 × 검색 — 모두 겹쳐 적용. 상태는 주소에(?cat=implant&initial=ㄱ&q=…, replaceState) → 용어 페이지에서 뒤로 와도 그대로. ?cat= 은 이름(임플란트)도 됨
   검색: 한글명 · 영문명 · 관련 검색어 · 요약(대소문자 무시, 한글은 띄어쓰기도 무시), 초성만 넣으면(ㅅㄱㅊㄹ) 한글명 · 관련 검색어의 초성 */
function initEncyclopedia() {
  const listEl = document.querySelector('[data-ency-list]');
  if (!listEl) return;
  const form = document.querySelector('[data-ency-search]');
  const input = form.elements.q;
  const countEl = document.querySelector('[data-ency-count]');
  const resetEl = document.querySelector('[data-ency-reset]');
  const emptyEl = document.querySelector('[data-ency-empty]');
  const { esc } = window.UI;
  const low = (s) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
  const norm = (s) => low(s).replace(/ /g, '');
  const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  const choOf = (s) => [...s].map((c) => { const i = c.charCodeAt(0) - 0xac00; return i >= 0 && i < 11172 ? CHO[Math.floor(i / 588)] : c; }).join('');
  // 짧은 영문(3글자 이하: CT · GBR)은 단어 시작에서만 — 'extraCTion' 에 걸리지 않게
  const hasEn = (w, en) => { for (let i = w.indexOf(en); i >= 0; i = w.indexOf(en, i + 1)) if (en.length > 3 || !/[a-z]/.test(w[i - 1] || '')) return true; return false; };
  const cards = [...listEl.children].map((el) => {
    const names = el.dataset.names.split('|');
    const texts = [...names, ...['.ency-card__en', '.point-card__text'].map((s) => el.querySelector(s).textContent)];
    return { el, cat: el.dataset.cat, initial: el.dataset.initial, words: texts.map(norm), raw: texts.map(low), cho: names.map((n) => choOf(norm(n))) };
  });
  const rows = Object.fromEntries([...document.querySelectorAll('[data-ency-chips]')].map((wrap) => [wrap.dataset.encyChips, { wrap, chips: [...wrap.querySelectorAll('button')] }]));
  Object.values(rows).forEach((r) => chipRowFade(r.wrap));

  const state = { cat: '', initial: '', q: '' };
  const params = new URLSearchParams(location.search);
  const catParam = params.get('cat');
  const catChip = catParam && rows.cat.chips.find((b) => b.dataset.value === catParam || b.firstChild.textContent.trim() === catParam);
  if (catChip) state.cat = catChip.dataset.value;
  if (rows.initial.chips.some((b) => b.dataset.value === params.get('initial'))) state.initial = params.get('initial');
  state.q = (params.get('q') || '').trim();
  input.value = state.q;

  function draw() {
    const q = norm(state.q);
    const isCho = /^[ㄱ-ㅎ]+$/.test(q);
    const en = /[a-z]/.test(q) && low(state.q); // 영문은 띄어쓰기를 지켜 비교 — 붙여서 보면 'ligatinG BRacket' 이 'gbr' 로 걸림
    let n = 0;
    cards.forEach((c) => {
      const hit = !q || (isCho ? c.cho.some((w) => w.includes(q)) : en ? c.raw.some((w) => hasEn(w, en)) : c.words.some((w) => w.includes(q)));
      const on = hit && (!state.cat || c.cat === state.cat) && (!state.initial || c.initial === state.initial);
      c.el.hidden = !on;
      if (on) n += 1;
    });
    for (const [key, r] of Object.entries(rows)) r.chips.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === state[key])));
    const label = [rows.cat.chips.find((b) => state.cat && b.dataset.value === state.cat)?.firstChild.textContent.trim(), state.initial, state.q && `‘${state.q}’`].filter(Boolean).join(' · ');
    countEl.innerHTML = `${label ? `${esc(label)} ` : '총 '}<b>${n}</b>개 용어`;
    resetEl.hidden = !label;
    emptyEl.hidden = n > 0;
    const url = new URL(location.href);
    Object.entries(state).forEach(([k, v]) => (v ? url.searchParams.set(k, v) : url.searchParams.delete(k)));
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }

  for (const [key, r] of Object.entries(rows)) {
    r.wrap.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state[key] = b.dataset.value;
      draw();
      showChip(r.wrap, b);
    });
  }
  const search = () => { state.q = input.value.trim(); draw(); };
  input.addEventListener('input', search);
  form.addEventListener('submit', (e) => { e.preventDefault(); search(); });
  resetEl.addEventListener('click', () => {
    Object.assign(state, { cat: '', initial: '', q: '' });
    input.value = '';
    draw();
    Object.values(rows).forEach((r) => showChip(r.wrap, r.chips[0]));
    input.focus({ preventScroll: true });
  });
  draw();
  Object.entries(rows).forEach(([key, r]) => { if (state[key]) showChip(r.wrap, r.chips.find((b) => b.dataset.value === state[key]), 'instant'); });
}

/* ---------- 비급여 진료비용 (fee.html) ----------
   데이터: assets/data/fee.json (api.js getFees) — 병원 제공 수가표 순서 그대로 { category(진료), name(구분), amount(숫자), from?(true = '~' 붙임) }
   분류 칩 = 진료(categories 순서, 앞에 '전체') · 같은 진료가 이어지면 진료 칸 병합(rowspan, 세로 가운데) · 머리글·내용 모두 가운데 정렬 · 표 하나로 그린다: PC = 표, 모바일(768px 이하) = 같은 표를 카드 모양으로(sub.css) · 인쇄 = 지금 보이는 행만 표로(@media print)
   표 아래: 안내 목록 하나 — 맨 위 promo 한 줄(lines 를 ', ' 로 잇고 note 는 앞 '*' 빼고 괄호로, --color-accent · promo 를 지우거나 lines 를 비우면 그 줄 없음) + notes */
async function renderFeePage() {
  const root = document.querySelector('[data-fee]');
  if (!root) return;
  const { esc } = window.UI;
  const $ = (sel) => root.querySelector(sel);
  const body = $('[data-fee-body]');
  const catsEl = $('[data-fee-cats]');
  const scopeEl = $('[data-fee-scope]');
  const ALL = '전체';
  let data = null;
  let rows = [];
  let cat = ALL;

  // 690000 → '690,000원' · from: true → '3,500,000원~'
  const amountHtml = (r) => `${Number(r.amount).toLocaleString('ko-KR')}<span class="fee-table__won">원${r.from ? '~' : ''}</span>`;
  // 같은 진료가 이어지는 행은 진료 칸 하나로 합친다(rowspan) — span = 그 묶음의 행 수, 0 = 위 칸에 합쳐진 행
  const row = (r, span) => `
    <tr${span ? ' class="fee-table__first"' : ''}>
      ${span ? `<th scope="rowgroup" class="fee-table__cat"${span > 1 ? ` rowspan="${span}"` : ''}>${esc(r.category)}</th>` : ''}
      <td class="fee-table__name">${esc(r.name)}</td>
      <td class="fee-table__amount">${amountHtml(r)}</td>
    </tr>`;

  function draw() {
    const list = cat === ALL ? rows : rows.filter((r) => r.category === cat);
    const cats = [ALL, ...data.categories];
    catsEl.innerHTML = cats.map((c) => `<li><button type="button" class="board-cats__btn" data-fee-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c)} <span class="board-cats__n">${c === ALL ? rows.length : rows.filter((r) => r.category === c).length}</span></button></li>`).join('');
    scopeEl.textContent = `인쇄 범위: ${cat} — ${list.length}개 항목 · 기준일 ${data.baseDateLabel}${data.baseDateNote ? ` (${data.baseDateNote})` : ''}`;
    body.innerHTML = list.length
      ? list.map((r, i) => {
        if (i && list[i - 1].category === r.category) return row(r, 0);
        let n = 1;
        while (list[i + n]?.category === r.category) n += 1;
        return row(r, n);
      }).join('')
      : '<tr><td colspan="3" class="fee-table__empty">해당 항목이 없습니다.</td></tr>';
  }

  catsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fee-cat]');
    if (!btn) return;
    cat = btn.dataset.feeCat;
    draw();
    catsEl.querySelector(`[data-fee-cat="${CSS.escape(cat)}"]`)?.focus({ preventScroll: true }); // 칩을 다시 그려도 키보드 위치 유지
  });
  $('[data-fee-print]').addEventListener('click', () => window.print());

  try {
    data = await window.API.getFees();
    rows = data.items.filter((r) => !r.hidden); // hidden: true = 화면·인쇄에서 뺌(데이터는 남김)
    $('[data-fee-date]').textContent = data.baseDateLabel;
    $('[data-fee-date-note]').textContent = data.baseDateNote ? `(${data.baseDateNote})` : '';
    draw();
    // 할인 문구(promo)는 안내 맨 위 한 줄로: 'A, B (단, …)' — 데이터는 lines·note 그대로
    const lines = data.promo?.lines?.filter(Boolean) || [];
    const note = (data.promo?.note || '').replace(/^\*\s*/, '');
    const promoLine = lines.length ? `<li class="fee-notes__promo">${esc(lines.join(', '))}${note ? ` (${esc(note)})` : ''}</li>` : '';
    $('[data-fee-notes]').innerHTML = promoLine + (data.notes || []).map((t) => `<li>${esc(t)}</li>`).join('');
  } catch (err) {
    console.error(err);
    body.innerHTML = '<tr><td colspan="3" class="fee-table__empty">비급여 진료비용을 불러오지 못했습니다.</td></tr>';
  }
}

/* ---------- 치과소개 브랜드 페이지 (about/intro.html, 2026-11-10) ----------
   한 화면씩 넘기기 · 섹션 점은 fullpage.js(메인과 공용, data-fp-section)가 맡고, 여기서는 데이터로 그리는 부분만
   3 숫자(3칸 — 개원 · 전문의 · 평일 야간진료, 2026-11-30 지점 칸 삭제): 전문의 수 = SITE.doctors 중 보류·퇴사(hidden · status pending/retired) 제외, 평일 마감 = 진료시간 '평일'
     화면에 들어오면 0 → 값으로 올라감(1.2s) — 움직임 줄이기면 바로 값
   5 병원 둘러보기: SITE.tour[지점](병원소개·오시는길과 같은 내부 사진 + 공간 이름, 2026-12-04) — 탭(지점) + 큰 사진 1장 + 썸네일(누르면 큰 사진 교체)
   6 OUR COMMUNITY: 대표 활동 3개(API.getActivities featured — 치과 활동 페이지와 같은 카드·사진 크게 보기) + 활동 더보기 + 협약 기관 띠 SITE.partners.list(메인과 같음) — 왼쪽 문구 + 한 줄 흐르는 로고
   7 디지털 장비: site-data.js SITE.digitalSystem(3D 모르페우스 · 3D CT · 구강카메라) — 진료 페이지 3D 디지털 시스템 블록과 같은 데이터 · 이미지
     (치과소개에서만 3D 스캐너 → 구강카메라, 아래 INTRO_DIGITAL_SWAP) */
function renderIntroPage() {
  const S = window.SITE;
  const { esc } = window.UI;
  const root = document.documentElement.dataset.root || '.';
  // 3. 숫자
  if (S) {
    const active = (d) => !d.hidden && !['pending', 'retired'].includes(d.status);
    const set = (sel, v) => document.querySelectorAll(sel).forEach((el) => { el.dataset.count = v; });
    set('[data-intro-doctors]', (S.doctors || []).filter(active).length);
    const wk = (S.branches?.[0]?.hours || []).find((h) => /^평일/.test(h.label));
    const close = wk ? wk.time.split(/[–~-]/).pop().trim() : '';
    if (close) set('[data-intro-close]', parseInt(close, 10));
  }
  const counts = [...document.querySelectorAll('[data-count]')];
  const show = (el, v) => { el.textContent = `${v}${el.dataset.suffix || ''}`; };
  counts.forEach((el) => show(el, el.dataset.count));
  // 0 → 값으로 올라가는 효과 = 공통 함수(common.js UI.countOnView — 메인 협약 기관 숫자와 같음, 2400ms ease-out, 한 번만, 움직임 줄이기면 바로 값)
  const statList = document.querySelector('[data-intro-stats]');
  window.UI.countOnView(statList, 0.4, (k) => counts.forEach((el) => show(el, Math.round(Number(el.dataset.count) * k))), { after: window.UI.revealed(statList) }); // 칸이 차례로 다 나타난 뒤 카운트 시작(common.js data-reveal)
  // 4. 4가지 약속 — 일반 스크롤(1024px 이하·낮은 화면): 약속 한 칸씩 화면에 들어오면 아래에서 올라오며 등장(sub.css .is-wait → .is-in, 한 번만)
  //    PC 한 화면 넘기기에서는 섹션 안 단계(fullpage.js)가 보이기를 맡고 이 클래스는 CSS 가 무시. 움직임 줄이기면 효과 없음
  const prSteps = document.querySelectorAll('.intro-pr__step');
  if (prSteps.length && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.replace('is-wait', 'is-in');
      io.unobserve(e.target);
    }), { threshold: 0.2 });
    prSteps.forEach((el) => { el.classList.add('is-wait'); io.observe(el); });
  }
  // 5. 병원 둘러보기 — 사진 = 병원소개(오시는길, about/clinic.html) 내부 사진과 같은 데이터 SITE.tour[지점] { file, caption }
  //    큰 사진은 사진 전체가 보이게(세로 사진은 양옆 여백 — sub.css .intro-tour__main), 썸네일은 칸에 꽉 채움. 큰 사진 아래 공간 이름
  const tabsBox = document.querySelector('[data-intro-tour-tabs]');
  const view = document.querySelector('[data-intro-tour]');
  const tour = Object.fromEntries(Object.entries(S?.tour || {}).map(([id, list]) => [id, list.map((x) => ({ name: x.file.replace(/\.[a-z]+$/i, ''), caption: x.caption || '' }))]));
  const B = (S?.branches || []).filter((b) => (tour[b.id] || []).length);
  const slot = (name, ratio, size, alt = '') => `<div class="t-slot" style="aspect-ratio: ${ratio}" data-slot="${esc(name)}" data-slot-alt="${esc(alt)}"><span class="t-slot__ph" aria-hidden="true">${esc(name.split('/').pop())}${size ? ` · ${size}` : ''}</span></div>`; // 자리표시 글자 = 파일 이름만
  if (tabsBox && view && B.length) {
    let branch = B[0].id;
    let pick = 0;
    const draw = () => {
      const list = tour[branch];
      const b = B.find((x) => x.id === branch);
      const cur = list[pick];
      const label = (x, i) => x.caption || `사진 ${i + 1}`;
      view.innerHTML = `<figure class="intro-tour__main" role="tabpanel" aria-label="${esc(b.name)} 사진">${slot(cur.name, '3/2', '', `${b.name} ${label(cur, pick)}`)}${cur.caption ? `<figcaption class="intro-tour__cap">${esc(cur.caption)}</figcaption>` : ''}</figure>
        <div class="intro-tour__thumbs">${list.map((x, i) => `<button type="button" class="intro-tour__thumb" data-tour-pick="${i}" aria-label="${esc(b.name)} ${esc(label(x, i))} 크게 보기" aria-current="${i === pick}">${slot(x.name, '3/2', '')}</button>`).join('')}</div>`;
      fillSlots(view);
    };
    tabsBox.innerHTML = B.map((b, i) => `<button type="button" class="t-connect__tab" role="tab" aria-selected="${i === 0}" data-tour-branch="${b.id}"><i class="t-connect__dot t-connect__dot--${b.id}" aria-hidden="true"></i>${esc(b.name)}</button>`).join('');
    tabsBox.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tour-branch]');
      if (!t || t.dataset.tourBranch === branch) return;
      branch = t.dataset.tourBranch; pick = 0;
      tabsBox.querySelectorAll('[data-tour-branch]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
      draw();
    });
    view.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tour-pick]');
      if (!t) return;
      pick = Number(t.dataset.tourPick);
      draw();
    });
    draw();
  }
  // 6. OUR COMMUNITY 대표 활동 3개 — 치과 활동 데이터(API.getActivities featured, order 순) · 카드·사진 크게 보기는 치과 활동 페이지와 같은 것(activityCard)
  //    대표 활동이 3개보다 적으면 남는 칸은 자리표시 카드(회색 4:3 + '활동명', 누를 수 없음·화면낭독기 숨김) — 대표 활동이 들어오면 자동으로 바뀜. 시안 미리보기 ?mock=9
  const cWrap = document.querySelector('[data-intro-community]');
  if (cWrap) {
    const ul = cWrap.querySelector('.act-grid');
    const phCard = '<li class="act-card is-ph" aria-hidden="true"><span class="act-card__btn"><span class="act-card__photo t-slot"></span><span class="act-card__body"><span class="act-card__title">활동명</span></span></span></li>';
    const draw = (list) => {
      if (list.length) mountActivityCards(ul, list); else ul.innerHTML = '';
      ul.insertAdjacentHTML('beforeend', phCard.repeat(Math.max(0, 3 - list.length)));
    };
    draw([]);
    window.API.getActivities({ featured: true, limit: 3 }).then(draw).catch((err) => console.error(err));
  }
  // 6. 협약 기관 로고 띠(OUR COMMUNITY 섹션 아래쪽) — 메인과 같은 데이터(SITE.partners.list). 한 줄 흐르는 띠: 같은 묶음 2번 이어 붙여 왼쪽으로 계속 흐름(두 번째는 화면낭독기에서 숨김)
  //    속도 26px/s, 포인터를 올리면 속도가 0 으로 미끄러지듯 줄고 내리면 다시 올라감. 화면 밖·탭 숨김이면 멈춤. 움직임 줄이기면 흐르지 않고 줄바꿈 목록(sub.css)
  const pBox = document.querySelector('[data-intro-partners]');
  const plist = S?.partners?.list || [];
  if (pBox && plist.length) {
    const SPEED = 26; // px/s
    const track = pBox.querySelector('.u421-track');
    pBox.querySelector('[data-intro-partner-count]').textContent = plist.length;
    const item = (x) => `<li class="u421-lg${x.logo ? ' has-logo' : ''}">${x.logo ? `<img src="${root}/assets/images/partners/${esc(x.logo)}" alt="${esc(x.name)}" loading="lazy" decoding="async" draggable="false">` : `<span>${esc(x.name)}</span>`}</li>`;
    const lis = plist.map(item).join('');
    track.innerHTML = `<div class="u421-row"><ul class="u421-list" aria-label="협약 기관 목록">${lis}</ul><ul class="u421-list" aria-hidden="true">${lis}</ul></div>`;
    pBox.hidden = false;
    const row = track.firstElementChild;
    const first = row.firstElementChild;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let loopW = 0; // 한 묶음 폭 + 묶음 사이 간격
    const measure = () => { loopW = first.getBoundingClientRect().width + parseFloat(getComputedStyle(row).columnGap || 0); };
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(first); else measure();
    let x = 0, v = SPEED, target = SPEED, last = 0, raf = 0, onScreen = true;
    const frame = (now) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      v += (target - v) * Math.min(1, dt * 4); // 미끄러지듯 멈춤·출발
      x -= v * dt;
      if (loopW && -x >= loopW) x += loopW;
      row.style.transform = `translate3d(${x}px,0,0)`;
      raf = requestAnimationFrame(frame);
    };
    const run = () => { if (!raf && onScreen && !document.hidden && !still.matches) { last = 0; raf = requestAnimationFrame(frame); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    track.addEventListener('pointerenter', () => { target = 0; pBox.classList.add('is-hover'); });
    track.addEventListener('pointerleave', () => { target = SPEED; pBox.classList.remove('is-hover'); });
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : run()));
    still.addEventListener?.('change', () => { if (still.matches) { stop(); row.style.transform = ''; } else run(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; onScreen ? run() : stop(); }).observe(track);
    run();
  }
  // 7. 디지털 장비 — 진료 페이지 '3D 디지털 시스템' 공통 블록과 같은 데이터·사진 (site-data.js SITE.digitalSystem, 진료 공통 문구 · 2026-12-08)
  const dig = document.querySelector('[data-intro-digital]');
  if (dig && window.SITE?.digitalSystemItems) {
    const items = window.SITE.digitalSystemItems('');
    dig.style.setProperty('--cols', items.length);
    dig.innerHTML = items.map((x) => `<li class="t-digital__item">${slot(x.slot, x.ratio, x.size, x.name)}<h3 class="t-digital__name">${esc(x.name)}</h3><p class="t-digital__text">${esc(x.text)}</p></li>`).join('');
  }
  fillSlots(document);
}

  /* demo:start */
/* ---------- 아이디·비밀번호 찾기 (member/find.html) ----------
   탭 = 주소 해시(#id · #pw, 로그인 화면 링크에서 바로 열림). 입력 확인만 하고 "서버 연결 후 동작합니다" 안내 — 시연용
   TODO(서버): POST /api/member/find-id · /api/member/reset-password (docs/API-SPEC.md 4-12) */
function initMemberFind() {
  const root = document.querySelector('[data-member-find]');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const show = (key) => {
    tabs.forEach((t) => {
      const on = t.getAttribute('href') === `#${key}`;
      t.setAttribute('aria-selected', String(on));
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  };
  show(location.hash === '#pw' ? 'pw' : 'id');
  tabs.forEach((t) => t.addEventListener('click', (e) => {
    e.preventDefault();
    const key = t.getAttribute('href').slice(1);
    history.replaceState(null, '', `#${key}`);
    show(key);
  }));
  window.addEventListener('hashchange', () => show(location.hash === '#pw' ? 'pw' : 'id'));
  root.querySelectorAll('[data-find-form]').forEach((form) => {
    const msg = form.querySelector('[data-find-msg]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const empty = [...form.querySelectorAll('[required]')].find((el) => !el.value.trim());
      const badEmail = [...form.querySelectorAll('input[type="email"]')].find((el) => el.value.trim() && !el.checkValidity());
      msg.hidden = false;
      if (empty || badEmail) {
        const label = form.querySelector(`label[for="${(empty || badEmail).id}"]`)?.textContent.trim();
        const josa = (w) => { const c = (w || '').charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 && c % 28 ? '을' : '를'; };
        msg.textContent = empty ? `${label}${josa(label)} 입력해 주세요.` : '이메일 형식을 확인해 주세요.';
        (empty || badEmail).focus();
        return;
      }
      msg.textContent = '서버 연결 후 동작합니다. 지금은 시안 화면이라 아이디 안내·비밀번호 재설정 메일이 발송되지 않습니다.';
    });
  });
}
  /* demo:end */
