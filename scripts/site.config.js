/* ==========================================================================
   사이트 주소 · 검색 설정 — 여기 한 곳 (2026-12-23)
   canonical · og:url · og:image · 구조화 데이터(JSON-LD) · sitemap.xml · rss.xml · robots.txt 가 모두 이 값으로 만들어진다
   도메인이 바뀌면: SITE_URL 만 고침 → node scripts/build-all.js → 커밋 · main 반영 → node scripts/build-ftp.js
   ※ build-ftp.js 는 main 에 커밋된 이 파일을 읽는다
   ========================================================================== */
module.exports = {
  // 정식 도메인 (끝에 / 없이). github.io 시안 페이지의 canonical 도 이 주소를 가리킨다 (중복 페이지 방지)
  SITE_URL: 'https://whiteedental.co.kr',

  // 검색 허용 여부 — 직접 고치지 말고 node scripts/search-open.js (되돌리기 --close)
  //   false: build-ftp 가 검색 차단(robots.txt 전체 금지 + 모든 페이지 noindex), sitemap.xml · rss.xml 제외
  //   true : 검색 허용, sitemap.xml · rss.xml 포함, robots.txt 에 Sitemap 줄. 아래 ALWAYS_BLOCKED(항상 차단) 페이지는 계속 noindex, nofollow
  SEARCH_OPEN: false,

  // 소유 확인 태그 content 값 — 오픈 때 받아서 넣고 build-all. 비어 있으면 페이지에는 자리(주석)만 남는다
  //   2026-12-23 전까지 페이지에 있던 네이버 값(기존 사이트에서 옮긴 것): 9bc82b586e6aa173ce4c34f00fa7825fdf2832b1 — 오픈 때 네이버 서치어드바이저에서 유효한지 확인
  VERIFY: { naver: '', google: '' },

  // 정식 서버의 페이지 확장자 — 업로드본은 PHP (build-ftp.js 가 .html 원본을 .php 로 변환). canonical · sitemap 등 정식 주소가 모두 이 확장자로 나온다
  PAGE_EXT: '.php',

  // 기능 스위치 (업로드본) — github.io 시안은 이 값과 상관없이 모든 화면이 보인다
  //   consult: 상담 문의 서버 접수 (false 면 접수·목록 대신 '전화로 문의' 안내)
  //   member: 회원 가입·로그인 — 2단계. 서버 기능이 아직 없어 true 로 바꾸면 build-ftp 가 멈춘다
  FEATURES: { consult: true, member: false },

  // 항상 차단 — 오픈(search-open.js) 뒤에도 noindex, nofollow 를 유지할 페이지. sitemap 에 넣지 않음. '/' 로 끝나면 폴더 전체 (저장소 파일 이름 .html 로 적음)
  ALWAYS_BLOCKED: [
    '404.html',
    'admin/', // 관리자 (업로드본에는 아예 없음)
    'member/', // 로그인 · 회원가입 · 아이디·비밀번호 찾기 (마이페이지가 생기면 여기 포함됨)
    'faq/contact.html', // 상담문의 목록 · 글 보기 · 비밀번호 확인 (한 페이지에서 처리)
    'faq/contact-write.html', // 상담문의 작성
    'about/location.html', 'about/tour.html', // 예전 주소 → about/clinic.html 로 이동
    'faq/status.html', // 예전 주소 → faq/contact.html 로 이동
    'treatment/wisdom-scaling.html', // 예전 주소 → treatment/wisdom-tooth.html 로 이동
    // 검색 결과(목록 주소 뒤 ?q=)는 따로 파일이 없음 → 업로드본 inc/head.php 가 ?q= 가 있으면 noindex, nofollow 를 넣는다
  ],

  // robots.txt(오픈용)에서 막는 주소 — 앞부분이 같으면 모두 막힘
  //   회원 · 상담문의는 여기 넣지 않는다: robots.txt 로 막으면 검색엔진이 페이지를 열지 않아 noindex 를 읽지 못함 → 페이지의 noindex, nofollow 로만 제외
  ROBOTS_DISALLOW: ['/admin/', '/inc/'],
};
