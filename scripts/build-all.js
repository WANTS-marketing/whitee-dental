/* ==========================================================================
   내용 생성 스크립트 한 번에 실행 (2026-12-08)
     node scripts/build-all.js
   순서
     1) scripts/content/md-to-faq.js      FAQ 원고(docs/content/faq-50.md) → assets/data/faq.json · FAQ 페이지 JSON-LD · 진료 페이지 '많이 묻는 질문'
     2) scripts/content/build-digital.js  3D 디지털 시스템 공통 블록(site-data.js SITE.digitalSystem) → 진료 페이지 HTML
     3) scripts/content/build-encyclopedia.js  치과 백과사전 데이터(assets/data/encyclopedia.json) → encyclopedia/ 페이지 121개
                                          (원본 docs/content/encyclopedia-source.html 과 다르면 실패)
     4) scripts/content/md-to-legal.js    약관·개인정보 원고(docs/content/terms-privacy.md) → terms.html · privacy.html · 회원가입 동의 · 상담 폼 동의
                                          (원고 사업자 정보가 site-data.js 와 다르면 실패)
     5) scripts/build-icons.js            아이콘 원본(assets/images/favicon-source.png)이 바뀌었을 때만
                                          — 원본 해시를 scripts/.icons-source.sha256 (git 에 올림)과 비교, 만든 뒤 해시를 새로 저장
     6) scripts/content/build-seo.js      메타태그 · 구조화 데이터(JSON-LD) → 페이지 <head> (주소 scripts/site.config.js SITE_URL)
     7) scripts/content/build-sitemap.js  sitemap.xml · rss.xml · robots.txt — 앞에서 바뀐 파일의 날짜를 쓰므로 맨 뒤
     8) scripts/check-seo.js              검사만 (JSON-LD 읽기 · 제목·설명 · canonical · noindex 목록 · 사이트맵) — 문제가 있으면 실패
   build-treatments.js 는 넣지 않는다 (진료 페이지를 손으로 고친 뒤라 실행하면 덮어씀 — 실행 막음, docs/HANDOVER.md)
   끝나면 이 실행으로 바뀐 파일 목록을 출력. build-ftp.js 가 시작할 때 먼저 부른다(바뀐 파일이 있으면 build-ftp 는 멈춤)
     종료 코드: 0 = 바뀐 파일 없음 · 3 = 바뀐 파일 있음(커밋 필요) · 1 = 스크립트 오류
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync, execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ICON_SRC = path.join(ROOT, 'assets/images/favicon-source.png');
const ICON_STAMP = path.join(__dirname, '.icons-source.sha256');
const quiet = process.argv.includes('--quiet');
const log = (...a) => { if (!quiet) console.log(...a); };

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
// 작업 폴더의 '커밋 안 된 파일' + 그 내용 해시 — 실행 전후를 비교해 이번 실행이 바꾼 파일만 골라냄(원래 고치던 파일은 내용이 그대로면 빼기)
const dirty = () => {
  const out = execFileSync('git', ['status', '--porcelain', '-z', '--untracked-files=all'], { cwd: ROOT }).toString('utf8').split('\0').filter(Boolean);
  const m = new Map();
  for (const line of out) {
    const f = line.slice(3);
    const p = path.join(ROOT, f);
    m.set(f, fs.existsSync(p) && fs.statSync(p).isFile() ? sha(fs.readFileSync(p)) : 'gone');
  }
  return m;
};

const run = (label, file) => {
  log(`▶ ${label}`);
  const r = spawnSync(process.execPath, [path.join(ROOT, file)], { cwd: ROOT, encoding: 'utf8' });
  const text = `${r.stdout || ''}${r.stderr || ''}`.trim();
  if (text && !quiet) console.log(text.replace(/^/gm, '    '));
  if (r.status !== 0) { console.error(`✖ ${file} 실패 (종료 코드 ${r.status})${quiet && text ? `\n${text}` : ''}`); process.exit(1); }
};

const before = dirty();
run('FAQ 원고 → 데이터 · 페이지 (md-to-faq.js)', 'scripts/content/md-to-faq.js');
run('3D 디지털 시스템 블록 (build-digital.js)', 'scripts/content/build-digital.js');
run('치과 백과사전 (build-encyclopedia.js)', 'scripts/content/build-encyclopedia.js');
run('이용약관 · 개인정보처리방침 · 동의 문구 (md-to-legal.js)', 'scripts/content/md-to-legal.js');

const iconHash = fs.existsSync(ICON_SRC) ? sha(fs.readFileSync(ICON_SRC)) : '';
const stamp = fs.existsSync(ICON_STAMP) ? fs.readFileSync(ICON_STAMP, 'utf8').trim() : '';
if (!iconHash) log('▷ 아이콘: 원본이 없어 건너뜀');
else if (iconHash === stamp) log('▷ 아이콘: 원본 그대로 — 건너뜀 (build-icons.js)');
else {
  run('아이콘 원본이 바뀜 → 아이콘 다시 만들기 (build-icons.js)', 'scripts/build-icons.js');
  fs.writeFileSync(ICON_STAMP, `${iconHash}\n`);
}

run('메타태그 · 구조화 데이터 (build-seo.js)', 'scripts/content/build-seo.js');
run('사이트맵 · RSS · robots.txt (build-sitemap.js)', 'scripts/content/build-sitemap.js');
run('검색 정보 검사 (check-seo.js)', 'scripts/check-seo.js');

const after = dirty();
const changed = [...after].filter(([f, h]) => before.get(f) !== h).map(([f]) => f)
  .concat([...before.keys()].filter((f) => !after.has(f))) // 실행으로 원래 상태(커밋본)와 같아진 파일
  .sort();
if (changed.length) {
  console.log(`\n바뀐 파일 ${changed.length}개 — 확인 후 커밋\n  ${changed.join('\n  ')}`);
  process.exit(3);
}
log('\n바뀐 파일 없음 — 생성 결과가 원고·데이터와 같음');
