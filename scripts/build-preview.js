/* ==========================================================================
   develop 미리보기 표시 — 배포 때만 (.github/workflows/deploy.yml), develop/ 에 복사한 사이트에만 실행
   node scripts/build-preview.js <폴더>   예) node scripts/build-preview.js _site/develop
   폴더 안 모든 페이지(.html)에
     1) <meta name="robots" content="noindex, nofollow">  — 검색에 안 나오게 (이미 robots 메타가 있으면 바꿈)
     2) <script src="(상대경로)/assets/js/preview.js"></script> — 맨 위 '작업 중 미리보기 · 확정본 보기 →' 띠
   를 </head> 앞에 넣는다. 조각 파일(components/ · assets/ 안 html)은 건너뜀
   로컬에서 미리 보려면: 사이트를 아무 폴더의 develop/ 아래에 복사하고 이 스크립트를 돌린 뒤, 그 위 폴더를 서버로 열기
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(path.join(dir, 'index.html'))) {
  console.error('사용법: node scripts/build-preview.js <develop 사이트 폴더(index.html 이 있는 곳)>');
  process.exit(1);
}

const SKIP = new Set(['components', 'assets']);
const pages = [];
(function walk(d, top) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (top && SKIP.has(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p, false);
    else if (e.name.endsWith('.html')) pages.push(p);
  }
})(dir, true);

const ROBOTS = '<meta name="robots" content="noindex, nofollow">';
let n = 0;
for (const file of pages) {
  let html = fs.readFileSync(file, 'utf8');
  if (!html.includes('</head>')) continue;
  const rel = path.relative(path.dirname(file), dir).split(path.sep).join('/') || '.';
  const tag = `<script src="${rel}/assets/js/preview.js"></script>`;
  if (html.includes('assets/js/preview.js')) continue; // 두 번 돌려도 한 번만
  html = /<meta\s+name=["']robots["'][^>]*>/i.test(html)
    ? html.replace(/<meta\s+name=["']robots["'][^>]*>/i, ROBOTS)
    : html.replace('</head>', `  ${ROBOTS}\n</head>`);
  html = html.replace('</head>', `  ${tag}\n</head>`);
  fs.writeFileSync(file, html);
  n += 1;
}
console.log(`미리보기 표시 ${n}개 페이지 (${path.relative(process.cwd(), dir) || dir})`);
