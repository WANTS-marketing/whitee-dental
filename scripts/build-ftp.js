/* ==========================================================================
   FTP 업로드용 폴더 만들기 — main 브랜치 내용으로 dist-ftp/ 를 새로 만든다 (2026-12-07)
     node scripts/build-ftp.js                 main 기준 (기본)
     node scripts/build-ftp.js --ref develop   다른 브랜치·커밋으로 (확인용)
     node scripts/build-ftp.js --allow-index   설정과 상관없이 검색 허용으로 (확인용 — 정식 오픈은 node scripts/search-open.js 로 설정을 바꾸고 커밋·main 반영)
     node scripts/build-ftp.js --with-setup    설치 화면 setup/ 도 넣기 (서버를 옮기거나 관리자를 다시 만들 때만 — 쓰고 나면 서버에서 setup/ 삭제)
     node scripts/build-ftp.js --since 29e55a6 지난 업로드 기록(scripts/.ftp-manifest.json)이 없을 때 — 그 커밋 이후 바뀐 파일을 git 으로 비교
   - 지금 작업 폴더(develop·수정 중인 파일)가 아니라 git 에 커밋된 main 을 읽는다 → main 에 올린 뒤 실행할 것
   - 실행할 때마다 dist-ftp/ 를 비우고 다시 만든다. dist-ftp/ 는 git 에 올리지 않음(.gitignore)
   - 업로드: dist-ftp 폴더 '안의 파일들'을 서버 웹 루트에 (폴더 자체 말고) — docs/HANDOVER.md 'FTP 업로드'

   하는 일
     0) 먼저 scripts/build-all.js(내용 생성)를 실행 — 바뀐 파일이 생기거나 작업 폴더에 커밋 안 된 파일이 있으면 멈춤 (2026-12-08)
        업로드 폴더는 main 기준이라 생성 결과를 커밋·main 반영한 뒤 다시 실행해야 들어감
        지금 브랜치에 main 에 없는 커밋이 있으면 경고만 (main 반영을 잊었는지 확인용)
     1) 사이트가 쓰는 파일만 복사 (INCLUDE) — docs · scripts · README · .github 등은 넣지 않음
     1-1) HTML 원본 → PHP 5.6 변환 (scripts/lib/php.js, 2026-12-23) — 페이지 .php · 공통 부분 inc/ · 사이트 안 링크 .php. 저장소 원본은 HTML 그대로
     2) 빼는 파일 (EXCLUDE): 시안 전용 파일(시연 데이터 내보내기 · 연습용 상담 데이터), develop 미리보기 띠(preview.js), 안 쓰는 이미지
     3) DB 접속 정보 inc/config.local.php — 작업 폴더에 있으면 dist-ftp/inc/ 에 복사, 없으면 경고 (내용은 읽거나 출력하지 않음)
     4) 검색 차단: robots.txt 전체 금지 + inc/config.php SEARCH_OPEN false(모든 페이지 noindex, nofollow), sitemap.xml · rss.xml 제외
        검색 허용(scripts/site.config.js SEARCH_OPEN — REF 에 커밋된 값)이면 넣지 않고 sitemap.xml · rss.xml 포함 + robots.txt 에 Sitemap 줄. ALWAYS_BLOCKED(항상 차단) 페이지는 계속 noindex, nofollow
     5) .htaccess (Apache): 예전 .html 주소 → .php 301, inc/ 차단, 404 → /404.php, http→https 이동은 주석(인증서 적용 확인 후 해제)
        + 빈 이미지 칸의 자리표시 글자(파일명 · 권장 크기) 숨김 — sub.css 끝에 한 줄 추가 (업로드본만)
     6) 마지막에 검사 — 검색 차단·시안 코드(?mock= · '시안' 문구)·빠진 파일이 없는지 · .html 링크가 남지 않았는지 · 없는 페이지로 가는 링크 · PHP 5.6 문법(scripts/check-php.js). 문제가 있으면 오류로 끝남
     7) 바뀐 파일 목록 (2026-12-08) — 만든 파일의 목록·해시를 scripts/.ftp-manifest.json 에 저장(git 에 안 올림)하고,
        다음 실행 때 지난번과 비교해 '서버에 올릴 파일(새로·바뀜)' · '서버에서 지울 파일(없어짐)' 을 출력
        → 만든 뒤 실제로 올리지 않았다면 다음 비교가 어긋남: 이번 목록을 다 올리거나, scripts/.ftp-manifest.json 을 지난 업로드 때 것으로 되돌릴 것
        기록이 없으면 --since <커밋> 으로 git 비교 (원본 파일 기준이라 inc/config.php · head.php · schema.php · robots.txt · .htaccess 같은 생성 파일은 빠짐)
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');
const { robotsTxt } = require('./lib/seo.js');
const { convertSite } = require('./lib/php.js');
const { checkPhp } = require('./check-php.js');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'dist-ftp');
const args = process.argv.slice(2);
const REF = args.includes('--ref') ? args[args.indexOf('--ref') + 1] : 'main';
const SINCE = args.includes('--since') ? args[args.indexOf('--since') + 1] : '';
const MANIFEST = path.join(__dirname, '.ftp-manifest.json');

/* ---------- 1) 넣을 것: 맨 위 파일·폴더 ----------
   admin/ = PHP 로그인이 붙은 관리자(상담 문의만) · inc/ = 서버 코드 (2026-12-23)
   setup/ = 설치 화면 — 서버 설치가 끝나 기본으로 빼고, --with-setup 일 때만 넣음
   inc/config.local.php(DB 접속 정보)는 git 에 없음 → 작업 폴더에 있으면 복사, 없으면 경고
   sitemap.xml · rss.xml 은 검색 허용(SEARCH_OPEN)일 때만 넣는다 — 아래에서 추가
   .nojekyll(GitHub Pages 전용)도 넣지 않음 */
const INCLUDE = [
  'index.html', '404.html', 'fee.html', 'terms.html', 'privacy.html', 'favicon.ico', 'apple-touch-icon.png', 'site.webmanifest', 'robots.txt',
  'about/', 'treatment/', 'community/', 'faq/', 'encyclopedia/', 'member/', 'components/', 'assets/', 'admin/', 'inc/',
];

/* ---------- 2) 빼는 것 ---------- */
const EXCLUDE = new Set([
  'inc/config.local.php.example', // 채워 쓰는 견본 — 서버에는 필요 없음
  // 시안에서만 쓰는 것: 시연 데이터 내보내기 · 상담·회원 연습용 데이터(비밀번호 포함)
  'assets/js/admin-export.js', 'assets/data/inquiries.json', 'assets/data/members.json',
  // develop 미리보기 띠 — develop/ 하위 주소 배포 때만 쓰임 (scripts/build-preview.js)
  'assets/js/preview.js',
  // 작업용 메모 · 원본
  'assets/images/README.md',
  'assets/images/favicon-source.png', // 아이콘 원본 (scripts/build-icons.js 가 읽음) — 사이트에서 쓰지 않음
  // 안 쓰는 이미지 — 2026-12-07 확인 (교체 전·삭제된 화면용)
  'assets/images/icons/quick-implant.png', 'assets/images/icons/quick-orthodontics.png', 'assets/images/icons/quick-general.png',
  'assets/images/icons/quick-wisdom-scaling.png', 'assets/images/icons/quick-aesthetic.png', // 히어로 퀵바 아이콘 — 퀵바 삭제(117b2e0)
  'assets/images/promise-lab.jpg', // 메인 4가지 약속 예전 사진 — 지금 site-data.js 약속 목록에 없음
  'assets/images/temp/hero-bg.jpg', // 예전 히어로 배경 — 쓰는 곳 없음
  'assets/images/temp/hero-03-event-implant.jpg', // 히어로 이벤트 슬라이드 — 2026-11-09 삭제
  'assets/images/temp/visual-general.jpg', // 예전 서브 배너 임시 사진 — 쓰는 곳 없음
]);
// temp/ 의 임시 사진은 assets/images/ 에 같은 이름의 실제 사진이 있으면 쓰이지 않는다(실제 사진이 위에 덮임) → 자동으로 뺀다
const isShadowedTemp = (f, all) => f.startsWith('assets/images/temp/') && all.has(`assets/images/${f.slice('assets/images/temp/'.length)}`);

const ROBOTS_TXT = `# 검색 차단 — 정식 오픈 전 (scripts/build-ftp.js 가 만든 파일)
# 정식 오픈 때: node scripts/search-open.js → 커밋 · main 반영 → build-ftp 로 다시 만들면 검색 허용 + Sitemap 줄로 바뀜
User-agent: *
Disallow: /
`;
const HTACCESS = `# Apache 설정 — scripts/build-ftp.js 가 만든 파일 (dist-ftp/.htaccess)
# 서버가 .htaccess 를 읽지 않으면(AllowOverride None) 아무 효과가 없다 — 호스팅 업체에 확인

# 한글이 깨지지 않게
AddDefaultCharset UTF-8
AddType image/webp .webp
AddType image/svg+xml .svg
AddType application/json .json

DirectoryIndex index.php index.html

# 없는 주소 → 404.php (기존 사이트 주소 /bbs/board.php?bo_table=story… 도 404.php 가 새 주소로 보내 줌)
ErrorDocument 404 /404.php

# 예전 .html 주소(공유된 링크 · 즐겨찾기) → 같은 이름의 .php 로 301 이동
#   같은 이름의 .php 가 있을 때만 — 치과소식 본문 조각(assets/data/news/*.html)이나 소유 확인용 .html 파일은 그대로 열림
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteCond %{REQUEST_FILENAME} ^(.+)\\.html$
  RewriteCond %1.php -f
  RewriteRule ^(.+)\\.html$ /$1.php [R=301,L]
</IfModule>

# http → https 이동 — 인증서 적용 확인 후 주석 해제
#   https:// 로 사이트가 정상으로 열리는지 먼저 확인할 것 (인증서 없이 켜면 사이트 전체가 안 열림)
# <IfModule mod_rewrite.c>
#   RewriteEngine On
#   RewriteCond %{HTTPS} off
#   RewriteRule ^(.*)$ https://%{HTTP_HOST}/$1 [R=301,L]
# </IfModule>
`;

/* ---------- git 에서 REF 의 파일 읽기 ---------- */
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });

/* ---------- 0) 내용 생성(build-all) 먼저 ---------- */
{
  const r = spawnSync(process.execPath, [path.join(__dirname, 'build-all.js'), '--quiet'], { cwd: ROOT, encoding: 'utf8' });
  const text = `${r.stdout || ''}${r.stderr || ''}`.trim();
  if (r.status === 3) {
    console.error(`✖ 내용 생성 결과가 커밋되지 않음 — 커밋 후 다시 실행 (main 반영도 잊지 말 것)\n${text}`);
    process.exit(1);
  }
  if (r.status !== 0) { console.error(`✖ 내용 생성(build-all.js) 실패\n${text}`); process.exit(1); }
  // 이번 실행 전부터 커밋 안 된 생성 결과·수정이 남아 있어도 멈춤 (작업 폴더가 깨끗해야 '커밋된 내용 = 생성 결과')
  const left = git('status', '--porcelain', '--untracked-files=all').toString('utf8').trimEnd();
  if (left) {
    console.error(`✖ 내용 생성 결과가 커밋되지 않음 — 커밋 후 다시 실행 (main 반영도 잊지 말 것)\n  커밋 안 된 파일:\n${left.replace(/^/gm, '  ')}`);
    process.exit(1);
  }
  console.log('내용 생성(build-all) 확인 — 생성 결과 = 커밋된 내용');
  try {
    const ahead = Number(git('rev-list', '--count', `${REF}..HEAD`).toString().trim());
    if (ahead) console.warn(`⚠ 지금 브랜치에 ${REF} 에 없는 커밋 ${ahead}개 — 업로드본에 넣으려면 ${REF} 에 반영한 뒤 다시 실행`);
  } catch (e) { /* REF 없음 — 아래에서 알림 */ }
}
let commit;
try { commit = git('rev-parse', '--short', `${REF}^{commit}`).toString().trim(); } catch (e) {
  console.error(`'${REF}' 브랜치(커밋)를 찾을 수 없습니다.`); process.exit(1);
}
try { // 원격보다 뒤처졌으면 알려 주기만 (가져오지는 않음)
  const remote = git('rev-parse', '--short', `origin/${REF}`).toString().trim();
  if (remote !== commit) console.warn(`⚠ 로컬 ${REF}(${commit}) 가 origin/${REF}(${remote}) 와 다릅니다 — 필요하면 git pull 후 다시 실행`);
} catch (e) { /* 원격 브랜치 없음 */ }

// 주소 · 검색 설정 — 작업 폴더가 아니라 REF 에 커밋된 scripts/site.config.js
const CONFIG = { SITE_URL: '', SEARCH_OPEN: false, ALWAYS_BLOCKED: [], VERIFY: {}, FEATURES: { consult: false, member: false } };
try {
  const mod = { exports: {} };
  require('vm').runInNewContext(git('show', `${REF}:scripts/site.config.js`).toString('utf8'), { module: mod });
  Object.assign(CONFIG, mod.exports);
} catch (e) { console.error(`✖ ${REF} 에 scripts/site.config.js 가 없음 — main 에 반영한 뒤 다시 실행`); process.exit(1); }
if (CONFIG.FEATURES.member) { console.error('✖ FEATURES.member 는 2단계 — 회원 서버 기능이 아직 없어 켤 수 없음 (scripts/site.config.js)'); process.exit(1); }
const ALLOW_INDEX = CONFIG.SEARCH_OPEN || args.includes('--allow-index');
const WITH_SETUP = args.includes('--with-setup');
if (WITH_SETUP) INCLUDE.push('setup/');
if (ALLOW_INDEX) INCLUDE.push('sitemap.xml', 'rss.xml');
const isNoindex = (f) => CONFIG.ALWAYS_BLOCKED.some((p) => (p.endsWith('/') ? f.startsWith(p) : p === f));

const tree = git('ls-tree', '-r', '-z', '--full-tree', REF).toString('utf8').split('\0').filter(Boolean).map((line) => {
  const [meta, file] = line.split('\t');
  const [mode, type, sha] = meta.split(' ');
  return { mode, type, sha, file };
}).filter((x) => x.type === 'blob' && x.mode !== '120000'); // 바로가기(심볼릭 링크) 제외
const allFiles = new Set(tree.map((x) => x.file));
const included = (f) => INCLUDE.some((p) => (p.endsWith('/') ? f.startsWith(p) : f === p));
const picked = tree.filter((x) => included(x.file) && !EXCLUDE.has(x.file) && !isShadowedTemp(x.file, allFiles));
const skippedImages = tree.filter((x) => included(x.file) && (EXCLUDE.has(x.file) || isShadowedTemp(x.file, allFiles)) && x.file.startsWith('assets/images/'));
const missingExclude = [...EXCLUDE].filter((f) => !allFiles.has(f));

// git cat-file --batch 로 한 번에 읽기
const batch = spawnSync('git', ['cat-file', '--batch'], { cwd: ROOT, input: picked.map((x) => x.sha).join('\n') + '\n', maxBuffer: 1 << 30 });
if (batch.status !== 0) { console.error(batch.stderr.toString()); process.exit(1); }
const buf = batch.stdout;
let pos = 0;
const blobs = new Map();
for (const x of picked) {
  const nl = buf.indexOf(0x0a, pos);
  const size = Number(buf.slice(pos, nl).toString().split(' ')[2]);
  blobs.set(x.file, buf.slice(nl + 1, nl + 1 + size));
  pos = nl + 1 + size + 1;
}

/* ---------- 쓰기 ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
const write = (rel, data) => {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, data);
};
const isPage = (f) => f.endsWith('.html') && !f.startsWith('components/') && !f.startsWith('assets/'); // 페이지 = 맨 위·하위 폴더의 .html (조각 파일 제외)
const srcPages = picked.map((x) => x.file).filter(isPage);
const texts = new Map(picked.filter((x) => isPage(x.file) || /^components\/.*\.html$|^assets\/js\/.*\.js$|^assets\/css\/.*\.css$|^assets\/data\/[^/]+\.json$/.test(x.file)).map((x) => [x.file, blobs.get(x.file).toString('utf8')]));
const site = convertSite({ files: texts, pages: srcPages, siteUrl: CONFIG.SITE_URL, open: ALLOW_INDEX, verify: CONFIG.VERIFY, isBlocked: isNoindex, features: CONFIG.FEATURES });
const dropped = new Set(site.removed);
for (const x of picked) if (!dropped.has(x.file) && !site.files.has(x.file)) write(x.file, blobs.get(x.file));
for (const [f, text] of site.files) write(f, text);
const pages = srcPages.map((f) => f.replace(/\.html$/, '.php'));

// 3) DB 접속 정보 — git 에 없는 파일이라 작업 폴더에서 그대로 복사
const LOCAL_CONFIG = 'inc/config.local.php';
const hasLocalConfig = fs.existsSync(path.join(ROOT, LOCAL_CONFIG));
if (hasLocalConfig) fs.copyFileSync(path.join(ROOT, LOCAL_CONFIG), path.join(OUT, LOCAL_CONFIG));

// 4) 검색 차단 — 페이지 noindex 는 inc/config.php SEARCH_OPEN + 페이지별 $page['noindex'] (inc/head.php 가 출력)
write('robots.txt', ALLOW_INDEX ? robotsTxt(true, CONFIG.SITE_URL) : ROBOTS_TXT);

// 5) .htaccess
write('.htaccess', HTACCESS);

// 5-1) 빈 이미지 칸의 자리표시 글자('파일명 · 권장 크기') 숨김 — 업로드본에서만. 회색 칸은 그대로 (사진이 들어오면 pages.js 가 위에 덮음)
//      저장소·github.io 에서는 그대로 보여 어떤 파일을 넣을지 확인할 수 있게
const SLOT_CSS = 'assets/css/sub.css';
const SLOT_RULE = '\n/* 업로드본 전용 (scripts/build-ftp.js): 빈 이미지 칸 자리표시 글자 숨김 */\n.t-slot__ph { visibility: hidden; }\n';
fs.appendFileSync(path.join(OUT, SLOT_CSS), SLOT_RULE);

/* ---------- 6) 검사 ---------- */
const problems = [];
const exists = (rel) => fs.existsSync(path.join(OUT, rel));
if (!fs.readFileSync(path.join(OUT, SLOT_CSS), 'utf8').includes('.t-slot__ph { visibility: hidden; }')) problems.push('자리표시 글자 숨김 규칙이 없음');
for (const f of [...EXCLUDE].filter((f) => /^(?:assets\/(?:js|css|data)|inc)\//.test(f))) if (exists(f)) problems.push(`빼야 할 파일이 들어 있음: ${f}`);
for (const f of ['index.php', '404.php', 'inc/config.php', 'inc/schema.php', 'inc/head.php', 'inc/header.php', 'inc/quick.php', 'inc/footer.php', 'inc/.htaccess', 'inc/api/.htaccess', 'inc/sessions/.htaccess', 'inc/api/inquiry.php', 'inc/server.php', 'inc/inquiries.php', 'inc/admin-auth.php', 'inc/admin-api.php', 'admin/index.php', 'admin/login.php', 'admin/api.php', ...(WITH_SETUP ? ['setup/install.php'] : []), 'member/index.php', 'robots.txt', 'favicon.ico', 'apple-touch-icon.png', 'site.webmanifest', 'assets/images/icons/icon-192.png', 'assets/images/icons/icon-512.png', '.htaccess']) if (!exists(f)) problems.push(`없음: ${f}`);
if (!ALLOW_INDEX) {
  const robots = fs.readFileSync(path.join(OUT, 'robots.txt'), 'utf8');
  if (!/^User-agent:\s*\*\s*$/m.test(robots) || !/^Disallow:\s*\/\s*$/m.test(robots)) problems.push('robots.txt 가 전체 금지가 아님');
  for (const f of ['sitemap.xml', 'rss.xml']) if (exists(f)) problems.push(`검색 차단 중인데 ${f} 이 들어 있음`);
} else {
  for (const f of ['sitemap.xml', 'rss.xml']) if (!exists(f)) problems.push(`없음: ${f}`);
  const robots = fs.readFileSync(path.join(OUT, 'robots.txt'), 'utf8');
  if (!robots.includes(`\nSitemap: ${CONFIG.SITE_URL}/sitemap.xml\n`) || /^Disallow:\s*\/\s*$/m.test(robots)) problems.push('robots.txt 가 검색 허용 + Sitemap 줄이 아님');
}
// 검색 차단 설정 · 항상 차단 페이지
const text = (f) => fs.readFileSync(path.join(OUT, f), 'utf8');
if (!text('inc/config.php').includes(`define('SEARCH_OPEN', ${ALLOW_INDEX});`)) problems.push('inc/config.php SEARCH_OPEN 값이 설정과 다름');
// 관리자 화면은 로그인 확인이 맨 앞 · 회원 페이지는 메인으로 이동만
for (const f of ['admin/index.php', 'admin/login.php']) if (!/^<\?php\n\/\*[\s\S]*?\*\/\nrequire [^\n]*config\.php';\nrequire [^\n]*admin-auth\.php';\nwd_admin_page\(/.test(text(f))) problems.push(`${f}: 로그인 확인이 맨 앞에 없음`);
if (!/Require all denied/.test(text('inc/.htaccess'))) problems.push('inc/.htaccess: 외부 접근 차단이 없음');
// 시안 장치·문구가 남지 않았는지 (글자가 든 모든 파일 — 주석 포함)
const walkOut = (dir = '') => fs.readdirSync(path.join(OUT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walkOut(`${dir}${e.name}/`) : [`${dir}${e.name}`]));
for (const f of walkOut().filter((x) => /\.(?:php|js|css|html|json|xml|txt|webmanifest)$/.test(x) && x !== LOCAL_CONFIG)) {
  const src = text(f);
  const hit = src.match(/.{0,30}(?:\bmock|\?mock|witee-(?:admin|inquiries-demo|member-session|demo-login)|시안|시연|WEB3FORMS|web3forms|\[더미\]).{0,30}/i);
  if (hit) problems.push(`${f}: 시안 코드·문구가 남음 — ${hit[0].trim()}`);
  if (f.endsWith('.js')) try { new (require('vm').Script)(src, { filename: f }); } catch (e) { problems.push(`${f}: 자바스크립트 문법 오류 — ${e.message}`); }
}
for (const f of pages) if (/<form (?![^>]*method="post")[^>]*data-(?:inquiry-form|login)\b/.test(text(f))) problems.push(`${f}: 상담·로그인 폼에 method="post" 가 없음`);
const memberPages = new Set(pages.filter((f) => f.startsWith('member/')));
const adminPages = new Set(pages.filter((f) => f.startsWith('admin/')));
for (const f of memberPages) if (!text(f).includes("header('Location: ../index.php', true, 302);")) problems.push(`${f}: 회원 기능이 꺼져 있는데 메인으로 이동하지 않음`);
for (const f of [...pages, 'inc/header.php', 'inc/footer.php', 'inc/quick.php']) if (/href="[^"]*member\//.test(text(f))) problems.push(`${f}: 회원 링크가 남음`);
const movedPages = new Set(site.moved.map(([f]) => f.replace(/\.html$/, '.php')));
for (const f of pages) {
  if (movedPages.has(f)) { if (!text(f).includes(', true, 301);')) problems.push(`${f}: 301 이동이 아님`); continue; }
  if (memberPages.has(f)) continue;
  const blocked = f === '404.php' || adminPages.has(f) ? text(f).includes('<meta name="robots" content="noindex, nofollow">') : text(f).includes("    'noindex' => true,");
  if (blocked !== isNoindex(f.replace(/\.php$/, '.html'))) problems.push(`${f}: ${blocked ? '항상 차단 목록에 없는데 차단됨' : '항상 차단 페이지인데 noindex 가 아님'}`);
}
// .html 이 남지 않았는지 + 사이트 안 링크가 실제 페이지로 가는지
const known = new Set(pages);
for (const f of [...pages, 'inc/header.php', 'inc/quick.php', 'inc/footer.php', 'inc/schema.php']) {
  const src = text(f);
  if (/SITE_URL \. '[^']*\.html/.test(src)) problems.push(`${f}: 구조화 데이터 주소가 .html`);
  for (const [, url] of src.matchAll(/\s(?:href|action|data-[\w-]*(?:url|href))="([^"]*)"/g)) {
    if (/^(?:https?:|mailto:|tel:|#)/.test(url)) continue;
    if (/\.html/.test(url)) problems.push(`${f}: .html 링크가 남음 — ${url}`);
    const m = url.match(/^([^?#]*\.php)/);
    if (!m) continue;
    const target = m[1].startsWith('<?= $root ?>/') ? m[1].slice(13) : path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1]));
    if (!known.has(target)) problems.push(`${f}: 없는 페이지로 가는 링크 — ${url}`);
  }
}
for (const f of [...site.files.keys()].filter((x) => /^assets\/(js|data)\//.test(x))) {
  // 남아도 되는 것: 치과소식 본문 조각(news/${…}.html) · 객체 속성(data.html 등) · 바깥 주소
  const left = text(f).replace(/https?:\/\/[^\s"'<>]+/g, '').replace(/news\/(?:\$\{[^}]*\}|\{id\})\.html/g, '').match(/[\w}*]+\.html(?=["'`?#])/g);
  if (left) problems.push(`${f}: .html 주소가 남음 — ${[...new Set(left)].join(', ')}`);
}
for (const f of ALLOW_INDEX ? ['sitemap.xml', 'rss.xml'] : []) if (/\.html/.test(text(f))) problems.push(`${f}: .html 주소가 남음`);
if (!WITH_SETUP && exists('setup')) problems.push('setup/ 가 들어 있음 (--with-setup 일 때만 넣음)');
if (exists('components')) problems.push('components/ 가 들어 있음 (inc/ 로 바뀌어야 함)');
if (exists('index_old.php')) problems.push('index_old.php 는 서버 기존 파일 — 업로드본에 넣지 않음');
// 메타태그·사이트맵 주소가 정식 도메인인지 (시안 주소가 남지 않게)
for (const f of [...pages, ...(ALLOW_INDEX ? ['sitemap.xml', 'rss.xml'] : [])]) {
  if (/https?:\/\/[^\s"'<]*(?:github\.io|dnpgram)/.test(fs.readFileSync(path.join(OUT, f), 'utf8'))) problems.push(`${f}: 시안 주소(github.io 등)가 남아 있음`);
}
// 남은 페이지·스크립트가 빠진 파일을 부르고 있지 않은지 · 공개 페이지에 관리자 링크가 없는지
for (const f of pages) {
  const src = text(f);
  if (!adminPages.has(f) && /(src|href)=["'][^"']*admin\//.test(src)) problems.push(`${f}: admin/ 링크가 있음`);
  for (const [, url] of src.matchAll(/<(?:script|link)[^>]+(?:src|href)="((?:\.\.?\/)[^"?]*\.(?:js|css))"/g)) if (!exists(path.posix.join(path.posix.dirname(f), url))) problems.push(`${f}: 없는 파일을 부름 — ${url}`);
}

(async () => {
const php = await checkPhp(OUT);
problems.push(...php.problems);

/* ---------- 결과 ---------- */
console.log(`PHP 검사: ${php.method}${php.problems.length ? '' : ' — 문제 없음'}`);
const sizeOf = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? sizeOf(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
const mb = (n) => `${(n / 1048576).toFixed(1)}MB`;
console.log(`dist-ftp/ 생성 — ${REF} (${commit}) · 파일 ${count(OUT)}개 · ${mb(sizeOf(OUT))}`);
console.log(`  PHP: 페이지 ${pages.length}개(그중 301 이동 ${site.moved.length}개) + inc/${WITH_SETUP ? ' · setup/' : ''}`);
if (WITH_SETUP) console.warn('  ⚠ 설치 화면 setup/ 포함 — 설치가 끝나면 서버에서 setup/ 폴더를 지울 것');
console.log(`  검색 차단: ${ALLOW_INDEX ? `넣지 않음 — 검색 허용 (sitemap.xml · rss.xml 포함, 항상 차단 ${pages.filter((f) => isNoindex(f.replace(/\.php$/, '.html'))).length}개는 유지)` : `robots.txt 전체 금지 + 페이지 ${pages.length}개 noindex, nofollow · sitemap.xml · rss.xml 제외`} · 주소 ${CONFIG.SITE_URL}`);
console.log(`  뺀 이미지 ${skippedImages.length}개 (${mb(skippedImages.reduce((n, x) => n + Number(git('cat-file', '-s', x.sha).toString()), 0))}) — 목록은 이 파일 EXCLUDE · temp/ 중 실제 사진이 있는 것`);
console.log(`  기능: 상담 문의 ${CONFIG.FEATURES.consult ? '켬' : '끔'} · 회원 ${CONFIG.FEATURES.member ? '켬' : '끔(2단계)'}`);
if (hasLocalConfig) console.log(`  DB 접속 정보: ${LOCAL_CONFIG} 포함 — dist-ftp 를 다른 사람에게 보내거나 압축해 공유하지 말 것`);
else console.warn(`  ⚠ ${LOCAL_CONFIG} 이 없음 — 이대로 올리면 상담 접수·관리자 로그인이 되지 않는다. ${LOCAL_CONFIG}.example 을 복사해 DB 정보를 채운 뒤 다시 실행`);
if (missingExclude.length) console.warn(`  참고: EXCLUDE 에 있지만 ${REF} 에 없는 파일 ${missingExclude.length}개 (지워졌으면 목록에서 빼도 됨): ${missingExclude.join(', ')}`);
if (problems.length) {
  console.error(`\n✖ 검사 실패 ${problems.length}건\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log('  검사 통과 — 시안 코드·문구 없음 · 빠진 필수 파일 없음' + (ALLOW_INDEX ? '' : ' · 검색 차단 확인'));

/* ---------- 7) 바뀐 파일 목록 ---------- */
const crypto = require('crypto');
const walk = (dir, base = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const rel = base ? `${base}/${e.name}` : e.name;
  return e.isDirectory() ? walk(path.join(dir, e.name), rel) : [rel];
});
const files = Object.fromEntries(walk(OUT).sort().map((f) => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(OUT, f))).digest('hex')]));
/** 서버에서 지울 파일 목록 → ftp-delete-list.txt (폴더별 · 업로드본에 그 폴더가 없으면 '폴더째 삭제 가능' · 남길 .html 은 주의) */
function writeDeleteList(del, from) {
  if (!del.length) return;
  const keep = Object.keys(files);
  const gone = (dir) => dir !== '' && !keep.some((f) => f.startsWith(`${dir}/`));
  const groups = new Map();
  for (const f of del) {
    const parts = f.split('/').slice(0, -1);
    const whole = parts.map((_, i) => parts.slice(0, i + 1).join('/')).find(gone); // 통째로 없어진 가장 위 폴더
    const dir = whole || parts.join('/');
    if (!groups.has(dir)) groups.set(dir, { whole: !!whole, list: [] });
    groups.get(dir).list.push(f);
  }
  const keepHtml = new Map();
  for (const f of keep.filter((x) => x.endsWith('.html'))) { const d = path.posix.dirname(f); keepHtml.set(d, (keepHtml.get(d) || 0) + 1); }
  const out = [
    `서버에서 지울 파일 ${del.length}개 — ${new Date().toISOString().slice(0, 10)} · ${REF} ${commit} (지난번 ${from} 과 비교)`,
    '새 파일(dist-ftp)을 먼저 올리고 사이트가 정상으로 열리는지 확인한 뒤 지울 것',
    '',
    '[주의 — 지우면 안 되는 것]',
    ...[...keepHtml].map(([d, n]) => `  ${d}/*.html (${n}개) — 사이트가 쓰는 파일(치과소식 본문 등). 확장자가 .html 이어도 남길 것`),
    '  index_old.php — 서버에 원래 있던 파일. 건드리지 않음',
    '  아래 목록에 없는 .php 파일 전부 — 새 페이지',
    '',
  ];
  for (const [dir, g] of [...groups].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const warn = !g.whole && keepHtml.has(dir || '.') ? ' — 주의: 이 폴더에 남겨야 할 .html 이 있음, 아래 파일만' : '';
    out.push(`[${dir ? `${dir}/` : '맨 위 폴더(웹 루트)'}] ${g.list.length}개 — ${g.whole ? '폴더째 삭제 가능' : `아래 파일만 삭제 (폴더는 남김)${warn}`}`, ...g.list.map((f) => `  ${f}`), '');
  }
  fs.writeFileSync(path.join(ROOT, 'ftp-delete-list.txt'), '\ufeff' + out.join('\r\n')); // 메모장에서 한글이 깨지지 않게
  console.log('  지울 파일 목록 저장: ftp-delete-list.txt');
}
const printList = (title, list) => console.log(`  ${title} ${list.length}개${list.length ? '\n    ' + list.join('\n    ') : ''}`);
if (fs.existsSync(MANIFEST)) {
  const prev = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
  const up = Object.keys(files).filter((f) => prev.files[f] !== files[f]);
  const del = Object.keys(prev.files).filter((f) => !(f in files));
  console.log(`\n바뀐 파일 — 지난번(${prev.ref} ${prev.commit}, ${prev.builtAt}) 과 비교`);
  printList('▲ 서버에 올릴 파일(새로·바뀜)', up);
  printList('✕ 서버에서 지울 파일', del);
  writeDeleteList(del, `${prev.ref} ${prev.commit}`);
} else if (SINCE) {
  // 기록이 없을 때: SINCE..REF 사이 git 변경 중 업로드본에 들어가는 파일만 (이름 바뀜 = 지우고 새로 올림)
  const diff = git('diff', '--name-status', '-z', '--no-renames', SINCE, commit).toString('utf8').split('\0').filter(Boolean);
  const up = [], del = [];
  const outName = (f) => (isPage(f) ? f.replace(/\.html$/, '.php') : f.replace(/^components\/(\w+)\.html$/, 'inc/$1.php')); // 원본 이름 → 업로드본 이름
  for (let i = 0; i < diff.length; i += 2) {
    const [st, src] = [diff[i], diff[i + 1]];
    const f = outName(src);
    if (st === 'D') { if (included(src) && !EXCLUDE.has(src)) del.push(f); } else if (f in files) up.push(f);
  }
  console.log(`\n바뀐 파일 — 업로드 기록이 없어 git 으로 비교 (${SINCE}..${commit}, 원본 파일 기준)`);
  printList('▲ 서버에 올릴 파일(새로·바뀜)', up.sort());
  printList('✕ 서버에서 지울 파일', del.sort());
  writeDeleteList(del, SINCE);
} else {
  console.log('\n바뀐 파일 — 지난 업로드 기록 없음 (이번이 첫 기록). 지난 업로드 커밋을 알면 --since <커밋> 으로 다시 실행하면 비교됨');
}
fs.writeFileSync(MANIFEST, JSON.stringify({ ref: REF, commit, builtAt: new Date().toISOString(), allowIndex: ALLOW_INDEX, files }, null, 1) + '\n');
console.log(`  이번 목록 저장: scripts/.ftp-manifest.json (파일 ${Object.keys(files).length}개)`);
})().catch((e) => { console.error(e); process.exit(1); });
