/* ==========================================================================
   공통 동작 — 헤더 / 모바일 메뉴 / 퀵메뉴 / 푸터 지점정보 / 전화 시트 / 이미지 대체 / 아코디언
   ========================================================================== */
(function () {
  const root = document.documentElement.dataset.root || '.';
  const SITE = window.SITE || { branches: [], social: {} };

  /* ---------- 헬퍼 (페이지 스크립트에서도 사용) ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const telHref = (tel) => `tel:${tel.replace(/[^0-9]/g, '')}`;
  const img = (file) => (/^(blob:|data:|https?:|\/)/.test(String(file || '')) ? file : `${root}/assets/images/${file}`); // 관리자에서 고른 사진(blob:)·전체 주소는 그대로
  /** 배경 이미지: 실제 파일 위에 temp 를 깔아 둔다 (실제 파일이 없으면 temp 가 보임) */
  const bg = (file) => `url('${img(file)}'), url('${root}/assets/images/temp/${file}')`;
  const formatDate = (iso, withTime) => {
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    const date = `${String(d.getFullYear()).slice(2)}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    return withTime ? `${date} ${p(d.getHours())}:${p(d.getMinutes())}` : date;
  };
  const branchBadge = (branch) => {
    const map = { changwon: ['창원점', 'changwon'], masan: ['마산점', 'masan'], both: ['창원·마산', 'both'] };
    const [label, cls] = map[branch] || map.both;
    return `<span class="badge badge--${cls}">${label}</span>`;
  };

  /** 공지 한 줄 (메인 공지 · community/notice.html 공통, 스타일 common.css '공지 한 줄 목록')
      [번호(표 보기만)] [지점 태그 — 지점 공통이면 없음(표 보기는 '공통')] 제목(말줄임) …… 날짜
      opts: href(링크), no(번호 칸 글자 — 있으면 표 보기), pinned(번호 칸에 '공지' 태그) */
  const NOTICE_BRANCH = { changwon: '창원점', masan: '마산점' };
  const noticeLine = (r, { href, no, table = false } = {}) => {
    const d = new Date(r.date);
    const p = (n) => String(n).padStart(2, '0');
    const date = `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
    const t = NOTICE_BRANCH[r.branch];
    const tag = t ? `<span class="notice-line__tag notice-line__tag--${r.branch}">${t}</span>` : (table ? '<span class="notice-line__common">공통</span>' : '');
    const noCell = table ? `<span class="notice-line__no">${r.pinned ? '<span class="board-tag">공지</span>' : esc(no)}</span>` : '';
    return `<a class="notice-line${r.pinned && table ? ' is-pinned' : ''}" href="${href}">${noCell}${table ? `<span class="notice-line__branch">${tag}</span>` : tag}<span class="notice-line__title">${esc(String(r.title).replace(/\s*\n\s*/g, ' '))}</span><time class="notice-line__date" datetime="${esc(r.date)}">${date}</time></a>`;
  };

  /** 아코디언: 하나 열면 나머지는 닫힘 */
  function accordion(container) {
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('.accordion__btn');
      if (!btn || !container.contains(btn)) return;
      const willOpen = btn.getAttribute('aria-expanded') !== 'true';
      container.querySelectorAll('.accordion__btn').forEach((b) => setPanel(b, b === btn && willOpen));
    });
  }
  function setPanel(btn, open) {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    btn.setAttribute('aria-expanded', String(open));
    panel.style.height = open ? `${panel.scrollHeight}px` : '0px';
  }

  /** FAQ 답변 글 → HTML: 글자 이스케이프 + 전화번호(055-716-2884 같은 형식)는 누르면 전화 걸리는 링크 (2026-12-07)
      문단(빈 줄)은 그대로 — 답변 칸 white-space: pre-line 이 줄바꿈을 보여 준다 */
  function answerHtml(text) {
    return esc(text || '답변 준비 중입니다.').replace(/\b0\d{1,2}-\d{3,4}-\d{4}\b/g, (t) => `<a class="faq-tel" href="${telHref(t)}">${t}</a>`);
  }

  /** FAQ 아코디언 한 줄 (메인 FAQ — faq/index.html 은 pages.js renderFaqList 의 Q·A 모양) */
  function faqItem(f, i, prefix) {
    const no = String(i + 1).padStart(2, '0');
    return `
      <li class="accordion__item">
        <button class="accordion__btn" type="button" id="${prefix}-q${i}" aria-expanded="false" aria-controls="${prefix}-a${i}">
          <span class="accordion__no">${no}</span>
          <span class="accordion__q">${esc(f.question)}</span>
          <span class="accordion__icon" aria-hidden="true"></span>
        </button>
        <div class="accordion__panel" id="${prefix}-a${i}" role="region" aria-labelledby="${prefix}-q${i}">
          <p class="accordion__a">${answerHtml(f.answer)}</p>
        </div>
      </li>`;
  }

  /* ---------- 글자 굴림 버튼 (.roll-text) ----------
     버튼 글자를 한 글자씩 칸(overflow: hidden)으로 나누고, 각 칸에 원래 글자 + 아래 복사본(aria-hidden)을 쌓는다.
     hover·focus-visible 때 두 줄을 translateY(-100%)로 올리고, 글자마다 --i × 30ms 시차 (common.css .roll-text).
     안의 아이콘(svg)도 같은 방식으로 마지막 순서에 굴러간다. 아이콘만 있는 버튼도 그대로 동작.
     화면낭독기: 버튼 aria-label = 글자(없을 때만 넣음) → 쪼갠 글자·복사본은 읽히지 않는다.
     글자를 바꿀 때(언어 전환 등)는 UI.rollText(el, '새 글자') 로 다시 만든다 → 복사본도 함께 바뀜 */
  function rollText(el, text) {
    const icons = [...el.querySelectorAll(':scope > svg, :scope > .roll-text__icon .roll-text__a > svg')];
    const label = (text ?? (el.dataset.rollLabel || [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(''))).trim();
    el.dataset.rollLabel = label;
    if (label && (!el.hasAttribute('aria-label') || el.dataset.rollAria)) { el.setAttribute('aria-label', label); el.dataset.rollAria = '1'; }
    const cell = (i, a, b, extra = '') => `<span class="roll-text__ch${extra}" style="--i:${i}"><span class="roll-text__a">${a}</span><span class="roll-text__b" aria-hidden="true">${b}</span></span>`;
    const chars = [...label];
    const html = (chars.length ? `<span class="roll-text__label">${chars.map((c, i) => { const t = c === ' ' ? '&nbsp;' : esc(c); return cell(i, t, t); }).join('')}</span>` : '') +
      icons.map((svg, k) => cell(chars.length + k, svg.outerHTML, svg.outerHTML, ' roll-text__icon')).join('');
    el.innerHTML = html;
    el.querySelectorAll('svg').forEach((s) => s.setAttribute('aria-hidden', 'true'));
  }
  function initRollText(scope = document) {
    scope.querySelectorAll('.roll-text:not([data-roll-label])').forEach((el) => rollText(el));
  }
  initRollText();

  /* ---------- 서브 가로 탭 줄 (.sub-tabs — body.has-subnav, 스타일 common.css '서브 레이아웃', 2026-11-30 사이드 메뉴 대신) ----------
     탭 줄이 넘치면(모바일) 현재 페이지 탭이 보이게 가로로 당겨 둔다(가운데쯤)
     같은 대메뉴 안 이동 = 본문부터 열기 위한 기록은 subnav-jump.js 가 맡는다(의료진 소개만 — 배너가 있는 페이지) */
  function initSubTabs() {
    const list = document.querySelector('.sub-tabs__list');
    const cur = list?.querySelector('a[aria-current="page"]');
    if (!cur || list.scrollWidth <= list.clientWidth) return;
    const { left, right } = cur.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    if (right > box.right - 16 || left < box.left) list.scrollLeft += left - box.left - (box.width - (right - left)) / 2;
  }
  initSubTabs();
  document.fonts?.ready.then(initSubTabs); // 웹폰트가 늦게 적용되면 탭 폭이 바뀜

  /* ---------- 하단 메뉴 선택바 (가로 탭 줄이 있는 모든 서브페이지 — 스타일 common.css '하단 메뉴 선택바') ----------
     커뮤니티·FAQ·화이트e치과 묶음(.sub-tabs[data-group="커뮤니티" | "FAQ" | "화이트e치과"])은 만들지 않음 (2026-12-04) — 진료과목만 남음
     2026-11-10 v2: 펼치기 없이 같은 묶음 항목을 전부 한 줄로 — [임플란트 · 치아교정 · …] (묶음 이름 없음, 가로 탭 링크를 그대로 읽음)
     현재 페이지 = 흰 면 + 남색 굵게(aria-current="page"). 줄이 넘치면 바 안에서 가로 스크롤(처음에 현재 항목을 가운데로) + 양 끝 남색 그라데이션
     보임: 가로 탭 줄(.sub-tabs)이 화면 위로 완전히 사라졌고, 푸터(지점 바로가기 바부터)가 화면에 없을 때 (IntersectionObserver)
     위치: 화면 아래 가운데 24px(모바일 = 하단 고정 바 위 12px, 폭 = 화면 - 32px — CSS)
       의료진 소개의 '지점 이동 버튼'(.doc-branch-nav)이 보이면 그 위 12px · 같은 가로 중심
       모바일에서 오른쪽 아래 '+' 퀵메뉴 버튼은 선택바가 보이는 동안 선택바 위 12px 로 올림(가로 폭이 화면 전체라 겹쳐서) */
  function initSubnavBar() {
    const tabs = document.querySelector('.sub-tabs');
    const links = tabs ? [...tabs.querySelectorAll('.sub-tabs__list a[href]')] : [];
    if (!tabs || !links.length || !('IntersectionObserver' in window)) return;
    if (['커뮤니티', 'FAQ', '화이트e치과'].includes(tabs.dataset.group)) return; // 커뮤니티(공지·소식·사례·치과 활동)·FAQ(자주 묻는 질문·치과 백과사전·상담문의)·화이트e치과(의료진 소개·병원 오시는길)는 선택바 없음 — 2026-12-04
    const group = tabs.dataset.group || '하위';
    const bar = document.createElement('nav');
    bar.className = 'subnav-bar';
    bar.setAttribute('aria-label', `${group} 메뉴 바로가기`);
    bar.innerHTML = `<div class="subnav-bar__inner"><ul class="subnav-bar__list">${links.map((a) => `<li><a class="subnav-bar__link" href="${esc(a.getAttribute('href'))}"${a.getAttribute('aria-current') === 'page' ? ' aria-current="page"' : ''}>${esc(a.textContent.trim())}</a></li>`).join('')}</ul></div>`;
    document.body.appendChild(bar); // main 안에 두면 서브페이지 등장 효과(opacity) 동안 쌓임 순서가 흔들릴 수 있어 body 바로 아래
    const inner = bar.querySelector('.subnav-bar__inner');
    const list = bar.querySelector('.subnav-bar__list');
    const cur = list.querySelector('[aria-current="page"]');
    const mqMobile = window.matchMedia('(max-width: 768px)');
    let tabsGone = false;
    let footerIn = false;
    // 양 끝 그라데이션: 더 있는 쪽에만
    const edges = () => {
      const max = list.scrollWidth - list.clientWidth;
      inner.classList.toggle('has-more-l', list.scrollLeft > 2);
      inner.classList.toggle('has-more-r', max > 2 && list.scrollLeft < max - 2);
    };
    const centerCurrent = () => {
      if (cur && list.scrollWidth > list.clientWidth) list.scrollLeft = cur.offsetLeft - (list.clientWidth - cur.offsetWidth) / 2;
      edges();
    };
    const quick = () => document.querySelector('.quick--float');
    const place = () => {
      const dn = document.querySelector('.doc-branch-nav.is-visible');
      if (dn) {
        const r = dn.getBoundingClientRect();
        bar.style.bottom = `${Math.round(window.innerHeight - r.top + 12)}px`;
        if (!mqMobile.matches) bar.style.setProperty('--bar-x', `${Math.round(r.left + r.width / 2)}px`);
      } else {
        bar.style.removeProperty('bottom');
        bar.style.removeProperty('--bar-x');
      }
      const q = quick();
      if (q && mqMobile.matches && bar.classList.contains('is-visible')) q.style.bottom = `${Math.round(window.innerHeight - inner.getBoundingClientRect().top + 12)}px`;
      else q?.style.removeProperty('bottom');
    };
    const update = () => {
      const show = tabsGone && !footerIn;
      bar.classList.toggle('is-visible', show);
      place();
    };
    new IntersectionObserver(([e]) => {
      tabsGone = !e.isIntersecting && e.boundingClientRect.bottom <= 0; // 화면 위로 완전히 사라짐(아래쪽에 있어 안 보이는 것은 제외)
      update();
    }).observe(tabs);
    const footIO = new IntersectionObserver((es) => { footerIn = es.some((e) => e.isIntersecting); update(); });
    const watchFooter = () => {
      const f = document.querySelector('.branch-bar') || document.querySelector('.footer');
      if (f) footIO.observe(f);
      return !!f;
    };
    if (!watchFooter()) document.addEventListener('components:loaded', watchFooter, { once: true });
    list.addEventListener('scroll', edges, { passive: true });
    // 지점 이동 버튼은 스크롤에 따라 보였다 숨었다 하므로 스크롤 · 크기 변경 때 위치를 다시
    let raf = 0;
    const onMove = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
    window.addEventListener('scroll', onMove, { passive: true });
    window.addEventListener('resize', () => { centerCurrent(); onMove(); });
    document.fonts?.ready.then(centerCurrent);
    centerCurrent();
  }
  initSubnavBar();

  /* ---------- 공통 데이터 블록 (site-data.js 한 곳에서 — 메인·치과소개·진료과목이 같은 목록을 쓴다) ----------
     [data-specialties]            전문의 원(.spec-circle) 줄 — SITE.specialties
     [data-specialty-text]         진료과 목록 글자 '치과교정과 · 치과보철과 …' (data-specialty-text="sep" 로 구분자 지정, 기본 ' · ')
     [data-philosophy="hanja|sub|text|list"] 진료 철학 — 치과소개 인트로(hanja·sub·text) / 메인 WHY 왼쪽 목록(list)
     [data-hero-hours]             메인 히어로 진료시간 카드 (SITE.branches[].hours · hoursNote — 두 지점이 같으면 표 하나 + '창원점·마산점 동일', 다르면 지점별)
     [data-branch-hours="지점 id"] 진료시간 한 줄(상담문의 작성 지점 카드) — '평일 10:00–21:00 · 토요일 …' + 대체공휴일 안내
     [data-promises="full|short"]  4가지 약속 카드 — full = 치과소개(.strength), short = 메인 사진 카드(.why-card — image 배경, 사진·제목·설명, 카드 전체가 치과소개 해당 약속 화면 링크 — href, 2026-11-10)
     [data-partner-highlights]     협약 강조 — 기본 = 치과소개 카드(.partner-highlight) / ="card" = 메인 WHITE e PARTNERS 카드(.partners-card)
     [data-partner-logos]          협약 기관 칸(치과소개) · [data-partner-marquee] 메인 3줄 흐르는 타일 · [data-partner-count] 기관 수(데이터 개수 그대로)
     협약 기관 logo 가 있으면 assets/images/partners/ 로고 이미지, 없으면 이름 글자 */
  function renderSiteBlocks() {
    const S = window.SITE;
    if (!S) return;
    const spec = S.specialties || [];
    const specText = (sep = '·') => spec.join(sep);
    document.querySelectorAll('[data-specialties]').forEach((el) => {
      el.innerHTML = spec.map((s) => `<span class="spec-circle">${esc(s)}<small>전문의</small></span>`).join('');
    });
    document.querySelectorAll('[data-specialty-text]').forEach((el) => { el.textContent = specText(el.dataset.specialtyText || ' · '); });
    const root = document.documentElement.dataset.root || '.';
    const PH = S.philosophy || { words: [], text: '' };
    document.querySelectorAll('[data-philosophy]').forEach((el) => {
      const kind = el.dataset.philosophy;
      if (kind === 'hanja') el.innerHTML = PH.words.map((w) => `<span>${esc(w.ko)}<small>${esc(w.hanja)}</small></span>`).join('');
      else if (kind === 'sub') el.textContent = PH.words.map((w) => w.desc).join(', ');
      else if (kind === 'text') el.textContent = PH.text;
      else if (kind === 'list') el.innerHTML = PH.words.map((w) => `<li class="why-philo__item"><p class="why-philo__word"><strong>${esc(w.ko)}</strong> <span lang="zh-Hant">${esc(w.hanja)}</span></p><p class="why-philo__desc">${esc(w.desc)}</p></li>`).join('');
    });
    document.querySelectorAll('[data-branch-hours]').forEach((el) => {
      const b = (S.branches || []).find((x) => x.id === el.dataset.branchHours);
      if (!b) return;
      el.innerHTML = (b.hours || []).map((h) => `<span class="branch-card__time">${esc(h.label)} ${esc(h.time)}</span>`).join('<span class="branch-card__sep"> · </span>')
        + (b.hoursNote ? `<span class="branch-card__holiday">${esc(b.hoursNote)}</span>` : '');
    });
    const icon = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${p.icon}</svg>`;
    document.querySelectorAll('[data-hero-hours]').forEach((el) => {
      const B = S.branches || [];
      if (!B.length) return;
      // 표의 줄 = site-data.js hours 그대로(평일 · 토요일 · 공휴일(평일) · 공휴일(토요일), 2026-11-10) + 아래 hoursNote(대체공휴일 안내)
      const rowsOf = (b) => (b.hours || []).map((h) => [h.label, h.time]);
      // 값이 없는 줄(점심시간 등)은 숨김. 시간 '10:00–21:00' → '10:00 – 21:00' (대시 앞뒤 얇은 공백 U+2009)
      const fmt = (v) => String(v).replace(/\s*[–~-]\s*/g, '\u2009–\u2009');
      const list = (rows) => `<dl class="hero-hours__list">${rows.filter(([, v]) => v).map(([k, v]) => `<div class="hero-hours__row"><dt>${esc(k)}</dt><dd>${esc(fmt(v))}</dd></div>`).join('')}</dl>`;
      const same = B.every((b) => JSON.stringify(b.hours) === JSON.stringify(B[0].hours));
      // 지점마다 '줄이 더 있을 뿐'(마산점 점심·저녁시간 등, 2026-12-07)이면: 모든 지점에 같은 줄 = 표 하나, 더 있는 줄 = 지점색 점 + 한 줄 (카드가 화면을 넘지 않게)
      const key = (h) => `${h.label}|${h.time}`;
      const common = (B[0].hours || []).filter((h) => B.every((b) => (b.hours || []).some((x) => key(x) === key(h))));
      const extras = B.map((b) => ({ b, rows: (b.hours || []).filter((h) => !common.some((c) => key(c) === key(h))) }));
      const addOnly = !same && common.length && extras.every(({ b, rows }) => rows.length + common.length === (b.hours || []).length) && B.every((b) => (b.hours || []).filter((h) => common.some((c) => key(c) === key(h))).length === common.length);
      const weekday = (B[0].hours || []).find((h) => /^평일/.test(h.label));
      const close = weekday ? weekday.time.split(/[–~-]/).pop().trim() : '';
      el.innerHTML = `<p class="hero-hours__label">진료시간</p>`
        + (close ? `<p class="hero-hours__big"><span>평일</span> <strong>${esc(close)}</strong><span>까지</span></p>` : '')
        + `<hr class="hero-hours__line">`
        + (same ? list(rowsOf(B[0]))
          : addOnly ? list(common.map((h) => [h.label, h.time])) + extras.filter((x) => x.rows.length).map(({ b, rows }) => `<p class="hero-hours__extra"><i class="hero-hours__dot hero-hours__dot--${esc(b.id)}" aria-hidden="true"></i><b>${esc(b.name)}</b> ${rows.map((h) => `<span>${esc(h.label)} ${esc(fmt(h.time))}</span>`).join('')}</p>`).join('')
          : B.map((b) => `<p class="hero-hours__branch"><i class="hero-hours__dot hero-hours__dot--${esc(b.id)}" aria-hidden="true"></i>${esc(b.name)}</p>${list(rowsOf(b))}`).join(''))
        + (B[0].hoursNote ? `<p class="hero-hours__holiday">${esc(B[0].hoursNote)}</p>` : '')
        + ((same || addOnly) && B.length > 1 ? `<p class="hero-hours__note">${same ? `${B.map((b) => esc(b.name)).join('·')} 동일` : '그 밖의 시간은 두 지점 동일'}</p>` : '');
    });
    document.querySelectorAll('[data-promises]').forEach((el) => {
      const short = el.dataset.promises === 'short';
      el.innerHTML = (S.promises || []).map((p, i) => (short
        ? `<li class="why-card"><${p.href ? `a href="${root}/${esc(p.href)}"` : 'div'} class="why-card__body"${p.href ? ` aria-label="${esc(p.title)} — 치과소개에서 자세히 보기"` : ''}><span class="why-card__media"><img src="${root}/assets/images/${esc(p.image || '')}" alt="" loading="lazy" draggable="false"${p.imagePos ? ` style="object-position:${esc(p.imagePos)}"` : ''}></span><h3 class="why-card__title">${esc(p.title)}</h3><p class="why-card__text">${esc(p.short)}</p><span class="why-card__glare" aria-hidden="true"></span></${p.href ? 'a' : 'div'}></li>`
        : `<article class="strength"><span class="strength__icon">${icon(p)}</span><h3 class="strength__title">${esc(p.title)}</h3><p class="strength__text">${esc(p.text.replace('{spec}', specText()))}</p></article>`)).join('');
    });
    const P = S.partners || { highlights: [], list: [] };
    const list = P.list || [];
    // 기관 하나: logo 가 있으면 로고 이미지(alt = 이름), 없으면 이름 글자
    const partnerInner = (x) => (x.logo ? `<img src="${root}/assets/images/partners/${esc(x.logo)}" alt="${esc(x.name)}" loading="lazy">` : esc(x.name));
    const highlights = (P.highlights || []).filter((h) => h.show !== false); // show: false = 화면에 안 보임(데이터만 유지)
    document.querySelectorAll('[data-partner-highlights]').forEach((el) => {
      el.hidden = !highlights.length;
      el.innerHTML = el.dataset.partnerHighlights === 'card'
        ? highlights.map((h) => `<li class="partners-card"><span class="partners-card__icon">${icon(h)}</span><strong class="partners-card__title">${esc(h.title)}</strong><span class="partners-card__desc">${esc(h.desc)}</span></li>`).join('')
        : highlights.map((h) => `<div class="partner-highlight"><strong>${esc(h.title)}</strong><span>${esc(h.desc)}</span></div>`).join('');
    });
    document.querySelectorAll('[data-partner-logos]').forEach((el) => { el.innerHTML = list.map((x) => `<li${x.logo ? ' class="has-logo"' : ''}>${partnerInner(x)}</li>`).join(''); });
    // 숫자 자리마다 지점 포인트색(2026-11-11 병원 요청으로 다시): 십의 자리 = 창원점 · 일의 자리 = 마산점 (최종 자릿수 기준 — 올라가는 중에도 자리 색 고정, 모자란 앞자리는 안 보이는 0 으로 폭 유지)
    // 섹션이 30% 보일 때 0 → 기관 수로 한 번 올라감(countOnView). 화면낭독기는 최종 숫자 한 번만 '협약 기관 69곳' — 보이는 숫자·글자는 aria-hidden, 읽는 글은 .sr-only
    // (p 에 aria-label 을 달면 낭독기마다 무시되기도 해서 숨은 글로 — 같은 문구는 p 의 aria-label 에도 남김)
    document.querySelectorAll('[data-partner-count]').forEach((el) => {
      const total = list.length, width = String(total).length;
      const box = el.closest('.partners__count');
      if (box && !box.querySelector('.sr-only')) { box.setAttribute('aria-label', `협약 기관 ${total}곳`); [...box.children].forEach((c) => c.setAttribute('aria-hidden', 'true')); box.insertAdjacentHTML('beforeend', `<span class="sr-only">협약 기관 ${total}곳</span>`); }
      const draw = (k) => {
        const s = String(Math.round(total * k)).padStart(width, ' ');
        el.innerHTML = [...s].map((d, i) => { const pos = width - 1 - i; return `<span class="partners__digit partners__digit--${pos % 2 ? 'changwon' : 'masan'}${d === ' ' ? ' is-pad' : ''}">${d === ' ' ? '0' : d}</span>`; }).join('');
      };
      countOnView(el.closest('section') || el, 0.3, draw);
    });
    // 흐르는 타일 3줄(2026-11-11 2줄 → 3줄 — 1·3줄 왼쪽으로 · 2줄 오른쪽으로): 로고 타일·글자 타일을 각각 차례로 세 줄에 나누고, 줄 안에서는 글자 타일을 로고 사이에 고르게 끼워 넣음(한쪽에 몰리지 않게). 줄마다 같은 묶음을 두 번 이어 붙여 -100% 이동 반복(두 번째는 화면낭독기에서 숨김)
    // 움직임 줄이기 설정이면 main.css 가 멈추고 두 번째 묶음을 숨겨 줄바꿈 그리드로
    document.querySelectorAll('[data-partner-marquee]').forEach((el) => {
      const ROWS = 3;
      const split = (arr) => Array.from({ length: ROWS }, (_, r) => arr.filter((_, i) => i % ROWS === r));
      // a(로고) 사이에 b(글자)를 비율대로 고르게 섞기
      const mix = (a, b) => { const n = a.length + b.length, out = []; let ai = 0, bi = 0; for (let i = 0; i < n; i++) { if (bi < b.length && (ai >= a.length || Math.floor(((i + 1) * b.length) / n) > bi)) out.push(b[bi++]); else out.push(a[ai++]); } return out; };
      const logos = split(list.filter((x) => x.logo));
      const texts = split(list.filter((x) => !x.logo));
      const row = (items, dir) => {
        const lis = items.map((x) => `<li class="partner-tile${x.logo ? ' has-logo' : ''}">${partnerInner(x)}</li>`).join('');
        return `<div class="partner-marquee__row partner-marquee__row--${dir}"><ul class="partner-marquee__list">${lis}</ul><ul class="partner-marquee__list" aria-hidden="true">${lis}</ul></div>`;
      };
      el.innerHTML = logos.map((l, r) => row(mix(l, texts[r]), r % 2 ? 'right' : 'left')).join('');
    });
  }
  renderSiteBlocks();

  /* ---------- 상담문의 폼 (상담문의하기 · 진료과목 빠른상담 · 메인 빠른 상담문의 공용) — 저장: api.js createInquiry (+ 병원 메일 알림) ----------
     form[data-inquiry-form="구분"]: 어느 폼에서 왔는지(source). 진료과목 칸이 없으면 data-treatment 값(예: 메인 빠른 상담문의 = 기타)
     칸: branch · treatment · name · phone · password(숫자 4자리, 본인 문의·답변 확인용) · message(있는 폼만) · agree · website(허니팟)
     화면 쪽 스팸 방지: 허니팟(값이 있으면 성공처럼 보이고 저장 안 함) · 내용 5자 미만 막기 · 링크(http, www) 들어간 글 막기
       (같은 검사를 api.js·서버에서도 다시 한다 — docs/API-SPEC.md)
     연락처 숫자만 + 하이픈 자동, 비밀번호 숫자만 4자리
     접수 성공 시
       - 이 탭에서 쓴 글 번호를 sessionStorage(witee-inquiry-mine)에 남긴다 → 상담문의 목록에서 '내 문의' 표시 (inquiry.js)
       - form[data-success-url] 이 있으면(상담문의 작성 페이지) 그 목록으로 이동 — 방금 쓴 글 강조(witee-inquiry-just). 목록은 배너가 없어 맨 위가 바로 본문
       - onSuccess(result) 가 있으면 그것(메인 빠른 상담문의 완료 화면), 없으면 폼 아래 '접수되었습니다 … 상담 현황 보기 →'(목록 링크) + 폼 비우기 */
  const LINK_RE = /(https?:\/\/|www\.)/i;
  const statusHref = () => `${document.documentElement.dataset.root || '.'}/faq/contact.html`;
  const MINE_KEY = 'witee-inquiry-mine';
  const JUST_KEY = 'witee-inquiry-just';
  function rememberMine(id) {
    if (!id) return;
    try {
      const mine = JSON.parse(sessionStorage.getItem(MINE_KEY) || '[]');
      if (!mine.includes(id)) mine.push(id);
      sessionStorage.setItem(MINE_KEY, JSON.stringify(mine));
      sessionStorage.setItem(JUST_KEY, String(id));
    } catch (e) { /* 표시만 못 함 */ }
  }
  const DONE_TEXT = '접수되었습니다. 상담 현황에서 답변을 확인하실 수 있습니다.';
  /* demo:start */
  /* 시안 안내 — 접수가 병원에 전달되지 않을 때(api.js isDeliveryReady() = false: Web3Forms 키·서버 없음)
     모든 상담 폼 전송 버튼 아래 작은 글씨 + 접수 완료 문구 대신. 키가 등록되면 자동으로 사라지고 원래 '접수되었습니다' */
  const deliveryReady = () => !!window.API?.isDeliveryReady?.();
  // develop 미리보기 주소(api.js isPreview)에서는 전송 자체를 하지 않는다 → 문구도 미리보기용 (2026-12-07)
  const demoTitle = () => (window.API?.isPreview?.() ? '미리보기 화면입니다' : '시안 화면입니다');
  const demoText = () => (window.API?.isPreview?.() ? '미리보기 화면에서는 실제로 접수되지 않습니다.' : '시안 화면입니다. 실제로 병원에 전달되지 않습니다.');
  const demoHtml = () => esc(demoText());
  /* demo:else
  const deliveryReady = () => true; // 서버에 저장됨
  const demoTitle = () => '';
  const demoText = () => '';
  const demoHtml = () => '';
  demo:end */
  function inquiryForm(form, { onSuccess, demoNote = true } = {}) {
    const msg = form.querySelector('.form__msg');
    const submitBtn = form.querySelector('[type="submit"]');
    const setMsg = (text, type, html) => {
      if (html) msg.innerHTML = html; else msg.textContent = text;
      msg.className = `form__msg${type ? ` is-${type}` : ''}`;
    };
    const fail = (text, field) => { setMsg(text, 'error'); field?.focus(); };

    // 연락처: 숫자만 받아 하이픈 자동 입력
    const phone = form.elements.phone;
    phone?.addEventListener('input', () => {
      const d = phone.value.replace(/\D/g, '').slice(0, 11);
      phone.value = d.length < 4 ? d : d.length < 8 ? `${d.slice(0, 3)}-${d.slice(3)}` : `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(-4)}`;
    });
    // 비밀번호: 숫자만 4자리
    const pw = form.elements.password;
    pw?.addEventListener('input', () => { const v = pw.value.replace(/\D/g, '').slice(0, 4); if (v !== pw.value) pw.value = v; });

  /* demo:start */
    // 시안 안내 — 전송 버튼(작성 페이지는 버튼 줄) 바로 아래 (demoNote: false 면 생략 — 메인 FAQ 빠른 질문 박스)
    if (demoNote && !deliveryReady() && !form.querySelector('.form__demo')) {
      const note = document.createElement('p');
      note.className = 'form__demo';
      note.innerHTML = demoHtml();
      (submitBtn.closest('.form__actions') || submitBtn).after(note);
    }

  /* demo:end */
    const done = (result) => {
      if (form.dataset.successUrl && result.data?.id) {
        const to = new URL(form.dataset.successUrl, location.href);
        form.reset();
        location.assign(to.href);
        return;
      }
      if (onSuccess) onSuccess(result);
      else setMsg('', deliveryReady() ? 'success' : 'demo', `${deliveryReady() ? esc(DONE_TEXT) : demoHtml()} <a class="form__msg-link" href="${statusHref()}">상담 현황 보기 →</a>`);
      form.reset();
      form.dispatchEvent(new Event('input')); // 글자 수 표시 등 초기화
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = form.elements;

      // 허니팟: 사람에게는 보이지 않는 칸 — 값이 있으면 봇으로 보고 조용히 종료(성공처럼 보이게)
      if (f.website?.value) { if (form.dataset.successUrl) { location.assign(form.dataset.successUrl); return; } done({ ok: true, data: {} }); return; }
      setMsg('');
      if (!form.reportValidity()) return;
      if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(f.phone.value)) return fail('연락처를 정확히 입력해 주세요. (예: 010-1234-5678)', f.phone);
      if (!/^\d{4}$/.test(f.password?.value || '')) return fail('비밀번호를 숫자 4자리로 입력해 주세요.', f.password);
      const content = f.message ? f.message.value.trim() : '';
      if (f.message && content.length < 5) return fail('문의 내용을 5자 이상 입력해 주세요.', f.message);
      if (LINK_RE.test(content)) return fail('링크(http, www)가 들어간 글은 등록할 수 없습니다. 주소를 빼고 다시 적어 주세요.', f.message);

      submitBtn.disabled = true;
      setMsg('전송 중입니다…');
      try {
        const result = await window.API.createInquiry({
          branch: f.branch.value,
          treatment: f.treatment?.value || form.dataset.treatment || '기타',
          name: f.name.value.trim(),
          phone: f.phone.value,
          password: f.password.value,
          content,
          contentRequired: !!f.message,
          source: form.dataset.inquiryForm || '상담문의',
          agree: !!f.agree?.checked, // 동의·숨김 칸은 서버가 다시 확인 (업로드본)
          website: f.website?.value || '',
        });
        if (result.ok) { setMsg(''); rememberMine(result.data.id); done(result); } else fail(result.error.message, result.error.field && f[result.error.field === 'content' ? 'message' : result.error.field]);
      } catch (err) {
        console.error(err);
        setMsg('전송에 실패했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.', 'error');
      } finally {
        submitBtn.disabled = false;
      }
    });
  }

  /* ---------- 사이트 팝업 (브라우저 기본 alert·confirm 대신) — 상담 현황 비밀번호·상세, 관리자 확인 창 ----------
     UI.dialog({ title, body(HTML), actions: [{ label, value, variant: 'point'|'line'|'danger' }], wide, onOpen(panel, close) })
       → Promise<value> (Esc·바깥 클릭·닫기 버튼 = null). 열려 있는 동안 뒤 화면 스크롤 잠금, 포커스는 팝업 안에서만, 닫으면 연 버튼으로 복귀
     UI.confirm(message, { okLabel, danger }) → Promise<boolean> */
  function dialog({ title, body = '', actions = [], wide = false, onOpen } = {}) {
    return new Promise((resolve) => {
      const opener = document.activeElement;
      const wrap = document.createElement('div');
      wrap.className = `site-dialog${wide ? ' site-dialog--wide' : ''}`;
      const id = `site-dialog-${Date.now()}`;
      wrap.innerHTML = `
        <div class="site-dialog__dim" data-dialog-close></div>
        <div class="site-dialog__panel" role="dialog" aria-modal="true" aria-labelledby="${id}" tabindex="-1">
          <div class="site-dialog__head"><h2 class="site-dialog__title" id="${id}">${esc(title)}</h2>
            <button class="site-dialog__x" type="button" data-dialog-close aria-label="닫기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
          <div class="site-dialog__body">${body}</div>
          ${actions.length ? `<div class="site-dialog__actions">${actions.map((a, i) => `<button class="btn btn--${a.variant === 'danger' ? 'danger' : a.variant === 'point' ? 'point' : 'line'}" type="${a.submit ? 'submit' : 'button'}" data-dialog-value="${i}">${esc(a.label)}</button>`).join('')}</div>` : ''}
        </div>`;
      document.body.appendChild(wrap);
      document.documentElement.classList.add('is-dialog-open');
      const panel = wrap.querySelector('.site-dialog__panel');
      let closed = false;
      const close = (value = null) => {
        if (closed) return;
        closed = true;
        document.removeEventListener('keydown', onKey, true);
        wrap.classList.remove('is-open');
        if (!document.querySelectorAll('.site-dialog.is-open').length) document.documentElement.classList.remove('is-dialog-open');
        setTimeout(() => wrap.remove(), 200);
        opener?.focus?.({ preventScroll: true });
        resolve(value);
      };
      const focusables = () => [...panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter((el) => !el.disabled && el.offsetParent !== null);
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(null); return; }
        if (e.key !== 'Tab') return;
        const els = focusables(); if (!els.length) return;
        const first = els[0], last = els[els.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
      document.addEventListener('keydown', onKey, true);
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('[data-dialog-close]')) close(null);
        const b = e.target.closest('[data-dialog-value]');
        if (b && b.type !== 'submit') close(actions[Number(b.dataset.dialogValue)].value);
      });
      requestAnimationFrame(() => wrap.classList.add('is-open'));
      const api = { panel, close, setBody: (html) => { panel.querySelector('.site-dialog__body').innerHTML = html; }, setTitle: (t) => { panel.querySelector('.site-dialog__title').textContent = t; } };
      if (onOpen) onOpen(api); else (panel.querySelector('[data-dialog-value]') || panel).focus({ preventScroll: true });
    });
  }
  const confirmDialog = (message, { title = '확인', okLabel = '확인', danger = false } = {}) =>
    dialog({ title, body: `<p class="site-dialog__text">${esc(message)}</p>`, actions: [{ label: '취소', value: false }, { label: okLabel, value: true, variant: danger ? 'danger' : 'point' }] }).then((v) => v === true);
  const alertDialog = (message, { title = '안내' } = {}) =>
    dialog({ title, body: `<p class="site-dialog__text">${esc(message)}</p>`, actions: [{ label: '확인', value: true, variant: 'point' }] });

  /* ---------- 선택 목록(select) 커스텀 드롭다운 (스타일 common.css '선택 목록') ----------
     닫힌 상태 = 원래 select 그대로(입력칸과 같은 높이·테두리·모서리·포커스, 사이트 화살표 아이콘) — 전송·라벨·필수 입력 안내·reset 이 그대로 동작
     PC(마우스): 기본 펼침 목록 대신 직접 만든 목록(.select-list)을 연다 — 항목 44px, hover 옅은 네이비, 선택 항목 굵게+체크, 지점 항목 앞 지점 색 점
       키보드: 닫힌 상태에서 Enter·Space·↑↓·Alt+↓ = 열기 / 목록에서 ↑↓·Home·End 이동, Enter·Space 선택, Esc 닫기, Tab 닫기, 글자 입력 = 그 글자로 시작하는 항목
       바깥 클릭·창 크기 변경 시 닫힘, 열려 있는 동안 메인 풀스크린 섹션 넘김 잠금(html.is-select-open — fullpage.js)
     모바일·태블릿(터치): 기기 기본 선택창
     필수(required) select 의 빈 값 항목('지점 선택' 등 안내 문구)은 목록에서 뺀다. 빈 값이 의미 있는 select(관리자 '전체 지점')는 그대로 */
  const pcPointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const CHECK_ICON = '<svg class="select-list__check" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5"/></svg>';
  const BRANCH_OF = (opt) => (opt.value === 'changwon' || opt.text.trim() === '창원점' ? 'changwon' : opt.value === 'masan' || opt.text.trim() === '마산점' ? 'masan' : '');
  let openSelect = null; // { select, list, close }
  let selectSeq = 0;
  function enhanceSelect(select) {
    if (select.dataset.enhanced || select.multiple || select.size > 1) return;
    select.dataset.enhanced = '1';
    select.classList.add('form__select');
    const listId = `select-list-${++selectSeq}`;

    function open() {
      if (openSelect) openSelect.close(false);
      const opts = [...select.options].filter((o) => !(select.required && o.value === '') && !o.hidden);
      const list = document.createElement('ul');
      list.className = 'select-list';
      list.id = listId;
      list.setAttribute('role', 'listbox');
      list.tabIndex = -1;
      const label = select.labels?.[0]?.textContent.replace('*', '').trim() || select.getAttribute('aria-label') || '';
      if (label) list.setAttribute('aria-label', label);
      list.innerHTML = opts.map((o, i) => {
        const branch = BRANCH_OF(o);
        return `<li class="select-list__opt" role="option" id="${listId}-${i}" data-i="${i}" aria-selected="${o.selected}"${o.disabled ? ' aria-disabled="true"' : ''}>${branch ? `<span class="select-list__dot select-list__dot--${branch}" aria-hidden="true"></span>` : ''}<span class="select-list__text">${esc(o.text)}</span>${CHECK_ICON}</li>`;
      }).join('');
      document.body.appendChild(list);
      const items = [...list.children];

      // 위치: select 바로 아래(아래 공간이 모자라면 위), 폭 = select 폭
      const r = select.getBoundingClientRect();
      list.style.minWidth = `${r.width}px`;
      list.style.left = `${r.left + window.scrollX}px`;
      const below = window.innerHeight - r.bottom, h = list.offsetHeight;
      if (below < h + 12 && r.top > below) { list.style.top = `${r.top + window.scrollY - h - 4}px`; list.classList.add('is-up'); }
      else list.style.top = `${r.bottom + window.scrollY + 4}px`;

      let active = Math.max(0, opts.findIndex((o) => o.selected));
      const setActive = (i, scroll = true) => {
        if (i < 0 || i >= items.length) return;
        items[active]?.classList.remove('is-active');
        active = i;
        items[i].classList.add('is-active');
        list.setAttribute('aria-activedescendant', items[i].id);
        if (scroll) items[i].scrollIntoView({ block: 'nearest' });
      };
      const choose = (i) => {
        const o = opts[i];
        if (!o || o.disabled) return;
        const changed = select.value !== o.value || !o.selected;
        o.selected = true;
        close(true);
        if (changed) {
          select.dispatchEvent(new Event('input', { bubbles: true }));
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
      };
      function close(refocus) {
        if (openSelect?.select !== select) return;
        openSelect = null;
        list.remove();
        select.setAttribute('aria-expanded', 'false');
        select.removeAttribute('aria-controls');
        document.documentElement.classList.remove('is-select-open');
        document.removeEventListener('pointerdown', onOutside, true);
        window.removeEventListener('resize', onResize);
        if (refocus) select.focus({ preventScroll: true });
      }
      const onOutside = (e) => { if (!list.contains(e.target) && e.target !== select) close(false); };
      const onResize = () => close(false);
      let typed = '', typedAt = 0;
      list.addEventListener('keydown', (e) => {
        const k = e.key;
        if (k === 'ArrowDown') { e.preventDefault(); setActive(Math.min(items.length - 1, active + 1)); }
        else if (k === 'ArrowUp') { e.preventDefault(); if (e.altKey) choose(active); else setActive(Math.max(0, active - 1)); }
        else if (k === 'Home' || k === 'PageUp') { e.preventDefault(); setActive(0); }
        else if (k === 'End' || k === 'PageDown') { e.preventDefault(); setActive(items.length - 1); }
        else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
        else if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
        else if (k === 'Tab') { close(false); select.focus({ preventScroll: true }); } // 기본 Tab 이동은 select 기준으로 다음 칸
        else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { // 글자 입력: 그 글자로 시작하는 항목
          const now = performance.now();
          typed = now - typedAt > 700 ? k : typed + k;
          typedAt = now;
          const start = typed.length === 1 ? active + 1 : active;
          const order = [...opts.keys()].map((n) => (n + start) % opts.length);
          const hit = order.find((n) => opts[n].text.trim().startsWith(typed));
          if (hit !== undefined) setActive(hit);
        }
      });
      list.addEventListener('mousemove', (e) => { const li = e.target.closest('.select-list__opt'); if (li) setActive(Number(li.dataset.i), false); });
      list.addEventListener('mousedown', (e) => e.preventDefault()); // 누르는 동안 포커스가 목록 밖으로 나가지 않게
      list.addEventListener('click', (e) => { const li = e.target.closest('.select-list__opt'); if (li) choose(Number(li.dataset.i)); });

      select.setAttribute('aria-expanded', 'true');
      select.setAttribute('aria-controls', listId);
      document.documentElement.classList.add('is-select-open');
      document.addEventListener('pointerdown', onOutside, true);
      window.addEventListener('resize', onResize);
      openSelect = { select, list, close };
      setActive(active);
      list.focus({ preventScroll: true });
    }

    select.setAttribute('aria-expanded', 'false');
    select.addEventListener('mousedown', (e) => {
      if (!pcPointer.matches || e.button !== 0 || select.disabled) return; // 터치 기기 = 기본 선택창
      e.preventDefault(); // 기본 펼침 목록 대신
      if (openSelect?.select === select) { openSelect.close(true); return; }
      select.focus({ preventScroll: true });
      open();
    });
    select.addEventListener('keydown', (e) => {
      if (!pcPointer.matches || select.disabled) return;
      if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key) || (e.altKey && e.key === 'ArrowDown')) { e.preventDefault(); open(); }
    });
  }
  /* ---------- 숫자 올라가는 효과(카운트 업) 공통 — 치과소개 '숫자로 보는 화이트e치과'(pages.js) · 메인 협약 기관 숫자(renderSiteBlocks) ----------
     countOnView(target, threshold, draw): target 이 threshold 비율만큼 처음 보일 때 한 번만 2400ms 동안 draw(k) 를 k = 0 → 1 로 부른다
       - 끝으로 갈수록 느려지게(ease-out cubic: 1 - (1 - t)^3)
       - 움직임 줄이기(prefers-reduced-motion) · IntersectionObserver 없음 → 효과 없이 draw(1) 바로
       - 한 화면씩 넘기기(PC 풀페이지)에서도 섹션이 화면에 들어오면 IntersectionObserver 가 잡는다 */
  const COUNT_MS = 2400; // 2026-11-11 두 배 느리게(1200 → 2400)
  function countOnView(target, threshold, draw, { after } = {}) { // after: 이 Promise 가 끝난 뒤 시작(예: UI.revealed(칸 묶음) — 칸이 나타난 뒤)
    if (!target) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) { draw(1); return; }
    draw(0);
    const io = new IntersectionObserver(async (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      if (after) await after;
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / COUNT_MS);
        draw(1 - Math.pow(1 - t, 3));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold });
    io.observe(target);
  }

  function initSelects(scope = document) { scope.querySelectorAll('select').forEach(enhanceSelect); }
  initSelects();

  /* ---------- 스크롤 등장 효과 공통 (data-reveal, 2026-12-04) — 참고: 아이파킹 '임대운영'(data-scroll="fade-up" + GSAP ScrollTrigger 로 .animated 만 붙임) ----------
     HTML:  data-reveal="fade-up | fade-left | fade-right"  요소 하나  · data-reveal-delay="200"(ms, 선택)
            data-reveal-group="fade-up" (+ data-reveal-stagger="200", data-reveal-delay)  자식들이 차례로 — 나중에 JS 가 채우는 자식도(등장 순간의 자식 기준)
     값(참고 사이트 그대로): 0.6s ease-in-out, 30px 이동 + 투명 → 보임 + 흐림 2rem → 0. 순차 간격 200ms(참고 사이트의 다른 목록 0.2s 단위)
     실행 시점: 일반 스크롤 = 요소 위쪽이 화면 높이 85%(모바일 800px 이하 90%) 선에 닿을 때 / PC 한 화면 넘기기 고정 구간 = 그 섹션에 도착했을 때(fullpage:arrive)
     한 번만(다시 와도 반복 안 함 — 참고 사이트도 .animated 를 지우지 않음). 다 나타나면 클래스를 지워 요소 자체 전환(hover 등)은 원래대로
     숨김(.rv-wait)은 이 스크립트가 붙임 → JS 가 안 돌면 그냥 보임. 움직임 줄이기 · IntersectionObserver 없음 → 아무것도 안 붙임(바로 보임)
     UI.revealed(el) → 그 요소(묶음은 마지막 자식까지)가 다 나타난 뒤 resolve — 숫자 카운트 시작용. 스타일 common.css '스크롤 등장 효과' */
  const RV_MS = 600;
  const rvDone = new WeakMap(); // el → Promise
  // UI.reveal(scope) — scope 안의 [data-reveal]·[data-reveal-group] 을 등록(처음 한 번은 문서 전체). JS 가 나중에 그린 블록(의료진 목록 등)은 그린 뒤 다시 부른다
  let rv = null; // { io, nodes, show }
  function setupReveal() {
    const resolvers = new WeakMap();
    const nodes = new Set();
    // PC 한 화면 넘기기의 고정 구간 섹션(일반 스크롤 구간 data-fp-free 와 그 뒤는 아님)
    const fixedSec = (el) => { const sec = el.closest('[data-fp-section]'); return sec && !sec.matches('[data-fp-free], [data-fp-free] ~ [data-fp-section]') ? sec : null; };
    const show = (el) => {
      if (!el.classList.contains('rv-wait')) return;
      io.unobserve(el);
      const base = Number(el.dataset.revealDelay) || 0;
      let last = base;
      const group = el.hasAttribute('data-reveal-group');
      if (group) {
        const step = Number(el.dataset.revealStagger) || 200;
        [...el.children].forEach((c, i) => { last = base + i * step; c.style.transitionDelay = `${last}ms`; });
      } else el.style.transitionDelay = `${base}ms`;
      el.classList.replace('rv-wait', 'rv-in');
      setTimeout(() => {
        el.classList.remove('rv-in');
        el.style.transitionDelay = '';
        if (group) [...el.children].forEach((c) => { c.style.transitionDelay = ''; });
        nodes.delete(el);
        resolvers.get(el)?.();
      }, last + RV_MS + 50);
    };
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      if (window.Fullpage?.isActive() && fixedSec(e.target)) return; // 도착 알림이 맡음
      show(e.target);
    }), { rootMargin: `0px 0px -${window.innerWidth > 800 ? 15 : 10}% 0px` });
    window.addEventListener('fullpage:arrive', (e) => nodes.forEach((el) => { if (e.detail.el?.contains(el)) show(el); }));
    // 한 화면 넘기기가 꺼질 때(창 크기 변경) 화면 안에 남은 요소는 바로 처리
    let t = 0;
    window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => {
      if (window.Fullpage?.isActive()) return;
      nodes.forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) show(el); });
    }, 200); });
    const add = (el) => { if (el.classList.contains('rv-wait') || rvDone.has(el)) return; el.classList.add('rv-wait'); rvDone.set(el, new Promise((r) => resolvers.set(el, r))); nodes.add(el); io.observe(el); };
    return { add };
  }
  function reveal(scope = document) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const els = [...scope.querySelectorAll('[data-reveal], [data-reveal-group]')];
    if (scope !== document && scope.matches?.('[data-reveal], [data-reveal-group]')) els.unshift(scope);
    if (!els.length) return;
    rv = rv || setupReveal();
    els.forEach(rv.add);
  }
  const revealed = (el) => rvDone.get(el) || Promise.resolve();
  reveal();

  window.UI = { countOnView, revealed, reveal, esc, telHref, img, bg, formatDate, branchBadge, noticeLine, accordion, faqItem, answerHtml, rollText, inquiryForm, initSelects, deliveryReady, demoTitle, demoText, demoHtml, dialog, confirm: confirmDialog, alert: alertDialog };

  /* ---------- 동의 문구 [보기] 팝업 (2026-12-11) ----------
     <button data-consent-view="키" data-consent-title="제목"> → 같은 페이지 <template data-consent-tpl="키"> 내용을 팝업으로
     지금: 메인 빠른 질문 [보기] → 상담 문의 동의(원고 docs/content/terms-privacy.md 3번, md-to-legal.js 가 template 안에 씀) */
  function initConsentView() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-consent-view]');
      if (!btn) return;
      e.preventDefault(); // label 안 버튼 — 체크박스는 건드리지 않음
      const tpl = document.querySelector(`template[data-consent-tpl="${btn.dataset.consentView}"]`);
      if (!tpl) return;
      dialog({
        title: btn.dataset.consentTitle || '동의 내용',
        body: `<div class="legal-doc">${tpl.innerHTML}</div>`,
        actions: [{ label: '확인', value: true, variant: 'point' }],
      }).then(() => btn.focus({ preventScroll: true }));
    });
  }
  initConsentView();

  /* ---------- 이미지 대체 ----------
     1) assets/images/파일명 이 없으면 → assets/images/temp/파일명 (임시 스톡 이미지)
     2) temp 에도 없으면 → 이미지를 숨기고 .img-ph 의 은은한 그라데이션 배경만 보인다
     실제 사진을 assets/images/ 에 같은 이름으로 넣으면 자동으로 실제 사진이 우선 표시된다. */
  function handleMissing(el) {
    const src = el.getAttribute('src') || '';
    if (!el.dataset.fallback && /\/assets\/images\/[^/]+$/.test(src)) {
      el.dataset.fallback = '1';
      el.src = src.replace(/\/assets\/images\//, '/assets/images/temp/');
      return;
    }
    el.classList.add('is-missing');
    el.closest('.img-ph')?.classList.add('has-missing');
  }
  document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') handleMissing(e.target); }, true);
  window.addEventListener('load', () => {
    document.querySelectorAll('img').forEach((el) => { if (el.complete && el.naturalWidth === 0) handleMissing(el); });
  });

  /* ---------- 글자 크기 조절 삭제 (2026-12-07) ----------
     헤더 '가 가 가'를 없앴다. 예전에 저장된 값(localStorage witee-font-size)이 남아 있어도 적용하지 않고 지운다.
     글자를 키우려면 브라우저 확대(Ctrl + / -) — 글자 크기는 rem 기준이라 그대로 커진다 */
  try { localStorage.removeItem('witee-font-size'); localStorage.removeItem('witee-onboarding-seen'); } catch (e) { /* 저장소 사용 불가 */ }

  /* ---------- 컴포넌트 로드 후 ---------- */
  document.addEventListener('components:loaded', () => {
    initHeader();
    initMegaMenu();
    initCurrentMenu();
    initMobileNav();
    initQuick();
    fillSocialLinks();
    fillBookingLinks();
    fillLocationLinks();
    renderFooterBranches();
    renderBranchBar();
    initCallSheet();
    initRollText(); // 헤더·푸터 등 컴포넌트 안의 .roll-text
    initMemberLinks();
  });

  /* ---------- 헤더 로그인 상태 (2026-12-07 시연 회원) ----------
     로그인한 회원이면 헤더·모바일 메뉴의 '로그인' → '로그아웃', '회원가입' → 'OOO 님'(글자). 로그아웃 = API.signOut 후 새로고침
     회원 데이터·로그인은 api.js signUp·signIn (⚠️ 시연용 브라우저 저장 — API-SPEC 4-12) */
  function initMemberLinks() {
    const user = window.API?.getCurrentUser?.();
    if (!user) return;
    document.querySelectorAll('a[href$="/member/login.html"]').forEach((a) => {
      if (!a.closest('header, .mnav, .util')) return;
      a.textContent = '로그아웃';
      a.setAttribute('href', '#logout');
      a.addEventListener('click', async (e) => {
        e.preventDefault();
        await window.API.signOut();
        location.reload();
      });
    });
    document.querySelectorAll('a[href$="/member/join.html"]').forEach((a) => {
      if (!a.closest('header, .mnav, .util')) return;
      const span = document.createElement('span');
      span.className = `${a.className} member-hello`.trim();
      span.textContent = `${user.name} 님`;
      a.replaceWith(span);
      span.parentNode.prepend(span); // 표시 순서: '홍길동 님 | 로그아웃'
    });
  }

  function initHeader() {
    const header = document.getElementById('header');
    if (!header) return;
    // 메인·배너 있는 서브(has-subnav + .sub-visual — 의료진 소개): 최상단에서는 배너 위 투명 헤더(main.css '투명 헤더' · common.css '서브 투명 헤더'), 40px 이상 스크롤하면 흰 헤더
    // 그 밖의 서브(진료과목·커뮤니티·FAQ·상담·회원 등 — 배너 없음): 처음부터 흰 헤더, 10px 부터 그림자만 진하게
    const transparent = document.body.classList.contains('is-main') || (document.body.classList.contains('has-subnav') && !!document.querySelector('.sub-visual'));
    const limit = transparent ? 40 : 10;
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > limit);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /** 데스크톱 전체 펼침 메뉴 — 대메뉴 hover/focus 시 열고, 헤더를 벗어나면 0.2초 뒤 닫는다 (대각선 이동 중 닫힘 방지). ESC 로 닫기 */
  function initMegaMenu() {
    const header = document.getElementById('header');
    const gnb = header?.querySelector('.gnb');
    if (!gnb) return;
    const CLOSE_DELAY = 200;
    let timer = null;
    // 메가메뉴를 열 때는 헤더 배경·글자색을 전환 효과 없이 바로 (마우스 hover·키보드 포커스·닫힌 뒤 투명 복귀는 0.25s 전환, main.css) — 다음 화면 그리기 뒤에 .is-instant 해제
    const instant = () => { header.classList.add('is-instant'); requestAnimationFrame(() => requestAnimationFrame(() => header.classList.remove('is-instant'))); };
    const open = () => { clearTimeout(timer); clearTimeout(closingTimer); header.classList.remove('is-closing'); if (!header.classList.contains('is-mega')) instant(); header.classList.add('is-mega'); };
    // 닫힐 때는 하위 목록이 0.3초 동안 걷히므로, 그동안 메인 투명 헤더가 먼저 투명해지지 않게 .is-closing 으로 흰 헤더 유지
    let closingTimer = null;
    const close = () => {
      clearTimeout(timer);
      if (!header.classList.contains('is-mega')) return;
      header.classList.remove('is-mega');
      header.classList.add('is-closing');
      clearTimeout(closingTimer);
      closingTimer = setTimeout(() => header.classList.remove('is-closing'), 300); // 다 걷힌 뒤 투명 헤더로(0.25s 전환, main.css)
    };
    const closeLater = () => { clearTimeout(timer); timer = setTimeout(close, CLOSE_DELAY); };

    /* 패널 높이 = 가장 긴 하위 메뉴 열(위 28 + 항목 + 아래 32px) — 글자 크기·창 너비(줄바꿈)가 바뀔 때마다 다시 */
    const subs = [...gnb.querySelectorAll('.gnb__sub')];
    /* 열 너비: 기본은 [대메뉴 글자 칸 + 간격](CSS). 하위 메뉴 글자가 더 길면 글자 중심을 지킨 채 양옆으로 넓히되,
       이웃 열 글자와 12px 이상 떨어지는 만큼만 — 그래도 모자라면 열 안에서 줄바꿈 */
    const fitColumns = () => {
      const items = subs.map((s) => s.parentElement);
      subs.forEach((s) => { s.style.removeProperty('left'); s.style.removeProperty('right'); s.style.removeProperty('width'); });
      const slot = subs.map((s) => s.offsetWidth);
      const center = items.map((it) => { const r = it.getBoundingClientRect(); return r.left + r.width / 2; });
      const natural = subs.map((s) => { s.style.width = 'max-content'; const w = s.offsetWidth; s.style.removeProperty('width'); return w; });
      const textHalf = natural.map((w, i) => Math.min(w, slot[i]) / 2 - 12); // 이웃 열 글자 반폭(좌우 안쪽 여백 12px 제외)
      subs.forEach((s, i) => {
        if (natural[i] <= slot[i]) return;
        let half = natural[i] / 2;
        [i - 1, i + 1].forEach((j) => { if (j >= 0 && j < subs.length) half = Math.min(half, Math.abs(center[i] - center[j]) - textHalf[j] - 12); });
        const w = Math.max(slot[i], Math.floor(half * 2));
        s.style.left = `calc(50% - ${w / 2}px)`; s.style.right = 'auto'; s.style.width = `${w}px`;
      });
      // 맨 오른쪽(FAQ) 열: 끊을 수 없는 낱말(상담문의하기 등)이 열보다 길면 오른쪽 바깥으로만 넓힌다(왼쪽 이웃 열 간격은 그대로, 이때만 중심이 조금 어긋남)
      const last = subs[subs.length - 1];
      if (last) {
        const cur = last.offsetWidth;
        last.style.width = 'min-content'; const minW = last.offsetWidth; last.style.width = cur + 'px';
        if (minW > cur) { last.style.left = `calc(50% - ${(last.style.left ? cur : slot[subs.length - 1]) / 2}px)`; last.style.right = 'auto'; last.style.width = `${minW}px`; }
        else if (!last.style.left) last.style.removeProperty('width');
      }
    };
    const fitMegaHeight = () => {
      fitColumns();
      subs.forEach((s) => { s.style.height = 'auto'; });
      const h = Math.max(...subs.map((s) => s.offsetHeight));
      subs.forEach((s) => { s.style.height = ''; });
      if (h > 0) header.style.setProperty('--mega-h', Math.ceil(h) + 'px');
    };
    fitMegaHeight();
    window.addEventListener('resize', fitMegaHeight);
    document.fonts?.ready.then(fitMegaHeight);

    let escaping = false; // ESC 로 닫으며 포커스를 옮길 때 focusin 으로 다시 열리지 않게

    // 하위 메뉴는 대메뉴(카테고리) 위에 올렸을 때만 펼친다. 대메뉴 줄·펼친 패널을 벗어나면 0.2초 뒤 닫힘
    // (로고·유틸 등 헤더의 다른 곳에서는 열리지 않고, 배경만 흰색으로 바뀐다 — main.css '투명 헤더')
    const mega = header.querySelector('.mega');
    gnb.addEventListener('mouseover', (e) => { if (e.target.closest('.gnb__item')) open(); });
    gnb.addEventListener('mouseleave', closeLater);
    mega?.addEventListener('mouseenter', () => { if (header.classList.contains('is-mega')) open(); }); // 패널 위로 내려오면 유지
    mega?.addEventListener('mouseleave', closeLater);
    // 메인 투명 헤더: 헤더 박스에 마우스를 올리면 흰 배경 — 0.25s 전환 (main.css '투명 헤더')
    // (터치로 누른 뒤 hover 가 남아 흰 헤더로 굳지 않게 마우스일 때만 .is-hover)
    header.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') header.classList.add('is-hover'); });
    header.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') header.classList.remove('is-hover'); });
    gnb.addEventListener('focusin', () => { if (!escaping) open(); });
    header.addEventListener('focusout', (e) => { if (!header.contains(e.relatedTarget)) closeLater(); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !header.classList.contains('is-mega')) return;
      // 하위 메뉴·연락처에 포커스가 있었다면 그 열의 대메뉴로 돌려 둔다 (숨겨진 링크에 포커스가 남지 않게)
      const from = document.activeElement?.closest('.gnb__sub, .mega');
      if (from) {
        escaping = true;
        (from.closest('.gnb__item')?.querySelector('.gnb__link') || gnb.querySelector('.gnb__link')).focus();
        escaping = false;
      }
      close();
    });
  }

  /** 현재 페이지 메뉴 강조 */
  function initCurrentMenu() {
    // 게시판 상세(news-view · notice-view · case-view)는 메뉴에 없어서 그 목록 페이지(news · notice · cases)로 본다. 상담문의 작성(contact-write) = 상담문의하기(contact), 백과사전 용어 페이지 = 백과사전 목록
    const here = location.pathname.replace(/\/$/, '/index.html').replace(/\/(news|notice)-view\.html$/, '/$1.html').replace(/\/case-view\.html$/, '/cases.html').replace(/\/contact-write\.html$/, '/contact.html').replace(/\/encyclopedia\/[^/]+\.html$/, '/encyclopedia/index.html');
    document.querySelectorAll('.gnb__sub a, .mnav__sub a').forEach((a) => {
      if (a.pathname === here) {
        a.classList.add('is-current');
        a.setAttribute('aria-current', 'page');
        a.closest('.gnb__item')?.querySelector('.gnb__link')?.classList.add('is-current');
      }
    });
  }

  function initMobileNav() {
    const nav = document.getElementById('mnav');
    const openBtn = document.querySelector('[data-mnav-open]');
    if (!nav || !openBtn) return;
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      nav.setAttribute('aria-hidden', String(!open));
      openBtn.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('is-locked', open);
      document.getElementById('header')?.classList.toggle('is-mnav', open); // 메인 투명 헤더 → 메뉴가 열린 동안 흰 헤더
      if (open) nav.querySelector('.mnav__panel').focus({ preventScroll: true }); // 패널 자체로(테두리 없음) — 키보드는 Tab 으로 닫기 버튼
      else openBtn.focus();
    };
    openBtn.addEventListener('click', () => setOpen(true));
    nav.querySelectorAll('[data-mnav-close]').forEach((el) => el.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('is-open')) setOpen(false); });

    // 서브메뉴는 처음부터 모두 펼침 (header.html). 대메뉴를 누르면 그 메뉴만 접고 펼친다
    nav.querySelectorAll('.mnav__toggle').forEach((btn) => {
      btn.addEventListener('click', () => {
        const open = btn.getAttribute('aria-expanded') !== 'true';
        btn.setAttribute('aria-expanded', String(open));
        btn.nextElementSibling.classList.toggle('is-open', open);
      });
    });
  }

  function initQuick() {
    document.querySelectorAll('.quick').forEach((quick) => {
      // 모바일 '+' 토글
      const btn = quick.querySelector('.quick__toggle');
      btn?.addEventListener('click', () => {
        const open = !quick.classList.contains('is-open');
        quick.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? '지점 SNS·예약 메뉴 닫기' : '지점 SNS·예약 메뉴 열기');
      });
      initQuickChips(quick);
      initQuickTop(quick);
    });
  }

  /* TOP(맨 위로): 첫 화면에서는 숨기고 200px 이상 스크롤하면 표시(.is-top-visible), 누르면 맨 위로 부드럽게
     (움직임 줄이기 설정이면 바로 이동). 키보드로 누르면 포커스를 '본문 바로가기' 링크로 옮겨 맨 위에서 다시 시작 */
  function initQuickTop(quick) {
    const btns = quick.querySelectorAll('[data-quick-top]');
    if (!btns.length) return;
    const onScroll = () => quick.classList.toggle('is-top-visible', window.scrollY > 200);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    btns.forEach((btn) => btn.addEventListener('click', (e) => {
      if (window.Fullpage?.isActive()) window.Fullpage.go(0); // 메인 풀스크린 넘김 중이면 첫 섹션으로
      else window.scrollTo({ top: 0, behavior: reduce.matches ? 'auto' : 'smooth' });
      if (quick.classList.contains('is-open')) quick.querySelector('.quick__toggle')?.click(); // 모바일 '+' 닫기
      if (e.detail === 0) document.querySelector('.skip-link')?.focus({ preventScroll: true }); // 키보드(Enter·Space)로 눌렀을 때만
      else btn.blur();
    }));
  }

  /* 769px 이상 플로팅 [인스타그램][블로그][네이버예약] → '창원점 / 마산점' 칩
     - 마우스: 버튼·칩(같은 .quick__item 안) 위에 있는 동안 열림, 벗어나면 0.2초 뒤 닫힘
     - 키보드: 버튼에 포커스 → 열림, Tab 으로 칩 이동, 묶음 밖으로 포커스가 나가거나 ESC → 닫힘
     - 터치(hover 없는 기기): 탭으로 열고 닫기, 바깥을 누르면 닫힘 */
  function initQuickChips(quick) {
    const items = [...quick.querySelectorAll('[data-quick-item]')];
    if (!items.length) return;
    const CLOSE_DELAY = 200;
    const canHover = window.matchMedia('(hover: hover)');
    const set = (item, open) => {
      clearTimeout(item._qt);
      item.classList.toggle('is-open', open);
      item.querySelector('.quick__sns-btn').setAttribute('aria-expanded', String(open));
      if (open) items.forEach((o) => { if (o !== item) set(o, false); }); // 한 번에 하나만
    };
    items.forEach((item) => {
      const btn = item.querySelector('.quick__sns-btn');
      item.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') set(item, true); });
      item.addEventListener('pointerleave', (e) => {
        if (e.pointerType !== 'mouse' || item.querySelector(':focus-visible')) return; // 키보드 포커스가 안에 있으면 유지
        clearTimeout(item._qt);
        item._qt = setTimeout(() => set(item, false), CLOSE_DELAY);
      });
      // 마우스 사용자는 hover 로 이미 열려 있으므로 클릭은 '열기'만, 터치는 탭할 때마다 열기/닫기
      btn.addEventListener('click', () => set(item, canHover.matches ? true : !item.classList.contains('is-open')));
      item.addEventListener('focusin', (e) => {
        if (item._escaped) { item._escaped = false; return; } // ESC 로 닫고 버튼에 돌려준 포커스로는 다시 열지 않는다
        // 버튼은 키보드 포커스일 때만(마우스·터치로 누른 포커스는 hover·탭이 맡는다), 칩은 언제나
        if (e.target !== btn || btn.matches(':focus-visible')) set(item, true);
      });
      item.addEventListener('focusout', (e) => { if (!item.contains(e.relatedTarget) && !item.matches(':hover')) set(item, false); });
      item.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !item.classList.contains('is-open')) return;
        e.preventDefault();
        set(item, false);
        if (document.activeElement !== btn) { item._escaped = true; btn.focus({ preventScroll: true }); }
      });
    });
    // 바깥을 누르면 닫힘 (터치·마우스 공통)
    document.addEventListener('pointerdown', (e) => {
      items.forEach((item) => { if (!item.contains(e.target)) set(item, false); });
    });
  }

  /** SNS 링크 채우기 — URL 이 아직 없으면(TODO) 클릭 시 안내 */
  function fillSocialLinks() {
    document.querySelectorAll('[data-sns]').forEach((a) => {
      const url = SITE.social[a.dataset.sns];
      if (url) {
        a.href = url;
      } else {
        a.removeAttribute('target');
        a.addEventListener('click', (e) => { e.preventDefault(); alert('SNS 주소 준비 중입니다.'); });
      }
    });
  }

  /** 네이버 예약 링크 채우기 (퀵메뉴 칩 · 모바일 '+' 메뉴, a[data-booking="지점 id"])
      site-data.js branches[].naverBooking — 아직 비어 있으면(TODO) 그 지점 네이버 지도(naverMap)로 대신 연결, 둘 다 없으면 안내 */
  /** 지점 오시는길 링크 — [data-branch-location="changwon"] 의 주소를 site-data.js SITE.locationPath 로 (푸터 위 '지점 바로가기'와 같은 주소, 2026-12-08) */
  function fillLocationLinks() {
    document.querySelectorAll('[data-branch-location]').forEach((a) => {
      if (SITE.branches.some((b) => b.id === a.dataset.branchLocation)) a.href = `${root}/${SITE.locationPath(a.dataset.branchLocation)}`;
    });
  }

  function fillBookingLinks() {
    document.querySelectorAll('[data-booking]').forEach((a) => {
      const b = SITE.branches.find((x) => x.id === a.dataset.booking);
      const url = b?.naverBooking || b?.naverMap;
      if (url) {
        a.href = url;
      } else {
        a.removeAttribute('target');
        a.addEventListener('click', (e) => { e.preventDefault(); alert('예약 링크 준비 중입니다. 전화로 문의해 주세요.'); });
      }
    });
  }

  /* 푸터 지점 정보 = 사업자 정보(상호 bizName · 대표자 · 사업자등록번호 · 주소 address (addressNote)) + 전화·이메일·진료시간
     주소는 지점 안내와 같은 기존 사이트 주소 하나로 통일 — 원고 docs/content/terms-privacy.md '0. 사업자 정보'와 같음 (2026-12-11) */
  function renderFooterBranches() {
    const box = document.querySelector('[data-footer-branches]');
    if (!box) return;
    box.innerHTML = SITE.branches.map((b) => `
      <div class="footer__branch">
        <h3>${esc(b.bizName || '화이트e치과의원')} <em class="text-${b.id}">${esc(b.name)}</em></h3>
        <dl>
          <dt>주소</dt><dd>${esc(b.address)}${b.addressNote ? ` (${esc(b.addressNote)})` : ''}</dd>
          <dt>대표자</dt><dd>${esc(b.ceo)} · 사업자등록번호 ${esc(b.bizNo)}</dd>
          <dt>전화</dt><dd><a href="${telHref(b.tel)}">${esc(b.tel)}</a> · 이메일 <a href="mailto:${esc(b.email)}">${esc(b.email)}</a></dd>
          <dt>진료시간</dt><dd>${b.hours.map((h) => `${esc(h.label)} ${esc(h.time)}`).join(' · ')}${b.hoursNote ? ` <span class="footer__holiday">${esc(b.hoursNote)}</span>` : ''}</dd>
        </dl>
      </div>`).join('');
  }

  /** 지점 바로가기 바(푸터 바로 위): 칸 전체 = 병원소개 해당 지점 링크(.branch-bar__cover), 그 위에 전화번호(tel) 링크
      칸 내용: 지점명(지점 색) · 전화번호 · '오시는길' 안내 텍스트(화살표는 바깥쪽 — 왼쪽 창원점 ←, 오른쪽 마산점 →)
      진료시간은 바로 아래 푸터에 있어 생략. hover 줄무늬 효과는 common.css '지점 바로가기 바' */
  function renderBranchBar() {
    const box = document.querySelector('[data-branch-bar]');
    if (!box) return;
    box.innerHTML = SITE.branches.map((b) => `
      <div class="branch-bar__item branch-bar__item--${b.id}">
        <a class="branch-bar__cover" href="${root}/${SITE.locationPath(b.id)}" aria-label="화이트e치과 ${esc(b.name)} 오시는길"></a>
        <h2 class="branch-bar__name">화이트e치과 <em class="text-${b.id}">${esc(b.name)}</em></h2>
        <a class="branch-bar__tel" href="${telHref(b.tel)}" aria-label="${esc(b.name)} 전화 ${esc(b.tel)}">${esc(b.tel)}</a>
        <p class="branch-bar__more" aria-hidden="true">${b.id === 'changwon' ? '<span class="branch-bar__arrow">←</span> 오시는길' : '오시는길 <span class="branch-bar__arrow">→</span>'}</p>
      </div>`).join('');
  }

  function initCallSheet() {
    const sheet = document.getElementById('call-sheet');
    const openBtn = document.querySelector('[data-call-open]');
    if (!sheet || !openBtn) return;
    sheet.querySelector('[data-call-list]').innerHTML = SITE.branches.map((b) => `
      <a class="btn--${b.id}" href="${telHref(b.tel)}"><span>${esc(b.name)}</span><span>${esc(b.tel)}</span></a>`).join('');
    const setOpen = (open) => {
      sheet.classList.toggle('is-open', open);
      document.body.classList.toggle('is-locked', open);
    };
    openBtn.addEventListener('click', () => setOpen(true));
    sheet.querySelector('[data-call-close]').addEventListener('click', () => setOpen(false));
    sheet.addEventListener('click', (e) => { if (e.target === sheet) setOpen(false); });
  }
})();
