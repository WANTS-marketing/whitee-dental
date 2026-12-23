/* ==========================================================================
   데이터 접근 계층 (api.js)
   - 1차: /assets/data/*.json 더미 데이터를 읽는다.
   - 서버 연결: 이 파일 안의 함수 내용만 서버 호출로 바꾸면 화면 코드는 그대로 둘 수 있다 (특정 서비스에 묶이지 않음).
     함수 이름·입력값·반환 형태를 유지할 것 — docs/API-SPEC.md 참고
   - demo:start ~ demo:end 구간 = github.io 시안에서만 쓰는 코드. FTP 업로드본(scripts/build-ftp.js)에서는 빠지고 demo:else 내용으로 바뀐다
     업로드본의 상담문의·관리자 로그인은 assets/js/api-consult.js 가 이 파일 뒤에 붙어 서버(PHP)를 부른다
   ========================================================================== */
(function () {
  /* demo:start */
  const config = window.SITE_CONFIG || {}; // config.js (빌드 시 생성) — 없으면 빈 값
  /* demo:end */

  /** 현재 페이지 기준 사이트 루트 상대경로 (<html data-root="..">) */
  function root() {
    return document.documentElement.dataset.root || '.';
  }

  async function fetchJson(name) {
    const res = await fetch(`${root()}/assets/data/${name}.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`${name}.json 을 불러오지 못했습니다 (${res.status})`);
    return res.json();
  }

  /* demo:start */
  /* ======================================================================
     시연용 브라우저 저장소 (2026-12-07) — ⚠️ 서버 연결 때 이 덩어리와 sourceRows·내보내기·초기화를 통째로 지운다
     - 관리자 수정본(글 데이터) = localStorage 'witee-admin-{게시판}-…' (JSON) · 상담문의 = localStorage 'witee-inquiries-demo'
     - 관리자에서 고른 사진 = IndexedDB 'witee-admin' / 'photos' (키 → 사진 파일). 데이터 안에는 'idb:키' 로 적고,
       화면에 줄 때는 이 브라우저 안 임시 주소(blob:)로 바꿔 준다 (toDisplay)
     - 같은 브라우저·같은 주소(origin)에서는 홈페이지 공개 함수도 이 수정본을 먼저 읽는다(sourceRows) → 관리자에서 바꾸면 홈페이지에 바로 보임
     - 다른 기기·다른 사람에게는 보이지 않는다 → 관리자 대시보드 '데이터 내보내기' 파일을 저장소 assets/data·assets/images 에 반영해야 함
     ====================================================================== */
  /* develop 미리보기(주소에 /develop/ — 2026-12-07 하위 주소 배포)는 저장 이름 앞에 'dev:' · 사진 저장소 'witee-admin-dev'
     → 같은 주소(origin)인 main 확정본과 시연 데이터가 섞이지 않는다. keys() 는 'dev:' 를 뗀 이름을 돌려준다 */
  const NS = /\/develop\//.test(location.pathname) ? 'dev:' : '';
  const LS = {
    get(key) { try { const v = localStorage.getItem(NS + key); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(key, val) { try { localStorage.setItem(NS + key, JSON.stringify(val)); return true; } catch (e) { console.warn('[api] 저장 실패', e); return false; } },
    del(key) { try { localStorage.removeItem(NS + key); } catch (e) { /* 없음 */ } },
    keys(prefix) { try { return Object.keys(localStorage).filter((k) => k.startsWith(NS + prefix)).map((k) => k.slice(NS.length)); } catch (e) { return []; } },
  };
  const PHOTO_FULL = '사진 용량이 커서 이 브라우저에 저장하지 못했습니다.';
  const STORE_FULL = '브라우저 저장 공간이 부족해 저장하지 못했습니다.';
  const Photos = (() => {
    let dbp = null;
    const open = () => dbp || (dbp = new Promise((resolve, reject) => {
      if (!window.indexedDB) { reject(new Error('IndexedDB 를 쓸 수 없는 브라우저')); return; }
      const rq = indexedDB.open(NS ? 'witee-admin-dev' : 'witee-admin', 1);
      // 다른 탭·이전 화면이 저장소를 만드는 중이면 응답이 늦을 수 있다 → 3초 안에 안 열리면 포기(화면이 멈추지 않게, 다음에 다시 시도)
      const timer = setTimeout(() => { dbp = null; reject(new Error('IndexedDB 응답 없음')); }, 3000);
      rq.onupgradeneeded = () => rq.result.createObjectStore('photos');
      rq.onsuccess = () => { clearTimeout(timer); resolve(rq.result); };
      rq.onerror = () => { clearTimeout(timer); dbp = null; reject(rq.error); };
    }));
    const run = async (mode, fn) => {
      const db = await open();
      return new Promise((resolve, reject) => {
        const t = db.transaction('photos', mode);
        let out;
        const rq = fn(t.objectStore('photos'));
        if (rq) rq.onsuccess = () => { out = rq.result; };
        t.oncomplete = () => resolve(out);
        t.onerror = () => reject(t.error);
        t.onabort = () => reject(t.error || new Error('저장 취소'));
      });
    };
    const urlOf = new Map(); // 키 → blob: 주소
    const keyOf = new Map(); // blob: 주소 → 키 (같은 사진을 다시 저장할 때 새로 넣지 않게)
    const remember = (key, url) => { urlOf.set(key, url); keyOf.set(url, key); };
    return {
      put: (key, blob) => run('readwrite', (st) => st.put(blob, key)),
      get: (key) => run('readonly', (st) => st.get(key)),
      del: (key) => run('readwrite', (st) => st.delete(key)),
      keys: () => run('readonly', (st) => st.getAllKeys()),
      clear: () => run('readwrite', (st) => st.clear()),
      async url(key) {
        if (urlOf.has(key)) return urlOf.get(key);
        const blob = await run('readonly', (st) => st.get(key)).catch(() => null);
        if (!blob) return '';
        const url = URL.createObjectURL(blob);
        remember(key, url);
        return url;
      },
      keyOf: (url) => keyOf.get(url),
      remember,
    };
  })();
  /* 게시판별 사진 칸 — list: 배열(obj: { src } 객체 배열), one: 주소 하나 */
  const IMG_FIELDS = {
    popups: { list: 'images', obj: true },
    news: { one: ['thumbnail'] },
    cases: { one: ['beforeImage', 'afterImage'] },
    activities: { list: 'images' },
  };
  async function mapImages(board, row, fn) {
    const f = IMG_FIELDS[board];
    if (!f) return { ...row };
    const r = { ...row };
    if (f.list) r[f.list] = await Promise.all((r[f.list] || []).map(async (x) => (f.obj ? { ...x, src: await fn(x?.src) } : fn(x))));
    if (f.one) for (const k of f.one) if (r[k]) r[k] = await fn(r[k]);
    return r;
  }
  /** 화면에 줄 때: 'idb:키' → blob: 주소 */
  const toDisplay = (board, row) => mapImages(board, row, async (src) => (String(src || '').startsWith('idb:') ? Photos.url(String(src).slice(4)) : src));
  /** 저장할 때: blob: 주소(관리자에서 새로 고른 사진) → IndexedDB 에 넣고 'idb:키'. 용량 초과 등이면 오류를 던진다 */
  const toStored = (board, row) => mapImages(board, row, async (src) => {
    const str = String(src || '');
    if (!str.startsWith('blob:')) return src;
    const known = Photos.keyOf(str);
    if (known) return `idb:${known}`;
    const blob = await (await fetch(str)).blob();
    const key = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
    await Photos.put(key, blob);
    Photos.remember(key, str);
    return `idb:${key}`;
  });
  /** 어느 수정본에도 쓰이지 않는 사진 지우기 (삭제·교체 뒤) */
  async function photoGc() {
    try {
      const used = new Set();
      LS.keys('witee-admin-').forEach((k) => { (JSON.stringify(LS.get(k) || '').match(/idb:[a-z0-9]+/g) || []).forEach((m) => used.add(m.slice(4))); });
      const keys = await Photos.keys();
      await Promise.all(keys.filter((k) => !used.has(k)).map((k) => Photos.del(k)));
    } catch (e) { /* 정리 실패는 무시 */ }
  }
  /** 이 브라우저의 관리자 수정본 (없으면 null)
      FAQ: 지금 분류(FAQ_CATEGORIES)에 없는 분류로 저장된 시연 데이터는 지우고 새 50문항(faq.json)을 쓴다
        (2026-12-07 이전 한글 분류 · 2026-12-08 이전 main·treatment 분류 모두 해당)
        진료 페이지 노출 칸(treatment)이 없던 때 저장된 데이터도 같은 방식으로 새 데이터로 (2026-12-08) */
  function savedRows(board) {
    const saved = LS.get(boardKey(board));
    if (board === 'faq' && Array.isArray(saved) && (saved.some((r) => !FAQ_CATEGORIES[r.category]) || (saved.length && saved.every((r) => r.treatment === undefined)))) { LS.del(boardKey(board)); return null; }
    return saved;
  }
  /** 공개 함수용 데이터 — 이 브라우저에 관리자 수정본이 있으면 그것(사진은 blob: 주소로), 없으면 assets/data/*.json (?mock 미리보기 포함) */
  async function sourceRows(board) {
    const saved = savedRows(board);
    if (!Array.isArray(saved)) return ADMIN_BOARDS[board].load();
    return Promise.all(saved.map((r) => toDisplay(board, r)));
  }
  /* demo:else
  // 게시판 데이터 — assets/data 의 json 파일
  const sourceRows = async (board) => ((await fetchJson(board)) || []).filter((r) => !r._dummy);
  demo:end */
  const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const byDateDesc = (a, b) => new Date(b.date) - new Date(a.date);
  /* 조회수(views) — 1차 데이터에는 없어서 0 으로 채운다 (게시판 '조회순' 정렬·조회수 표시 자리, 모두 0 이면 화면에서 조회수 칸을 숨김)
     TODO(서버): 각 게시판 views 값 + 상세를 열 때 +1 (API-SPEC '조회수') */
  const withViews = (rows) => rows.map((r) => ({ ...r, views: Number(r.views) || 0 }));
  /** 목록 rows 에서 글 하나 + 앞뒤 글 (rows = 최신순) — prev = 먼저 쓴 글, next = 나중에 쓴 글 */
  const pick = (rows, id) => { const i = rows.findIndex((r) => r.id === id); return i < 0 ? null : { post: rows[i], prev: rows[i + 1] || null, next: rows[i - 1] || null }; };

  /* ---------- 게시판 ---------- */

  /* demo:start */
  /* 시안 테스트용 글 수 바꾸기 — 주소에 ?mock=N(공지사항) · ?mockNews=N(치과소식). 없으면 실제 데이터만(더미 '_dummy' 글은 뺌)
     공지: 더미 글을 N 개가 될 때까지 복제(한 바퀴 넘으면 제목에 (2)… · 날짜 30일씩 앞으로) / 소식: 실제 글 중 N 개
     ?mockBranch=changwon|masan|both: 더미 공지의 지점을 모두 그 값으로(지점 필터 결과 0개 확인용). ?mock 없이 쓰면 더미 전부
     빈 배열([])이어도 화면은 빈 상태로 처리한다 (docs/API-SPEC.md '공지사항'). TODO(서버): 서버 연결 후 지워도 됨 */
  function mockCount(key) {
    try {
      const v = new URLSearchParams(location.search).get(key);
      if (v === null) return null;
      const n = parseInt(v, 10);
      return Number.isFinite(n) && n >= 0 ? Math.min(n, 200) : null;
    } catch (e) { return null; }
  }
  function mockRows(base, n) {
    if (!base.length) return [];
    const DAY = 86400000;
    return Array.from({ length: n }, (_, i) => {
      const src = base[i % base.length];
      const round = Math.floor(i / base.length);
      return round === 0 ? { ...src } : { ...src, id: `${src.id}-m${round}`, title: `${src.title} (${round + 1})`, pinned: false, date: new Date(new Date(src.date).getTime() - round * 30 * DAY).toISOString() };
    });
  }
  function mockBranch() {
    try { const v = new URLSearchParams(location.search).get('mockBranch'); return ['changwon', 'masan', 'both'].includes(v) ? v : null; } catch (e) { return null; }
  }
  /** 상세로 넘어가는 링크에 붙일 테스트 파라미터('&mock=2' 등, 없으면 '') — 상세에서도 같은 더미 목록을 보게 */
  function previewQuery() {
    const p = new URLSearchParams();
    ['mock', 'mockNews'].forEach((k) => { const v = mockCount(k); if (v !== null) p.set(k, v); });
    if (mockBranch()) p.set('mockBranch', mockBranch());
    const s = p.toString();
    return s ? `&${s}` : '';
  }

  /* demo:end */
  /* 게시 여부(visible) — 관리자 '게시/숨김'(2026-12-07). 값이 없으면 게시. 공개 함수는 숨김 글을 빼고, 관리자 함수(adminList)는 모두 */
  const isVisible = (r) => r.visible !== false;
  const byOrder = (a, b) => (Number(a.order) || 1e9) - (Number(b.order) || 1e9);

  /* demo:start */
  /** 공지 원본 행 (숨김 포함, 정렬 전) — getNotices · 관리자 공통 */
  async function noticeRows() {
    const all = (await fetchJson('notice')) || [];
    const dummies = all.filter((r) => r._dummy);
    const br = mockBranch();
    const n = mockCount('mock') ?? (br ? dummies.length : null);
    let src = n === null ? all.filter((r) => !r._dummy) : mockRows(dummies, n); // 기본 = 실제 공지만 (지금 0개)
    if (n !== null && br) src = src.map((r) => ({ ...r, branch: br }));
    return src;
  }
  /* demo:end */
  const byPinnedDate = (a, b) => (b.pinned - a.pinned) || byDateDesc(a, b);

  /** 공지사항 — [{ id, title, branch, date, pinned }] 게시 중인 글만 */
  async function getNotices({ limit } = {}) {
    // TODO(서버): 공지 목록 — 게시 글만, 고정 먼저 + 최신순 (API-SPEC '공지사항')
    const rows = withViews((await sourceRows('notice')).filter(isVisible)).sort(byPinnedDate);
    return limit ? rows.slice(0, limit) : rows;
  }

  /** 공지사항 글 하나 — { post, prev, next } (앞뒤 = 고정 여부와 상관없이 날짜순). 없는 글이면 null
      본문: 지금은 body(없으면 summary) 문구 — TODO(서버): 게시판 본문(HTML) */
  async function getNotice(id) {
    const rows = (await getNotices()).slice().sort(byDateDesc);
    return pick(rows, id);
  }

  /** 치과소식 — [{ id, wrId, legacyUrl, title, category, date, summary, thumbnail }] 최신순
      (기존 사이트 치과스토리 게시판에서 가져온 글 — scripts/import/build-story.js 가 news.json 생성) */
  /* demo:start */
  async function newsRows() {
    const all = (await fetchJson('news')) || [];
    const n = mockCount('mockNews');
    const real = all.filter((r) => !r._dummy); // 크롤링한 실제 글은 그대로
    return n === null ? real : real.slice().sort(byDateDesc).slice(0, n);
  }
  /* demo:end */
  async function getNews({ limit } = {}) {
    // TODO(서버): 치과소식 목록 — 게시 글만 최신순 (API-SPEC '치과소식')
    const rows = withViews((await sourceRows('news')).filter(isVisible)).sort(byDateDesc);
    return limit ? rows.slice(0, limit) : rows;
  }

  /** 치과소식 글 하나 — { post, html, prev(이전에 쓴 글), next(나중에 쓴 글) }. 없는 글이면 null
      본문: assets/data/news/{id}.html (이미지 경로는 사이트 루트 기준 'assets/...' → 현재 페이지 기준으로 바꿔 돌려준다) */
  async function getNewsPost(id) {
    // TODO(서버): 글 하나 + 본문 HTML + 앞뒤 글
    const rows = await getNews();
    const i = rows.findIndex((r) => r.id === id);
    if (i < 0) return null;
    // 관리자에서 고친 글(body 있음)은 그 본문 — HTML 이 아니면 줄바꿈을 문단으로. 없으면 assets/data/news/{id}.html
    let raw = rows[i].body;
    if (raw == null) {
      const res = await fetch(`${root()}/assets/data/news/${encodeURIComponent(id)}.html`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`본문을 불러오지 못했습니다 (${res.status})`);
      raw = await res.text();
    } else if (!/<[a-z][^>]*>/i.test(raw)) {
      raw = String(raw).split(/\n{2,}/).map((p) => `<p>${escHtml(p).replace(/\n/g, '<br>')}</p>`).join('');
    }
    const html = String(raw).replace(/(src|href)="assets\//g, `$1="${root()}/assets/`);
    return { post: rows[i], html, prev: rows[i + 1] || null, next: rows[i - 1] || null };
  }

  /** 치과 활동 — assets/data/activities.json (2026-12-04) — 화면: community/activities.html(목록 + 사진 크게 보기), 치과소개 OUR COMMUNITY(대표 3개)
      [{ id, title, date(선택), summary(선택), points[](선택 — 설명 아래 활동 목록), images[](1장 이상), featured, order }] order 오름차순. featured: true = 대표만, limit = 그 개수만
      images = assets/images/ 기준 파일 이름(확장자 없이 — activities/activity-{원본번호}-{순서}, webp) 또는 전체 URL. 사진이 0장인 활동은 뺀다
      기본 = 실제 활동만(2026-12-04 병원 자료 8개 — '_dummy' 는 뺌, 0건이면 화면 빈 상태). 시안 미리보기 ?mock=N = 예시 활동 N개('활동 1'… 회색 자리표시 사진)
      TODO(서버): 활동 목록 order 순 (docs/API-SPEC.md '치과 활동') */
  /* demo:start */
  async function activityRows() {
    const all = (await fetchJson('activities')) || [];
    const n = mockCount('mock');
    const dummies = all.filter((r) => r._dummy);
    const src = n === null ? all.filter((r) => !r._dummy)
      : Array.from({ length: n }, (_, i) => dummies[i] ? { ...dummies[i] } : { id: String(i + 1), title: `활동 ${i + 1}`, date: '', summary: '', images: [`community-activity-${i + 1}-1`], featured: false, order: i + 1, _dummy: true });
    return src
      .map((r) => ({ ...r, images: (r.images || []).filter(Boolean), featured: !!r.featured }))
      .filter((r) => r.images.length)
      .sort(byOrder);
  }
  /* demo:end */
  async function getActivities({ featured, limit } = {}) {
    let rows = (await sourceRows('activities'))
      .map((r) => ({ ...r, images: (r.images || []).filter(Boolean), featured: !!r.featured }))
      .filter((r) => r.images.length && isVisible(r)) // 게시 중 + 사진 있는 활동만
      .sort(byOrder);
    if (featured) rows = rows.filter((r) => r.featured);
    return limit ? rows.slice(0, limit) : rows;
  }

  /** 치료사례 — assets/data/cases.json (지금 0건)
      기존 사이트 '시술 전후' 14건은 이관하지 않음 — 병원이 환자 게시 동의를 받은 사례만 관리자에서 새로 등록 (2026-11-10, HOSPITAL-CHECK #20)
      [{ id, no, title, categories[], category, date, branch, beforeImage, afterImage, period, extraction, consentChecked, body }] 최신순
      TODO(서버): 전후 사진은 비공개 저장소에 두고, 로그인 확인 후에만 기한 있는 주소를 beforeImage · afterImage 에 담아 줄 것 (API-SPEC '치료사례') */
  /* 2026-11-09 규칙 (docs/API-SPEC.md '치료사례')
     - 게시 동의 확인된 사례만(consentChecked: true)
     - 치료 전·후 사진 모두 로그인 회원만: 비로그인이면 beforeImage · afterImage = null (화면은 흐림 자리 + '로그인 후 확인하실 수 있습니다')
     - 환자 이름(성씨 포함) 필드는 두지 않는다
     - category = 세부 분류 키(교정 7종 · 심미치료 4종 — CASE_CATEGORIES), period = 치료 기간, extraction = '발치' | '비발치'(교정만)
     - 큰 분류(categories): 키가 ortho- 이면 '치아교정', aes- 이면 '심미치료' (CASE_GROUP)
     - 시안: ?mock=N → 예시 사례 N개(사진 없음 = 회색 자리표시) */
  const CASE_CATEGORIES = {
    'ortho-crowding': '덧니교정', 'ortho-protrusion': '돌출입교정', 'ortho-openbite': '개방교합',
    'ortho-deepbite': '과개교합', 'ortho-crossbite': '반대교합', 'ortho-partial': '부분·틈새교정', 'ortho-child': '어린이교정',
    // 심미치료 4종 (2026-11-10 — 심미치료 갤러리 '치료사례 보기')
    'aes-whitening': '치아미백', 'aes-laminate': '라미네이트', 'aes-allceramic': '올세라믹', 'aes-gum': '잇몸성형',
  };
  /** 세부 분류 키 → 큰 분류 이름 */
  const CASE_GROUP = (k) => (String(k).startsWith('aes-') ? '심미치료' : '치아교정');
  /* demo:start */
  function mockCases(n) {
    const keys = Object.keys(CASE_CATEGORIES);
    const PERIOD = ['1년 8개월', '2년 1개월', '1년 4개월', '2년 6개월', '2년 10개월', '8개월'];
    const DAY = 86400000;
    return Array.from({ length: n }, (_, i) => {
      const k = keys[i % keys.length];
      return {
        id: `mock-case-${i + 1}`, no: i + 1, title: `${CASE_CATEGORIES[k]} 사례 (예시 ${i + 1})`,
        categories: [CASE_GROUP(k)], category: k, date: new Date(Date.parse('2026-10-30T09:00:00+09:00') - i * 20 * DAY).toISOString(),
        branch: i % 2 ? 'masan' : 'changwon', beforeImage: null, afterImage: null,
        period: PERIOD[i % PERIOD.length], extraction: k.startsWith('ortho-') ? (i % 3 === 0 ? '발치' : '비발치') : '', consentChecked: true, body: '', _mock: true,
      };
    });
  }
  /* demo:end */
  async function getCases({ limit } = {}) {
    const login = isLoggedIn();
    const src = (await sourceRows('cases')).filter((r) => r.consentChecked === true && isVisible(r)); // 동의 확인 + 게시 중인 사례만 (관리자 수정본 또는 cases.json · ?mock=N)
    const rows = withViews(src).sort(byDateDesc).map((r) => ({
      ...r,
      categories: r.categories || (r.categoryName ? [r.categoryName] : []),
      categoryName: (r.categories || [r.categoryName]).filter(Boolean).join('·'),
      categoryLabel: CASE_CATEGORIES[r.category] || '',
      beforeImage: login ? r.beforeImage || null : null, // 치료 전·후 모두 로그인 회원만
      afterImage: login ? r.afterImage || null : null, // 지금 데이터에는 원본 주소가 없음 — 서버 연결 후 로그인 시에만 값
      images: (r.images || []).filter(() => login),
    }));
    return limit ? rows.slice(0, limit) : rows;
  }

  /* demo:start */
  /** 관리자 치료사례 목록 — 게시 동의 확인 전 사례까지 모두(관리자만), 사진 주소는 데이터 그대로(로그인 가림 없음). 최신순
      TODO(서버): 관리자 인증 확인 후 전체 목록 + 게시 동의 변경 API(consentChecked) — 시안은 화면 안에서만 바뀜(admin.js) */
  async function adminListCases() {
    const n = mockCount('mock');
    const src = n === null ? await fetchJson('cases') : mockCases(n);
    return withViews(src).sort(byDateDesc).map((r) => ({
      ...r,
      categories: r.categories || (r.categoryName ? [r.categoryName] : []),
      categoryName: (r.categories || [r.categoryName]).filter(Boolean).join('·'),
      categoryLabel: CASE_CATEGORIES[r.category] || '',
      consentChecked: r.consentChecked === true,
    }));
  }

  /* demo:end */
  /** 치료사례 하나 — { post, prev, next } (getCases 와 같은 규칙: 비로그인이면 afterImage = null) */
  async function getCase(id) {
    return pick(await getCases(), id);
  }

  /** FAQ 분류 — 키(데이터 category) → 화면 이름. 순서 = FAQ 페이지 탭 순서 (원고 docs/content/faq-50.md)
      2026-12-08 진료 6개(키 = 진료과목 페이지 주소 이름) + 지점 2개 — 관리자 FAQ 분류 선택·목록 필터도 이 목록을 쓴다 */
  const FAQ_CATEGORIES = { implant: '임플란트', orthodontics: '치아교정', aesthetic: '심미치료', general: '일반진료', scaling: '스케일링', 'wisdom-tooth': '사랑니 발치', changwon: '창원점', masan: '마산점' };

  /** FAQ — [{ id, category, question, answer, order, visible, main, treatment }] · category = FAQ_CATEGORIES 키 · main = 메인 FAQ 노출
      treatment = 진료과목 페이지 '많이 묻는 질문' 노출 (진료 분류만 — 지점 분류는 켜도 진료 페이지에 안 나옴) · answer 문단 = 빈 줄(줄바꿈 두 번)
      { main: true } 면 메인 노출 글만 · { treatment: true, category: 'implant' } 면 그 진료 페이지 노출 글만(순서대로 — 화면이 앞 6개).
      돌려줄 때 categoryName(화면 이름)을 붙인다 */
  const FAQ_TREATMENT_MAX = 6; // 진료 페이지에 보이는 최대 문항 수 (넘으면 관리자 목록에 안내만)
  async function getFaqs({ main, treatment, category } = {}) {
    // TODO(서버): FAQ 목록 order 순 (API-SPEC 'FAQ')
    // 답변 안의 {hours} · {hoursNote} = site-data.js 진료시간 — 관리자에서 쓸 수 있게 남겨 둠 (50문항 원고는 쓰지 않음)
    const S = window.SITE;
    const fill = (t) => (S ? String(t).replace(/\{hours\}/g, S.hoursText()).replace(/\{hoursNote\}/g, S.branches[0]?.hoursNote || '') : t);
    const rows = (await sourceRows('faq')).filter(isVisible).sort(byOrder).map((r) => ({ ...r, categoryName: FAQ_CATEGORIES[r.category] || r.category || '', question: fill(r.question), answer: fill(r.answer) }));
    return rows.filter((r) => (!main || r.main) && (!treatment || r.treatment) && (!category || r.category === category));
  }

  /** 비급여 진료비용 — { baseDate, baseDateLabel, baseDateNote, categories, items: [{ category, name, amount, from?, hidden? }], promo: { lines, note }, notes }
      items 는 병원 제공 수가표 순서 그대로. 금액·문구가 바뀌면 assets/data/fee.json 만 고친다 (README '자주 하는 수정' · API-SPEC 4-4-1) */
  async function getFees() {
    // TODO(서버): 관리자에서 수정한 비급여 항목 (API-SPEC '비급여 진료비용')
    return fetchJson('fee');
  }

  /* demo:start */
  /* ======================================================================
     상담문의 게시판 — 서버 없이 동작하는 시안 (docs/API-SPEC.md '상담문의')
     ----------------------------------------------------------------------
     지금 저장 방식: assets/data/inquiries.json 더미(비밀번호 모두 1234) + 이 브라우저에서 새로 쓴 글·답변·삭제(localStorage — 시연용)
       → 같은 브라우저에서는 탭을 닫아도 이어지고, 관리자 '시연 데이터 초기화'로 처음 더미로. 저장소를 못 쓰면 이 페이지 메모리에서만
     서버 연결: 아래 함수 8개의 '안쪽'만 서버 호출로 바꾸면 된다. 화면 코드(common.js 폼 · inquiry.js 상담 현황 · admin.js)는
       이 함수들만 부르고 저장 방식을 모른다. 입력값·반환값·오류 형식은 바꾸지 말 것

     반환 형식 (모든 함수 공통, Promise)
       성공  { ok: true,  data: ... }
       실패  { ok: false, error: { code: string, message: string, field?: string, retryAfter?: number } }
         code: 'VALIDATION'(입력값 오류, field = 칸 이름) · 'NOT_FOUND' · 'WRONG_PASSWORD' · 'LOCKED'(retryAfter 초)
               'RATE_LIMITED'(서버 전용 — 같은 연락처 10분 내 재등록 등) · 'UNAUTHORIZED'(관리자 아님) · 'NETWORK'
         message: 화면에 그대로 보여 줄 한국어 문장
     공통 값
       branch    'changwon' | 'masan'
       status    'received'(접수) | 'answered'(답변완료)
       날짜      ISO 8601 문자열 (예: '2026-11-06T14:10:00+09:00')
     ====================================================================== */
  const INQ_KEY = 'witee-inquiries-demo'; // localStorage — 시연용 (같은 브라우저에서 탭을 닫아도 유지)
  const INQ_BRANCHES = ['changwon', 'masan'];
  const INQ_STATUS = ['received', 'answered'];
  const INQ_PER_PAGE = 15;
  let inqMemory = null; // 저장소를 못 쓸 때

  const ok = (data) => ({ ok: true, data });
  const fail = (code, message, extra) => ({ ok: false, error: { code, message, ...extra } });

  /** 이름 가운데 가리기 — 홍길동 → 홍*동, 이정 → 이*, 남궁민수 → 남**수 (서버 inc/inquiries.php wd_mask_name 과 같게) */
  function maskName(name) {
    const c = [...String(name || '').trim()];
    if (c.length < 2) return '*';
    return c.length === 2 ? `${c[0]}*` : c[0] + '*'.repeat(c.length - 2) + c[c.length - 1];
  }
  /** 연락처 가리기 — 010-1234-5678 → 010-****-5678 */
  function maskPhone(phone) {
    const d = String(phone || '').replace(/\D/g, '');
    return d.length >= 10 ? `${d.slice(0, 3)}-****-${d.slice(-4)}` : '****';
  }
  /** 자동 제목 — '임플란트 상담 문의입니다' */
  const inquiryTitle = (r) => `${r.treatment || '기타'} 상담 문의입니다`;

  /** 목록·공개용 (비밀번호 없이 누구나 볼 수 있는 항목만) */
  const publicRow = (r) => ({ id: r.id, branch: r.branch, treatment: r.treatment, title: inquiryTitle(r), maskedName: maskName(r.name), status: r.status, createdAt: r.createdAt });
  /** 본인 확인 후 (비밀번호 맞음) — 연락처는 여기서도 일부만 */
  const ownerRow = (r) => ({ ...publicRow(r), maskedPhone: maskPhone(r.phone), content: r.content || '', answer: r.answer || '', answeredAt: r.answeredAt || null });
  /** 관리자용 — 전체 항목 (비밀번호 제외) */
  const adminRow = (r) => { const { password, ...rest } = r; return { ...rest, title: inquiryTitle(r) }; };

  async function inqLoad() {
    if (inqMemory) return inqMemory;
    const saved = LS.get(INQ_KEY);
    if (Array.isArray(saved)) { inqMemory = saved; return inqMemory; }
    inqMemory = (await fetchJson('inquiries')).map((r) => ({ ...r }));
    return inqMemory;
  }
  function inqSave() {
    LS.set(INQ_KEY, inqMemory); // 실패하면 이 페이지 메모리에만
  }
  const byCreatedDesc = (a, b) => new Date(b.createdAt) - new Date(a.createdAt) || b.id - a.id;
  const pageOf = (rows, page, perPage) => {
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const p = Math.min(Math.max(1, Number(page) || 1), totalPages);
    return { rows: rows.slice((p - 1) * perPage, p * perPage), total, page: p, perPage, totalPages };
  };
  const findInq = async (id) => (await inqLoad()).find((r) => r.id === Number(id)) || null;

  /** 글 내용 검사 — 화면(common.js 폼)과 같은 규칙. 서버도 같은 검사를 다시 해야 한다 (API-SPEC '서버에서 반드시 처리할 것') */
  const LINK_RE = /(https?:\/\/|www\.)/i;
  function validateInquiry(d) {
    if (!INQ_BRANCHES.includes(d.branch)) return fail('VALIDATION', '상담 지점을 선택해 주세요.', { field: 'branch' });
    if (!String(d.treatment || '').trim()) return fail('VALIDATION', '진료과목을 선택해 주세요.', { field: 'treatment' });
    if (!String(d.name || '').trim() || String(d.name).trim().length > 20) return fail('VALIDATION', '이름을 입력해 주세요.', { field: 'name' });
    if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(String(d.phone || ''))) return fail('VALIDATION', '연락처를 정확히 입력해 주세요. (예: 010-1234-5678)', { field: 'phone' });
    if (!/^\d{4}$/.test(String(d.password || ''))) return fail('VALIDATION', '비밀번호는 숫자 4자리로 입력해 주세요.', { field: 'password' });
    const content = String(d.content || '').trim();
    if (d.contentRequired && content.length < 5) return fail('VALIDATION', '문의 내용을 5자 이상 입력해 주세요.', { field: 'content' });
    if (content.length > 1000) return fail('VALIDATION', '문의 내용은 1000자 이내로 입력해 주세요.', { field: 'content' });
    if (LINK_RE.test(content)) return fail('VALIDATION', '링크(http, www)가 들어간 글은 등록할 수 없습니다. 주소를 빼고 다시 적어 주세요.', { field: 'content' });
    return null;
  }

  /**
   * 상담 현황 목록 (공개) — 누구나 호출
   * 입력  { branch?: 'changwon'|'masan' (없으면 전체), page?: number (1부터, 기본 1), perPage?: number (기본 15) }
   * 반환  ok → { items: [{ id, branch, treatment, title, maskedName, status, createdAt }], total, page, perPage, totalPages }
   *        items 는 최신순. 연락처·내용·답변·실명은 절대 포함하지 않는다
   * 오류  NETWORK
   */
  async function listInquiries({ branch, page = 1, perPage = INQ_PER_PAGE } = {}) {
    try {
      const rows = (await inqLoad()).filter((r) => !branch || r.branch === branch).sort(byCreatedDesc);
      const p = pageOf(rows, page, perPage);
      return ok({ items: p.rows.map(publicRow), total: p.total, page: p.page, perPage: p.perPage, totalPages: p.totalPages });
    } catch (e) {
      console.error(e);
      return fail('NETWORK', '상담 현황을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
    }
  }

  /**
   * 본인 문의 열람 — 비밀번호 확인 후 내용·답변
   * 입력  id: number, password: string (숫자 4자리)
   * 반환  ok → { id, branch, treatment, title, maskedName, maskedPhone, content, status, answer, answeredAt, createdAt }
   * 오류  NOT_FOUND · WRONG_PASSWORD · LOCKED(retryAfter 초 — 서버가 틀린 횟수를 셀 때) · NETWORK
   *       시안은 WRONG_PASSWORD 만 돌려주고, 5회 연속 틀림 잠금은 화면(inquiry.js)이 처리한다
   */
  async function getInquiry(id, password) {
    const r = await findInq(id);
    if (!r) return fail('NOT_FOUND', '삭제되었거나 없는 문의입니다.');
    if (String(password) !== String(r.password)) return fail('WRONG_PASSWORD', '비밀번호가 일치하지 않습니다.');
    return ok(ownerRow(r));
  }

  /**
   * 상담문의 등록 — 빠른상담 · 메인 빠른 상담문의 · 상담문의하기 폼 공통 (common.js UI.inquiryForm)
   * 입력  { branch, treatment, name, phone ('010-1234-5678'), password (숫자 4자리), content? (5~1000자, 링크 금지),
   *         source? ('상담문의'|'빠른상담'|'빠른 질문' — 어느 폼에서 왔는지), contentRequired? (내용 칸이 있는 폼이면 true) }
   * 반환  ok → { id, createdAt, notified: boolean (병원 메일 알림 보냄 여부) }
   * 오류  VALIDATION(field) · RATE_LIMITED(서버) · NETWORK
   * 메일 알림: 지금은 저장 뒤 Web3Forms 로 병원에 메일을 보낸다(실패해도 저장은 성공). 서버가 알림을 보내게 되면 notifyByEmail 호출을 지운다
   */
  async function createInquiry(data) {
    const bad = validateInquiry(data);
    if (bad) return bad;
    try {
      const rows = await inqLoad();
      const row = {
        id: rows.reduce((m, r) => Math.max(m, r.id), 0) + 1,
        branch: data.branch, treatment: String(data.treatment).trim(), name: String(data.name).trim(), phone: data.phone,
        content: String(data.content || '').trim(), password: String(data.password), // 시안: 평문. 서버는 반드시 해시로 저장
        source: data.source || '상담문의', status: 'received', answer: '', answeredAt: null, createdAt: new Date().toISOString(),
      };
      rows.push(row);
      inqSave();
      const notified = await notifyByEmail(row).catch((e) => { console.warn('[api] 메일 알림 실패', e); return false; });
      return ok({ id: row.id, createdAt: row.createdAt, notified });
    } catch (e) {
      console.error(e);
      return fail('NETWORK', '접수하지 못했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.');
    }
  }

  /**
   * 접수한 상담이 실제로 병원에 전달되는지 — 화면이 '시안 안내'를 보일지 정할 때 쓴다 (동기, boolean)
   * 지금: Web3Forms 키(WEB3FORMS_ACCESS_KEY)가 있으면 true. 없으면 false → 폼 버튼 아래 시안 안내 + 접수 완료 문구 대신 시안 안내
   * TODO(서버): 서버에 저장·알림이 연결되면 true 를 돌려줄 것 (키 여부와 상관없이)
   */
  function isDeliveryReady() {
    return !isPreview() && !!config.WEB3FORMS_ACCESS_KEY;
  }
  /** develop 미리보기 주소(/develop/)인지 — 상담 폼은 이 주소에서 병원에 보내지 않는다(메일 알림 생략, 화면은 '미리보기 화면에서는 실제로 접수되지 않습니다'). 2026-12-07 */
  function isPreview() { return !!NS; }

  /** 병원 메일 알림 (Web3Forms) — createInquiry 안에서만 쓴다. 키가 없으면(로컬·키 미설정) 보내지 않고 false */
  async function notifyByEmail(row) {
    if (isPreview()) { console.info('[api] develop 미리보기 — 메일 알림을 보내지 않았습니다.'); return false; }
    if (!config.WEB3FORMS_ACCESS_KEY) { console.warn('[api] WEB3FORMS_ACCESS_KEY 가 없어 메일 알림을 보내지 않았습니다.'); return false; }
    const branchName = { changwon: '창원점', masan: '마산점' }[row.branch] || row.branch;
    const res = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: config.WEB3FORMS_ACCESS_KEY,
        subject: `[화이트e치과 ${branchName}] ${row.source} - ${row.name}`,
        from_name: '화이트e치과 홈페이지',
        지점: branchName, 진료과목: row.treatment, 이름: row.name, 연락처: row.phone, 문의내용: row.content || '',
        botcheck: '', // Web3Forms 자체 스팸 체크 필드
      }),
    });
    const json = await res.json().catch(() => ({}));
    return !!json.success;
  }

  /* ---------- 관리자 (시안: 로그인 없이 열림 — 서버는 모든 관리자 함수에서 관리자 인증 확인, 아니면 UNAUTHORIZED) ---------- */

  /**
   * 관리자 목록 — 전체 항목
   * 입력  { branch?, status?: 'received'|'answered', q?: string (이름·연락처 일부, 연락처는 숫자만 비교), page?, perPage? (기본 15) }
   * 반환  ok → { items: [{ id, branch, treatment, title, name, phone, content, source, status, answer, answeredAt, createdAt }], total, page, perPage, totalPages, counts: { all, received, answered } }
   * 오류  UNAUTHORIZED · NETWORK
   */
  async function adminListInquiries({ branch, status, q, page = 1, perPage = INQ_PER_PAGE } = {}) {
    try {
      const word = String(q || '').trim();
      const digits = word.replace(/\D/g, '');
      const base = (await inqLoad()).filter((r) => (!branch || r.branch === branch) &&
        (!word || r.name.includes(word) || (digits.length >= 2 && r.phone.replace(/\D/g, '').includes(digits))));
      const counts = { all: base.length, received: base.filter((r) => r.status === 'received').length, answered: base.filter((r) => r.status === 'answered').length };
      const p = pageOf(base.filter((r) => !status || r.status === status).sort(byCreatedDesc), page, perPage);
      return ok({ items: p.rows.map(adminRow), total: p.total, page: p.page, perPage: p.perPage, totalPages: p.totalPages, counts });
    } catch (e) {
      console.error(e);
      return fail('NETWORK', '상담 목록을 불러오지 못했습니다.');
    }
  }

  /**
   * 관리자 상세 — 입력 id: number
   * 반환  ok → adminListInquiries 의 items 한 개와 같은 형식
   * 오류  NOT_FOUND · UNAUTHORIZED · NETWORK
   */
  async function adminGetInquiry(id) {
    const r = await findInq(id);
    return r ? ok(adminRow(r)) : fail('NOT_FOUND', '삭제되었거나 없는 문의입니다.');
  }

  /**
   * 답변 등록 (상태가 자동으로 'answered')
   * 입력  id: number, answer: string (1~2000자)
   * 반환  ok → { id, status: 'answered', answer, answeredAt }
   * 오류  VALIDATION(field 'answer') · NOT_FOUND · UNAUTHORIZED · NETWORK
   */
  async function answerInquiry(id, answer) {
    const text = String(answer || '').trim();
    if (!text) return fail('VALIDATION', '답변 내용을 입력해 주세요.', { field: 'answer' });
    if (text.length > 2000) return fail('VALIDATION', '답변은 2000자 이내로 입력해 주세요.', { field: 'answer' });
    const r = await findInq(id);
    if (!r) return fail('NOT_FOUND', '삭제되었거나 없는 문의입니다.');
    Object.assign(r, { answer: text, status: 'answered', answeredAt: new Date().toISOString() });
    inqSave();
    return ok({ id: r.id, status: r.status, answer: r.answer, answeredAt: r.answeredAt });
  }

  /**
   * 상태 변경 — 입력 id: number, status: 'received'|'answered'
   * 반환  ok → { id, status }   ('received' 로 되돌려도 답변 내용은 지우지 않는다)
   * 오류  VALIDATION(field 'status') · NOT_FOUND · UNAUTHORIZED · NETWORK
   */
  async function updateInquiryStatus(id, status) {
    if (!INQ_STATUS.includes(status)) return fail('VALIDATION', '상태 값이 올바르지 않습니다.', { field: 'status' });
    const r = await findInq(id);
    if (!r) return fail('NOT_FOUND', '삭제되었거나 없는 문의입니다.');
    r.status = status;
    inqSave();
    return ok({ id: r.id, status: r.status });
  }

  /**
   * 삭제 — 입력 id: number
   * 반환  ok → { id }
   * 오류  NOT_FOUND · UNAUTHORIZED · NETWORK
   */
  async function deleteInquiry(id) {
    const rows = await inqLoad();
    const i = rows.findIndex((r) => r.id === Number(id));
    if (i < 0) return fail('NOT_FOUND', '삭제되었거나 없는 문의입니다.');
    rows.splice(i, 1);
    inqSave();
    return ok({ id: Number(id) });
  }

  /* demo:end */
  /* ======================================================================
     팝업 (메인 레이어 팝업) — 2026-12-07 관리자 '팝업 관리' 추가
     데이터: assets/data/popups.json (지금 0건) · 시안 미리보기 ?mockPopup=N (메인 index.html · admin/index.html 공통, 예시 팝업 N개)
     [{ id, name, visible, startAt('YYYY-MM-DD'), endAt('YYYY-MM-DD'), device('all'|'pc'|'mobile'),
        images: [{ src, alt, tab, link }] (1~5장 — alt 필수, 2장 이상이면 tab 필수), order, createdAt }]
     메인 표시: assets/js/popup.js 가 getPopups({ device }) 로 받아 띄운다 (docs/API-SPEC.md '팝업')
     ====================================================================== */
  const todayStr = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  /** 팝업 상태 — 'hidden'(꺼짐) · 'scheduled'(기간 전) · 'live'(게시 중) · 'ended'(기간 끝) */
  function popupState(r, today = todayStr()) {
    if (!isVisible(r)) return 'hidden';
    if (r.startAt && today < r.startAt) return 'scheduled';
    if (r.endAt && today > r.endAt) return 'ended';
    return 'live';
  }
  /* demo:start */
  /** 회색 자리표시 이미지 (500×600, 가운데 '팝업 예시 1-1') — 시안 더미 팝업용 */
  const popupPlaceholder = (label) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="600" viewBox="0 0 500 600"><rect width="500" height="600" fill="#d9dde3"/><text x="250" y="300" font-family="sans-serif" font-size="36" font-weight="700" fill="#6b7280" text-anchor="middle" dominant-baseline="middle">${label}</text></svg>`);
  /** 시안 더미 팝업 N개 — 모두 게시 중(켜짐 · 오늘 포함 기간 · PC·모바일). 이미지 수는 1·2·3장 돌아가며(2장 이상 = 탭) */
  function mockPopups(n) {
    const base = Date.parse(todayStr());
    const day = (k) => new Date(base + k * 86400000).toISOString().slice(0, 10);
    return Array.from({ length: n }, (_, i) => ({
      id: `mock-popup-${i + 1}`, name: `[예시] 팝업 ${i + 1}`, visible: true,
      startAt: day(-7), endAt: day(30), device: 'all',
      images: Array.from({ length: (i % 3) + 1 }, (_, k) => ({ src: popupPlaceholder(`팝업 예시 ${i + 1}-${k + 1}`), alt: `팝업 예시 ${i + 1}-${k + 1}`, tab: `안내 ${k + 1}`, link: '' })),
      order: i + 1, createdAt: new Date(base - i * 86400000).toISOString(), _mock: true,
    }));
  }
  /* 시안: 기본 = popups.json(지금 빈 배열 → 메인에 아무것도 안 뜸). ?mockPopup=N = 더미 N개 (메인·관리자 공통 — ?mock 은 공지 등과 겹쳐서 따로 둠) */
  async function popupRows() {
    const n = mockCount('mockPopup');
    return n === null ? ((await fetchJson('popups')) || []) : mockPopups(n);
  }
  /* demo:end */
  /** 지금 보여 줄 팝업 (공개) — 게시 중(켜짐 + 기간 안) · device('pc'|'mobile') 를 주면 그 기기용만. order 순
      TODO(서버): 같은 조건으로 서버에서 걸러서 줄 것 */
  async function getPopups({ device } = {}) {
    const today = todayStr();
    return (await sourceRows('popups')).filter((r) => popupState(r, today) === 'live' && (!device || r.device === 'all' || r.device === device)).sort(byOrder);
  }

  /* demo:start */
  /* ======================================================================
     관리자 게시판 공통 — admin-board.js(공통 게시판 틀)가 부른다 (2026-12-07)
     board: 'popups' | 'notice' | 'news' | 'cases' | 'activities' | 'faq'   (상담문의는 위 상담 함수를 그대로 쓴다)
     반환 형식은 상담문의와 같다 — 성공 { ok: true, data } / 실패 { ok: false, error: { code, message } }
     시연 저장: 처음 열 때 assets/data/*.json(또는 ?mock=N 예시)을 읽고, 등록·수정·삭제·순서·게시 변경은
       이 브라우저의 localStorage(글) · IndexedDB(사진)에 저장 → 같은 브라우저의 홈페이지 화면(getNotices 등)에도 바로 반영 (위 '시연용 브라우저 저장소')
     TODO(서버): 아래 함수 7개의 안쪽만 서버 호출로 — 모든 함수에서 관리자 인증 확인, 아니면 UNAUTHORIZED (API-SPEC '관리자 게시판')
     ====================================================================== */
  const ADMIN_BOARDS = {
    popups: { load: popupRows, sort: byOrder, ordered: true, label: '팝업' },
    notice: { load: noticeRows, sort: byPinnedDate, label: '공지사항' },
    news: { load: newsRows, sort: byDateDesc, label: '치과소식' },
    cases: { load: async () => (await adminListCases()).map(({ views, ...r }) => r), sort: byDateDesc, label: '치료사례' },
    activities: { load: activityRows, sort: byOrder, ordered: true, label: '치과 활동' },
    faq: { load: async () => (await fetchJson('faq')) || [], sort: byOrder, ordered: true, label: 'FAQ' },
    // 회원·관리자 계정 — ⚠️ 시연용(브라우저 저장). 개인정보라 '데이터 내보내기'에서 빠진다 (EXPORT_FILES 에 없음)
    members: { load: memberRows, sort: (a, b) => new Date(b.joinedAt) - new Date(a.joinedAt), label: '회원' },
    accounts: { load: accountRows, sort: (a, b) => new Date(a.createdAt) - new Date(b.createdAt), label: '관리자 계정' },
  };
  const boardMemory = {};
  // 시안 미리보기 값(?mock 등)이 다르면 다른 저장 칸 — ?mock=3 으로 보다가 ?mock=9 로 바꿔도 섞이지 않게
  const boardKey = (board) => `witee-admin-${board}-${mockCount(board === 'popups' ? 'mockPopup' : 'mock') ?? ''}-${mockCount('mockNews') ?? ''}-${mockBranch() || ''}`;
  async function boardLoad(board) {
    const def = ADMIN_BOARDS[board];
    if (!def) throw new Error(`없는 게시판: ${board}`);
    if (boardMemory[board]) return boardMemory[board];
    const saved = savedRows(board); // 이 브라우저의 관리자 수정본 (사진 'idb:키' → blob: 주소로)
    if (Array.isArray(saved)) { boardMemory[board] = await Promise.all(saved.map((r) => toDisplay(board, r))); return boardMemory[board]; }
    let rows = (await def.load()).map((r) => ({ ...r, id: String(r.id), visible: isVisible(r) }));
    if (def.ordered) rows = rows.sort(byOrder).map((r, i) => ({ ...r, order: i + 1 }));
    boardMemory[board] = rows;
    return rows;
  }
  /** 수정본 저장 — 새로 고른 사진은 IndexedDB 로, 글 데이터는 localStorage 로. 실패하면 code(PHOTO_FULL·STORAGE_FULL)가 붙은 오류를 던진다 */
  async function boardStore(board) {
    let stored;
    try { stored = await Promise.all(boardMemory[board].map((r) => toStored(board, r))); } catch (e) {
      console.warn('[api] 사진 저장 실패', e);
      throw Object.assign(new Error(PHOTO_FULL), { code: 'PHOTO_FULL' });
    }
    if (!LS.set(boardKey(board), stored)) throw Object.assign(new Error(STORE_FULL), { code: 'STORAGE_FULL' });
    await photoGc();
  }
  /** 관리자 화면에 줄 때 빼는 값 — 회원 비밀번호(해시)는 관리자에게도 주지 않는다 */
  const boardPublic = (r) => { const { pwHash, ...rest } = r; return { ...rest }; };
  /** 게시판별 저장 규칙 — 어기면 fail 결과, 괜찮으면 null. TODO(서버): 같은 규칙을 서버에서 다시 검사 */
  function boardGuard(board, rows, data, id) {
    const old = id != null && id !== '' ? rows.find((x) => x.id === String(id)) : null;
    if (board === 'members') {
      if (!old) return fail('VALIDATION', '회원은 홈페이지 회원가입으로만 등록됩니다.');
      const keys = Object.keys(data).filter((k) => data[k] !== undefined);
      if (keys.some((k) => !['status', 'withdrawnAt'].includes(k))) return fail('VALIDATION', '관리자는 회원 상태만 바꿀 수 있습니다.');
      if ('status' in data && !MEMBER_STATUS.includes(data.status)) return fail('VALIDATION', '회원 상태 값이 올바르지 않습니다.', { field: 'status' });
      if (old.status === '탈퇴' && data.status && data.status !== '탈퇴') return fail('VALIDATION', '탈퇴한 회원은 되돌릴 수 없습니다.');
    }
    if (board === 'accounts') {
      const loginId = String(data.loginId ?? old?.loginId ?? '').trim();
      if (!old && !/^[a-z0-9_]{4,20}$/.test(loginId)) return fail('VALIDATION', '아이디는 영문 소문자·숫자·밑줄 4~20자로 입력해 주세요.', { field: 'loginId' });
      if (!old && rows.some((x) => x.loginId === loginId)) return fail('VALIDATION', '이미 있는 아이디입니다.', { field: 'loginId' });
      if (old && data.loginId && data.loginId !== old.loginId) return fail('VALIDATION', '아이디는 바꿀 수 없습니다.', { field: 'loginId' });
      if (data.role && !ACCOUNT_ROLES.includes(data.role)) return fail('VALIDATION', '권한 값이 올바르지 않습니다.', { field: 'role' });
      if (old && isSelfAccount(old)) {
        if (data.active === false) return fail('VALIDATION', '지금 로그인한 자기 계정은 사용 중지할 수 없습니다.', { field: 'active' });
        if (data.role && data.role !== '최고관리자') return fail('VALIDATION', '지금 로그인한 자기 계정의 최고관리자 권한은 뺄 수 없습니다.', { field: 'role' });
      }
    }
    return null;
  }
  /** 저장 — 실패하면 화면 메모리를 바꾸기 전(undo)으로 되돌리고 오류를 다시 던진다 */
  async function boardCommit(board, undo) {
    try { await boardStore(board); } catch (e) { boardMemory[board] = JSON.parse(undo); throw e; }
  }
  const boardFail = (e) => {
    if (e && e.code) return fail(e.code, e.message);
    console.error(e);
    return fail('NETWORK', '데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
  };
  /** 저장 전 데이터 다듬기 — 화면 밖에서 정해지는 값(치료사례 큰 분류 등) */
  function boardNormalize(board, r) {
    if (board === 'cases') {
      r.categories = r.category ? [CASE_GROUP(r.category)] : (r.categories || []);
      r.categoryName = r.categories.join('·');
      r.categoryLabel = CASE_CATEGORIES[r.category] || '';
      if (!String(r.category || '').startsWith('ortho-')) r.extraction = '';
      r.consentChecked = r.consentChecked === true;
    }
    if (board === 'notice' || board === 'news') r.pinned = !!r.pinned;
    if (board === 'notice' && r.body) r.summary = String(r.body).replace(/\s+/g, ' ').trim().slice(0, 100); // 카드 보기 요약 = 본문 앞부분
    if (board === 'activities') r.featured = !!r.featured;
    if (board === 'faq') { r.main = !!r.main; r.treatment = !!r.treatment; }
    if (board === 'members') { delete r.visible; if (r.status === '탈퇴' && !r.withdrawnAt) r.withdrawnAt = new Date().toISOString(); return r; }
    if (board === 'accounts') { delete r.visible; r.active = r.active !== false; r.loginId = String(r.loginId || '').trim(); return r; }
    r.visible = r.visible !== false;
    return r;
  }

  /**
   * 관리자 목록 — 숨김 포함 전체. 정렬: 순서가 있는 게시판(팝업·활동·FAQ)은 order, 공지는 고정 먼저 + 최신순, 나머지 최신순
   * 반환  ok → { items: [...], ordered: boolean }   (필터·페이지는 화면에서 — 서버가 크면 { page, perPage, visible } 입력을 추가해도 됨)
   */
  async function adminList(board) {
    try {
      const rows = (await boardLoad(board)).slice().sort(ADMIN_BOARDS[board].sort);
      return ok({ items: rows.map((r) => boardPublic(r)), ordered: !!ADMIN_BOARDS[board].ordered });
    } catch (e) { return boardFail(e); }
  }

  /** 관리자 글 하나 — 치과소식은 본문(body)이 없으면 assets/data/news/{id}.html 을 읽어 채운다. 오류 NOT_FOUND */
  async function adminGet(board, id) {
    try {
      const r = (await boardLoad(board)).find((x) => x.id === String(id));
      if (!r) return fail('NOT_FOUND', '삭제되었거나 없는 글입니다.');
      const row = boardPublic(r);
      if (board === 'news' && row.body == null) {
        const res = await fetch(`${root()}/assets/data/news/${encodeURIComponent(row.id)}.html`, { cache: 'no-cache' }).catch(() => null);
        row.body = res && res.ok ? await res.text() : '';
      }
      return ok(row);
    } catch (e) { return boardFail(e); }
  }

  /**
   * 등록·수정 — id 가 있으면 수정(받은 항목만 바꿈), 없으면 새 글(순서 있는 게시판은 맨 뒤)
   * 반환  ok → 저장된 글 전체.  오류 NOT_FOUND · VALIDATION(서버) · UNAUTHORIZED · NETWORK
   * 필수 항목 검사는 화면(admin-board.js)이 먼저 한다 — 서버도 같은 규칙으로 다시 검사할 것
   */
  async function adminSave(board, data, id) {
    try {
      const rows = await boardLoad(board);
      const guard = boardGuard(board, rows, data, id);
      if (guard) return guard;
      const undo = JSON.stringify(rows);
      const now = new Date().toISOString();
      let row;
      if (id != null && id !== '') {
        row = rows.find((x) => x.id === String(id));
        if (!row) return fail('NOT_FOUND', '삭제되었거나 없는 글입니다.');
        Object.assign(row, data, { id: row.id, updatedAt: now });
      } else {
        row = { ...data, id: `${board}-${Date.now()}`, createdAt: now };
        if (ADMIN_BOARDS[board].ordered) row.order = rows.reduce((m, r) => Math.max(m, Number(r.order) || 0), 0) + 1;
        if (['notice', 'news', 'cases'].includes(board) && !row.date) row.date = now;
        if (board === 'cases') row.no = rows.reduce((m, r) => Math.max(m, Number(r.no) || 0), 0) + 1;
        rows.push(row);
      }
      boardNormalize(board, row);
      await boardCommit(board, undo);
      return ok({ ...row });
    } catch (e) { return boardFail(e); }
  }

  /** 삭제 — 반환 ok → { id }. 순서 있는 게시판은 남은 글 순서를 1부터 다시 매긴다 */
  async function adminDelete(board, id) {
    try {
      const rows = await boardLoad(board);
      const undo = JSON.stringify(rows);
      const i = rows.findIndex((x) => x.id === String(id));
      if (i < 0) return fail('NOT_FOUND', '삭제되었거나 없는 글입니다.');
      if (board === 'members') return fail('VALIDATION', '회원은 삭제하지 않고 탈퇴 처리합니다.');
      if (board === 'accounts' && isSelfAccount(rows[i])) return fail('VALIDATION', '지금 로그인한 자기 계정은 삭제할 수 없습니다.');
      rows.splice(i, 1);
      if (ADMIN_BOARDS[board].ordered) rows.sort(byOrder).forEach((r, k) => { r.order = k + 1; });
      await boardCommit(board, undo);
      return ok({ id: String(id) });
    } catch (e) { return boardFail(e); }
  }

  /** 순서 변경 — dir: -1(위로) | 1(아래로). 순서 있는 게시판만. 반환 ok → { items } (바뀐 전체 목록) */
  async function adminMove(board, id, dir) {
    try {
      if (!ADMIN_BOARDS[board].ordered) return fail('VALIDATION', '순서를 바꿀 수 없는 게시판입니다.');
      const rows = (await boardLoad(board)).sort(byOrder);
      const undo = JSON.stringify(rows);
      const i = rows.findIndex((x) => x.id === String(id));
      const j = i + (Number(dir) < 0 ? -1 : 1);
      if (i < 0) return fail('NOT_FOUND', '삭제되었거나 없는 글입니다.');
      if (j >= 0 && j < rows.length) [rows[i], rows[j]] = [rows[j], rows[i]];
      rows.forEach((r, k) => { r.order = k + 1; });
      await boardCommit(board, undo);
      return adminList(board);
    } catch (e) { return boardFail(e); }
  }

  /** 게시 켜기/끄기 — 반환 ok → { id, visible } */
  async function adminSetVisible(board, id, visible) {
    try {
      const r = (await boardLoad(board)).find((x) => x.id === String(id));
      const undo = JSON.stringify(boardMemory[board]);
      if (!r) return fail('NOT_FOUND', '삭제되었거나 없는 글입니다.');
      r.visible = !!visible;
      await boardCommit(board, undo);
      return ok({ id: r.id, visible: r.visible });
    } catch (e) { return boardFail(e); }
  }

  /* ======================================================================
     회원 · 관리자 계정 (2026-12-07) — ⚠️ 시연용: 브라우저 저장(localStorage)일 뿐 실제 개인정보 저장이 아니다 (API-SPEC 4-12·4-13)
     - 회원 데이터 = assets/data/members.json(빈 배열) 또는 ?mock=N 더미 + 이 브라우저의 가입·상태 변경 (게시판 저장소 'members' 를 같이 씀)
       → 홈페이지에서 가입하면 같은 브라우저의 관리자 '회원 관리'에 바로 보이고, 정지·탈퇴 회원은 홈페이지 로그인이 안 된다
     - 비밀번호는 시연에서도 원문을 저장하지 않는다(SHA-256 해시) — 그래도 브라우저 저장이라 보안 기능이 아님. 서버는 bcrypt·argon2 등으로
     - 관리자 화면 표시용 가림: maskPhone · maskEmail (목록에서만 — 상세에서 해제)
     TODO(서버): signUp·signIn·signOut·isLoggedIn·getCurrentUser 와 admin* 함수 안쪽을 서버 호출로. 아래 저장 방식은 통째로 지운다
     ====================================================================== */
  const MEMBER_STATUS = ['정상', '정지', '탈퇴'];
  const ACCOUNT_ROLES = ['최고관리자', '일반'];
  const MEMBER_SESSION_KEY = 'witee-member-session'; // sessionStorage — { id } (탭마다)
  async function memberRows() {
    const n = mockCount('mock');
    return n === null ? ((await fetchJson('members').catch(() => [])) || []) : mockMembers(n);
  }
  /** 더미 회원 n명 — 이름·연락처·이메일 모두 가짜(010-0000-xxxx · example.com). 로그인은 안 됨(비밀번호 없음) */
  function mockMembers(n) {
    const names = ['김민준', '이서연', '박도윤', '최지우', '정하준', '강서윤', '조은우', '윤지민', '장예준', '임수아', '한지호', '오하은'];
    const day = 86400000;
    return Array.from({ length: n }, (_, i) => {
      const joined = new Date(Date.now() - (i * 3 + 1) * day - i * 3600000);
      return {
        id: `m${i + 1}`, loginId: `witee${String(i + 1).padStart(2, '0')}`, name: names[i % names.length],
        phone: `010-0000-${String(1001 + i * 111).slice(-4)}`, email: `member${i + 1}@example.com`,
        joinedAt: joined.toISOString(), lastLoginAt: i % 4 === 3 ? null : new Date(joined.getTime() + day).toISOString(),
        status: i % 7 === 5 ? '정지' : i % 9 === 8 ? '탈퇴' : '정상', _dummy: true,
        joinPath: ['id', 'kakao', 'id', 'naver'][i % 4],
        agreements: agreementsAt(joined.toISOString()),
      };
    });
  }
  async function accountRows() {
    const me = readAdminSession();
    const now = new Date().toISOString();
    return [{ id: 'acc-1', loginId: me?.id || 'admin', name: me?.name || '관리자', role: '최고관리자', createdAt: now, lastLoginAt: now, active: true }];
  }
  const isSelfAccount = (r) => !!r && r.loginId === readAdminSession()?.id;
  /** 관리자 로그인 때 그 계정 확인 — 없으면 최고관리자로 추가(시안), 사용 중지 계정이면 오류. 있으면 최근 로그인 갱신 */
  async function touchAccount(loginId) {
    const rows = await boardLoad('accounts');
    const undo = JSON.stringify(rows);
    const now = new Date().toISOString();
    let acc = rows.find((x) => x.loginId === loginId);
    if (acc && acc.active === false) return fail('FORBIDDEN', '사용 중지된 관리자 계정입니다. 최고관리자에게 문의해 주세요.');
    if (!acc) { acc = { id: `accounts-${Date.now()}`, loginId, name: '관리자', role: '최고관리자', createdAt: now, active: true }; rows.push(acc); }
    acc.lastLoginAt = now;
    try { await boardCommit('accounts', undo); } catch (e) { /* 기록 못 해도 로그인은 */ }
    return ok(boardPublic(acc));
  }

  /** 이메일 가림 ab***@domain (휴대폰 가림은 위 상담문의의 maskPhone 을 같이 씀) */
  const maskEmail = (e) => { const [u, dom] = String(e || '').split('@'); return dom ? `${u.slice(0, 2)}***@${dom}` : (e ? '***' : ''); };

  /** 비밀번호 해시 (시연용 — 서버는 솔트 포함 느린 해시로) */
  async function pwHashOf(loginId, pw) {
    const text = `witee:${loginId}:${pw}`;
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { // http 주소 등 crypto.subtle 이 없을 때 — 시연용 간이 해시
      let h = 5381; for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
      return `x${h.toString(16)}`;
    }
  }
  const readMemberSession = () => { try { return JSON.parse(sessionStorage.getItem(MEMBER_SESSION_KEY) || 'null'); } catch (e) { return null; } };
  /** 지금 로그인한 회원 (동기 — 저장소를 바로 읽음). 정지·탈퇴면 null */
  function currentMember() {
    const s = readMemberSession();
    if (!s) return null;
    const saved = LS.get(boardKey('members'));
    const m = Array.isArray(saved) ? saved.find((x) => x.id === s.id) : null;
    return m && m.status === '정상' ? m : null;
  }

  /* 회원가입 필수 동의 4개 (원고 docs/content/terms-privacy.md 2번 — member/join.html 동의 묶음, 2026-12-11)
     폼 칸 → 동의 일시 키: agreeTerms 이용약관 → termsAt · agreePrivacy 개인정보 수집·이용 → privacyAt
                          agreeShare 두 지점 간 회원정보 공동 이용 → shareAt · agreeAge 만 14세 이상 → ageAt */
  const JOIN_AGREEMENTS = { agreeTerms: 'termsAt', agreePrivacy: 'privacyAt', agreeShare: 'shareAt', agreeAge: 'ageAt' };
  const agreedAll = (input) => Object.keys(JOIN_AGREEMENTS).every((k) => input[k] === true);
  const agreementsAt = (at) => Object.fromEntries(Object.values(JOIN_AGREEMENTS).map((k) => [k, at]));

  /**
   * 회원가입 (홈페이지 member/join.html)
   * 입력  { loginId, name, email, password, phone, agreeTerms, agreePrivacy, agreeShare, agreeAge } — 휴대폰 필수(2026-12-11) · 동의 4개 모두 true 여야 함
   * 반환  ok → { member: { id, loginId, name } } (가입하면 바로 로그인 상태)
   * 오류  VALIDATION(field) — 아이디 형식·중복, 이메일 형식·중복, 비밀번호 8자 이상, 필수 동의
   */
  async function signUp(input = {}) {
    const loginId = String(input.loginId || '').trim().toLowerCase();
    const name = String(input.name || '').trim();
    const email = String(input.email || '').trim().toLowerCase();
    const phone = String(input.phone || '').trim();
    const pw = String(input.password || '');
    if (!/^[a-z0-9_]{4,20}$/.test(loginId)) return fail('VALIDATION', '아이디는 영문 소문자·숫자·밑줄(_) 4~20자로 입력해 주세요.', { field: 'loginId' });
    if (!name) return fail('VALIDATION', '이름을 입력해 주세요.', { field: 'name' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('VALIDATION', '이메일 주소를 확인해 주세요.', { field: 'email' });
    if (pw.length < 8) return fail('VALIDATION', '비밀번호는 8자 이상 입력해 주세요.', { field: 'password' });
    if (!phone) return fail('VALIDATION', '휴대폰 번호를 입력해 주세요.', { field: 'phone' });
    if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(phone)) return fail('VALIDATION', '휴대폰 번호를 010-0000-0000 형식으로 입력해 주세요.', { field: 'phone' });
    if (!agreedAll(input)) return fail('VALIDATION', '필수 약관에 모두 동의해 주세요.', { field: 'agree' });
    try {
      const rows = await boardLoad('members');
      if (rows.some((x) => x.loginId === loginId)) return fail('VALIDATION', '이미 사용 중인 아이디입니다.', { field: 'loginId' });
      if (rows.some((x) => x.email === email && x.status !== '탈퇴')) return fail('VALIDATION', '이미 가입된 이메일입니다. 로그인해 주세요.', { field: 'email' });
      const undo = JSON.stringify(rows);
      const now = new Date().toISOString();
      const d = phone.replace(/\D/g, '');
      const member = {
        id: `member-${Date.now()}`, loginId, name, email, phone: `${d.slice(0, 3)}-${d.slice(3, -4)}-${d.slice(-4)}`,
        joinPath: 'id', joinedAt: now, lastLoginAt: now, status: '정상', pwHash: await pwHashOf(loginId, pw),
        // 동의 항목·일시 (관리자 회원 상세에 표시). TODO(서버): 동의한 약관 버전도 함께 저장
        agreements: agreementsAt(now),
      };
      rows.push(member);
      await boardCommit('members', undo);
      try { sessionStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify({ id: member.id })); } catch (e) { /* 로그인 유지 못 함 */ }
      return ok({ member: { id: member.id, loginId, name } });
    } catch (e) { return boardFail(e); }
  }

  /**
   * 회원 로그인 (홈페이지 member/login.html) — 입력 아이디 또는 이메일 + 비밀번호
   * 반환  ok → { member: { id, loginId, name } }
   * 오류  VALIDATION · UNAUTHORIZED(틀림 — 아이디가 없는지 비밀번호가 틀렸는지 구분해 알려 주지 않음) · SUSPENDED(정지 회원)
   * TODO(서버): 로그인 실패 횟수 제한(LOCKED) — 시연에서는 하지 않음
   */
  async function signIn(idOrEmail, password) {
    const key = String(idOrEmail || '').trim().toLowerCase();
    if (!key) return fail('VALIDATION', '아이디 또는 이메일을 입력해 주세요.', { field: 'id' });
    if (!password) return fail('VALIDATION', '비밀번호를 입력해 주세요.', { field: 'password' });
    try {
      const rows = await boardLoad('members');
      const m = rows.find((x) => x.status !== '탈퇴' && (x.loginId === key || x.email === key));
      if (!m || !m.pwHash || m.pwHash !== await pwHashOf(m.loginId, password)) return fail('UNAUTHORIZED', '아이디(이메일) 또는 비밀번호가 올바르지 않습니다.');
      if (m.status === '정지') return fail('SUSPENDED', '이용이 정지된 계정입니다. 병원에 문의해 주세요.');
      const undo = JSON.stringify(rows);
      m.lastLoginAt = new Date().toISOString();
      try { await boardCommit('members', undo); } catch (e) { /* 기록 못 해도 로그인은 */ }
      try { sessionStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify({ id: m.id })); } catch (e) { /* 로그인 유지 못 함 */ }
      return ok({ member: { id: m.id, loginId: m.loginId, name: m.name } });
    } catch (e) { return boardFail(e); }
  }

  /* ======================================================================
     시연 데이터 내보내기 · 초기화 (관리자 대시보드) — ⚠️ 시연용. 서버 연결 때 지운다
     ====================================================================== */
  const EXPORT_FILES = { popups: 'popups', notice: 'notice', news: 'news', cases: 'cases', activities: 'activities', faq: 'faq' };
  const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg' };
  /** 이 브라우저에 관리자 수정본이 있는 게시판 + 상담문의 수정 여부 */
  function adminDemoStatus() {
    // 관리자 계정은 로그인할 때마다 자동 기록되므로 빼고, 회원은 '내보내기 제외'로 표시 (개인정보)
    const boards = Object.keys(ADMIN_BOARDS).filter((b) => b !== 'accounts' && Array.isArray(LS.get(boardKey(b))));
    return { boards, labels: boards.map((b) => `${ADMIN_BOARDS[b].label}${EXPORT_FILES[b] ? '' : '(내보내기 제외)'}`), inquiries: Array.isArray(LS.get(INQ_KEY)) };
  }
  /**
   * 내보내기 — assets/data/*.json 과 같은 형식의 파일 목록. 반환 ok → { files: [{ path, data(문자열|Blob) }], photos: [{ path, board, title }] }
   * - 게시판 6개 모두(수정 안 한 게시판도 지금 상태 그대로). 원본 파일의 _dummy(?mock 미리보기용) 줄은 그대로 남긴다
   * - 관리자에서 고른 사진 → assets/images/admin/{키}.{확장자} 로 이름을 붙이고 데이터에도 그 이름을 적는다
   * - 치과소식 본문(body)은 json 에서 빼고 assets/data/news/{id}.html 로
   * - 상담문의는 개인정보라 내보내지 않는다
   */
  async function adminExportData() {
    if (['mock', 'mockNews', 'mockPopup'].some((k) => mockCount(k) !== null) || mockBranch()) {
      return fail('VALIDATION', '미리보기 주소(?mock=…)에서는 내보낼 수 없습니다. 주소에서 mock 값을 빼고(?mock=admin 은 괜찮음) 다시 시도해 주세요.');
    }
    try {
      const files = [];
      const photos = [];
      const seen = new Map(); // idb 키 → 파일 경로
      for (const board of Object.keys(EXPORT_FILES)) {
        const saved = LS.get(boardKey(board));
        const rows = Array.isArray(saved) ? saved : (await boardLoad(board)).map((r) => ({ ...r }));
        const out = [];
        for (const row of rows) {
          const mapIdb = async (s) => {
            const key = s.slice(4);
            if (seen.has(key)) return seen.get(key);
            const blob = await Photos.get(key).catch(() => null);
            if (!blob) return '';
            const name = `admin/${key}.${EXT[blob.type] || 'jpg'}`;
            seen.set(key, name);
            files.push({ path: `assets/images/${name}`, data: blob });
            photos.push({ path: `assets/images/${name}`, board: ADMIN_BOARDS[board].label, title: row.title || row.question || row.name || '' });
            return name;
          };
          const r = await mapImages(board, row, async (src) => {
            const s = String(src || '');
            if (s.startsWith('blob:')) { const k = Photos.keyOf(s); return k ? mapIdb(`idb:${k}`) : src; }
            return s.startsWith('idb:') ? mapIdb(s) : src;
          });
          if (board === 'news' && r.body != null) { files.push({ path: `assets/data/news/${r.id}.html`, data: String(r.body) }); delete r.body; }
          delete r._dummy;
          out.push(r);
        }
        let original = [];
        try { original = (await fetchJson(EXPORT_FILES[board])) || []; } catch (e) { /* 원본 없음 */ }
        const all = [...out, ...original.filter((r) => r._dummy)];
        files.push({ path: `assets/data/${EXPORT_FILES[board]}.json`, data: `${JSON.stringify(all, null, 2)}\n` });
      }
      return ok({ files, photos, status: adminDemoStatus() });
    } catch (e) { return boardFail(e); }
  }
  /** 시연 데이터 초기화 — 이 브라우저의 관리자 수정본(localStorage)·사진(IndexedDB)·상담문의 시연 기록을 지우고 원본 파일 상태로. 반환 ok → { cleared } */
  async function adminResetDemo() {
    const keys = [...LS.keys('witee-admin-'), INQ_KEY];
    keys.forEach((k) => LS.del(k));
    Object.keys(boardMemory).forEach((k) => delete boardMemory[k]);
    inqMemory = null;
    try { await Photos.clear(); } catch (e) { /* 사진 저장소 없음 */ }
    return ok({ cleared: keys.length });
  }

  /* ======================================================================
     관리자 인증 — ⚠️ 시안: 화면 흐름만 있고 보안 기능이 아니다 (docs/API-SPEC.md '관리자 인증')
     지금: 주소에 ?mock=admin 이 있으면 통과(로그인 화면에서는 아무 아이디·비밀번호나), 통과하면 이 탭의 sessionStorage 에 표시
     TODO(서버): 서버 로그인 + 세션(httpOnly 쿠키 권장) + 모든 관리자 API 권한 검사. 아래 ?mock=admin 처리는 지울 것
     ====================================================================== */
  const ADMIN_SESSION_KEY = 'witee-admin-session';
  const demoAdmin = () => { try { return new URLSearchParams(location.search).get('mock') === 'admin'; } catch (e) { return false; } };
  const readAdminSession = () => { try { return JSON.parse(sessionStorage.getItem(ADMIN_SESSION_KEY) || 'null'); } catch (e) { return null; } };
  function writeAdminSession(user) { try { sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(user)); } catch (e) { /* 저장 못 함 */ } }

  /**
   * 관리자 로그인 — 입력 id: string, password: string
   * 반환  ok → { user: { id, name, role: 'admin' } }
   * 오류  VALIDATION(field 'id'|'password') · UNAUTHORIZED(아이디·비밀번호 틀림) · LOCKED(retryAfter — 서버) · NETWORK
   */
  async function login(id, password) {
    const uid = String(id || '').trim();
    if (!uid) return fail('VALIDATION', '아이디를 입력해 주세요.', { field: 'id' });
    if (!String(password || '')) return fail('VALIDATION', '비밀번호를 입력해 주세요.', { field: 'password' });
    if (!demoAdmin()) return fail('UNAUTHORIZED', '아이디 또는 비밀번호가 올바르지 않습니다.');
    const user = { id: uid, name: '관리자', role: 'admin', demo: true };
    writeAdminSession(user);
    const acc = await touchAccount(uid); // 관리자 계정 목록에 기록(없으면 추가) — 사용 중지 계정이면 막음
    if (!acc.ok) { try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch (e) { /* 없음 */ } return acc; }
    Object.assign(user, { name: acc.data.name, accountRole: acc.data.role });
    writeAdminSession(user);
    return ok({ user });
  }

  /** 관리자 로그아웃 — 반환 ok → null */
  async function logout() {
    try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch (e) { /* 없음 */ }
    return ok(null);
  }

  /** 관리자 세션 확인 — 관리자 화면을 열 때마다. 반환 ok → { user } / 오류 UNAUTHORIZED(로그인 화면으로) */
  async function checkSession() {
    if (demoAdmin() && !readAdminSession()) {
      writeAdminSession({ id: 'admin', name: '관리자', role: 'admin', demo: true });
      const acc = await touchAccount('admin');
      if (!acc.ok) { try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch (e) { /* 없음 */ } return acc; }
      writeAdminSession({ id: 'admin', name: acc.data.name, role: 'admin', accountRole: acc.data.role, demo: true });
    }
    const user = readAdminSession();
    if (!user) return fail('UNAUTHORIZED', '로그인이 필요합니다.');
    // 시안: 로그인한 계정을 최고관리자로 간주 (TODO(서버): 서버가 준 권한 그대로)
    return ok({ user: { ...user, accountRole: '최고관리자' } });
  }

  /* ---------- 회원 상태 ---------- */
  // 지금은 정적 화면만: 항상 비로그인. 서버 연결 시 카카오 로그인 등으로 교체 (API-SPEC '로그인·회원가입')
  // 주의: isLoggedIn·getCurrentUser·isAdmin 은 화면에서 동기로 부른다 → 페이지 시작 때 세션을 한 번 읽어 두고 그 값을 돌려줄 것

  /** 로그인 여부 (동기)
      지금은 항상 비로그인. 시안 확인용: 주소에 ?login=1 을 붙이면 그 탭에서는 로그인 상태로 보인다(sessionStorage witee-demo-login), ?login=0 이면 해제
      TODO(서버): 저장해 둔 로그인 세션이 있으면 true — 시안용 ?login=1 처리는 지울 것 */
  const DEMO_LOGIN_KEY = 'witee-demo-login';
  function isLoggedIn() {
    try {
      const q = new URLSearchParams(location.search).get('login');
      if (q === '1') sessionStorage.setItem(DEMO_LOGIN_KEY, '1');
      if (q === '0') sessionStorage.removeItem(DEMO_LOGIN_KEY);
      return sessionStorage.getItem(DEMO_LOGIN_KEY) === '1' || !!currentMember(); // 시연 회원 로그인(정상 회원만)
    } catch (e) {
      return new URLSearchParams(location.search).get('login') === '1';
    }
  }

  /** 현재 사용자 { id, name, role } 또는 null */
  function getCurrentUser() {
    const m = currentMember(); // 시연: 이 브라우저에서 가입·로그인한 회원
    return m ? { id: m.id, loginId: m.loginId, name: m.name, role: 'member' } : null;
  }

  /** 관리자 여부 */
  function isAdmin() {
    // TODO(서버): 현재 사용자 권한이 관리자면 true (화면 표시용 — 실제 권한 확인은 서버에서)
    return false;
  }

  /* ======================================================================
     소셜 로그인 (카카오 · 네이버) — member/join.html · login.html 간편 가입·로그인 버튼 (docs/API-SPEC.md 4-14)
     ⚠️ 시연용: 실제 연결 없이 '연결됐다'고 치고, 이 브라우저의 같은 가입 경로 회원을 찾는다 (경로마다 시연 계정 1개)
     TODO(서버): socialLogin 을 OAuth 로 교체 — 서버가 인가 코드 → 토큰 → 사용자 정보 → 회원 찾기/연결/생성. 시크릿 키는 서버에만
     ====================================================================== */
  // Google 은 2026-12-11 제거함 (약관·개인정보 원고가 카카오·네이버 기준) — 다시 넣으려면 google: 'Google' 추가 + 버튼·원고 함께
  const JOIN_PATHS = { id: '아이디', kakao: '카카오', naver: '네이버' };
  const SOCIAL_PENDING_KEY = 'witee-social-pending'; // sessionStorage — 연결은 됐지만 추가 정보 입력 전 { provider, socialId, at }
  /**
   * 소셜 연결 + 로그인
   * 입력  provider: 'kakao' | 'naver', { mode: 'join' | 'login' }
   * 반환  ok → { status: 'signedIn', member } (이미 가입 — 로그인됨) · { status: 'needSignUp', provider } (가입 화면에서 처음 — 추가 정보 입력으로)
   * 오류  VALIDATION(모르는 provider) · NOT_REGISTERED(로그인 화면에서 가입 안 된 계정) · SUSPENDED(정지 회원)
   */
  async function socialLogin(provider, { mode = 'login' } = {}) {
    if (!JOIN_PATHS[provider] || provider === 'id') return fail('VALIDATION', '지원하지 않는 로그인 방식입니다.');
    await new Promise((r) => setTimeout(r, 900)); // 시연: 연결 시간 흉내 (서버 연결 시 OAuth 화면으로 이동)
    try {
      const socialId = `demo-${provider}`; // 서버: 각 회사가 주는 사용자 고유 번호
      const rows = await boardLoad('members');
      const m = rows.find((x) => x.joinPath === provider && x.socialId === socialId && x.status !== '탈퇴');
      if (m) {
        if (m.status === '정지') return fail('SUSPENDED', '이용이 정지된 계정입니다. 병원에 문의해 주세요.');
        const undo = JSON.stringify(rows);
        m.lastLoginAt = new Date().toISOString();
        try { await boardCommit('members', undo); } catch (e) { /* 기록 못 해도 로그인은 */ }
        try { sessionStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify({ id: m.id })); } catch (e) { /* 로그인 유지 못 함 */ }
        return ok({ status: 'signedIn', member: { id: m.id, loginId: m.loginId, name: m.name } });
      }
      if (mode !== 'join') return fail('NOT_REGISTERED', `가입되지 않은 ${JOIN_PATHS[provider]} 계정입니다.`);
      try { sessionStorage.setItem(SOCIAL_PENDING_KEY, JSON.stringify({ provider, socialId, at: Date.now() })); } catch (e) { /* 없음 */ }
      return ok({ status: 'needSignUp', provider });
    } catch (e) { return boardFail(e); }
  }
  /**
   * 소셜 가입 마무리 — socialLogin 이 needSignUp 을 준 뒤 '추가 정보 입력' 화면에서
   * 입력  { name, phone(필수), agreeTerms, agreePrivacy, agreeShare, agreeAge } — 처음 간편가입도 가입 폼과 같은 동의 4개
   * 반환  ok → { member } (바로 로그인 상태). 오류 VALIDATION(field) · EXPIRED(연결 정보 없음 — 처음부터 다시)
   */
  async function socialSignUp(input = {}) {
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem(SOCIAL_PENDING_KEY) || 'null'); } catch (e) { /* 없음 */ }
    if (!pending || !JOIN_PATHS[pending.provider]) return fail('EXPIRED', '연결 정보가 없습니다. 간편가입 버튼을 다시 눌러 주세요.');
    const name = String(input.name || '').trim();
    const phone = String(input.phone || '').trim();
    if (!name) return fail('VALIDATION', '이름을 입력해 주세요.', { field: 'name' });
    if (!/^01[016789]-?\d{3,4}-?\d{4}$/.test(phone)) return fail('VALIDATION', '휴대폰 번호를 010-0000-0000 형식으로 입력해 주세요.', { field: 'phone' });
    if (!agreedAll(input)) return fail('VALIDATION', '필수 약관에 모두 동의해 주세요.', { field: 'agree' });
    try {
      const rows = await boardLoad('members');
      if (rows.some((x) => x.joinPath === pending.provider && x.socialId === pending.socialId && x.status !== '탈퇴')) return fail('VALIDATION', `이미 가입된 ${JOIN_PATHS[pending.provider]} 계정입니다. 로그인해 주세요.`);
      const undo = JSON.stringify(rows);
      const now = new Date().toISOString();
      const d = phone.replace(/\D/g, '');
      const member = {
        id: `member-${Date.now()}`, loginId: `${pending.provider}_${Math.random().toString(36).slice(2, 8)}`, name, email: '',
        phone: `${d.slice(0, 3)}-${d.slice(3, -4)}-${d.slice(-4)}`, joinPath: pending.provider, socialId: pending.socialId,
        joinedAt: now, lastLoginAt: now, status: '정상', pwHash: null,
        agreements: agreementsAt(now),
      };
      rows.push(member);
      await boardCommit('members', undo);
      try { sessionStorage.removeItem(SOCIAL_PENDING_KEY); sessionStorage.setItem(MEMBER_SESSION_KEY, JSON.stringify({ id: member.id })); } catch (e) { /* 없음 */ }
      return ok({ member: { id: member.id, loginId: member.loginId, name } });
    } catch (e) { return boardFail(e); }
  }
  /** (이전 이름) 카카오 로그인 — socialLogin('kakao') 로 바뀜 */
  const signInWithKakao = () => socialLogin('kakao');

  async function signOut() {
    // TODO(서버): 세션 지우기
    try { sessionStorage.removeItem(MEMBER_SESSION_KEY); sessionStorage.removeItem(DEMO_LOGIN_KEY); } catch (e) { /* 없음 */ }
    return ok(null);
  }

  /* demo:else
  // 회원 기능은 아직 열지 않음 — 항상 로그인하지 않은 상태
  const isLoggedIn = () => false;
  const getCurrentUser = () => null;
  const isAdmin = () => false;
  demo:end */
  /* demo:start */
  window.API = {
    getNotices, getNotice, getNews, getNewsPost, previewQuery, getActivities, getCases, getCase, CASE_CATEGORIES, CASE_GROUP, adminListCases, getFaqs, FAQ_CATEGORIES, FAQ_TREATMENT_MAX, getFees,
    getPopups, popupState, adminList, adminGet, adminSave, adminDelete, adminMove, adminSetVisible, adminExportData, adminResetDemo, adminDemoStatus, login, logout, checkSession,
    listInquiries, getInquiry, createInquiry, isDeliveryReady, isPreview, adminListInquiries, adminGetInquiry, answerInquiry, updateInquiryStatus, deleteInquiry,
    isLoggedIn, getCurrentUser, isAdmin, signInWithKakao, socialLogin, socialSignUp, JOIN_PATHS, signOut, signUp, signIn, maskPhone, maskEmail, MEMBER_STATUS, ACCOUNT_ROLES,
  };
  /* demo:else
  window.API = {
    getNotices, getNotice, getNews, getNewsPost, getActivities, getCases, getCase, CASE_CATEGORIES, CASE_GROUP, getFaqs, FAQ_CATEGORIES, FAQ_TREATMENT_MAX, getFees,
    getPopups, popupState, isLoggedIn, getCurrentUser, isAdmin,
  }; // 상담 문의 · 관리자 로그인은 아래 (api-consult.js)
  demo:end */
})();
