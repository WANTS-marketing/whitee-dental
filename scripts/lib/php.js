/* ==========================================================================
   HTML 원본 → PHP 업로드본 변환 (2026-12-23) — scripts/build-ftp.js 가 쓴다
   서버: Apache 2.4.46 / PHP 5.6.40 → 만드는 PHP 는 5.6 문법만 (검사 scripts/check-php.js)
   만드는 것
     페이지.php      맨 위에서 $page(제목 · 설명 · 경로 · 항상 차단 여부 · 스키마)만 정하고 inc/ 를 불러온다
     inc/config.php  사이트 주소 · 검색 허용 여부 · 소유 확인 값 (DB 설정은 자리만)
     inc/schema.php  여러 페이지가 같이 쓰는 구조화 데이터(병원 · 두 지점)
     inc/head.php    메타태그 · 구조화 데이터(JSON-LD) · 아이콘
     inc/header.php · quick.php · footer.php   = components/ 조각 (화면에서 불러오지 않고 서버에서 바로 출력)
     예전 주소 이동 페이지 → 301 이동 PHP, 404.html → 404.php
     admin/index.php · login.php  맨 위에서 로그인 확인(inc/admin-auth.php) — 로그인하지 않으면 화면 자체를 내보내지 않는다
     member/*.php    회원 기능이 꺼져 있으면(FEATURES.member) 메인으로 이동
   저장소의 inc/ · setup/ · admin/api.php 는 손으로 쓴 서버 코드 — 변환하지 않고 그대로 복사
   시안 전용 코드 빼기: 'demo:start ~ demo:end' 구간은 지우고 'demo:else' 내용으로, 'member:start ~ member:end' 는 FEATURES.member 값에 따라. 시안·시연 메모 주석도 지움
   원본에 없는 내용을 새로 만들지 않는다 — 제목·설명·스키마는 모두 HTML 원본의 <head> 에서 읽음
   ========================================================================== */
const NOTE = `/* 자동 생성 — scripts/build-ftp.js 가 저장소의 HTML 원본에서 변환한 파일 (PHP 5.6)
   서버에서 직접 고치면 다음 업로드 때 덮어써진다. 최종 인계 뒤에는 이 PHP 파일이 기준 */`;
const GUARD = "defined('SITE_URL') || exit;";

const unesc = (s) => s.replace(/&(amp|lt|gt|quot|#39);/g, (m, k) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[k]));
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ---------- 시안 전용 코드 빼기 ---------- */
const DEMO_WORD = /mock|시안|시연/i;
/** 표식 구간 — JS: 'demo:start' 주석 ~ 'demo:end' 주석, HTML: 같은 이름의 <!-- --> 주석. keep = 원래 내용을 남길지(회원 기능) */
function pickBlocks(s, name, keep) {
  const js = new RegExp(`^[ \\t]*\\/\\* ${name}:start \\*\\/\\n([\\s\\S]*?)^[ \\t]*(?:\\/\\* ${name}:end \\*\\/|\\/\\* ${name}:else\\n([\\s\\S]*?)^[ \\t]*${name}:end \\*\\/)\\n?`, 'gm');
  const html = new RegExp(`^[ \\t]*<!-- ${name}:start -->\\n([\\s\\S]*?)^[ \\t]*(?:<!-- ${name}:end -->|<!-- ${name}:else\\n([\\s\\S]*?)^[ \\t]*${name}:end -->)\\n?`, 'gm');
  const out = s.replace(js, (m, a, b) => (keep ? a : b || '')).replace(html, (m, a, b) => (keep ? a : b || ''));
  if (new RegExp(`(?:/\\*|<!--) ${name}:(?:start|else|end)|${name}:end (?:\\*/|-->)`).test(out)) throw new Error(`${name}:start ~ ${name}:end 짝이 맞지 않음`);
  return out;
}
/** 시안·시연 메모가 든 주석만 지운다 (코드는 건드리지 않음) */
const cleanJs = (s) => s
  .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, (m) => {
    if (!DEMO_WORD.test(m)) return m;
    const ls = m.split('\n');
    if (ls.length === 1) return '';
    return ls.map((l, i) => (!DEMO_WORD.test(l) ? l : i === 0 ? l.slice(0, l.indexOf('/*') + 2) : i === ls.length - 1 ? '   */' : null)).filter((l) => l !== null).join('\n');
  })
  .replace(/[ \t]*\/\*(?:(?!\*\/)[^\n])*\*\//g, (m) => (DEMO_WORD.test(m) ? '' : m))
  .replace(/(^|[ \t])\/\/ [^\n]*$/gm, (m, a) => (DEMO_WORD.test(m) ? a : m));
const cleanHtml = (s) => s.replace(/[ \t]*<!--[\s\S]*?-->\n?/g, (m) => (DEMO_WORD.test(m) ? '' : m));

/* ---------- PHP 값 쓰기 ---------- */
function phpString(s, siteUrl) {
  const lit = (x) => `'${x.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  const parts = [];
  if (siteUrl && (s === siteUrl || s.startsWith(`${siteUrl}/`))) { parts.push('SITE_URL'); s = s.slice(siteUrl.length); if (!s) return 'SITE_URL'; }
  s.split(/(\n+)/).filter(Boolean).forEach((x) => parts.push(x[0] === '\n' ? `"${x.replace(/\n/g, '\\n')}"` : lit(x)));
  return parts.join(' . ') || "''";
}
/** shared = Map(JSON 글자 → PHP 식) — 같은 내용이면 그 식으로 (inc/schema.php) */
function phpValue(v, siteUrl, shared, ind = '') {
  if (v === null) return 'null';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (typeof v === 'string') return phpString(v, siteUrl);
  const ref = shared && shared.get(JSON.stringify(v));
  if (ref) return ref;
  const list = Array.isArray(v);
  const rows = list ? v.map((x) => ['', x]) : Object.entries(v).map(([k, x]) => [`${phpString(k)} => `, x]);
  if (!rows.length) return '[]';
  if (rows.every(([, x]) => typeof x !== 'object') && rows.length <= 7 && list) return `[${rows.map(([, x]) => phpValue(x, siteUrl)).join(', ')}]`;
  return `[\n${rows.map(([k, x]) => `${ind}    ${k}${phpValue(x, siteUrl, shared, `${ind}    `)},`).join('\n')}\n${ind}]`;
}

/* ---------- 링크 .html → .php ---------- */
/** pages = 페이지 파일 목록(.html). 사이트 페이지 이름만 바꾸고 바깥 주소(https://…)와 조각 파일(assets/data/news/*.html)은 그대로 */
function linkConverter(pages) {
  const names = [...new Set(pages.map((f) => f.split('/').pop().slice(0, -5)))].sort((a, b) => b.length - a.length).map(reEsc).join('|');
  const re = new RegExp(`https?:\\/\\/[^\\s"'<>\`)]+|(?<![\\w-])(${names})\\.html(?![\\w-])`, 'g');
  const html = (s) => s.replace(re, (m, name) => (name ? `${name}.php` : m));
  // JS 는 주소를 조합하는 곳(…}.html?id=)과 정규식(\.html)도
  const js = (s) => html(s).replace(/\$1\.html/g, () => '$1.php').replace(/\}\.html\?id=/g, '}.php?id=').replace(/\\\.html/g, '\\.php');
  return { html, js };
}

/* ---------- 페이지 ---------- */
/** <head> 에서 메타 정보를 읽고, head.php 가 대신 출력하는 줄을 지운다 */
function parseHead(head) {
  const get = (re) => { const m = head.match(re); return m ? unesc(m[1]) : ''; };
  const meta = {
    title: get(/<title>([\s\S]*?)<\/title>/),
    description: get(/<meta name="description" content="([^"]*)"/),
    ogType: get(/<meta property="og:type" content="([^"]*)"/),
    canonical: /<link rel="canonical"/.test(head),
    schema: [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1])),
  };
  const rest = head
    .replace(/<!--(?: SEO:START|(?: \/?FAQ-JSONLD| SEO:END)|(?: 네이버| 구글) 소유 확인| canonical 은| 이 파일은 scripts)[\s\S]*?-->/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<meta (?:charset|name="(?:viewport|description|robots|theme-color|twitter:card|naver-site-verification|google-site-verification)"|property="og:[^"]*")[^>]*>/g, '')
    .replace(/[ \t]*<script src="[^"]*\/config\.js" defer><\/script>\n?/g, '') // 업로드본은 쓰지 않음 (기능 스위치는 inc/config.php)
    .replace(/<link rel="(?:canonical|icon|apple-touch-icon|manifest)"[^>]*>/g, '')
    .split('\n').filter((l) => l.trim()).join('\n');
  return { meta, rest };
}

function convertPage({ file, html, siteUrl, blocked, shared, toPhp }) {
  if (html.includes('<?')) throw new Error(`${file}: 원본에 '<?' 가 있어 PHP 로 바꿀 수 없음`);
  const out = toPhp(file);
  const m = html.match(/^<!DOCTYPE html>\n<html lang="ko" data-root="([^"]*)">\n(?:<!--[\s\S]*?-->\n)?<head>\n([\s\S]*?)<\/head>\n([\s\S]*?)<\/body>\s*<\/html>\s*$/);
  if (!m) throw new Error(`${file}: 페이지 틀(<html data-root> · <head> · <body>)을 읽을 수 없음`);
  const [, root, headSrc, bodySrc] = m;
  const { meta, rest } = parseHead(headSrc);
  if (!meta.title || !meta.description || !meta.ogType) throw new Error(`${file}: 제목·설명·og:type 이 없음`);
  const up = `__DIR__ . '/${root === '.' ? '' : `${root}/`}inc/`;
  const inc = (name) => `<?php require ${up}${name}.php'; ?>\n`;
  let body = toPhp.html(bodySrc);
  const swap = (re, to, what) => { const n = body.match(re); if (!n || n.length !== 1) throw new Error(`${file}: ${what} 자리가 하나가 아님`); body = body.replace(re, () => to); };
  swap(/[ \t]*<div data-include="header"><\/div>\n/g, inc('header'), '헤더');
  swap(/<div class="quick quick--float" data-include="quick" data-keep><\/div>\n/g, `<div class="quick quick--float">\n${inc('quick')}</div>\n`, '퀵메뉴');
  swap(/[ \t]*<div data-include="footer"><\/div>\s*/g, `<?php require ${up}footer.php';\n`, '푸터'); // 푸터가 </body></html> 까지 출력 → 닫는 태그 없이 끝남
  if (!body.endsWith("footer.php';\n")) throw new Error(`${file}: 푸터 뒤에 다른 내용이 있음`);

  const page = {
    path: file === 'index.html' ? '' : out,
    root,
    title: meta.title,
    description: meta.description,
    og_type: meta.ogType,
    noindex: blocked,
    canonical: meta.canonical,
  };
  const comment = { path: '사이트 주소 뒤 경로', root: '사이트 맨 위까지 상대경로', noindex: '항상 차단 페이지면 true (오픈 뒤에도 noindex, nofollow)', canonical: '글 보기 페이지는 false — 글마다 주소가 달라 assets/js/board.js 가 넣음' };
  const show = (k) => comment[k] && (k === 'path' || k === 'root' || page[k] === (k === 'noindex'));
  const lines = Object.entries(page).map(([k, v]) => `    '${k}' => ${phpValue(v)},${show(k) ? ` // ${comment[k]}` : ''}`);
  const schema = meta.schema.map((x) => `        ${phpValue(x, siteUrl, shared, '        ')},`).join('\n');
  return `<?php
${NOTE}
require ${up}config.php';

$page = [
${lines.join('\n')}
    'schema' => [
${schema}
    ],
];
?>
<!DOCTYPE html>
<html lang="ko" data-root="${root}">
<head>
${inc('head')}${rest}
</head>
${body}`;
}

/** 예전 주소 이동 페이지 → 서버에서 바로 301 (검색어·#위치는 그대로 따라감) */
const movedPage = (target, code = 301, why = '예전 주소 → 새 페이지로 이동') => `<?php
${NOTE}
// ${why}
$query = isset($_SERVER['QUERY_STRING']) && $_SERVER['QUERY_STRING'] !== '' ? '?' . $_SERVER['QUERY_STRING'] : '';
header('Location: ' . ${phpString(target)} . $query, true, ${code});
exit;
`;

/** 회원 기능이 꺼져 있을 때 member/ 주소 → 메인 (나중에 열 수 있어 임시 이동 302) */
const memberOffPage = () => `<?php
${NOTE}
// 회원 기능은 아직 열지 않음 → 메인으로
header('Location: ../index.php', true, 302);
exit;
`;

/** 관리자 화면 — 화면을 내보내기 전에 로그인 확인. setup 폴더가 남아 있으면 위에 경고 */
function adminPage(file, html, toPhp) {
  const isLogin = file === 'admin/login.html';
  let s = toPhp.html(html).replace(/[ \t]*<script src="[^"]*\/config\.js" defer><\/script>\n/, '').replaceAll('href="#dashboard"', 'href="#inquiries"');
  if (!isLogin) {
    const at = '    <header class="adm-top">\n';
    if (s.split(at).length !== 2) throw new Error(`${file}: 위 막대(.adm-top)를 찾을 수 없음`);
    s = s.replace(at, () => `${at}<?php if (is_dir(__DIR__ . '/../setup')) { ?>\n      <p class="adm-top__demo" role="alert"><b>주의</b> — 서버에 setup 폴더가 남아 있습니다. FTP 에서 지워 주세요.</p>\n<?php } ?>\n`);
  }
  return `<?php
${NOTE}
require __DIR__ . '/../inc/config.php';
require __DIR__ . '/../inc/admin-auth.php';
wd_admin_page(${isLogin});
?>
${s.trimEnd()}
`;
}

const notFoundPage = (html, toPhp) => `<?php
${NOTE}
http_response_code(404);
?>
${toPhp.html(html).trimEnd()}
`;

/* ---------- inc/ ---------- */
const configPhp = ({ siteUrl, open, verify, features }) => `<?php
${NOTE}

// 사이트 주소 (끝에 / 없이) — canonical · og · 구조화 데이터가 모두 이 값을 쓴다. sitemap.xml · rss.xml · robots.txt 는 따로 고쳐야 함
define('SITE_URL', ${phpString(siteUrl)});
define('SITE_NAME', '화이트e치과');

// 검색 허용 여부 — false 면 모든 페이지에 noindex, nofollow. true 여도 $page['noindex'] 페이지(상담 · 회원)는 계속 차단
define('SEARCH_OPEN', ${open});

// 소유 확인 값 (네이버 서치어드바이저 · 구글 서치 콘솔) — 비어 있으면 태그를 넣지 않음
define('NAVER_VERIFY', ${phpString(verify.naver || '')});
define('GOOGLE_VERIFY', ${phpString(verify.google || '')});

// 기능 스위치 — 상담 문의: false 면 접수·목록 대신 '전화로 문의' 안내 / 회원: 2단계(서버 기능이 아직 없음 — 여기만 바꿔서는 켜지지 않는다)
define('FEATURE_CONSULT', ${features.consult});
define('FEATURE_MEMBER', ${features.member});

// 데이터베이스 접속 정보는 여기 적지 않는다 → inc/config.local.php (DB_HOST · DB_PORT · DB_NAME · DB_USER · DB_PASS)

header('Content-Type: text/html; charset=UTF-8');

require __DIR__ . '/schema.php';
`;

const schemaPhp = (nodes, siteUrl) => `<?php
${NOTE}
${GUARD}

// 여러 페이지가 같이 쓰는 구조화 데이터 — 병원 정보(주소 · 전화 · 진료시간 · 좌표)가 바뀌면 여기와 assets/js/site-data.js 를 함께 고친다
$schema = [];
${nodes.map(([key, v]) => `\n$schema['${key}'] = ${phpValue(v, siteUrl)};\n`).join('')}`;

const HEAD_PHP = `<?php
${NOTE}
${GUARD}

// 글자를 HTML 에 안전하게
if (!function_exists('h')) {
    function h($s)
    {
        return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
    }
}

$pageUrl = SITE_URL . '/' . $page['path'];
// 검색 결과 화면(목록 주소 뒤 ?q=)도 항상 차단
$isSearch = isset($_GET['q']) && $_GET['q'] !== '';
$isBlocked = !SEARCH_OPEN || $page['noindex'] || $isSearch;
$root = $page['root'];
?>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title><?= h($page['title']) ?></title>
  <meta name="description" content="<?= h($page['description']) ?>">
<?php if ($isBlocked) { ?>
  <meta name="robots" content="noindex, nofollow">
<?php } ?>
<?php if (NAVER_VERIFY !== '') { ?>
  <meta name="naver-site-verification" content="<?= h(NAVER_VERIFY) ?>">
<?php } ?>
<?php if (GOOGLE_VERIFY !== '') { ?>
  <meta name="google-site-verification" content="<?= h(GOOGLE_VERIFY) ?>">
<?php } ?>
<?php if ($page['canonical']) { ?>
  <link rel="canonical" href="<?= h($pageUrl) ?>">
<?php } ?>
  <meta property="og:type" content="<?= h($page['og_type']) ?>">
  <meta property="og:site_name" content="<?= h(SITE_NAME) ?>">
  <meta property="og:title" content="<?= h($page['title']) ?>">
  <meta property="og:description" content="<?= h($page['description']) ?>">
  <meta property="og:url" content="<?= h($pageUrl) ?>">
  <meta property="og:image" content="<?= h(SITE_URL) ?>/assets/images/og-image.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="화이트e치과 창원점·마산점">
  <meta property="og:locale" content="ko_KR">
  <meta name="twitter:card" content="summary_large_image">
<?php foreach ($page['schema'] as $item) { ?>
  <script type="application/ld+json">
<?= json_encode($item, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_HEX_TAG) . "\\n" ?>
  </script>
<?php } ?>
  <link rel="icon" href="<?= $root ?>/favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="icon" href="<?= $root ?>/assets/images/icons/icon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="<?= $root ?>/apple-touch-icon.png">
  <link rel="manifest" href="<?= $root ?>/site.webmanifest">
  <meta name="theme-color" content="#16233F">
  <script>window.WD_FEATURES = <?= json_encode(['consult' => FEATURE_CONSULT, 'member' => FEATURE_MEMBER]) ?>;</script>
`;

/** components/*.html → inc/*.php */
function component(html, toPhp, tail = '') {
  const s = toPhp.html(html).replace(/<!-- 지우지 말 것: 로컬 Live Server[\s\S]*?-->\n?/, '').replace(/<template data-dev-trap>[\s\S]*?<\/template>\n?/, '')
    .replace(/ — include\.js가 \{\{ROOT\}\}를 페이지 기준 상대경로로 바꿔 넣는다/, '');
  if (s.includes('<?') || /data-dev-trap/.test(s)) throw new Error('components: PHP 로 바꿀 수 없는 내용이 있음');
  return `<?php\n${NOTE}\n${GUARD}\n$root = $page['root']; // 사이트 맨 위까지 상대경로\n?>\n${s.replace(/\{\{ROOT\}\}/g, '<?= $root ?>').trimEnd()}\n${tail}`;
}

const INCLUDE_JS = `/* ==========================================================================
   헤더 · 푸터 · 퀵메뉴는 PHP(inc/header.php · footer.php · quick.php)가 서버에서 바로 출력한다
   여기서는 다른 스크립트가 기다리는 '공통 조각 준비됨' 신호만 보낸다 (자동 생성 — scripts/build-ftp.js)
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  // 모든 스크립트의 DOMContentLoaded 처리가 끝난 뒤
  setTimeout(() => document.dispatchEvent(new CustomEvent('components:loaded')), 0);
});
`;

/* ---------- 전체 변환 ----------
   files: Map(경로 → 글자) 원본(페이지 · components · JS · JSON), pages: 페이지 경로 목록
   돌려줌: { files: Map(새 경로 → 글자), removed: 원본 경로 목록(업로드하지 않음), moved: [[예전, 새]] } */
function convertSite({ files: raw, pages: allPages, siteUrl, open, verify, isBlocked, features }) {
  // 시안 전용 코드 · 꺼진 회원 기능부터 뺀다
  const files = new Map([...raw].map(([f, s]) => {
    if (f.endsWith('.json')) {
      const rows = JSON.parse(s); // 연습용(_dummy) 글은 올리지 않음
      return [f, Array.isArray(rows) && rows.some((r) => r && r._dummy) ? `${JSON.stringify(rows.filter((r) => !r._dummy), null, 2)}\n` : s];
    }
    try {
      const t = pickBlocks(pickBlocks(s, 'demo', false), 'member', features.member);
      if (/\.(?:js|css)$/.test(f)) return [f, cleanJs(t)];
      // 스크립트가 멈춰 브라우저가 폼을 직접 보내도 연락처·비밀번호가 주소(접속 기록)에 실리지 않게
      return [f, cleanHtml(t).replace(/<form (?=[^>]*\bdata-(?:inquiry-form|login)\b)(?![^>]*\bmethod=)/g, '<form method="post" ')];
    } catch (e) { throw new Error(`${f}: ${e.message}`); }
  }));
  const API_CONSULT = 'assets/js/api-consult.js';
  files.set('assets/js/api.js', `${files.get('assets/js/api.js')}\n${files.get(API_CONSULT)}`);
  files.delete(API_CONSULT);
  const admin = allPages.filter((f) => f.startsWith('admin/'));
  const pages = allPages.filter((f) => !admin.includes(f));
  const conv = linkConverter(allPages);
  const toPhp = (f) => f.replace(/\.html$/, '.php');
  toPhp.html = conv.html;
  const out = new Map();
  const moved = [];

  // 공용 스키마 = 메인에 있는 병원 · 지점 (다른 페이지와 내용이 똑같을 때만 바꿔 씀)
  const home = parseHead(files.get('index.html').split('</head>')[0]).meta.schema[0]['@graph'];
  const nodes = home.map((n) => [n['@type'] === 'Dentist' ? `dentist_${n['@id'].split('#')[1]}` : n['@type'].toLowerCase(), n]);
  const shared = new Map(nodes.map(([k, n]) => [JSON.stringify(n), `$schema['${k}']`]));

  for (const f of admin) out.set(toPhp(f), adminPage(f, files.get(f), toPhp));
  if (!features.member) out.set('member/index.php', memberOffPage());
  for (const f of pages) {
    if (!features.member && f.startsWith('member/')) { out.set(toPhp(f), memberOffPage()); continue; }
    const html = files.get(f);
    const to = html.match(/<meta http-equiv="refresh" content="0; url=([^"]+)">/);
    if (f === '404.html') out.set('404.php', notFoundPage(html, toPhp));
    else if (to) { out.set(toPhp(f), movedPage(conv.html(to[1]))); moved.push([f, to[1]]); } else out.set(toPhp(f), convertPage({ file: f, html, siteUrl, blocked: isBlocked(f), shared, toPhp }));
  }
  out.set('inc/config.php', configPhp({ siteUrl, open, verify, features }));
  out.set('inc/schema.php', schemaPhp(nodes, siteUrl));
  out.set('inc/head.php', HEAD_PHP);
  out.set('inc/header.php', component(files.get('components/header.html'), toPhp));
  out.set('inc/quick.php', component(files.get('components/quick.html'), toPhp));
  out.set('inc/footer.php', component(files.get('components/footer.html'), toPhp, '</body>\n</html>\n'));
  out.set('inc/.htaccess', '# PHP 가 불러 쓰는 파일 — 주소로 직접 열지 못하게\nRequire all denied\n');
  for (const [f, s] of files) {
    if (/^assets\/js\/.*\.js$/.test(f)) out.set(f, conv.js(s));
    else if (/^assets\/data\/[^/]+\.json$/.test(f)) out.set(f, conv.html(s));
    else if (/^assets\/css\/.*\.css$/.test(f)) out.set(f, s);
  }
  out.set('assets/js/include.js', INCLUDE_JS);
  const removed = [...raw.keys()].filter((f) => allPages.includes(f) || f.startsWith('components/') || f === API_CONSULT);
  return { files: out, removed, moved };
}

module.exports = { convertSite };
