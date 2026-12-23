/* ==========================================================================
   정식 오픈 — 검색 허용으로 바꾸기 (2026-12-23)
     node scripts/search-open.js           검색 허용 (site.config.js SEARCH_OPEN: true + robots.txt 에 Sitemap 줄)
     node scripts/search-open.js --close   다시 검색 차단
   이 스크립트는 설정만 바꾼다. 커밋 · main 반영 뒤 node scripts/build-ftp.js 를 실행하고 업로드해야 실제로 열린다
   순서 전체: docs/HANDOVER.md '정식 오픈 시 할 일'
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const FILE = path.join(__dirname, 'site.config.js');
const open = !process.argv.includes('--close');
const src = fs.readFileSync(FILE, 'utf8');
const re = /^(\s*SEARCH_OPEN: )(?:true|false)(,)/m;
if (!re.test(src)) { console.error('✖ scripts/site.config.js 에 SEARCH_OPEN 줄이 없음'); process.exit(1); }
fs.writeFileSync(FILE, src.replace(re, `$1${open}$2`));

const r = spawnSync(process.execPath, [path.join(__dirname, 'content/build-sitemap.js')], { stdio: 'inherit' });
if (r.status !== 0) process.exit(1);

const { SITE_URL, VERIFY } = require('./site.config.js');
console.log(`\n검색 ${open ? '허용' : '차단'}으로 바꿈 — ${SITE_URL}`);
if (open) for (const [k, name] of [['naver', '네이버'], ['google', '구글']]) if (!VERIFY[k]) console.warn(`⚠ ${name} 소유 확인 값이 비어 있음 (scripts/site.config.js VERIFY.${k}) — 받아서 넣은 뒤 build-all`);
console.log('다음: 커밋 → main 반영 → node scripts/build-ftp.js → 업로드');
