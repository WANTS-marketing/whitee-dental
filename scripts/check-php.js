/* ==========================================================================
   PHP 5.6 검사 (2026-12-23) — build-ftp.js 가 실행 · 따로: node scripts/check-php.js [폴더 = dist-ftp]
   1) 항상: 파일 형식(BOM · 맨 앞 공백 · 닫는 태그 · UTF-8) + 5.6 에 없는 문법·함수를 스크립트로 찾기
   2) PHP 5.6 이 있으면: 모든 파일 php -l + 페이지를 실제로 실행해 경고·오류와 출력 확인
      찾는 순서: 환경변수(.env 도 됨) PHP56_BIN(php.exe 경로) → PATH 의 php(5.6 일 때만) → Docker php:5.6-cli(php -l 만)
   ========================================================================== */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFile } = require('child_process');

const walk = (dir, base = '') => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name), `${base}${e.name}/`) : [`${base}${e.name}`]));

/** PHP 코드만 남기기 — HTML · 문자열 내용 · 주석은 지움 */
function codeOnly(src) {
  let out = '';
  const re = /<\?(?:php\b|=)([\s\S]*?)(?:\?>|$)/g;
  // 문자열·주석 안의 닫는 태그에 걸리지 않게 먼저 비운다 (<?php 블록 안에서만)
  const blank = /<\?(?:php\b|=)|\?>|'(?:\\[\s\S]|[^'\\])*'|"(?:\\[\s\S]|[^"\\])*"|\/\*[\s\S]*?\*\/|(?:\/\/|#)(?:(?!\?>)[^\n])*/g;
  let inside = false;
  const clean = src.replace(blank, (m) => {
    if (m.startsWith('<?')) { inside = true; return m; }
    if (m === '?>') { inside = false; return m; }
    if (!inside) return m.includes('<?') ? m.replace(/[^<?=ph]/g, ' ') : m;
    return m[0] === "'" || m[0] === '"' ? "''" : ' ';
  });
  for (const m of clean.matchAll(re)) out += `${m[1]};\n`;
  return out;
}
const FORBIDDEN = [
  [/\?\?/, '?? 연산자'], [/\?->/, '?-> 연산자'], [/<=>/, '<=> 연산자'], [/\bfn\s*\(/, '화살표 함수'], [/\.\.\./, '펼치기(...)'],
  [/strict_types/, 'strict_types'], [/\bfunction\b[^{};]*\)\s*:\s*\??\\?\w+\s*[{;]/, '반환 타입'], [/function\s*&?\s*\w*\s*\([^)]*\b(?:int|float|string|bool|iterable|object|mixed)\s+&?\$/, '스칼라 타입'],
  [/function\s*&?\s*\w*\s*\([^)]*\?\s*\\?\w+\s+&?\$/, 'null 허용 타입'], [/\bnew\s+class\b/, '익명 클래스'], [/\bmatch\s*\([^)]*\)\s*\{/, 'match'], [/\]\s*=(?![=>])\s*\$?\w+[^;]*;/, null],
  [/\b(?:public|protected|private)\s+const\b/, 'const 접근 제한자'], [/\buse\s+[\w\\]+\\\{/, '묶음 use'], [/\bdirname\s*\([^()]*(?:\([^)]*\))?[^()]*,/, 'dirname 두 번째 값'],
  [/\b(?:random_int|random_bytes|intdiv|array_key_first|array_key_last|is_countable|str_contains|str_starts_with|str_ends_with|Throwable|JsonException|JSON_THROW_ON_ERROR)\b/, '7.0 이후 함수·상수'],
].filter(([, name]) => name);

function staticCheck(dir, files) {
  const bad = [];
  for (const f of files) {
    const buf = fs.readFileSync(path.join(dir, f));
    const src = buf.toString('utf8');
    if (buf[0] === 0xef && buf[1] === 0xbb) bad.push(`${f}: BOM 이 있음`);
    if (!/^<\?php\r?\n/.test(src)) bad.push(`${f}: 맨 앞이 <?php 가 아님`);
    if (!Buffer.from(src, 'utf8').equals(buf)) bad.push(`${f}: UTF-8 이 아님`);
    if (/\?>\s*$/.test(src)) bad.push(`${f}: 닫는 태그로 끝남`);
    const code = codeOnly(src);
    for (const [re, name] of FORBIDDEN) if (re.test(code)) bad.push(`${f}: PHP 5.6 에 없는 문법 — ${name}`);
  }
  return bad;
}

function findPhp() {
  const env = path.join(__dirname, '../.env');
  const fromEnv = process.env.PHP56_BIN || (fs.existsSync(env) ? (fs.readFileSync(env, 'utf8').match(/^PHP56_BIN=(.*)$/m) || [])[1] : '');
  for (const bin of [fromEnv && fromEnv.trim().replace(/^["']|["']$/g, ''), 'php'].filter(Boolean)) {
    const r = spawnSync(bin, ['-n', '-r', 'echo PHP_VERSION;'], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.startsWith('5.6.')) return { bin, version: r.stdout.trim() };
  }
  const d = spawnSync('docker', ['info'], { stdio: 'ignore', timeout: 20000 });
  return d.status === 0 ? { docker: true, version: '5.6 (Docker php:5.6-cli)' } : null;
}
const exec = (bin, args, cwd) => new Promise((done) => { execFile(bin, args, { cwd, maxBuffer: 1 << 26, encoding: 'utf8' }, (e, out, err) => done({ code: e ? e.code || 1 : 0, out, err })); });
async function each(list, fn) { // CPU 수의 절반만큼 동시에
  const q = [...list];
  await Promise.all(Array.from({ length: Math.max(2, os.cpus().length >> 1) }, async () => { while (q.length) await fn(q.shift()); }));
}

/** 돌려줌: { problems, method } */
async function checkPhp(dir) {
  const files = walk(dir).filter((f) => f.endsWith('.php')).sort();
  const problems = staticCheck(dir, files);
  const php = findPhp();
  if (!php) return { problems, count: files.length, method: `PHP 5.6 이 없어(로컬 · Docker) php -l 대신 금지 문법을 스크립트로만 검사 — ${files.length}개` };
  if (php.docker) {
    const r = spawnSync('docker', ['run', '--rm', '-v', `${dir}:/app:ro`, '-w', '/app', 'php:5.6-cli', 'sh', '-c', 'find . -name "*.php" -print0 | xargs -0 -n1 php -l 2>&1 | grep -v "^No syntax errors" ; true'], { encoding: 'utf8' });
    if (r.status !== 0) problems.push(`Docker 검사를 실행하지 못함: ${r.stderr.trim().slice(0, 200)}`);
    else if (r.stdout.trim()) problems.push(...r.stdout.trim().split('\n'));
    return { problems, count: files.length, method: `PHP ${php.version} php -l — ${files.length}개 + 금지 문법 검사` };
  }
  await each(files, async (f) => {
    const r = await exec(php.bin, ['-n', '-l', f], dir);
    if (r.code !== 0 || !/^No syntax errors/.test(r.out.trim())) problems.push(`${f}: php -l — ${(r.out + r.err).trim().slice(0, 200)}`);
  });
  const pages = files.filter((f) => !/^(?:inc|admin|setup)\//.test(f)); // DB · 로그인이 필요한 화면은 문법만
  await each(pages, async (f) => {
    const r = await exec(php.bin, ['-n', '-d', 'error_reporting=-1', '-d', 'display_errors=stderr', '-d', 'date.timezone=Asia/Seoul', path.basename(f)], path.join(dir, path.dirname(f)));
    const isMoved = /^header\('Location: /m.test(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (r.code !== 0 || r.err.trim()) problems.push(`${f}: 실행 오류 — ${r.err.trim().slice(0, 200)}`);
    else if (!isMoved && !/^<!DOCTYPE html>[\s\S]*<\/html>\s*$/.test(r.out)) problems.push(`${f}: 출력이 완전하지 않음`);
    else for (const m of r.out.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) try { JSON.parse(m[1]); } catch (e) { problems.push(`${f}: 출력된 JSON-LD 를 읽을 수 없음`); }
  });
  return { problems, count: files.length, method: `PHP ${php.version} 로 php -l ${files.length}개 + 페이지 ${pages.length}개 실제 실행 + 금지 문법 검사` };
}

module.exports = { checkPhp };
if (require.main === module) {
  checkPhp(path.resolve(process.argv[2] || path.join(__dirname, '../dist-ftp'))).then(({ problems, method }) => {
    console.log(`PHP 검사: ${method}`);
    if (problems.length) { console.error(`✖ ${problems.length}건\n  - ${problems.join('\n  - ')}`); process.exit(1); }
    console.log('문제 없음');
  });
}
