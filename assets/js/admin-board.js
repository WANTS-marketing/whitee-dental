/* ==========================================================================
   관리자 공통 게시판 틀 (admin-board.js, 2026-12-07) — 모든 관리자 메뉴가 이 틀 하나를 쓴다
   메뉴별로 다른 것은 '설정(cfg)' 하나뿐: 목록 칸(cols) · 항목 정의(fields) · 기본값 · 필터 · 추가 검사 (admin.js MENUS)

   목록  AdminBoard.list(el, cfg, { filter })
         표 + 위 '+ 새로 등록' + 상태 필터(기본 전체/게시/숨김) + [지점 필터] + [검색] + 10개씩 페이지
         순서 있는 게시판(api 가 ordered: true)이면 맨 앞 '순서' 칸 위·아래 버튼, 게시 여부 칸 켜기/끄기, 관리 칸 수정·삭제
         글이 하나도 없으면 빈 상태 문구 + 등록 버튼 / 필터 결과만 0개면 '조건에 맞는 글이 없습니다'
   폼    AdminBoard.form(el, cfg, id)  — 등록·수정 같은 화면. 필수 항목 * 표시, 저장 전 빠진 항목을 위에 모아 안내 + 칸 빨간 테두리
         저장·취소(바뀐 내용이 있으면 나갈지 확인) · 수정 화면은 삭제도
   삭제  확인 창 '삭제하면 되돌릴 수 없습니다' 후

   데이터: cfg.source 만 부른다 — { list, get, save(data, id), remove(id), move(id, dir), setVisible(id, v) } 모두 { ok, data } 반환
         보통은 AdminBoard.apiSource('notice') = api.js adminList·adminGet·adminSave… (서버 연결 때 api.js 만 바꾸면 됨)

   항목 정의 (fields 배열 한 칸) — { key, label, type, required, help, showIf(data), ... }
     text · textarea(rows) · date(iso: true 면 ISO 날짜로 저장) · select(options [[값, 이름]] 또는 groups [{ label, options }])
     radio(options) · toggle(text: 체크 옆 문구, confirmOn: 켤 때 확인 창 문구) · lines(한 줄 = 배열 한 칸)
     images(min, max, plain: 주소 문자열 배열, single: 주소 문자열 하나, alt: 'required'|'optional', tab: 2장 이상이면 탭 이름 필수, link: 링크 칸)
     period(startKey, endKey — 시작일·종료일 한 줄) · info(render(row) — 읽기 전용 표시)
     required 는 true 또는 (data) => boolean
   ========================================================================== */
(function () {
  const { esc } = window.UI;
  const PER_PAGE = 10;
  const state = {}; // 메뉴별 { page, filter, branch, q } — 폼에 다녀와도 목록 위치 유지
  const st = (key) => (state[key] = state[key] || { page: 1, filter: '', branch: '', extra: '', q: '' });
  const root = () => document.documentElement.dataset.root || '..';

  /* ---------- 작은 도구 ---------- */
  /** 이미지 주소 — 새로 고른 사진(blob:)·전체 URL 은 그대로, 사이트 안 파일 이름은 assets/images/ 기준(확장자 없으면 .webp) */
  const imgSrc = (p) => {
    const s = String(p || '');
    if (!s) return '';
    if (/^(blob:|data:|https?:|\/)/.test(s)) return s;
    return `${root()}/assets/images/${s}${/\.[a-z0-9]{3,4}$/i.test(s) ? '' : '.webp'}`;
  };
  /** 썸네일 64×48 + (count 를 주면) 오른쪽 아래 장수 배지 */
  const thumb = (p, alt = '', count) => `<span class="adm-thumb">${p ? `<img src="${esc(imgSrc(p))}" alt="${esc(alt)}" loading="lazy" onerror="this.remove()">` : ''}${count ? `<b class="adm-thumb__n">${count}장</b>` : ''}</span>`;
  /* 표 칸 종류 (cols[].type) — 글 칸은 왼쪽, 짧은 상태 칸은 가운데 (admin.css '표 정렬 규칙')
     title 제목·활동명(설명 칸이 있으면 240px, 없으면 남은 폭 — 최소 200) · text 그 밖의 글 · desc 설명(남은 폭 · 한 줄 말줄임 · 툴팁 tip(r) · 1280px 이하 숨김)
     thumb 사진 96 · date 날짜 120 · feat 대표 80 · center 상태·지점·번호 등(폭은 cols[].w) / 틀이 붙이는 칸: order 순서 120 · vis 게시 120 · act 관리 140
     표는 table-layout: fixed — 칸 폭이 정확히 지켜지고, 남은 폭은 폭이 없는 칸(설명 또는 제목)이 가진다. 칸 폭 합보다 화면이 좁으면 표 안 가로 스크롤 */
  const COL_W = { thumb: 96, date: 120, feat: 80, order: 120, vis: 120, act: 140 };
  const AUTO_MIN = { title: 200, desc: 120 }; // 폭이 정해지지 않은 칸의 최소 폭(제목 200 · 설명 120) — 표 최소 폭 계산용
  const narrow = window.matchMedia('(max-width: 1280px)'); // 설명 칸 숨김
  const COL_CLASS = {
    title: 'is-title', text: 'is-text', desc: 'is-desc',
    thumb: 'is-center is-thumb', date: 'is-center is-date', feat: 'is-center is-feat', center: 'is-center',
    order: 'is-center is-order', vis: 'is-center is-vis', act: 'is-center is-act',
  };
  const NONE = '<span class="adm-none" aria-label="없음">—</span>';
  /** 표 칸 하나 — 값이 비면 회색 '—', 제목 칸은 최소 폭 상자, 설명 칸은 한 줄 말줄임 + 툴팁 */
  function cell(c, r) {
    let v = c.render(r);
    if (v == null || v === '' || v === '-') v = c.blank ? '' : NONE; // blank: 고정·대표처럼 '없음'이 기본인 칸은 빈 칸
    if (c.type === 'title') v = `<div class="adm-cell-title">${v}</div>`;
    if (c.type === 'desc') { const tip = c.tip ? String(c.tip(r) || '') : ''; v = `<span class="adm-ellipsis"${tip ? ` title="${esc(tip)}"` : ''}>${v}</span>`; }
    return `<td class="${c.cls}">${v}</td>`;
  }
  /** 지점 = 지점색 점 + 이름 (배지 대신) */
  const BRANCH = { changwon: '창원점', masan: '마산점', both: '창원·마산' };
  const branch = (b) => {
    if (!b) return '<span class="adm-muted">-</span>';
    const dots = b === 'both' ? '<i class="adm-dot adm-dot--changwon"></i><i class="adm-dot adm-dot--masan"></i>' : `<i class="adm-dot adm-dot--${esc(b)}"></i>`;
    return `<span class="adm-branch">${dots}${esc(BRANCH[b] || b)}</span>`;
  };
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (iso) => { if (!iso) return ''; if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso; const d = new Date(iso); return Number.isNaN(+d) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const date = (iso) => (iso ? ymd(iso).replace(/-/g, '.') : ''); // 없으면 빈 값 → 표에서는 회색 '—'
  const dateTime = (iso) => { if (!iso) return '-'; const d = new Date(iso); return `${date(iso)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const short = (s, n = 40) => { const t = String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
  /** 조사 — 받침 있으면 a(을·은), 없으면 b(를·는). 한글이 아니면 받침 없음으로 */
  const josa = (w, a, b) => { const c = String(w).trim().slice(-1).charCodeAt(0) - 0xac00; return `${w}${c >= 0 && c <= 11171 && c % 28 ? a : b}`; };
  const isEmpty = (v) => v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length);
  const reqOf = (f, data) => (typeof f.required === 'function' ? f.required(data) : !!f.required);
  const go = (hash) => { if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = hash; };

  /** 잠깐 뜨는 알림 (저장했습니다 등) */
  function toast(msg) {
    let el = document.querySelector('.adm-toast');
    if (!el) { el = document.createElement('p'); el.className = 'adm-toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg;
    el.classList.add('is-show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('is-show'), 2400);
  }

  /** api.js 관리자 게시판 함수 묶음 */
  const apiSource = (board) => ({
    list: () => window.API.adminList(board),
    get: (id) => window.API.adminGet(board, id),
    save: (data, id) => window.API.adminSave(board, data, id),
    remove: (id) => window.API.adminDelete(board, id),
    move: (id, dir) => window.API.adminMove(board, id, dir),
    setVisible: (id, v) => window.API.adminSetVisible(board, id, v),
  });

  const VISIBLE_FILTER = { options: [['', '전체'], ['on', '게시'], ['off', '숨김']], match: (r, v) => (v === 'on' ? r.visible !== false : r.visible === false) };

  /* ======================================================================
     목록
     ====================================================================== */
  async function list(el, cfg, { filter } = {}) {
    const s = st(cfg.key);
    if (filter != null) { s.filter = filter; s.page = 1; }
    const flt = cfg.filter || VISIBLE_FILTER;
    const canCreate = cfg.canCreate !== false;
    const canToggle = cfg.canToggle !== false && !!cfg.source.setVisible;
    el.innerHTML = `
      <header class="adm-head">
        <div><h1 class="adm-title">${esc(cfg.title)}</h1>${cfg.desc ? `<p class="adm-desc">${cfg.desc}</p>` : ''}</div>
        ${canCreate ? `<a class="btn adm-btn-accent" href="#${cfg.key}/new">+ 새로 등록</a>` : ''}
      </header>
      <div class="adm-filters">
        <div class="adm-seg" role="group" aria-label="상태 필터">${flt.options.map(([v, l]) => `<button type="button" data-flt="${esc(v)}" aria-pressed="${v === s.filter}">${esc(l)}</button>`).join('')}</div>
        ${cfg.branchFilter ? `<select class="form__select" data-branch aria-label="지점 필터"><option value="">전체 지점</option><option value="changwon">창원점</option><option value="masan">마산점</option></select>` : ''}
        ${cfg.extraFilter ? `<select class="form__select" data-extra aria-label="${esc(cfg.extraFilter.label)}">${cfg.extraFilter.options.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>` : ''}
        ${cfg.search ? `<input class="form__input" type="search" data-q placeholder="${esc(cfg.searchPlaceholder || '검색')}" aria-label="검색" value="${esc(s.q)}">` : ''}
        <p class="adm-count" data-count aria-live="polite"></p>
      </div>
      <div class="adm-table-wrap"><table class="adm-table"><thead data-thead></thead><tbody data-tbody><tr><td class="empty">불러오는 중…</td></tr></tbody></table></div>
      <nav class="pager adm-pager" aria-label="페이지" data-pager></nav>`;
    const $ = (sel) => el.querySelector(sel);
    const branchSel = $('[data-branch]');
    if (branchSel) branchSel.value = s.branch;
    const extraSel = $('[data-extra]'); // 두 번째 필터 (회원 가입 경로 등 — cfg.extraFilter { label, options, match })
    if (extraSel) extraSel.value = s.extra;
    window.UI.initSelects(el);

    let rows = [];
    let ordered = false;
    async function load() {
      const res = await cfg.source.list();
      if (!res.ok) { $('[data-tbody]').innerHTML = `<tr><td class="empty">${esc(res.error.message)}</td></tr>`; return false; }
      rows = res.data.items;
      ordered = !!res.data.ordered;
      return true;
    }

    function draw() {
      const q = s.q.trim();
      const filtered = rows.filter((r) => (!s.filter || flt.match(r, s.filter))
        && (!s.branch || !r.branch || r.branch === s.branch || r.branch === 'both')
        && (!s.extra || !cfg.extraFilter || cfg.extraFilter.match(r, s.extra))
        && (!q || (cfg.search ? cfg.search(r, q) : true)));
      const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
      s.page = Math.min(Math.max(1, s.page), totalPages);
      const pageRows = filtered.slice((s.page - 1) * PER_PAGE, s.page * PER_PAGE);

      const cols = [];
      if (ordered) cols.push({ label: '순서', type: 'order', render: (r) => {
        const i = rows.indexOf(r);
        return `<span class="adm-order"><b>${i + 1}</b><button type="button" data-move="-1" data-id="${esc(r.id)}" aria-label="${esc(cfg.rowName(r))} 위로"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" data-move="1" data-id="${esc(r.id)}" aria-label="${esc(cfg.rowName(r))} 아래로"${i === rows.length - 1 ? ' disabled' : ''}>↓</button></span>`;
      } });
      cols.push(...cfg.cols.filter((c) => !(c.type === 'desc' && narrow.matches))); // 1280px 이하: 설명 칸 빼기 (수정 화면에서 확인)
      if (canToggle) cols.push({ label: '게시', type: 'vis', render: (r) => `<button type="button" class="adm-switch" role="switch" aria-checked="${r.visible !== false}" data-vis="${esc(r.id)}" aria-label="${esc(cfg.rowName(r))} 게시"><span class="adm-switch__track"></span><span class="adm-switch__text">${r.visible !== false ? '게시' : '숨김'}</span></button>` });
      cols.push({ label: '관리', type: 'act', render: (r) => `<div class="adm-actions"><a class="adm-mini" href="#${cfg.key}/edit/${encodeURIComponent(r.id)}">${cfg.editLabel || '수정'}</a>${cfg.canDelete === false ? '' : cfg.canDeleteRow && !cfg.canDeleteRow(r) ? `<span class="adm-mini is-static">${esc(cfg.noDeleteLabel || '-')}</span>` : `<button type="button" class="adm-mini adm-mini--danger" data-del="${esc(r.id)}">삭제</button>`}</div>` });

      // 칸 종류(type) → 정렬·폭 클래스 (admin.css '표 정렬 규칙'). 설명 칸이 없으면 제목 칸이 남은 폭을 가진다
      const hasDesc = cols.some((c) => c.type === 'desc');
      cols.forEach((c) => {
        c.cls = [COL_CLASS[c.type] || COL_CLASS.center, c.cls || ''].filter(Boolean).join(' ');
        c.width = c.w || COL_W[c.type] || (c.type === 'title' && hasDesc ? 240 : 0); // 0 = 남은 폭
      });
      const table = el.querySelector('.adm-table');
      table.style.minWidth = `${cols.reduce((sum, c) => sum + (c.width || AUTO_MIN[c.type] || 120), 0)}px`;
      $('[data-thead]').innerHTML = `<tr>${cols.map((c) => `<th scope="col" class="${c.cls}"${c.width ? ` style="width:${c.width}px"` : ''}>${esc(c.label)}</th>`).join('')}</tr>`;
      const counts = flt.options.filter(([v]) => v).map(([v, l]) => `${esc(l)} <b>${rows.filter((r) => flt.match(r, v)).length}</b>`).join(' · ');
      $('[data-count]').innerHTML = `전체 <b>${rows.length}</b> · ${counts}${cfg.countNote ? ` ${cfg.countNote(rows)}` : ''}${filtered.length !== rows.length ? ` — 조건에 맞는 ${cfg.noun || '글'} <b>${filtered.length}</b>` : ''}`;

      const tbody = $('[data-tbody]');
      if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="${cols.length}" class="adm-empty"><p>${esc(cfg.empty || '등록된 글이 없습니다.')}</p>${canCreate ? `<a class="btn adm-btn-accent" href="#${cfg.key}/new">+ 새로 등록</a>` : ''}</td></tr>`;
      } else if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="${cols.length}" class="empty">조건에 맞는 글이 없습니다.</td></tr>`;
      } else {
        tbody.innerHTML = pageRows.map((r) => `<tr${r.visible === false && canToggle ? ' class="is-off"' : ''}>${cols.map((c) => cell(c, r)).join('')}</tr>`).join('');
      }
      $('[data-pager]').innerHTML = totalPages > 1 ? Array.from({ length: totalPages }, (_, i) => `<button type="button" class="pager__btn${i + 1 === s.page ? ' is-current' : ''}" data-page="${i + 1}"${i + 1 === s.page ? ' aria-current="page"' : ''} aria-label="${i + 1}페이지">${i + 1}</button>`).join('') : '';
    }

    el.querySelector('.adm-seg').addEventListener('click', (e) => {
      const b = e.target.closest('[data-flt]');
      if (!b) return;
      s.filter = b.dataset.flt; s.page = 1;
      el.querySelectorAll('[data-flt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      draw();
    });
    branchSel?.addEventListener('change', () => { s.branch = branchSel.value; s.page = 1; draw(); });
    extraSel?.addEventListener('change', () => { s.extra = extraSel.value; s.page = 1; draw(); });
    $('[data-q]')?.addEventListener('input', (e) => { s.q = e.target.value; s.page = 1; draw(); });
    $('[data-pager]').addEventListener('click', (e) => { const b = e.target.closest('[data-page]'); if (b) { s.page = Number(b.dataset.page); draw(); el.querySelector('.adm-table-wrap').scrollIntoView({ block: 'nearest' }); } });
    $('[data-tbody]').addEventListener('click', async (e) => {
      const mv = e.target.closest('[data-move]');
      const vis = e.target.closest('[data-vis]');
      const del = e.target.closest('[data-del]');
      if (mv) {
        const res = await cfg.source.move(mv.dataset.id, Number(mv.dataset.move));
        if (!res.ok) { window.UI.alert(res.error.message); return; }
        rows = res.data.items;
        draw();
        // 옮긴 글의 같은 방향 버튼으로 포커스 (끝에 닿아 꺼졌으면 반대 버튼)
        const sel = (d) => `[data-id="${CSS.escape(mv.dataset.id)}"][data-move="${d}"]:not(:disabled)`;
        (el.querySelector(sel(mv.dataset.move)) || el.querySelector(sel(-Number(mv.dataset.move))))?.focus();
      } else if (vis) {
        const r = rows.find((x) => String(x.id) === vis.dataset.vis);
        const next = r.visible === false;
        const res = await cfg.source.setVisible(r.id, next);
        if (!res.ok) { window.UI.alert(res.error.message); return; }
        r.visible = next;
        draw();
        el.querySelector(`[data-vis="${CSS.escape(String(r.id))}"]`)?.focus();
        toast(next ? '게시로 바꿨습니다.' : '숨김으로 바꿨습니다.');
      } else if (del) {
        const r = rows.find((x) => String(x.id) === del.dataset.del);
        if (await confirmDelete(cfg, r)) { await load(); draw(); }
      }
    });

    const tableEl = el.querySelector('.adm-table');
    narrow.onchange = () => { if (tableEl.isConnected && rows.length) draw(); }; // 1280px 기준을 넘나들면 설명 칸 넣고 빼기 (지금 목록 하나만)
    if (await load()) draw();
  }

  async function confirmDelete(cfg, r) {
    const yes = await window.UI.confirm(`'${cfg.rowName(r)}' ${cfg.noun || '글'}을 삭제할까요? 삭제하면 되돌릴 수 없습니다.`, { title: `${cfg.title} 삭제`, okLabel: '삭제', danger: true });
    if (!yes) return false;
    const res = await cfg.source.remove(r.id);
    if (!res.ok) { window.UI.alert(res.error.message); return false; }
    toast('삭제했습니다.');
    return true;
  }

  /* ======================================================================
     항목 종류별 그리기·읽기
     ====================================================================== */
  const fid = (f) => `fld-${f.key}`;
  const labelHtml = (f, data, forId = true) => `<${forId ? `label for="${fid(f)}"` : 'span'} class="form__label">${esc(f.label)}${reqOf(f, data) ? '<span class="req" aria-hidden="true">*</span><span class="sr-only">(필수)</span>' : '<span class="adm-opt">선택</span>'}</${forId ? 'label' : 'span'}>`;
  const helpHtml = (f) => (f.help ? `<p class="adm-help" id="${fid(f)}-help">${f.help}</p>` : '');
  const describedBy = (f) => (f.help ? ` aria-describedby="${fid(f)}-help"` : '');
  const optionsHtml = (opts, v) => opts.map(([ov, ol]) => `<option value="${esc(ov)}"${String(ov) === String(v ?? '') ? ' selected' : ''}>${esc(ol)}</option>`).join('');

  /** 이미지 칸 값 → 내부 형식 [{ src, alt, tab, link }] */
  const toItems = (f, v) => {
    if (f.single) return v ? [{ src: v, alt: '' }] : [];
    return (v || []).map((x) => (typeof x === 'string' ? { src: x, alt: '' } : { src: x.src || '', alt: x.alt || '', tab: x.tab || '', link: x.link || '' }));
  };

  const TYPES = {
    text: {
      render: (f, v, data) => `${labelHtml(f, data)}<input class="form__input" id="${fid(f)}" name="${f.key}" value="${esc(v ?? '')}"${f.maxlength ? ` maxlength="${f.maxlength}"` : ''}${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}${describedBy(f)}>${helpHtml(f)}`,
      read: (f, form) => form.elements.namedItem(f.key).value.trim(),
    },
    textarea: {
      render: (f, v, data) => `${labelHtml(f, data)}<textarea class="form__textarea" id="${fid(f)}" name="${f.key}" rows="${f.rows || 6}"${f.maxlength ? ` maxlength="${f.maxlength}"` : ''}${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}${describedBy(f)}>${esc(v ?? '')}</textarea>${helpHtml(f)}`,
      read: (f, form) => form.elements.namedItem(f.key).value.trim(),
    },
    lines: {
      render: (f, v, data) => TYPES.textarea.render({ ...f, rows: f.rows || 3 }, (v || []).join('\n'), data),
      read: (f, form) => form.elements.namedItem(f.key).value.split('\n').map((t) => t.trim()).filter(Boolean),
    },
    date: {
      render: (f, v, data) => `${labelHtml(f, data)}<input class="form__input adm-input-date" type="date" id="${fid(f)}" name="${f.key}" value="${esc(ymd(v))}"${describedBy(f)}>${helpHtml(f)}`,
      read: (f, form) => { const v = form.elements.namedItem(f.key).value; return f.iso && v ? `${v}T09:00:00+09:00` : v; },
    },
    period: {
      render: (f, v, data) => `${labelHtml(f, data, false)}<div class="adm-period"><label class="sr-only" for="${fid(f)}">시작일</label><input class="form__input adm-input-date" type="date" id="${fid(f)}" name="${f.startKey}" value="${esc(ymd(data[f.startKey]))}"${describedBy(f)}><span aria-hidden="true">~</span><label class="sr-only" for="${fid(f)}-end">종료일</label><input class="form__input adm-input-date" type="date" id="${fid(f)}-end" name="${f.endKey}" value="${esc(ymd(data[f.endKey]))}"></div>${helpHtml(f)}`,
      read: (f, form) => ({ [f.startKey]: form.elements.namedItem(f.startKey).value, [f.endKey]: form.elements.namedItem(f.endKey).value }),
      empty: (f, v) => !v[f.startKey] || !v[f.endKey],
    },
    select: {
      render: (f, v, data) => `${labelHtml(f, data)}<select class="form__select" id="${fid(f)}" name="${f.key}"${describedBy(f)}>${f.placeholder ? `<option value="">${esc(f.placeholder)}</option>` : ''}${f.groups ? f.groups.map((g) => `<optgroup label="${esc(g.label)}">${optionsHtml(g.options, v)}</optgroup>`).join('') : optionsHtml(f.options, v)}</select>${helpHtml(f)}`,
      read: (f, form) => form.elements.namedItem(f.key).value,
    },
    radio: {
      render: (f, v, data) => `<fieldset class="adm-fieldset"${describedBy(f)}><legend class="form__label">${esc(f.label)}${reqOf(f, data) ? '<span class="req" aria-hidden="true">*</span><span class="sr-only">(필수)</span>' : '<span class="adm-opt">선택</span>'}</legend><div class="form__radio-group">${f.options.map(([ov, ol], i) => `<label class="form__radio"><input type="radio" name="${f.key}" value="${esc(ov)}"${String(ov) === String(v ?? '') ? ' checked' : ''}${i === 0 ? ` id="${fid(f)}"` : ''}><span>${esc(ol)}</span></label>`).join('')}</div></fieldset>${helpHtml(f)}`,
      read: (f, form) => form.elements.namedItem(f.key).value || '',
    },
    toggle: {
      render: (f, v) => `<span class="form__label">${esc(f.label)}</span><label class="adm-check"><input type="checkbox" id="${fid(f)}" name="${f.key}"${v ? ' checked' : ''}${describedBy(f)}${f.confirmOn ? ' data-confirm-on' : ''}> ${esc(f.text || f.label)}</label>${helpHtml(f)}`,
      read: (f, form) => form.elements.namedItem(f.key).checked,
      empty: (f, v) => !v,
    },
    info: {
      render: (f, v, data, row) => `${f.label ? `<span class="form__label">${esc(f.label)}</span>` : ''}<div class="adm-info">${f.render(row || {})}</div>`,
      read: () => undefined,
    },
    images: {
      render: (f, v, data) => `${labelHtml(f, data, false)}${helpHtml(f)}<ol class="adm-imgs" data-imgs="${f.key}"></ol>
        <label class="btn btn--line adm-imgs__add" data-img-add-wrap="${f.key}">사진 ${f.single || f.max === 1 ? '선택' : '추가'}<input type="file" accept="image/*"${f.single || f.max === 1 ? '' : ' multiple'} class="sr-only" data-img-add="${f.key}" id="${fid(f)}"></label>`,
      read: (f, form, ctx) => {
        const items = ctx.images[f.key];
        if (f.single) return items[0]?.src || '';
        if (f.plain) return items.map((x) => x.src);
        return items.map((x) => { const o = { src: x.src, alt: (x.alt || '').trim() }; if (f.tab) o.tab = (x.tab || '').trim(); if (f.link) o.link = (x.link || '').trim(); return o; });
      },
    },
  };
  TYPES.radio.empty = (f, v) => !v;

  /** 이미지 칸 목록 그리기 (사진 + 대체 문구 · 탭 이름 · 링크 + 순서 · 빼기) */
  function drawImages(f, list, items) {
    list.innerHTML = items.map((x, i) => `
      <li class="adm-img${f.alt || f.tab || f.link ? ' has-fields' : ''}">
        <span class="adm-img__pic">${x.src ? `<img src="${esc(imgSrc(x.src))}" alt="" onerror="this.replaceWith(Object.assign(document.createElement('em'),{textContent:'미리보기 없음'}))">` : ''}${!f.single && f.max !== 1 ? `<b class="adm-img__no">${i + 1}</b>` : ''}</span>
        ${f.alt || f.tab || f.link ? `<span class="adm-img__fields">
          ${f.alt ? `<label><span>대체 문구${f.alt === 'required' ? '<i class="req" aria-hidden="true">*</i>' : ''}</span><input class="form__input" data-img-field="alt" data-i="${i}" value="${esc(x.alt)}" maxlength="120" placeholder="이미지 내용을 글로 (화면 낭독기용)"></label>` : ''}
          ${f.tab ? `<label><span>탭 이름${items.length > 1 ? '<i class="req" aria-hidden="true">*</i>' : ''}</span><input class="form__input" data-img-field="tab" data-i="${i}" value="${esc(x.tab)}" maxlength="12" placeholder="${items.length > 1 ? '예: 야간진료' : '2장 이상일 때 필요'}"></label>` : ''}
          ${f.link ? `<label><span>링크</span><input class="form__input" data-img-field="link" data-i="${i}" value="${esc(x.link)}" placeholder="예: treatment/implant.html 또는 https://…"></label>` : ''}
        </span>` : ''}
        <span class="adm-img__ctrl">
          ${!f.single && f.max !== 1 ? `<button type="button" data-img-move="-1" data-i="${i}" aria-label="사진 ${i + 1} 앞으로"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" data-img-move="1" data-i="${i}" aria-label="사진 ${i + 1} 뒤로"${i === items.length - 1 ? ' disabled' : ''}>↓</button>` : ''}
          <button type="button" data-img-del="${i}" aria-label="사진 ${i + 1} 빼기">빼기</button>
        </span>
      </li>`).join('');
    const max = f.single ? 1 : f.max || 99;
    const wrap = list.parentElement.querySelector(`[data-img-add-wrap="${f.key}"]`);
    if (wrap) wrap.hidden = items.length >= max && !(f.single || max === 1);
    if (wrap && (f.single || max === 1)) wrap.firstChild.textContent = items.length ? '사진 바꾸기' : '사진 선택';
  }

  /** 빠진 항목 검사 → [{ key, message }] */
  function validate(cfg, fields, data, ctx) {
    const errs = [];
    fields.forEach((f) => {
      if (f.showIf && !f.showIf(data)) return;
      const T = TYPES[f.type];
      if (f.type === 'images') {
        const items = ctx.images[f.key];
        const min = f.min ?? (reqOf(f, data) ? 1 : 0);
        if (items.length < min) errs.push({ key: f.key, message: min > 1 ? `${f.label}: ${min}장 이상 넣어 주세요` : `${josa(f.label, '을', '를')} 넣어 주세요` });
        if (f.max && items.length > f.max) errs.push({ key: f.key, message: `${f.label}: 최대 ${f.max}장까지입니다` });
        if (f.alt === 'required') items.forEach((x, i) => { if (!String(x.alt || '').trim()) errs.push({ key: f.key, message: `${f.label} ${i + 1}: 대체 문구를 입력해 주세요`, sub: `[data-img-field="alt"][data-i="${i}"]` }); });
        if (f.tab && items.length > 1) items.forEach((x, i) => { if (!String(x.tab || '').trim()) errs.push({ key: f.key, message: `${f.label} ${i + 1}: 탭 이름을 입력해 주세요`, sub: `[data-img-field="tab"][data-i="${i}"]` }); });
        if (f.link) items.forEach((x, i) => { const l = String(x.link || '').trim(); if (l && (/^(javascript|data):/i.test(l) || /^http:\/\//i.test(l))) errs.push({ key: f.key, message: `${f.label} ${i + 1}: 링크는 사이트 안 주소 또는 https:// 주소만 쓸 수 있습니다`, sub: `[data-img-field="link"][data-i="${i}"]` }); });
        return;
      }
      if (!reqOf(f, data) || f.type === 'info') return;
      const v = f.type === 'period' ? data : data[f.key];
      if (T.empty ? T.empty(f, v) : isEmpty(v)) errs.push({ key: f.key, message: `${josa(f.label, '을', '를')} ${f.type === 'toggle' ? '확인해 주세요' : f.type === 'select' || f.type === 'radio' ? '선택해 주세요' : '입력해 주세요'}` });
    });
    (cfg.validate?.(data) || []).forEach((e) => errs.push(e));
    return errs;
  }

  /* ======================================================================
     등록·수정 폼 (같은 화면)
     ====================================================================== */
  async function form(el, cfg, id) {
    const editing = id != null;
    let row = null;
    if (editing) {
      el.innerHTML = '<p class="empty">불러오는 중…</p>';
      const res = await cfg.source.get(id);
      if (!res.ok) { el.innerHTML = `<div class="adm-empty"><p>${esc(res.error.message)}</p><a class="btn btn--line" href="#${cfg.key}">목록으로</a></div>`; return; }
      row = res.data;
    } else if (cfg.canCreate === false) { go(`#${cfg.key}`); return; }
    const data = editing ? { ...row } : { visible: true, ...(cfg.defaults?.() || {}) };
    const fields = cfg.fields;
    const ctx = { images: {} };
    fields.filter((f) => f.type === 'images').forEach((f) => { ctx.images[f.key] = toItems(f, data[f.key]); });
    const title = editing ? (cfg.formTitle ? cfg.formTitle(row) : `${cfg.itemName || cfg.title} 수정`) : `${cfg.itemName || cfg.title} 새로 등록`;

    el.innerHTML = `
      <header class="adm-head">
        <div><a class="adm-back" href="#${cfg.key}">← ${esc(cfg.title)} 목록</a><h1 class="adm-title">${esc(title)}</h1></div>
      </header>
      <div class="adm-form-wrap${cfg.preview ? ' has-preview' : ''}">
        <form class="adm-form" novalidate>
          ${cfg.formNote ? `<div class="adm-note" role="note">${cfg.formNote}</div>` : ''}
          <div class="adm-errors" role="alert" data-errors hidden></div>
          ${fields.map((f) => `<div class="form__row adm-row" data-row="${f.key}">${TYPES[f.type].render(f, data[f.key], data, row)}</div>`).join('')}
          ${cfg.canToggle === false || fields.some((f) => f.key === 'visible') ? '' : `<div class="form__row adm-row" data-row="visible"><span class="form__label">게시 여부</span><label class="adm-check"><input type="checkbox" name="visible"${data.visible !== false ? ' checked' : ''}> 홈페이지에 게시</label></div>`}
          <p class="adm-req-note"><span class="req">*</span> 필수 항목</p>
          <div class="adm-form__bar">
            <button class="btn adm-btn-accent" type="submit">저장</button>
            <a class="btn btn--line" href="#${cfg.key}" data-cancel>취소</a>
            ${editing && cfg.canDelete !== false && (!cfg.canDeleteRow || cfg.canDeleteRow(row)) ? '<button class="btn btn--danger adm-form__del" type="button" data-delete>삭제</button>' : ''}
            ${editing && cfg.formActions ? `<span class="adm-form__acts">${cfg.formActions.filter((a) => !a.show || a.show(row)).map((a, i) => `<button class="btn ${a.danger ? 'btn--danger' : 'btn--line'}" type="button" data-form-act="${i}">${esc(a.label)}</button>`).join('')}</span>` : ''}
          </div>
        </form>
        ${cfg.preview ? '<aside class="adm-preview" aria-label="미리보기"><p class="adm-preview__label">미리보기</p><div data-preview></div></aside>' : ''}
      </div>`;
    const formEl = el.querySelector('form');
    const errBox = el.querySelector('[data-errors]');
    window.UI.initSelects(formEl);

    const readAll = () => {
      const out = {};
      fields.forEach((f) => {
        const v = TYPES[f.type].read(f, formEl, ctx);
        if (v === undefined) return;
        if (f.type === 'period') Object.assign(out, v); else out[f.key] = v;
      });
      if (formEl.elements.visible && !fields.some((f) => f.key === 'visible')) out.visible = formEl.elements.visible.checked;
      return out;
    };
    const syncRows = () => {
      const d = { ...data, ...readAll() };
      fields.forEach((f) => { if (f.showIf) el.querySelector(`[data-row="${f.key}"]`).hidden = !f.showIf(d); });
      const pv = el.querySelector('[data-preview]');
      if (pv) cfg.preview(pv, d, ctx);
    };
    fields.filter((f) => f.type === 'images').forEach((f) => drawImages(f, el.querySelector(`[data-imgs="${f.key}"]`), ctx.images[f.key]));
    const initial = JSON.stringify(readAll());
    syncRows();

    // 이미지: 추가 · 빼기 · 순서 · 대체 문구 등 입력
    formEl.addEventListener('change', async (e) => {
      const add = e.target.closest('[data-img-add]');
      if (add) {
        const f = fields.find((x) => x.key === add.dataset.imgAdd);
        const items = ctx.images[f.key];
        const files = [...add.files].map((file) => ({ src: URL.createObjectURL(file), alt: '', tab: '', link: '' }));
        if (f.single || f.max === 1) items.splice(0, items.length, ...files.slice(0, 1));
        else {
          const room = (f.max || 99) - items.length;
          if (files.length > room) window.UI.alert(`${josa(f.label, '은', '는')} 최대 ${f.max}장까지입니다. 앞의 ${Math.max(0, room)}장만 넣었습니다.`);
          items.push(...files.slice(0, Math.max(0, room)));
        }
        add.value = '';
        drawImages(f, el.querySelector(`[data-imgs="${f.key}"]`), items);
        syncRows();
        return;
      }
      const tg = e.target.closest('[data-confirm-on]');
      if (tg && tg.checked) {
        const f = fields.find((x) => x.key === tg.name);
        const yes = await window.UI.confirm(f.confirmOn, { title: f.label, okLabel: '확인했습니다' });
        if (!yes) tg.checked = false;
      }
      syncRows();
    });
    formEl.addEventListener('input', (e) => {
      const inp = e.target.closest('[data-img-field]');
      if (inp) {
        const key = inp.closest('[data-imgs]').dataset.imgs;
        ctx.images[key][Number(inp.dataset.i)][inp.dataset.imgField] = inp.value;
      }
      e.target.closest('.adm-row')?.classList.remove('is-error');
      syncRows();
    });
    formEl.addEventListener('click', (e) => {
      const del = e.target.closest('[data-img-del]');
      const mv = e.target.closest('[data-img-move]');
      const b = del || mv;
      if (!b) return;
      const key = b.closest('[data-imgs]').dataset.imgs;
      const f = fields.find((x) => x.key === key);
      const items = ctx.images[key];
      const i = Number(b.dataset.i ?? b.dataset.imgDel);
      if (del) items.splice(i, 1);
      else { const j = i + Number(mv.dataset.imgMove); if (j < 0 || j >= items.length) return; [items[i], items[j]] = [items[j], items[i]]; }
      const list = el.querySelector(`[data-imgs="${key}"]`);
      drawImages(f, list, items);
      syncRows();
      (list.querySelector(mv ? `[data-img-move="${mv.dataset.imgMove}"][data-i="${i + Number(mv.dataset.imgMove)}"]:not(:disabled)` : '[data-img-del]') || el.querySelector(`#${fid(f)}`))?.focus();
    });

    // 취소: 바뀐 내용이 있으면 확인
    el.querySelector('[data-cancel]').addEventListener('click', async (e) => {
      if (JSON.stringify(readAll()) === initial) return;
      e.preventDefault();
      if (await window.UI.confirm('저장하지 않은 내용이 있습니다. 목록으로 나갈까요?', { title: '나가기', okLabel: '나가기' })) go(`#${cfg.key}`);
    });
    el.querySelector('[data-delete]')?.addEventListener('click', async () => {
      if (await confirmDelete(cfg, row)) go(`#${cfg.key}`);
    });
    // 메뉴별 추가 버튼 (회원 탈퇴 처리 · 비밀번호 초기화 등) — run(row, { source, toast, go, list }) 
    const acts = editing && cfg.formActions ? cfg.formActions.filter((a) => !a.show || a.show(row)) : [];
    el.querySelectorAll('[data-form-act]').forEach((b) => b.addEventListener('click', () => acts[Number(b.dataset.formAct)].run(row, { source: cfg.source, toast, go, list: `#${cfg.key}` })));

    const showErrors = (errs) => {
      el.querySelectorAll('.adm-row.is-error').forEach((r) => r.classList.remove('is-error'));
      if (!errs.length) { errBox.hidden = true; errBox.innerHTML = ''; return; }
      errs.forEach((x) => el.querySelector(`[data-row="${x.key}"]`)?.classList.add('is-error'));
      errBox.innerHTML = `<p><b>저장하기 전에 아래 항목을 확인해 주세요.</b></p><ul>${errs.map((x) => `<li>${esc(x.message)}</li>`).join('')}</ul>`;
      errBox.hidden = false;
      const first = errs[0];
      const rowEl = el.querySelector(`[data-row="${first.key}"]`);
      const target = (first.sub && rowEl?.querySelector(first.sub)) || rowEl?.querySelector('input:not([type="hidden"]):not(.sr-only), select, textarea') || rowEl?.querySelector('input');
      errBox.scrollIntoView({ block: 'center', behavior: 'smooth' });
      target?.focus({ preventScroll: true });
    };

    let saving = false;
    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (saving) return;
      const out = readAll();
      // 조건에 따라 숨긴 칸(showIf)은 저장하지 않는다 — 숨은 빈 값이 원래 값을 덮지 않게 (예: 탈퇴 회원의 상태 칸, 수정 화면의 아이디 칸)
      fields.forEach((f) => { if (f.showIf && !f.showIf({ ...data, ...out })) delete out[f.key]; });
      const errs = validate(cfg, fields, { ...data, ...out }, ctx);
      if (errs.length) { showErrors(errs); return; }
      showErrors([]);
      saving = true;
      const res = await cfg.source.save(out, editing ? row.id : undefined);
      saving = false;
      if (!res.ok) {
        showErrors([{ key: res.error.field || '', message: res.error.message }]);
        return;
      }
      toast(editing ? '저장했습니다.' : '등록했습니다.');
      go(`#${cfg.key}`);
    });
  }

  window.AdminBoard = { list, form, apiSource, toast, imgSrc, thumb, branch, date, dateTime, short, ymd, go, BRANCH };
})();
