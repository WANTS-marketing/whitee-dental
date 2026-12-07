/* ==========================================================================
   develop 미리보기 띠 — '작업 중 미리보기 · 확정본 보기 →' (2026-12-07)
   이 파일은 페이지에 직접 넣지 않는다. 배포 때 develop/ 사이트에만 scripts/build-preview.js 가 </head> 앞에 넣는다
   (main 확정본에는 없음). 주소에 /develop/ 이 없으면 아무것도 하지 않는다.
   - 확정본 보기 = 같은 페이지의 main 주소 (/whitee-dental/develop/faq/index.html?cat=masan → /whitee-dental/faq/index.html?cat=masan)
   - 띠는 화면 맨 위 고정(28px) — 헤더·관리자 상단 줄을 그만큼 아래로, 본문도 그만큼 내림(메인 한 화면씩 넘김(is-fullpage)은 본문 그대로 — 첫 화면 사진 위)
   - 검색 제외(noindex)는 build-preview.js 가 정적 메타로 넣는다
   - 관리자 시연 데이터 분리는 api.js (저장 이름 앞에 'dev:' · IndexedDB 'witee-admin-dev')
   ========================================================================== */
(function () {
  var m = location.pathname.match(/^(.*?\/)develop\//);
  if (!m) return;
  var mainUrl = m[1] + location.pathname.slice(m[0].length) + location.search + location.hash;
  var H = 28;
  var root = document.documentElement;
  root.classList.add('is-preview');
  var css = ''
    + 'html.is-preview{--preview-h:' + H + 'px}'
    + '.preview-bar{position:fixed;top:0;left:0;right:0;z-index:110;display:flex;align-items:center;justify-content:center;gap:12px;height:' + H + 'px;padding:0 16px;'
    + 'background:#ffb020;color:#2b1d00;font:600 13px/1 Pretendard,system-ui,sans-serif;letter-spacing:-0.01em;white-space:nowrap}'
    + '.preview-bar a{color:inherit;font-weight:700;text-decoration:underline;text-underline-offset:3px}'
    + '.preview-bar a:focus-visible{outline:2px solid #2b1d00;outline-offset:2px}'
    + 'html.is-preview .header{top:' + H + 'px}'
    + 'html.is-preview body{padding-top:' + H + 'px}'
    + 'html.is-preview.is-fullpage body{padding-top:0}'
    + 'html.is-preview .mega-dim{top:calc(var(--header-h) + ' + H + 'px)}'
    + 'html.is-preview .fee-table thead th{top:calc(var(--header-h) + ' + H + 'px)}'
    + 'html.is-preview{scroll-padding-top:calc(var(--header-h) + ' + (H + 8) + 'px)}'
    + 'html.is-preview .adm-side{top:' + H + 'px;height:calc(100vh - ' + H + 'px)}'
    + 'html.is-preview .adm-top{top:' + H + 'px}'
    + '@media print{.preview-bar{display:none}html.is-preview body{padding-top:0}}';
  var style = document.createElement('style');
  style.textContent = css;
  (document.head || root).appendChild(style);

  function addBar() {
    if (document.querySelector('.preview-bar')) return;
    var bar = document.createElement('div');
    bar.className = 'preview-bar';
    bar.setAttribute('role', 'note');
    bar.innerHTML = '<span>작업 중 미리보기</span><span aria-hidden="true">·</span><a href="' + mainUrl.replace(/"/g, '&quot;') + '">확정본 보기 →</a>';
    document.body.insertBefore(bar, document.body.firstChild);
  }
  if (document.body) addBar();
  else document.addEventListener('DOMContentLoaded', addBar);
})();
