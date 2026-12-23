/* ==========================================================================
   상담 문의 · 관리자 로그인 — 서버(PHP) 연결 (업로드본 전용)
   github.io 화면에서는 쓰지 않는다. scripts/build-ftp.js 가 업로드본 api.js 맨 뒤에 붙인다
   함수 이름 · 입력값 · 반환 형식은 docs/API-SPEC.md 와 같다: { ok: true, data } / { ok: false, error: { code, message, field?, retryAfter? } }
   홈페이지 → inc/api/inquiry.php · 관리자 → admin/api.php
   ========================================================================== */
(function () {
  const root = () => document.documentElement.dataset.root || '.';
  const SITE_API = 'inc/api/inquiry.php';
  const ADMIN_API = 'admin/api.php';
  const NETWORK = { ok: false, error: { code: 'NETWORK', message: '서버에 연결하지 못했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.' } };
  const tokens = {}; // 주소별 CSRF 토큰

  async function request(url, options) {
    try {
      const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store', ...options });
      const json = await res.json();
      return json && typeof json.ok === 'boolean' ? json : NETWORK;
    } catch (e) {
      console.error(e);
      return NETWORK;
    }
  }
  const query = (params) => new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
  const get = (api, params) => request(`${root()}/${api}?${query(params)}`);

  /** 쓰기 요청 — 토큰을 붙여 보내고, 토큰이 오래됐으면 한 번만 새로 받아 다시 보낸다 */
  async function post(api, params, retry = true) {
    if (!tokens[api]) {
      const t = await get(api, { action: 'token' });
      if (!t.ok) return t;
      tokens[api] = t.data.token;
    }
    const res = await request(`${root()}/${api}`, { method: 'POST', body: new URLSearchParams({ csrf: tokens[api], ...JSON.parse(JSON.stringify(params)) }) });
    if (!res.ok && res.error.code === 'CSRF' && retry) { tokens[api] = null; return post(api, params, false); }
    return res;
  }
  /** 로그인·세션 확인 응답에 든 새 토큰을 기억 */
  const keepToken = (res) => { if (res.ok && res.data?.token) tokens[ADMIN_API] = res.data.token; return res; };

  /* ---------- 상담 문의 (홈페이지) ---------- */
  const listInquiries = ({ branch, page = 1, perPage = 15 } = {}) => get(SITE_API, { action: 'list', branch, page, perPage });
  const getInquiry = (id, password) => post(SITE_API, { action: 'view', id: String(id), password: String(password) });
  const createInquiry = (d) => post(SITE_API, {
    action: 'create', branch: d.branch, treatment: d.treatment, name: d.name, phone: d.phone, password: d.password, content: d.content || '',
    source: d.source || '상담문의', agree: d.agree ? '1' : '0', website: d.website || '',
  });

  /* ---------- 관리자 ---------- */
  const login = async (id, password) => keepToken(await post(ADMIN_API, { action: 'login', id: String(id || ''), password: String(password || '') }));
  const logout = async () => { const res = await post(ADMIN_API, { action: 'logout' }); tokens[ADMIN_API] = null; return res; };
  const checkSession = async () => keepToken(await get(ADMIN_API, { action: 'session' }));
  const adminListInquiries = ({ branch = '', status = '', q = '', page = 1, perPage = 15 } = {}) => post(ADMIN_API, { action: 'list', branch, status, q, page: String(page), perPage: String(perPage) });
  const adminGetInquiry = (id) => post(ADMIN_API, { action: 'get', id: String(id) });
  const answerInquiry = (id, answer) => post(ADMIN_API, { action: 'answer', id: String(id), answer: String(answer || '') });
  const updateInquiryStatus = (id, status) => post(ADMIN_API, { action: 'status', id: String(id), status });
  const deleteInquiry = (id) => post(ADMIN_API, { action: 'delete', id: String(id) });

  Object.assign(window.API, {
    listInquiries, getInquiry, createInquiry, isDeliveryReady: () => true, isPreview: () => false,
    login, logout, checkSession, adminListInquiries, adminGetInquiry, answerInquiry, updateInquiryStatus, deleteInquiry,
  });
})();
