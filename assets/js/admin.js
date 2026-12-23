/* ==========================================================================
   관리자 화면 (admin/index.html, 2026-12-07 1단계 개편)
   - 들어올 때 API.checkSession() → 실패하면 login.html 로 (⚠️ 시안: 화면 흐름만, 보안 아님 — docs/API-SPEC.md '관리자 인증')
   - 왼쪽 메뉴: 대시보드 · 상담문의 · 팝업 관리 · 공지사항 · 치과소식 · 치료사례 · 치과활동 · FAQ · 회원 관리 · 관리자 계정(최고관리자만)
   - 주소 #메뉴 = 목록, #메뉴/new = 새로 등록, #메뉴/edit/글id = 수정 (뒤로 가기 동작)
   - 목록·폼·삭제·게시·순서는 모두 admin-board.js 공통 틀. 여기에는 메뉴별 '항목 정의(fields)'와 목록 칸(cols)만
   - 데이터는 api.js 함수만 부른다 (상담 = adminListInquiries 등 / 나머지 = adminList·adminSave… / 로그인 = login·logout·checkSession)
   ========================================================================== */
(async function () {
  await new Promise((r) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', r, { once: true }) : r()));
  const API = window.API;
  const { esc } = window.UI;
  const B = window.AdminBoard;

  /* ---------- 로그인 확인 ---------- */
  const session = await API.checkSession();
  if (!session.ok) {
  /* demo:start */
    const back = `index.html${location.search.replace(/([?&])mock=admin(&|$)/, '$1').replace(/[?&]$/, '')}${location.hash}`;
    location.replace(`login.html?return=${encodeURIComponent(back)}`);
  /* demo:else
    location.replace('login.html');
  demo:end */
    return;
  }
  document.body.classList.remove('is-checking');
  document.querySelector('[data-admin-user]').textContent = `${session.data.user.name || '관리자'}`;
  /* demo:start */
  if (session.data.user.demo) document.querySelector('[data-admin-user]').textContent += ' (시안)';
  /* demo:end */
  document.querySelector('[data-logout]').addEventListener('click', async () => {
    await API.logout();
    location.replace('login.html');
  });

  /* ---------- 공통 값 ---------- */
  /* demo:start */
  const BRANCH_OPTS = [['both', '창원·마산 공통'], ['changwon', '창원점'], ['masan', '마산점']];
  const today = () => B.ymd(new Date().toISOString());
  const addDays = (n) => B.ymd(new Date(Date.now() + n * 86400000).toISOString());
  const CASE_GROUPS = (() => {
    const all = Object.entries(API.CASE_CATEGORIES);
    return [
      { label: '치아교정', options: all.filter(([k]) => k.startsWith('ortho-')) },
      { label: '심미치료', options: all.filter(([k]) => k.startsWith('aes-')) },
    ];
  })();
  const isOrtho = (d) => String(d.category || '').startsWith('ortho-');
  const POPUP_STATE = { live: ['게시 중', 'on'], scheduled: ['예약', 'wait'], ended: ['기간 끝', 'off'], hidden: ['꺼짐', 'off'] };
  const DEVICE = { all: 'PC·모바일', pc: 'PC만', mobile: '모바일만' };
  /* demo:end */
  const INQ_STATUS = { received: '접수', answered: '답변완료' };
  /* demo:start */
  const MEMBER_TONE = { 정상: 'wait', 정지: 'warn', 탈퇴: 'off' };
  // 가입 경로 (아이디 / 카카오 / 네이버 — Google 은 2026-12-11 제거함) — 소셜 가입 회원은 비밀번호가 없어 상세의 '비밀번호 초기화'를 숨긴다
  const joinPathTag = (r) => { const p = r.joinPath || 'id'; return p === 'id' ? '<span class="adm-muted">아이디</span>' : `<span class="adm-path adm-path--${p}">${esc(API.JOIN_PATHS[p] || p)}</span>`; };
  const ME = session.data.user.id; // 지금 로그인한 관리자 아이디
  const IS_SUPER = session.data.user.accountRole === '최고관리자';
  /* demo:end */
  const tag = (text, tone) => `<span class="adm-tag adm-tag--${tone}">${esc(text)}</span>`;
  const rowLink = (key, r, text) => `<a class="adm-link" href="#${key}/edit/${encodeURIComponent(r.id)}">${esc(text) || '<span class="adm-muted">(제목 없음)</span>'}</a>`;

  /* ---------- 상담문의 — 기존 상담 함수(api.js)를 공통 틀 형식으로 ---------- */
  const inquirySource = {
    async list() {
      // 필터·검색은 화면에서 하므로 전부 받는다 — 서버는 한 번에 500개까지라 나눠서
      const items = [];
      for (let page = 1, pages = 1; page <= pages; page += 1) {
        const res = await API.adminListInquiries({ page, perPage: 500 });
        if (!res.ok) return res;
        items.push(...res.data.items);
        pages = res.data.totalPages;
      }
      return { ok: true, data: { items, ordered: false } };
    },
    get: (id) => API.adminGetInquiry(Number(id)),
    async save(data, id) {
      const old = await API.adminGetInquiry(Number(id));
      if (!old.ok) return old;
      let out = old;
      if (data.answer !== (old.data.answer || '')) { // 답변을 쓰거나 고치면 상태가 자동으로 답변완료
        out = await API.answerInquiry(old.data.id, data.answer);
        if (!out.ok) return out;
      }
      if (data.status !== old.data.status) { // 상태를 직접 바꿨을 때만
        out = await API.updateInquiryStatus(old.data.id, data.status);
        if (!out.ok) return out;
      }
      return { ok: true, data: out.data };
    },
    remove: (id) => API.deleteInquiry(Number(id)),
  };

  /* demo:start */
  /* ---------- 팝업 미리보기 ---------- */
  function popupPreview(el, d, ctx) {
    const items = ctx.images.images || [];
    const cur = Math.min(Number(el.dataset.cur || 0), Math.max(0, items.length - 1));
    el.dataset.cur = cur;
    el.innerHTML = `
      <div class="pop-pv">
        ${items.length > 1 ? `<div class="pop-pv__tabs" role="tablist">${items.map((x, i) => `<button type="button" role="tab" aria-selected="${i === cur}" data-pv="${i}">${esc(x.tab || `탭 ${i + 1}`)}</button>`).join('')}</div>` : ''}
        <div class="pop-pv__img">${items[cur]?.src ? `<img src="${esc(B.imgSrc(items[cur].src))}" alt="${esc(items[cur].alt)}">` : '<em>이미지를 넣으면 여기에 보입니다</em>'}</div>
        <div class="pop-pv__bar"><span>오늘 하루 보지 않기</span><span>닫기</span></div>
      </div>
      <dl class="pop-pv__meta">
        <div><dt>이름</dt><dd>${esc(d.name || '-')}</dd></div>
        <div><dt>기간</dt><dd>${esc(d.startAt ? B.date(d.startAt) : '-')} ~ ${esc(d.endAt ? B.date(d.endAt) : '-')}</dd></div>
        <div><dt>기기</dt><dd>${esc(DEVICE[d.device] || '-')}</dd></div>
        <div><dt>상태</dt><dd>${esc(POPUP_STATE[API.popupState(d)][0])}</dd></div>
        ${items[cur]?.link ? `<div><dt>링크</dt><dd>${esc(items[cur].link)}</dd></div>` : ''}
      </dl>
      <p class="adm-help">모양 확인용 — 실제 메인 팝업은 폭 500px(PC)·화면 폭 90%(모바일)이고, 여러 장이면 4초마다 넘어갑니다.</p>`;
    el.onclick = (e) => { const b = e.target.closest('[data-pv]'); if (b) { el.dataset.cur = b.dataset.pv; popupPreview(el, d, ctx); el.querySelector(`[data-pv="${b.dataset.pv}"]`)?.focus(); } };
  }

  /* demo:end */
  /* ======================================================================
     메뉴별 설정 — 공통 틀(admin-board.js)에 넘기는 '항목 정의'
     ====================================================================== */
  const MENUS = {
    inquiries: {
      title: '상담문의', source: inquirySource, canCreate: false, canToggle: false, editLabel: '답변',
      desc: '홈페이지 상담 폼으로만 접수됩니다. 답변은 상담 현황에서 본인(비밀번호 확인)에게만 보입니다.',
      rowName: (r) => `${r.id}번 ${r.name} 님 문의`,
      formTitle: (r) => `${r.id}번 ${r.title}`,
      filter: { options: [['', '전체'], ['received', '접수'], ['answered', '답변완료']], match: (r, v) => r.status === v },
      branchFilter: true, searchPlaceholder: '이름·연락처 검색',
      search: (r, q) => r.name.includes(q) || (q.replace(/\D/g, '').length >= 2 && r.phone.replace(/\D/g, '').includes(q.replace(/\D/g, ''))),
      empty: '접수된 상담이 없습니다.',
      cols: [
        { label: '번호', type: 'center', w: 56, render: (r) => r.id },
        { label: '접수일', type: 'date', w: 140, render: (r) => B.dateTime(r.createdAt) },
        { label: '지점', type: 'center', w: 88, render: (r) => B.branch(r.branch) },
        { label: '경로', type: 'center', w: 88, render: (r) => esc(r.source) },
        { label: '진료과목', type: 'center', w: 108, render: (r) => esc(r.treatment) },
        { label: '이름', type: 'text', w: 96, render: (r) => rowLink('inquiries', r, r.name) },
        { label: '연락처', type: 'center', w: 128, render: (r) => esc(r.phone) },
        { label: '내용', type: 'desc', tip: (r) => r.content, render: (r) => esc(B.short(r.content, 300)) || '<span class="adm-muted">내용 없음</span>' },
        { label: '상태', type: 'center', w: 92, render: (r) => tag(INQ_STATUS[r.status] || r.status, r.status === 'answered' ? 'on' : 'off') },
      ],
      fields: [
        { key: 'info', type: 'info', label: '', render: (r) => `
          <dl class="adm-dl">
            <div><dt>지점</dt><dd>${B.branch(r.branch)}</dd></div>
            <div><dt>진료과목</dt><dd>${esc(r.treatment)}</dd></div>
            <div><dt>이름</dt><dd>${esc(r.name)}</dd></div>
            <div><dt>연락처</dt><dd><a href="tel:${esc(String(r.phone).replace(/\D/g, ''))}">${esc(r.phone)}</a></dd></div>
            <div><dt>접수일</dt><dd>${B.dateTime(r.createdAt)}</dd></div>
            <div><dt>경로</dt><dd>${esc(r.source)}</dd></div>
          </dl>
          <p class="form__label">문의 내용</p>
          <p class="adm-text">${r.content ? esc(r.content) : '<span class="adm-muted">내용 없음 (빠른상담 — 연락처만 접수)</span>'}</p>` },
        { key: 'answer', type: 'textarea', label: '답변', rows: 7, maxlength: 2000, help: '답변을 저장하면 상태가 자동으로 답변완료가 됩니다. 상담 현황에서 본인(비밀번호 확인)에게만 보입니다.' },
        { key: 'status', type: 'radio', label: '상태', required: true, options: Object.entries(INQ_STATUS) },
      ],
    },

  /* demo:start */
    popups: {
      title: '팝업 관리', itemName: '팝업', source: B.apiSource('popups'),
      desc: '메인 화면에 뜨는 레이어 팝업입니다. 켜져 있고 게시 기간 안일 때만, 순서대로 보입니다(PC 최대 3개 나란히 · 모바일 하나씩).',
      rowName: (r) => r.name,
      empty: '등록된 팝업이 없습니다. 휴진·이벤트 안내가 있을 때 등록해 주세요.',
      countNote: (rows) => `· 지금 게시 중 <b>${rows.filter((r) => API.popupState(r) === 'live').length}</b>`,
      search: (r, q) => r.name.includes(q),
      defaults: () => ({ device: 'all', startAt: today(), endAt: addDays(14), images: [] }),
      cols: [
        { label: '썸네일', type: 'thumb', render: (r) => B.thumb(r.images?.[0]?.src, r.images?.[0]?.alt, r.images?.length > 1 ? r.images.length : 0) },
        { label: '이름', type: 'title', render: (r) => rowLink('popups', r, r.name) },
        { label: '게시 기간', type: 'center', w: 210, render: (r) => `${B.date(r.startAt)} ~ ${B.date(r.endAt)}` },
        { label: '노출 기기', type: 'center', w: 110, render: (r) => esc(DEVICE[r.device] || '') },
        { label: '상태', type: 'center', w: 100, render: (r) => { const [t, tone] = POPUP_STATE[API.popupState(r)]; return tag(t, tone); } },
      ],
      formNote: '<b>의료광고 안내</b> — 가격·할인·이벤트·치료 전후 사진·체험담 등이 들어간 팝업은 의료법상 <b>의료광고 사전심의 대상</b>일 수 있습니다. 게시 전에 심의 필요 여부를 확인하고, 심의를 받았다면 이미지 안에 심의필 번호를 넣어 주세요.',
      fields: [
        { key: 'name', type: 'text', label: '이름', required: true, maxlength: 40, help: '관리용 이름 — 방문자에게는 보이지 않습니다.', placeholder: '예: 12월 휴진 안내' },
        { key: 'visible', type: 'toggle', label: '켜기', text: '팝업 켜기 (꺼 두면 기간 안이어도 보이지 않음)' },
        { key: 'period', type: 'period', label: '게시 기간', startKey: 'startAt', endKey: 'endAt', required: true, help: '시작일 00:00부터 종료일 23:59까지' },
        { key: 'device', type: 'radio', label: '노출 기기', required: true, options: Object.entries(DEVICE) },
        { key: 'images', type: 'images', label: '이미지', required: true, min: 1, max: 5, alt: 'required', tab: true, link: true,
          help: '1~5장 · 2장 이상이면 탭으로 넘겨 봅니다(탭 이름 필수) · 권장 크기 가로 500 × 세로 600px · 대체 문구는 이미지 속 글자를 그대로 적어 주세요' },
      ],
      validate: (d) => (d.startAt && d.endAt && d.endAt < d.startAt ? [{ key: 'period', message: '게시 기간: 종료일이 시작일보다 빠릅니다' }] : []),
      preview: popupPreview,
    },

    notice: {
      title: '공지사항', source: B.apiSource('notice'),
      rowName: (r) => r.title,
      branchFilter: true, search: (r, q) => r.title.includes(q),
      empty: '등록된 공지사항이 없습니다. 휴진·진료시간 변경 등을 첫 공지로 등록해 보세요.',
      defaults: () => ({ branch: 'both', date: new Date().toISOString(), pinned: false }),
      cols: [
        { label: '고정', type: 'feat', blank: true, render: (r) => (r.pinned ? tag('고정', 'point') : '') },
        { label: '지점', type: 'center', w: 120, render: (r) => B.branch(r.branch) },
        { label: '제목', type: 'title', render: (r) => rowLink('notice', r, r.title) },
        { label: '작성일', type: 'date', render: (r) => B.date(r.date) },
      ],
      fields: [
        { key: 'title', type: 'text', label: '제목', required: true, maxlength: 80 },
        { key: 'branch', type: 'radio', label: '지점', required: true, options: BRANCH_OPTS },
        { key: 'pinned', type: 'toggle', label: '상단 고정', text: '목록 맨 위에 고정' },
        { key: 'date', type: 'date', label: '작성일', required: true, iso: true },
        { key: 'body', type: 'textarea', label: '본문', required: true, rows: 10, maxlength: 5000 },
      ],
    },

    news: {
      title: '치과소식', source: B.apiSource('news'),
      rowName: (r) => r.title,
      branchFilter: true, search: (r, q) => r.title.includes(q) || String(r.category || '').includes(q),
      empty: '등록된 치과소식이 없습니다.',
      defaults: () => ({ branch: 'both', date: new Date().toISOString(), category: '병원소식' }),
      cols: [
        { label: '대표 이미지', type: 'thumb', render: (r) => B.thumb(r.thumbnail) },
        { label: '분류', type: 'center', w: 130, render: (r) => esc(r.category || '') },
        { label: '지점', type: 'center', w: 120, render: (r) => B.branch(r.branch) },
        { label: '제목', type: 'title', render: (r) => rowLink('news', r, r.title) },
        { label: '작성일', type: 'date', render: (r) => B.date(r.date) },
      ],
      fields: [
        { key: 'title', type: 'text', label: '제목', required: true, maxlength: 100 },
        { key: 'category', type: 'select', label: '분류', required: true, options: ['진료안내', '치료정보', '임플란트·틀니', '치아교정', '병원소식'].map((c) => [c, c]) },
        { key: 'branch', type: 'radio', label: '지점', required: true, options: BRANCH_OPTS },
        { key: 'date', type: 'date', label: '작성일', required: true, iso: true },
        { key: 'thumbnail', type: 'images', label: '대표 이미지', single: true, help: '목록 카드에 보이는 사진 · 가로형 권장' },
        { key: 'summary', type: 'textarea', label: '요약', rows: 2, maxlength: 160, help: '목록 카드에 보이는 두세 줄 — 비우면 본문 앞부분' },
        { key: 'body', type: 'textarea', label: '본문', required: true, rows: 14, help: '기존 사이트에서 옮긴 글은 HTML 그대로 보입니다. 글 편집기는 서버 연결 때 붙입니다.' },
      ],
    },

    cases: {
      title: '치료사례', source: B.apiSource('cases'),
      desc: '환자 게시 동의가 확인된 사례만 홈페이지에 나옵니다. 환자 이름(성씨 포함)은 어디에도 쓰지 마세요.',
      rowName: (r) => r.title,
      branchFilter: true, search: (r, q) => r.title.includes(q) || String(r.categoryLabel || '').includes(q),
      empty: '등록된 치료사례가 없습니다. 환자 게시 동의를 받은 사례만 등록해 주세요.',
      countNote: (rows) => `· 동의 미확인 <b>${rows.filter((r) => !r.consentChecked).length}</b>`,
      defaults: () => ({ consentChecked: false, extraction: '' }),
      cols: [
        { label: '게시 동의', type: 'center', w: 120, render: (r) => tag(r.consentChecked ? '동의 확인' : '동의 미확인', r.consentChecked ? 'on' : 'off') },
        { label: '분류', type: 'center', w: 180, render: (r) => esc([r.categoryName, r.categoryLabel].filter(Boolean).join(' · ')) },
        { label: '지점', type: 'center', w: 110, render: (r) => B.branch(r.branch) },
        { label: '제목', type: 'title', render: (r) => rowLink('cases', r, r.title) },
        { label: '사진', type: 'center', w: 140, render: (r) => (r.beforeImage && r.afterImage ? '전·후 등록' : tag('사진 등록 필요', 'need')) },
        { label: '등록일', type: 'date', render: (r) => B.date(r.date) },
      ],
      fields: [
        { key: 'title', type: 'text', label: '제목', required: true, maxlength: 60, placeholder: '예: 덧니교정 — 비발치', help: '환자 이름·나이 등 알아볼 수 있는 정보는 쓰지 마세요.' },
        { key: 'category', type: 'select', label: '분류', required: true, placeholder: '분류 선택', groups: CASE_GROUPS },
        { key: 'branch', type: 'radio', label: '지점', options: [['changwon', '창원점'], ['masan', '마산점']] },
        { key: 'period', type: 'text', label: '치료 기간', required: true, maxlength: 20, placeholder: '예: 1년 8개월' },
        { key: 'extraction', type: 'radio', label: '발치 여부', options: [['비발치', '비발치'], ['발치', '발치']], showIf: isOrtho },
        { key: 'beforeImage', type: 'images', label: '치료 전 사진', single: true, required: true },
        { key: 'afterImage', type: 'images', label: '치료 후 사진', single: true, required: true, help: '전·후 사진은 홈페이지에서 로그인 회원에게만 보입니다. 실제 환자 사진은 서버 연결 후 비공개 저장소에 올립니다.' },
        { key: 'body', type: 'textarea', label: '치료 설명', rows: 5, maxlength: 1000 },
        { key: 'consentChecked', type: 'toggle', label: '게시 동의 확인', text: '환자의 게시 동의서를 확인했습니다', confirmOn: '환자의 게시 동의서를 확인하셨나요?', help: '체크하지 않으면 저장은 되지만 홈페이지에 나오지 않습니다.' },
      ],
    },

    activities: {
      title: '치과활동', source: B.apiSource('activities'),
      desc: '치과소개 OUR COMMUNITY에는 대표 활동이 순서대로 앞 3개 보입니다.',
      rowName: (r) => r.title,
      search: (r, q) => r.title.includes(q),
      empty: '등록된 활동이 없습니다. 첫 활동을 등록해 보세요.',
      countNote: (rows) => `· 대표 <b>${rows.filter((r) => r.featured).length}</b>`,
      defaults: () => ({ images: [], featured: false }),
      cols: [
        { label: '사진', type: 'thumb', render: (r) => B.thumb(r.images?.[0], '', (r.images || []).length) },
        { label: '활동명', type: 'title', render: (r) => rowLink('activities', r, r.title) },
        { label: '날짜', type: 'date', render: (r) => B.date(r.date) },
        { label: '설명', type: 'desc', tip: (r) => r.summary, render: (r) => esc(B.short(r.summary, 300)) },
        { label: '대표', type: 'feat', blank: true, render: (r) => (r.featured ? tag('대표', 'point') : '') },
      ],
      fields: [
        { key: 'title', type: 'text', label: '활동명', required: true, maxlength: 60 },
        { key: 'date', type: 'date', label: '날짜' },
        { key: 'summary', type: 'textarea', label: '설명', rows: 3, maxlength: 200, help: '카드와 사진 크게 보기에 보입니다.' },
        { key: 'points', type: 'lines', label: '활동 목록', help: '한 줄에 하나 — 설명 아래 목록으로 보입니다.' },
        { key: 'images', type: 'images', label: '사진', required: true, min: 1, max: 20, plain: true, help: '여러 장 가능 · 첫 장이 카드 사진 · 4:3 권장(1200×900) · 사람이 나오면 게시 동의 확인' },
        { key: 'featured', type: 'toggle', label: '대표 여부', text: '대표 활동 (치과소개에 순서대로 앞 3개)' },
      ],
    },

    faq: {
      title: 'FAQ', source: B.apiSource('faq'),
      rowName: (r) => r.question,
      search: (r, q) => r.question.includes(q) || String(r.answer || '').includes(q),
      empty: '등록된 질문이 없습니다.',
      // 진료 페이지 노출이 분류당 6개를 넘으면 안내만 (막지 않음 — 진료 페이지는 순서대로 앞 6개만, 2026-12-08)
      countNote: (rows) => {
        const over = Object.entries(API.FAQ_CATEGORIES).filter(([k]) => !['changwon', 'masan'].includes(k))
          .map(([k, name]) => [name, rows.filter((r) => r.category === k && r.treatment && r.visible !== false).length]).filter(([, n]) => n > API.FAQ_TREATMENT_MAX);
        return `· 답변 필요 <b>${rows.filter((r) => !String(r.answer || '').trim()).length}</b>${over.length ? ` · ${tag(`진료 페이지 노출 ${API.FAQ_TREATMENT_MAX}개 초과: ${over.map(([name, n]) => `${name} ${n}개`).join(', ')} — 진료 페이지에는 순서대로 앞 ${API.FAQ_TREATMENT_MAX}개만 보입니다`, 'need')}` : ''}`;
      },
      filter: { options: [['', '전체 분류'], ...Object.entries(API.FAQ_CATEGORIES)], match: (r, v) => r.category === v },
      defaults: () => ({ category: 'general', main: false, treatment: false }),
      cols: [
        { label: '분류', type: 'center', w: 130, render: (r) => esc(API.FAQ_CATEGORIES[r.category] || r.category) },
        { label: '질문', type: 'title', render: (r) => rowLink('faq', r, r.question) },
        { label: '답변', type: 'center', w: 110, render: (r) => (String(r.answer || '').trim() ? '작성됨' : tag('답변 필요', 'need')) },
        { label: '메인 노출', type: 'feat', w: 96, blank: true, render: (r) => (r.main ? tag('메인', 'point') : '') },
        { label: '진료 페이지', type: 'feat', w: 96, blank: true, render: (r) => (r.treatment && !['changwon', 'masan'].includes(r.category) ? tag('진료', 'point') : '') },
      ],
      fields: [
        { key: 'category', type: 'select', label: '분류', required: true, options: Object.entries(API.FAQ_CATEGORIES) }, // 키 → 화면 이름 (api.js FAQ_CATEGORIES, 2026-12-07)
        { key: 'question', type: 'text', label: '질문', required: true, maxlength: 120 },
        { key: 'answer', type: 'textarea', label: '답변', required: true, rows: 6, maxlength: 2000, help: '빈 줄로 문단을 나눕니다 · 전화번호(055-000-0000)는 홈페이지에서 누르면 전화 걸리게 됩니다 · {hours} 라고 쓰면 진료시간이 자동으로 들어갑니다.' },
        { key: 'main', type: 'toggle', label: '메인 노출', text: '메인 화면 자주 묻는 질문에 표시 (순서대로 앞 4개)' },
        { key: 'treatment', type: 'toggle', label: '진료 페이지 노출', text: "진료과목 페이지 '많이 묻는 질문'에 표시 (같은 분류 페이지 · 순서대로 앞 6개)", help: '창원점·마산점 분류는 진료 페이지에 나오지 않습니다 · 6개를 넘게 켜면 목록 위에 안내가 나옵니다.' },
      ],
    },

    /* 회원 관리 — ⚠️ 시연용(브라우저 저장). 가입은 홈페이지에서만(등록 버튼 없음). 목록은 휴대폰·이메일 가림, 상세에서만 전체 */
    members: {
      title: '회원 관리', itemName: '회원', noun: '회원', source: B.apiSource('members'), canCreate: false, canToggle: false, canDelete: false, editLabel: '상세',
      desc: '홈페이지 회원가입으로만 등록됩니다. 목록에서는 휴대폰·이메일 일부를 가립니다(상세에서 확인).',
      rowName: (r) => `${r.name}(${r.loginId})`,
      formTitle: (r) => `회원 상세 — ${r.name} (${r.loginId})`,
      filter: { options: [['', '전체'], ...API.MEMBER_STATUS.map((v) => [v, v])], match: (r, v) => r.status === v },
      extraFilter: { label: '가입 경로 필터', options: [['', '가입 경로'], ...Object.entries(API.JOIN_PATHS)], match: (r, v) => (r.joinPath || 'id') === v },
      searchPlaceholder: '아이디·이름 검색',
      search: (r, q) => String(r.loginId).toLowerCase().includes(q.toLowerCase()) || String(r.name).includes(q),
      empty: '가입한 회원이 없습니다. 홈페이지 회원가입으로 가입하면 여기에 바로 보입니다.',
      formNote: '<b>회원 개인정보는 관리 목적 외 사용·외부 반출 금지</b> — 이 화면의 정보를 복사·캡처해 다른 곳에 옮기지 마세요.',
      cols: [
        { label: '아이디', type: 'text', w: 130, render: (r) => rowLink('members', r, r.loginId) },
        { label: '이름', type: 'text', w: 96, render: (r) => esc(r.name) },
        { label: '가입 경로', type: 'center', w: 100, render: (r) => joinPathTag(r) },
        { label: '휴대폰', type: 'center', w: 140, render: (r) => (r.phone ? esc(API.maskPhone(r.phone)) : '') },
        { label: '이메일', type: 'title', render: (r) => esc(API.maskEmail(r.email)) },
        { label: '가입일', type: 'date', render: (r) => B.date(r.joinedAt) },
        { label: '최근 로그인', type: 'date', w: 140, render: (r) => (r.lastLoginAt ? B.dateTime(r.lastLoginAt) : '') },
        { label: '상태', type: 'center', w: 88, render: (r) => tag(r.status, MEMBER_TONE[r.status] || 'off') },
      ],
      fields: [
        { key: 'info', type: 'info', label: '', render: (r) => `
          <dl class="adm-dl">
            <div><dt>아이디</dt><dd>${esc(r.loginId)}</dd></div>
            <div><dt>이름</dt><dd>${esc(r.name)}</dd></div>
            <div><dt>가입 경로</dt><dd>${joinPathTag(r)}${r.joinPath && r.joinPath !== 'id' ? ' <span class="adm-muted">소셜 계정 연결 — 비밀번호 없음</span>' : ''}</dd></div>
            <div><dt>휴대폰</dt><dd>${r.phone ? `<a href="tel:${esc(String(r.phone).replace(/\D/g, ''))}">${esc(r.phone)}</a>` : '<span class="adm-muted">없음</span>'}</dd></div>
            <div><dt>이메일</dt><dd>${esc(r.email || '')}</dd></div>
            <div><dt>가입일</dt><dd>${B.dateTime(r.joinedAt)}</dd></div>
            <div><dt>최근 로그인</dt><dd>${r.lastLoginAt ? B.dateTime(r.lastLoginAt) : '<span class="adm-muted">없음</span>'}</dd></div>
            ${[['termsAt', '이용약관'], ['privacyAt', '개인정보 수집·이용'], ['shareAt', '두 지점 공동 이용'], ['ageAt', '만 14세 이상']].map(([k, label]) => `<div><dt>${label}</dt><dd>${r.agreements?.[k] ? `동의 <span class="adm-muted">${B.dateTime(r.agreements[k])}</span>` : '<span class="adm-muted">기록 없음</span>'}</dd></div>`).join('')}
            <div><dt>상태</dt><dd>${tag(r.status, MEMBER_TONE[r.status] || 'off')}${r.status === '탈퇴' && r.withdrawnAt ? ` <span class="adm-muted">${B.dateTime(r.withdrawnAt)} 탈퇴</span>` : ''}</dd></div>
          </dl>` },
        { key: 'status', type: 'radio', label: '이용 상태', required: true, options: [['정상', '정상'], ['정지', '정지 (홈페이지 로그인 안 됨)']], showIf: (d) => !d.withdrawnAt, help: '정지하면 그 회원은 홈페이지에 로그인할 수 없습니다. 다시 \'정상\'으로 바꾸면 해제됩니다.' },
      ],
      formActions: [
        { label: '비밀번호 초기화', show: (r) => !r.joinPath || r.joinPath === 'id', run: () => window.UI.alert('시안 — 비밀번호 초기화는 서버 연결 후 동작합니다. (회원에게 임시 비밀번호 또는 재설정 메일을 보내는 방식)', { title: '비밀번호 초기화' }) },
        { label: '탈퇴 처리', danger: true, show: (r) => r.status !== '탈퇴', run: async (r, h) => {
          const yes = await window.UI.confirm(`${r.name}(${r.loginId}) 회원을 탈퇴 처리할까요? 탈퇴하면 홈페이지에 로그인할 수 없고, 되돌릴 수 없습니다.`, { title: '탈퇴 처리', okLabel: '탈퇴 처리', danger: true });
          if (!yes) return;
          const res = await h.source.save({ status: '탈퇴' }, r.id);
          if (!res.ok) { window.UI.alert(res.error.message); return; }
          h.toast('탈퇴 처리했습니다.');
          h.go(h.list);
        } },
      ],
    },

    /* 관리자 계정 — 최고관리자에게만 메뉴가 보임. ⚠️ 시안: 로그인은 지금처럼 ?mock=admin 통과(이 화면이 보안을 만들지 않음) */
    accounts: {
      title: '관리자 계정', itemName: '관리자 계정', source: B.apiSource('accounts'), canToggle: false,
      desc: '관리자 화면에 들어올 수 있는 계정입니다. 지금 로그인한 자기 계정은 삭제·사용 중지할 수 없습니다.',
      rowName: (r) => `${r.name}(${r.loginId})`,
      formTitle: (r) => `관리자 계정 수정 — ${r.loginId}`,
      filter: { options: [['', '전체'], ['on', '사용'], ['off', '중지']], match: (r, v) => (v === 'on' ? r.active !== false : r.active === false) },
      searchPlaceholder: '아이디·이름 검색',
      search: (r, q) => String(r.loginId).includes(q.toLowerCase()) || String(r.name).includes(q),
      canDeleteRow: (r) => r.loginId !== ME, noDeleteLabel: '본인', noun: '계정',
      defaults: () => ({ role: '일반', active: true }),
      formNote: '시안 — 계정을 추가·수정해도 로그인 보안이 생기지는 않습니다(로그인은 지금처럼 <code>?mock=admin</code> 통과). 비밀번호는 서버 연결 후 계정 추가 때 설정합니다.',
      cols: [
        { label: '아이디', type: 'text', w: 160, render: (r) => `${rowLink('accounts', r, r.loginId)}${r.loginId === ME ? ' <span class="adm-muted">(나)</span>' : ''}` },
        { label: '이름', type: 'title', render: (r) => esc(r.name) },
        { label: '권한', type: 'center', w: 120, render: (r) => tag(r.role, r.role === '최고관리자' ? 'point' : 'off') },
        { label: '만든 날', type: 'date', render: (r) => B.date(r.createdAt) },
        { label: '최근 로그인', type: 'date', w: 140, render: (r) => (r.lastLoginAt ? B.dateTime(r.lastLoginAt) : '') },
        { label: '사용', type: 'center', w: 88, render: (r) => (r.active !== false ? tag('사용', 'on') : tag('중지', 'off')) },
      ],
      fields: [
        { key: 'loginId', type: 'text', label: '아이디', required: true, maxlength: 20, placeholder: '영문 소문자·숫자 4~20자', showIf: (d) => !d.id, help: '만든 뒤에는 바꿀 수 없습니다.' },
        { key: 'loginIdView', type: 'info', label: '아이디', showIf: (d) => !!d.id, render: (r) => `${esc(r.loginId)}${r.loginId === ME ? ' <span class="adm-muted">(지금 로그인한 계정)</span>' : ''}` },
        { key: 'name', type: 'text', label: '이름', required: true, maxlength: 20 },
        { key: 'role', type: 'radio', label: '권한', required: true, options: API.ACCOUNT_ROLES.map((v) => [v, v === '최고관리자' ? '최고관리자 (관리자 계정 메뉴 포함 전체)' : '일반 (관리자 계정 메뉴 제외)']) },
        { key: 'active', type: 'toggle', label: '사용 여부', text: '이 계정 사용 (끄면 관리자 화면에 로그인할 수 없음)' },
      ],
      validate: (d) => {
        const errs = [];
        if (!d.id && d.loginId && !/^[a-z0-9_]{4,20}$/.test(d.loginId)) errs.push({ key: 'loginId', message: '아이디는 영문 소문자·숫자·밑줄 4~20자로 입력해 주세요' });
        if (d.loginId === ME && d.id) {
          if (d.active === false) errs.push({ key: 'active', message: '지금 로그인한 자기 계정은 사용 중지할 수 없습니다' });
          if (d.role !== '최고관리자') errs.push({ key: 'role', message: '지금 로그인한 자기 계정의 최고관리자 권한은 뺄 수 없습니다' });
        }
        return errs;
      },
      formActions: [
        { label: '비밀번호 변경', run: async (r) => {
          const v = await window.UI.dialog({
            title: `비밀번호 변경 — ${r.loginId}`,
            body: `<p class="site-dialog__text">시안 — 입력 화면만 있습니다. 서버 연결 후 실제로 바뀝니다.</p>
              <div class="form__row"><label class="form__label" for="pw-new">새 비밀번호</label><input class="form__input" id="pw-new" type="password" autocomplete="new-password" minlength="8"></div>
              <div class="form__row"><label class="form__label" for="pw-new2">새 비밀번호 확인</label><input class="form__input" id="pw-new2" type="password" autocomplete="new-password"></div>`,
            actions: [{ label: '취소', value: false }, { label: '변경', value: true, variant: 'point' }],
          });
          if (v === true) window.UI.alert('시안 — 비밀번호 변경은 서버 연결 후 동작합니다. 입력한 비밀번호는 저장하지 않았습니다.', { title: '비밀번호 변경' });
        } },
      ],
    },
  /* demo:end */
  };
  /* demo:start */
  // 최고관리자만 '관리자 계정' 메뉴 (시안: 로그인한 계정을 최고관리자로 간주 — API.checkSession). TODO(서버): 서버가 준 권한으로
  if (!IS_SUPER) delete MENUS.accounts;
  document.querySelector('[data-menu="accounts"]')?.closest('li')?.toggleAttribute('hidden', !IS_SUPER);
  /* demo:end */
  Object.entries(MENUS).forEach(([key, m]) => { m.key = key; });

  /* demo:start */
  /* ======================================================================
     대시보드
     ====================================================================== */
  async function dashboard(el) {
    el.innerHTML = '<header class="adm-head"><div><h1 class="adm-title">대시보드</h1></div></header><p class="empty">불러오는 중…</p>';
    const [inq, pop, cases, notice, news, acts, mem] = await Promise.all([
      API.adminListInquiries({ perPage: 1 }), API.adminList('popups'), API.adminList('cases'),
      API.adminList('notice'), API.adminList('news'), API.adminList('activities'), API.adminList('members'),
    ]);
    const items = (r) => (r.ok ? r.data.items : []);
    const newInq = inq.ok ? inq.data.counts.received : '-';
    const livePop = items(pop).filter((r) => API.popupState(r) === 'live').length;
    const noConsent = items(cases).filter((r) => !r.consentChecked).length;
    const weekAgo = Date.now() - 7 * 86400000;
    const newMembers = items(mem).filter((r) => new Date(r.joinedAt).getTime() >= weekAgo).length;
    const when = (r) => r.createdAt || r.date || '';
    const recent = [
      ...items(notice).map((r) => ({ key: 'notice', r, title: r.title })),
      ...items(news).map((r) => ({ key: 'news', r, title: r.title })),
      ...items(cases).map((r) => ({ key: 'cases', r, title: r.title })),
      ...items(acts).filter((r) => when(r)).map((r) => ({ key: 'activities', r, title: r.title })),
      ...items(pop).map((r) => ({ key: 'popups', r, title: r.name })),
    ].filter((x) => when(x.r)).sort((a, b) => new Date(when(b.r)) - new Date(when(a.r))).slice(0, 5);
    const card = (n, label, href, go, tone) => `<a class="adm-card${tone ? ` adm-card--${tone}` : ''}" href="${href}"><span class="adm-card__label">${label}</span><b class="adm-card__num">${n}</b><span class="adm-card__go">${go} →</span></a>`;
    el.innerHTML = `
      <header class="adm-head"><div><h1 class="adm-title">대시보드</h1><p class="adm-desc">${esc(B.date(new Date().toISOString()))} 기준</p></div></header>
      <div class="adm-cards">
        ${card(newInq, '새 상담문의 (접수)', '#inquiries?f=received', '답변하러 가기', newInq > 0 ? 'alert' : '')}
        ${card(livePop, '게시 중인 팝업', '#popups', '팝업 관리')}
        ${card(noConsent, '동의 미확인 치료사례', '#cases', '치료사례', noConsent > 0 ? 'alert' : '')}
        ${card(newMembers, '새 가입 회원 (7일)', '#members', '회원 관리')}
      </div>
      <section class="adm-sec">
        <h2 class="adm-sec__title">최근 등록 글</h2>
        <div class="adm-table-wrap"><table class="adm-table">
          <thead><tr><th scope="col" class="is-center" style="width:140px">메뉴</th><th scope="col" class="is-grow">제목</th><th scope="col" class="is-center is-date" style="width:120px">날짜</th></tr></thead>
          <tbody>${recent.length ? recent.map((x) => `<tr><td class="is-center">${esc(MENUS[x.key].title)}</td><td class="is-title is-grow"><div class="adm-cell-title">${rowLink(x.key, x.r, x.title)}</div></td><td class="is-center is-date">${B.date(when(x.r))}</td></tr>`).join('') : '<tr><td colspan="3" class="empty">최근 등록한 글이 없습니다.</td></tr>'}</tbody>
        </table></div>
      </section>
      ${demoSection()}`;
    bindDemo(el);
  }

  /* ---------- 시연 데이터 (내보내기 · 초기화) — ⚠️ 시연용. 서버 연결 때 지운다 ---------- */
  function demoSection() {
    const st = API.adminDemoStatus();
    const edited = [...st.labels, ...(st.inquiries ? ['상담문의(내보내기 제외)'] : [])];
    return `
      <section class="adm-sec adm-demo" id="dashboard-data" aria-labelledby="adm-demo-title">
        <h2 class="adm-sec__title" id="adm-demo-title">시연 데이터</h2>
        <div class="adm-demo__box">
          <p class="adm-demo__now">${edited.length
            ? `이 브라우저에서 수정한 메뉴: <b>${esc(edited.join(' · '))}</b>`
            : '이 브라우저에서 수정한 내용이 없습니다 (원본 파일 상태).'}</p>
          <ul class="adm-demo__help">
            <li>관리자에서 바꾼 내용은 <b>이 브라우저에서만</b> 홈페이지에 반영됩니다. 다른 기기·다른 사람에게는 보이지 않습니다.</li>
            <li><b>데이터 내보내기</b>: 메뉴별 현재 데이터(assets/data/*.json 형식)와 새로 고른 사진을 zip 하나로 내려받습니다. 이 파일을 전달해 저장소에 반영하면 누가 열어도 보입니다. (상담문의·회원·관리자 계정은 개인정보라 제외)</li>
            <li><b>시연 데이터 초기화</b>: 이 브라우저의 수정본·사진·상담문의·회원가입 시연 기록을 지우고 원본 파일 상태로 돌립니다.</li>
          </ul>
          <div class="adm-demo__btns">
            <button type="button" class="btn adm-btn-accent" data-demo-export>데이터 내보내기</button>
            <button type="button" class="btn btn--line" data-demo-reset>시연 데이터 초기화</button>
          </div>
        </div>
      </section>`;
  }
  function bindDemo(el) {
    el.querySelector('[data-demo-export]')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      btn.textContent = '파일 만드는 중…';
      try {
        const r = await window.AdminExport.download();
        if (r.ok) B.toast(`내보내기 파일을 내려받았습니다 (데이터·본문 ${r.count - r.photos}개 · 사진 ${r.photos}장)`);
        else window.UI.alert(r.message);
      } catch (err) {
        console.error(err);
        window.UI.alert('내보내기 파일을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.');
      } finally {
        btn.disabled = false;
        btn.textContent = '데이터 내보내기';
      }
    });
    el.querySelector('[data-demo-reset]')?.addEventListener('click', async () => {
      const yes = await window.UI.confirm('이 브라우저에서 수정한 내용(글·사진·상담문의 답변·회원가입·관리자 계정)을 모두 지우고 원본 파일 상태로 돌립니다. 지운 내용은 되돌릴 수 없습니다. 먼저 \'데이터 내보내기\'로 받아 두셨나요?', { title: '시연 데이터 초기화', okLabel: '초기화', danger: true });
      if (!yes) return;
      await API.adminResetDemo();
      B.toast('시연 데이터를 초기화했습니다. 원본 파일 상태입니다.');
      route();
    });
  }

  /* demo:end */
  /* ======================================================================
     화면 전환 (#메뉴 · #메뉴/new · #메뉴/edit/id · #메뉴?f=필터)
     ====================================================================== */
  const view = document.querySelector('[data-admin-view]');
  async function route() {
    const [path, qs] = location.hash.replace(/^#/, '').split('?');
    const [key, mode, ...rest] = path.split('/');
    const id = rest.length ? decodeURIComponent(rest.join('/')) : null;
    const menu = MENUS[key];
    /* demo:start */
    const active = menu ? key : 'dashboard';
    /* demo:else
    if (!menu) { location.replace('#inquiries'); return; }
    const active = key;
    demo:end */
    document.querySelectorAll('[data-menu]').forEach((a) => {
      const on = a.dataset.menu === active;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = `${menu ? menu.title : '대시보드'} | 관리자 | 화이트e치과`;
    view.scrollTop = 0;
    window.scrollTo(0, 0);
    try {
      /* demo:start */
      if (!menu) { await dashboard(view); if (key === 'dashboard-data') document.getElementById('dashboard-data')?.scrollIntoView({ block: 'start' }); }
      else
      /* demo:end */
      if (mode === 'new') await B.form(view, menu);
      else if (mode === 'edit' && id != null) await B.form(view, menu, id);
      else await B.list(view, menu, { filter: new URLSearchParams(qs || '').get('f') ?? undefined });
    } catch (err) {
      console.error(err);
      view.innerHTML = `<p class="empty">화면을 그리지 못했습니다. 새로고침해 주세요.</p>`;
    }
    view.focus({ preventScroll: true });
  }
  window.addEventListener('hashchange', route);
  route();
})();
