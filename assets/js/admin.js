/* ==========================================================================
   관리자 화면 (admin/index.html) — 시안: 로그인 없이 열린다. 실제 운영 시 관리자 인증 필요 (docs/API-SPEC.md)
   상담문의 탭: 목록(전체 항목) · 지점·상태 필터 · 검색(이름·연락처) · 페이지 번호(15개)
     행을 누르면 상세 팝업 → 문의 내용 + 답변 작성칸 + '답변 등록'(상태 자동 답변완료) + 상태 변경 + 삭제(사이트 확인 팝업)
     데이터는 api.js 함수만: adminListInquiries · adminGetInquiry · answerInquiry · updateInquiryStatus · deleteInquiry
   나머지 탭(공지·소식·사례·FAQ): 목록 보기만 — 등록·수정·삭제는 서버 연결 때 (API-SPEC '그 밖의 데이터')
   치료사례 탭(2026-11-09): 게시 동의 확인 전 사례까지 모두(api.js adminListCases) + 동의 상태 배지(확인 = 파랑 / 미확인 = 회색 — 지점색 쓰지 않음)
     '게시 동의 확인' 체크 → 확인 팝업('환자의 게시 동의서를 확인하셨나요?') 후 consentChecked 변경 — 시안은 이 화면 안에서만(새로고침하면 처음대로), 저장은 API 연결 후
     사진(전·후)이 비어 있으면 '사진 등록 필요'
     2026-11-10: 기존 사이트 14건은 이관하지 않음 → 0건이면 빈 상태 문구('환자 게시 동의를 받은 사례만 등록해 주세요') + 글쓰기 버튼 강조
   치과 활동 탭(2026-12-04): 목록(순서 ↑↓ · 대표 체크 · 사진 수) + 글쓰기/수정 팝업(활동명·날짜·한 줄 설명·사진 여러 장·대표) + 삭제 — 시안은 이 화면 안에서만, 저장은 API 연결 후
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const { esc, formatDate, branchBadge } = window.UI;
  const titleEl = document.querySelector('[data-admin-title]');
  const thead = document.querySelector('[data-admin-thead]');
  const tbody = document.querySelector('[data-admin-tbody]');
  const branchSel = document.querySelector('[data-admin-branch]');
  const statusSel = document.querySelector('[data-admin-status]');
  const searchInput = document.querySelector('[data-admin-search]');
  const newBtn = document.querySelector('[data-admin-new]');
  const countEl = document.querySelector('[data-admin-count]');
  const pagerEl = document.querySelector('[data-admin-pager]');
  const actions = '<div class="admin__actions"><button type="button" data-todo>수정</button><button type="button" data-todo>삭제</button></div>';
  const STATUS_LABEL = { received: '접수', answered: '답변완료' };
  const pad = (n) => String(n).padStart(2, '0');
  const dateTime = (iso) => { if (!iso) return '-'; const d = new Date(iso); return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const statusBadge = (s) => `<span class="inq-status inq-status--${esc(s)}">${STATUS_LABEL[s] || esc(s)}</span>`;
  const short = (s, n = 40) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };

  // 목록만 보는 탭: 제목, 데이터 함수, 컬럼 [머리글, 셀 렌더러], empty(글이 하나도 없을 때 문구 — 있으면 글쓰기 버튼 강조)
  const TABS = {
    notice: {
      title: '공지사항', load: () => window.API.getNotices(), // 기본 0개(더미 숨김) — 주소에 ?mock=N 이면 더미 N개 (api.js)
      empty: "등록된 공지사항이 없습니다. '글쓰기'로 첫 공지를 등록해 보세요.",
      cols: [['고정', (r) => (r.pinned ? '📌' : '')], ['지점', (r) => branchBadge(r.branch)], ['제목', (r) => esc(r.title), 'is-wrap'], ['작성일', (r) => formatDate(r.date)], ['관리', () => actions]],
    },
    news: {
      title: '치과소식', load: () => window.API.getNews(),
      cols: [['지점', (r) => branchBadge(r.branch)], ['제목', (r) => esc(r.title), 'is-wrap'], ['썸네일', (r) => esc(r.thumbnail)], ['작성일', (r) => formatDate(r.date, true)], ['관리', () => actions]],
    },
    cases: {
      title: '치료사례', load: () => window.API.adminListCases(), // 동의 확인 전까지 모두(지금 0건) — 주소에 ?mock=N 이면 예시 사례 N개
      empty: '등록된 치료사례가 없습니다. 환자 게시 동의를 받은 사례만 등록해 주세요.',
      cols: [
        ['게시 동의', (r) => `<span class="case-consent case-consent--${r.consentChecked ? 'on' : 'off'}">${r.consentChecked ? '동의 확인' : '동의 미확인'}</span><label class="case-consent__check"><input type="checkbox" data-case-consent="${esc(r.id)}"${r.consentChecked ? ' checked' : ''}> 게시 동의 확인</label>`],
        ['분류', (r) => esc([r.categoryName, r.categoryLabel].filter(Boolean).join(' · '))], ['지점', (r) => branchBadge(r.branch)], ['제목', (r) => esc(r.title), 'is-wrap'],
        ['사진', (r) => (r.beforeImage && r.afterImage ? '전·후 등록' : '<span class="case-consent case-consent--need">사진 등록 필요</span>')],
        ['작성일', (r) => formatDate(r.date)], ['관리', () => actions],
      ],
    },
    activities: {
      title: '치과 활동', load: () => window.API.getActivities(), noBranch: true, // 기본 0건(더미 숨김) — 주소에 ?mock=9 이면 더미 9개 (api.js)
      empty: "등록된 활동이 없습니다. '글쓰기'로 첫 활동을 등록해 보세요.",
      cols: [
        ['순서', (r, i, n) => `<span class="act-order"><b>${i + 1}</b><button type="button" data-act-move="-1" data-act-id="${esc(r.id)}" aria-label="${esc(r.title)} 위로"${i === 0 ? ' disabled' : ''}>↑</button><button type="button" data-act-move="1" data-act-id="${esc(r.id)}" aria-label="${esc(r.title)} 아래로"${i === n - 1 ? ' disabled' : ''}>↓</button></span>`],
        ['대표', (r) => `<label class="act-feat"><input type="checkbox" data-act-featured="${esc(r.id)}"${r.featured ? ' checked' : ''}> 대표</label>`],
        ['사진', (r) => `<span class="act-thumb"><img src="${esc(actSrc(r.images[0]))}" alt="" onerror="this.remove()"></span> ${r.images.length}장`],
        ['활동명', (r) => esc(r.title), 'is-wrap'], ['날짜', (r) => (r.date ? esc(r.date) : '-')], ['설명', (r) => esc(short(r.summary, 30)) || '-', 'is-wrap'],
        ['관리', (r) => `<div class="admin__actions"><button type="button" data-act-edit="${esc(r.id)}">수정</button><button type="button" data-act-del="${esc(r.id)}">삭제</button></div>`],
      ],
    },
    faq: {
      title: 'FAQ', load: () => window.API.getFaqs(),
      cols: [['순서', (r) => r.order], ['분류', (r) => esc(r.category)], ['질문', (r) => esc(r.question), 'is-wrap'], ['메인 노출', (r) => (r.featured ? 'O' : '')], ['관리', () => actions]],
    },
  };

  let current = 'inquiries';
  let rows = [];
  let page = 1;

  /* ---------- 상담문의 ---------- */
  const INQ_COLS = ['번호', '접수일', '지점', '경로', '진료과목', '이름', '연락처', '내용', '상태'];
  async function drawInquiries() {
    const res = await window.API.adminListInquiries({ branch: branchSel.value, status: statusSel.value, q: searchInput.value, page });
    thead.innerHTML = `<tr>${INQ_COLS.map((h) => `<th scope="col">${h}</th>`).join('')}</tr>`;
    if (!res.ok) { tbody.innerHTML = `<tr><td colspan="${INQ_COLS.length}" class="empty">${esc(res.error.message)}</td></tr>`; return; }
    const { items, total, totalPages, counts } = res.data;
    page = res.data.page;
    countEl.innerHTML = `전체 <b>${counts.all}</b> · 접수 <b>${counts.received}</b> · 답변완료 <b>${counts.answered}</b>${statusSel.value ? ` — ${STATUS_LABEL[statusSel.value]} ${total}건` : ''}`;
    tbody.innerHTML = items.length ? items.map((r) => `
      <tr class="admin__row" data-inq="${r.id}" tabindex="0" aria-label="${r.id}번 ${esc(r.name)} 문의 상세 열기">
        <td>${r.id}</td><td>${dateTime(r.createdAt)}</td><td>${branchBadge(r.branch)}</td><td>${esc(r.source)}</td><td>${esc(r.treatment)}</td>
        <td>${esc(r.name)}</td><td>${esc(r.phone)}</td><td class="is-wrap">${esc(short(r.content)) || '<span class="admin__none">내용 없음</span>'}</td><td>${statusBadge(r.status)}</td>
      </tr>`).join('') : `<tr><td colspan="${INQ_COLS.length}" class="empty">조건에 맞는 상담이 없습니다.</td></tr>`;
    pagerEl.innerHTML = totalPages > 1 ? Array.from({ length: totalPages }, (_, i) => `<button type="button" class="pager__btn${i + 1 === page ? ' is-current' : ''}" data-admin-page="${i + 1}"${i + 1 === page ? ' aria-current="page"' : ''}>${i + 1}</button>`).join('') : '';
  }

  async function openInquiry(id) {
    const res = await window.API.adminGetInquiry(id);
    if (!res.ok) { window.UI.alert(res.error.message); drawInquiries(); return; }
    const r = res.data;
    const body = `
      <div class="adm-inq">
        <p class="inq-detail__tags">${branchBadge(r.branch)}<span class="inq-detail__treat">${esc(r.treatment)}</span>${statusBadge(r.status)}</p>
        <dl class="adm-inq__info">
          <div><dt>이름</dt><dd>${esc(r.name)}</dd></div>
          <div><dt>연락처</dt><dd><a href="tel:${esc(r.phone.replace(/\D/g, ''))}">${esc(r.phone)}</a></dd></div>
          <div><dt>접수일</dt><dd>${dateTime(r.createdAt)}</dd></div>
          <div><dt>경로</dt><dd>${esc(r.source)}</dd></div>
        </dl>
        <section class="inq-detail__sec"><h3 class="inq-detail__h">문의 내용</h3><p class="inq-detail__text">${r.content ? esc(r.content) : '<span class="inq-detail__none">내용 없음 (빠른상담 — 연락처만 접수)</span>'}</p></section>
        <form class="adm-inq__answer" data-adm-answer novalidate>
          <label class="inq-detail__h" for="adm-answer">답변${r.answeredAt ? ` <span class="inq-detail__date">최근 등록 ${dateTime(r.answeredAt)}</span>` : ''}</label>
          <textarea class="form__textarea" id="adm-answer" name="answer" maxlength="2000" placeholder="답변을 입력하면 상담 현황에서 본인(비밀번호 확인)에게만 보입니다.">${esc(r.answer)}</textarea>
          <p class="form__msg" role="status" data-adm-msg></p>
          <div class="adm-inq__bar">
            <button class="btn btn--point" type="submit">${r.answer ? '답변 수정' : '답변 등록'}</button>
            <span class="adm-inq__status">
              <label class="sr-only" for="adm-status">상태</label>
              <select class="form__select" id="adm-status" data-adm-status>${Object.entries(STATUS_LABEL).map(([v, l]) => `<option value="${v}"${v === r.status ? ' selected' : ''}>${l}</option>`).join('')}</select>
              <button class="btn btn--line" type="button" data-adm-status-save>상태 변경</button>
            </span>
            <button class="btn btn--danger adm-inq__del" type="button" data-adm-delete>삭제</button>
          </div>
        </form>
      </div>`;
    window.UI.dialog({
      title: `${r.id}번 ${r.title}`, body, wide: true,
      onOpen: ({ panel, close }) => {
        const form = panel.querySelector('[data-adm-answer]');
        const msg = panel.querySelector('[data-adm-msg]');
        const setMsg = (t, type) => { msg.textContent = t; msg.className = `form__msg${type ? ` is-${type}` : ''}`; };
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const out = await window.API.answerInquiry(r.id, form.elements.answer.value);
          if (!out.ok) { setMsg(out.error.message, 'error'); form.elements.answer.focus(); return; }
          setMsg('답변을 등록했습니다. 상태가 답변완료로 바뀌었습니다.', 'success');
          panel.querySelector('[data-adm-status]').value = 'answered';
          panel.querySelector('.inq-detail__tags .inq-status').outerHTML = statusBadge('answered');
          form.querySelector('[type="submit"]').textContent = '답변 수정';
          drawInquiries();
        });
        panel.querySelector('[data-adm-status-save]').addEventListener('click', async () => {
          const v = panel.querySelector('[data-adm-status]').value;
          const out = await window.API.updateInquiryStatus(r.id, v);
          if (!out.ok) { setMsg(out.error.message, 'error'); return; }
          setMsg(`상태를 '${STATUS_LABEL[v]}'(으)로 바꿨습니다.`, 'success');
          panel.querySelector('.inq-detail__tags .inq-status').outerHTML = statusBadge(v);
          drawInquiries();
        });
        panel.querySelector('[data-adm-delete]').addEventListener('click', async () => {
          const yes = await window.UI.confirm(`${r.id}번 ${r.name} 님의 문의를 삭제할까요? 삭제하면 되돌릴 수 없습니다.`, { title: '상담 삭제', okLabel: '삭제', danger: true });
          if (!yes) return;
          const out = await window.API.deleteInquiry(r.id);
          if (!out.ok) { setMsg(out.error.message, 'error'); return; }
          close(null);
          drawInquiries();
        });
        form.elements.answer.focus({ preventScroll: true });
      },
    });
  }

  /* ---------- 나머지 탭 (목록만) ---------- */
  function drawList() {
    const tab = TABS[current];
    const branch = branchSel.value;
    const q = searchInput.value.trim();
    const filtered = rows.filter((r) =>
      (!branch || !r.branch || r.branch === branch || r.branch === 'both') &&
      (!q || JSON.stringify(r).includes(q)));
    countEl.innerHTML = `총 <b>${filtered.length}</b>건${current === 'cases' ? ` · 동의 확인 <b>${filtered.filter((r) => r.consentChecked).length}</b> · 동의 미확인 <b>${filtered.filter((r) => !r.consentChecked).length}</b> <span class="admin__demo">(시안: 동의 체크는 이 화면 안에서만 바뀝니다)</span>` : ''}${current === 'activities' && rows.length ? ` · 대표 <b>${rows.filter((r) => r.featured).length}</b>개 (치과소개에는 순서대로 앞 3개) <span class="admin__demo">(시안: 등록·수정·삭제·순서·대표는 이 화면 안에서만 바뀝니다)</span>` : ''}`;
    pagerEl.innerHTML = '';
    thead.innerHTML = `<tr>${tab.cols.map(([h]) => `<th scope="col">${h}</th>`).join('')}</tr>`;
    const none = !rows.length && tab.empty; // 글이 하나도 없음(검색·지점 결과 0개와 구분)
    newBtn.classList.toggle('is-attention', !!none); // 글쓰기 버튼 강조
    tbody.innerHTML = filtered.length
      ? filtered.map((r) => `<tr>${tab.cols.map(([, fn, cls]) => `<td${cls ? ` class="${cls}"` : ''}>${fn(r, rows.indexOf(r), rows.length)}</td>`).join('')}</tr>`).join('')
      : none
        ? `<tr><td colspan="${tab.cols.length}" class="empty admin__empty"><p>${esc(tab.empty)}</p><button class="btn btn--point admin__empty-btn" type="button" data-admin-new>+ 글쓰기</button></td></tr>`
        : `<tr><td colspan="${tab.cols.length}" class="empty">데이터가 없습니다.</td></tr>`;
  }
  const draw = () => (current === 'inquiries' ? drawInquiries() : drawList());

  async function select(key) {
    current = key;
    page = 1;
    titleEl.textContent = key === 'inquiries' ? '상담문의' : TABS[key].title;
    document.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.tab === key));
    statusSel.hidden = key !== 'inquiries';
    branchSel.hidden = !!TABS[key]?.noBranch;
    newBtn.hidden = key === 'inquiries'; // 상담은 홈페이지 폼으로만 들어온다
    newBtn.classList.remove('is-attention');
    searchInput.placeholder = key === 'inquiries' ? '이름·연락처 검색' : '검색';
    if (key !== 'inquiries') {
      try { rows = await TABS[key].load(); } catch (err) { console.error(err); rows = []; }
    }
    draw();
  }

  document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => select(b.dataset.tab)));
  [branchSel, statusSel].forEach((el) => el.addEventListener('change', () => { page = 1; draw(); }));
  searchInput.addEventListener('input', () => { page = 1; draw(); });
  pagerEl.addEventListener('click', (e) => { const b = e.target.closest('[data-admin-page]'); if (b) { page = Number(b.dataset.adminPage); draw(); } });
  tbody.addEventListener('click', (e) => { const tr = e.target.closest('[data-inq]'); if (tr && !e.target.closest('a')) openInquiry(Number(tr.dataset.inq)); });
  // 치료사례 게시 동의 체크 — 켤 때만 확인 팝업, 시안은 이 화면의 목록만 바꿈 (TODO(서버): 동의 변경 API)
  tbody.addEventListener('change', async (e) => {
    const box = e.target.closest('[data-case-consent]');
    if (!box) return;
    const row = rows.find((r) => r.id === box.dataset.caseConsent);
    if (!row) return;
    if (box.checked) {
      const yes = await window.UI.confirm('환자의 게시 동의서를 확인하셨나요?', { title: '게시 동의 확인', okLabel: '확인했습니다' });
      if (!yes) { box.checked = false; return; }
    }
    row.consentChecked = box.checked;
    drawList();
  });
  tbody.addEventListener('keydown', (e) => { const tr = e.target.closest('[data-inq]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openInquiry(Number(tr.dataset.inq)); } });
  document.addEventListener('click', (e) => {
    if (current === 'activities' && e.target.closest('[data-admin-new]')) { openActivityForm(); return; }
    if (e.target.closest('[data-todo], [data-admin-new]')) window.UI.alert('등록·수정·삭제는 서버 연결 후 제공됩니다. (docs/API-SPEC.md)');
  });

  /* ---------- 치과 활동 (2026-12-04) — 목록(순서 ↑↓ · 대표 체크) + 등록·수정 팝업(활동명·날짜·설명·사진 여러 장·대표) + 삭제
     시안: 모두 이 화면의 목록만 바꾼다(새로고침하면 처음대로). 새 사진은 이 브라우저 안 미리보기 주소(blob:)로만 들고 있음
     TODO(서버): 활동 등록·수정·삭제·순서·대표 API + 사진 업로드 (docs/API-SPEC.md '치과 활동') */
  // 사진 미리보기 주소 — 새로 고른 사진(blob:)·전체 URL 은 그대로, 사이트 안 파일 이름(activities/activity-02-1)은 assets/images/ 의 .webp
  const actSrc = (p) => (/^(blob:|data:|https?:|\/)/.test(p) ? p : `${document.documentElement.dataset.root || '..'}/assets/images/${p}.webp`);
  const renumber = () => rows.forEach((r, i) => { r.order = i + 1; });
  function openActivityForm(id) {
    const old = id ? rows.find((r) => r.id === id) : null;
    let photos = old ? old.images.slice() : [];
    const photoList = () => photos.map((p, i) => `<li class="act-form__ph"><span>${esc(p.split('/').pop())}</span><img src="${esc(actSrc(p))}" alt="" onerror="this.remove()"><button type="button" data-ph-del="${i}" aria-label="사진 ${i + 1} 빼기">×</button></li>`).join('');
    const body = `
      <form class="act-form" novalidate>
        <div class="form__row"><label class="form__label" for="act-title">활동명<span class="req">*</span></label><input class="form__input" id="act-title" name="title" maxlength="60" required value="${esc(old?.title || '')}"></div>
        <div class="form__row"><label class="form__label" for="act-date">날짜<span class="form__label-sub">선택</span></label><input class="form__input" type="date" id="act-date" name="date" value="${esc(old?.date || '')}"></div>
        <div class="form__row"><label class="form__label" for="act-sum">한 줄 설명<span class="form__label-sub">선택 · 카드와 사진 크게 보기에 표시</span></label><input class="form__input" id="act-sum" name="summary" maxlength="80" value="${esc(old?.summary || '')}"></div>
        <div class="form__row"><label class="form__label" for="act-points">활동 목록<span class="form__label-sub">선택 · 한 줄에 하나 — 설명 아래 목록으로 표시</span></label><textarea class="form__textarea" id="act-points" name="points" rows="3">${esc((old?.points || []).join('\n'))}</textarea></div>
        <div class="form__row"><span class="form__label">사진<span class="req">*</span><span class="form__label-sub">1장 이상 · 첫 장이 카드 사진 · 4:3 권장(1200×900) · 사람이 나오면 게시 동의 확인</span></span>
          <ul class="act-form__phs" data-phs>${photoList()}</ul>
          <label class="btn btn--line act-form__add">사진 추가<input type="file" accept="image/*" multiple class="sr-only" data-ph-add></label></div>
        <label class="act-form__feat"><input type="checkbox" name="featured"${old?.featured ? ' checked' : ''}> 대표 활동 (치과소개 OUR COMMUNITY에 순서대로 앞 3개)</label>
        <p class="form__msg" role="status" data-act-msg></p>
        <div class="adm-inq__bar"><button class="btn btn--point" type="submit">${old ? '수정' : '등록'}</button><button class="btn btn--line" type="button" data-dialog-close>취소</button></div>
      </form>`;
    window.UI.dialog({
      title: old ? '치과 활동 수정' : '치과 활동 등록', body, wide: true,
      onOpen: ({ panel, close }) => {
        const form = panel.querySelector('form');
        const list = panel.querySelector('[data-phs]');
        const msg = panel.querySelector('[data-act-msg]');
        panel.querySelector('[data-ph-add]').addEventListener('change', (e) => {
          photos = photos.concat([...e.target.files].map((f) => URL.createObjectURL(f)));
          e.target.value = '';
          list.innerHTML = photoList();
          if (photos.length) { msg.textContent = ''; msg.className = 'form__msg'; }
        });
        list.addEventListener('click', (e) => { const b = e.target.closest('[data-ph-del]'); if (b) { photos.splice(Number(b.dataset.phDel), 1); list.innerHTML = photoList(); } });
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const title = form.elements.title.value.trim();
          if (!title) { msg.textContent = '활동명을 입력해 주세요.'; msg.className = 'form__msg is-error'; form.elements.title.focus(); return; }
          if (!photos.length) { msg.textContent = '사진을 1장 이상 넣어 주세요.'; msg.className = 'form__msg is-error'; return; }
          const data = { title, date: form.elements.date.value, summary: form.elements.summary.value.trim(), points: form.elements.points.value.split('\n').map((t) => t.trim()).filter(Boolean), images: photos, featured: form.elements.featured.checked };
          if (old) Object.assign(old, data);
          else rows.push({ id: `new-${Date.now()}`, ...data, order: rows.length + 1 });
          renumber();
          close(true);
          drawList();
        });
        form.elements.title.focus({ preventScroll: true });
      },
    });
  }
  tbody.addEventListener('click', async (e) => {
    if (current !== 'activities') return;
    const mv = e.target.closest('[data-act-move]');
    const ed = e.target.closest('[data-act-edit]');
    const del = e.target.closest('[data-act-del]');
    if (mv) {
      const i = rows.findIndex((r) => r.id === mv.dataset.actId);
      const j = i + Number(mv.dataset.actMove);
      if (i < 0 || j < 0 || j >= rows.length) return;
      [rows[i], rows[j]] = [rows[j], rows[i]];
      renumber();
      drawList();
      tbody.querySelector(`[data-act-id="${CSS.escape(rows[j].id)}"][data-act-move="${mv.dataset.actMove}"]:not(:disabled)`)?.focus();
    } else if (ed) openActivityForm(ed.dataset.actEdit);
    else if (del) {
      const r = rows.find((x) => x.id === del.dataset.actDel);
      if (!r || !(await window.UI.confirm(`'${r.title}' 활동을 삭제할까요?`, { title: '활동 삭제', okLabel: '삭제', danger: true }))) return;
      rows.splice(rows.indexOf(r), 1);
      renumber();
      drawList();
    }
  });
  tbody.addEventListener('change', (e) => {
    const box = e.target.closest('[data-act-featured]');
    const r = box && rows.find((x) => x.id === box.dataset.actFeatured);
    if (r) { r.featured = box.checked; drawList(); }
  });

  select(current);
});
