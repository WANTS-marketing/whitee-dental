/* ==========================================================================
   이용약관 · 개인정보처리방침 · 동의 문구 원고 → 화면 (2026-12-11)
     node scripts/content/md-to-legal.js        (build-all.js 가 함께 실행)
   원고: docs/content/terms-privacy.md — 문구는 원고 그대로 쓴다. [대괄호] 값(미정)도 그대로 화면에 나온다 → 확정되면 원고만 고쳐 다시 실행
     ## 0. 사업자 정보      → 검사만: assets/js/site-data.js 지점의 bizName · ceo · bizNo · tel · 주소(address + ' (' + addressNote + ')' — 푸터와 같은 표기)와 다르면 멈춤(종료 코드 1)
     ## 1. 이용약관          → terms.html                     <!-- legal:terms --> … <!-- /legal:terms -->
     ## 2. 회원가입 동의 항목 → member/join.html 동의 묶음     <!-- legal:join-agree --> (이용약관 '보기' = 1번 전문)
     ## 3. 상담 문의 동의    → 상담 폼 동의 문구(모든 폼 공통) <!-- legal:inquiry --> — faq/contact-write.html · index.html(빠른 질문 [보기] 팝업)
     ## 4. 개인정보처리방침  → privacy.html                   <!-- legal:privacy -->
     ## 게시 전 확인 메모    → 화면에 넣지 않음 (docs/HOSPITAL-CHECK.md 에 옮겨 둠)
   표 모양: 내용 줄이 1줄인 표는 세로(항목 | 값)로 바꿔 쓴다(좁은 화면·동의 상자용). 2줄 이상이면 그대로 가로 표
   상담 폼을 새로 만들면 동의 상자 안에 <!-- legal:inquiry --><!-- /legal:inquiry --> 를 두고 실행
   ========================================================================== */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../..');
const SRC = 'docs/content/terms-privacy.md';
const md = fs.readFileSync(path.join(ROOT, SRC), 'utf8').replace(/\r\n/g, '\n');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); // 본문용 (따옴표는 그대로)
const attr = (s) => esc(s).replace(/"/g, '&quot;'); // 속성값용
const die = (msg) => { console.error(`✖ ${msg}`); process.exit(1); };

/* ---------- 원고 나누기: ## 절 → ### 조항 → 블록(문단·목록·표) ---------- */
const parts = [];
for (const line of md.split('\n')) {
  const m = /^## (.+)$/.exec(line);
  if (m) parts.push({ title: m[1].trim(), lines: [] });
  else if (parts.length) parts[parts.length - 1].lines.push(line);
}
const part = (re) => parts.find((p) => re.test(p.title))?.lines || die(`원고에 '${re.source}' 절이 없음 (${SRC})`);

function articles(lines) {
  const out = [];
  let cur = { title: '', lines: [] };
  for (const l of lines) {
    const m = /^### (.+)$/.exec(l);
    if (m) { if (cur.title || cur.lines.some((x) => x.trim())) out.push(cur); cur = { title: m[1].trim(), lines: [] }; } else cur.lines.push(l);
  }
  if (cur.title || cur.lines.some((x) => x.trim())) out.push(cur);
  return out;
}

function blocks(lines) {
  const out = [];
  let para = null;
  let table = null;
  const endPara = () => { if (para) out.push({ t: 'p', text: para.join(' ') }); para = null; };
  const endTable = () => { if (table) out.push({ t: 'table', rows: table }); table = null; };
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, '');
    const t = l.trim();
    if (!t || /^-{3,}$/.test(t) || t.startsWith('>')) { endPara(); endTable(); continue; }
    if (t.startsWith('|')) {
      endPara();
      const cells = t.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
      if (!cells.every((c) => /^:?-+:?$/.test(c))) (table || (table = [])).push(cells);
      continue;
    }
    endTable();
    let m;
    if ((m = /^\s+- (.+)$/.exec(l))) { endPara(); out.push({ t: 'li', mark: '-', text: m[1], sub: true }); continue; }
    if ((m = /^- (.+)$/.exec(l))) { endPara(); out.push({ t: 'li', mark: '-', text: m[1] }); continue; }
    if ((m = /^(\d+)\. (.+)$/.exec(l))) { endPara(); out.push({ t: 'li', mark: `${m[1]}.`, text: m[2] }); continue; }
    (para || (para = [])).push(t);
  }
  endPara(); endTable();
  return out;
}

/* ---------- 블록 → HTML (줄 배열) ---------- */
function renderBlocks(list, { tableClass, caption }) {
  return list.flatMap((b) => {
    if (b.t === 'p') return [`<p>${esc(b.text)}</p>`];
    if (b.t === 'li') {
      const hide = b.mark === '-' ? ' aria-hidden="true"' : ''; // 번호(1.)는 읽어 주고 '-' 기호만 숨김
      return [`<p class="policy__li${b.sub ? ' policy__li--sub' : ''}"><span class="policy__mark"${hide}>${esc(b.mark)}</span>${esc(b.text)}</p>`];
    }
    const [head, ...body] = b.rows;
    const cap = caption ? `<caption class="sr-only">${esc(caption)}</caption>` : '';
    if (body.length === 1) {
      return [`<table class="${tableClass}">${cap}`, '  <tbody>',
        ...head.map((h, i) => `    <tr><th scope="row">${esc(h)}</th><td>${esc(body[0][i] ?? '')}</td></tr>`),
        '  </tbody>', '</table>'];
    }
    return [`<table class="${tableClass} ${tableClass}--grid">${cap}`,
      `  <thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>`, '  <tbody>',
      ...body.map((r) => `    <tr>${head.map((_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>`),
      '  </tbody>', '</table>'];
  });
}
const indent = (lines, n = 2) => lines.map((l) => (l ? ' '.repeat(n) + l : l));

/* 조항 제목 '제1조 (목적)' → { num: '제1조', name: '(목적)' } · '부칙' → { num: '', name: '부칙' } */
const splitTitle = (t) => { const m = /^(제\d+조)\s*(.*)$/.exec(t); return m ? { num: m[1], name: m[2] } : { num: '', name: t }; };

/* 약관·방침 페이지 본문: (머리말) + 목차 + 조항 섹션 */
function policyPage(arts, idPrefix, lead) {
  const named = arts.filter((a) => a.title);
  const ids = named.map((a) => { const n = /^제(\d+)조/.exec(a.title); return `${idPrefix}-${n ? n[1] : a.title === '부칙' ? 'addendum' : named.indexOf(a) + 1}`; });
  const out = [];
  if (lead.length) out.push(...renderBlocks(lead, { tableClass: 'policy__table' }).map((l) => l.replace(/^<p>/, '<p class="policy__lead">')));
  out.push('<nav class="policy-toc" aria-labelledby="policy-toc-title">',
    '  <h2 class="policy-toc__title" id="policy-toc-title">목차</h2>',
    `  <ol class="policy-toc__list policy-toc__list--articles" style="--toc-rows: ${Math.ceil(named.length / 2)}">`,
    ...named.map((a, i) => `    <li><a href="#${ids[i]}">${esc(a.title)}</a></li>`),
    '  </ol>', '</nav>');
  named.forEach((a, i) => {
    const { num, name } = splitTitle(a.title);
    out.push('', `<section class="policy__sec" id="${ids[i]}">`,
      `  <h2 class="policy__title">${num ? `<span class="policy__num">${esc(num)}</span>` : ''}<span>${esc(name)}</span></h2>`,
      ...indent(renderBlocks(blocks(a.lines), { tableClass: 'policy__table', caption: a.title })),
      '</section>');
  });
  return out;
}

/* ---------- 1. 이용약관 · 4. 개인정보처리방침 ---------- */
const termsArts = articles(part(/^1\.\s*이용약관/));
const privacyArts = articles(part(/^4\.\s*개인정보처리방침/));
const privacyLead = blocks(privacyArts.find((a) => !a.title)?.lines || []);
const termsHtml = policyPage(termsArts, 'terms', []);
const privacyHtml = policyPage(privacyArts, 'privacy', privacyLead);

/* ---------- 2. 회원가입 동의 (필수 4개 — 이 순서로 표시) ---------- */
const joinArts = articles(part(/^2\.\s*회원가입 동의/)).filter((a) => a.title);
const JOIN_ITEMS = [ // name = 폼 칸 이름(api.js signUp · socialSignUp, 동의 일시 agreements.*At)
  { match: /이용약관/, name: 'agreeTerms', doc: 'terms', aria: '이용약관 전문' },
  { match: /수집·이용/, name: 'agreePrivacy', aria: '개인정보 수집·이용 동의 내용' },
  { match: /공동 이용/, name: 'agreeShare', aria: '두 지점 간 회원정보 공동 이용 동의 내용' },
  { match: /14세/, name: 'agreeAge' },
];
const termsDoc = termsArts.filter((a) => a.title).flatMap((a) => [`<p class="legal-doc__art">${esc(a.title)}</p>`, ...renderBlocks(blocks(a.lines), { tableClass: 'join-agree__table', caption: a.title })]);
const joinHtml = ['<legend class="sr-only">약관 동의</legend>',
  '<label class="join-agree__all"><input type="checkbox" data-agree-all> <span>전체 동의</span></label>'];
for (const it of JOIN_ITEMS) {
  const art = joinArts.find((a) => it.match.test(a.title)) || die(`원고 '2. 회원가입 동의 항목'에 ${it.match.source} 항목이 없음`);
  const doc = it.doc === 'terms' ? termsDoc : renderBlocks(blocks(art.lines), { tableClass: 'join-agree__table', caption: art.title.replace(/^\[[^\]]+\]\s*/, '') });
  joinHtml.push('<div class="join-agree__item">',
    `  <label class="form__agree"><input type="checkbox" name="${it.name}" data-agree required> ${esc(art.title)}</label>`);
  if (doc.length) {
    joinHtml.push('  <details class="join-agree__more">', '    <summary>보기</summary>',
      `    <div class="join-agree__doc legal-doc" tabindex="0" aria-label="${attr(it.aria)}">`, ...indent(doc, 6), '    </div>', '  </details>');
  }
  joinHtml.push('</div>');
}

/* ---------- 3. 상담 문의 동의 ---------- */
const inquiryArt = articles(part(/^3\.\s*상담 문의 동의/)).find((a) => a.title) || die('원고 3번 상담 문의 동의 항목이 없음');
const inquiryHtml = renderBlocks(blocks(inquiryArt.lines), { tableClass: 'join-agree__table', caption: '상담 문의 개인정보 수집·이용 내용' });

/* ---------- 0. 사업자 정보 ↔ site-data.js 검사 ---------- */
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'assets/js/site-data.js'), 'utf8'), ctx);
const bizTable = blocks(part(/^0\.\s*사업자 정보/)).find((b) => b.t === 'table') || die("원고 '0. 사업자 정보' 표가 없음");
const fullAddress = (b) => (b.addressNote ? `${b.address} (${b.addressNote})` : b.address); // 푸터(common.js renderFooterBranches)와 같은 표기
const FIELD = { 상호: (b) => b.bizName, 대표자: (b) => b.ceo, 사업자등록번호: (b) => b.bizNo, '사업장 주소': fullAddress, 대표전화: (b) => b.tel };
const [bizHead, ...bizRows] = bizTable.rows;
const diffs = [];
bizHead.slice(1).forEach((branchName, col) => {
  const b = ctx.window.SITE.branches.find((x) => x.name === branchName);
  if (!b) { diffs.push(`site-data.js 에 '${branchName}' 지점이 없음`); return; }
  for (const r of bizRows) {
    const get = FIELD[r[0]];
    if (get && get(b) !== r[col + 1]) diffs.push(`${branchName} ${r[0]}: 원고 '${r[col + 1]}' ↔ site-data.js '${get(b) ?? ''}'`);
  }
});
if (diffs.length) die(`사업자 정보가 원고와 다름 — assets/js/site-data.js 를 원고대로 고친 뒤 다시 실행\n  ${diffs.join('\n  ')}`);

/* ---------- 파일에 쓰기 (표시 사이만 바꿈) ---------- */
let changed = 0;
function inject(file, key, lines) {
  const p = path.join(ROOT, file);
  const s = fs.readFileSync(p, 'utf8');
  const re = new RegExp(`(<!-- legal:${key} -->)[\\s\\S]*?\\n([ \\t]*)(<!-- /legal:${key} -->)`, 'g');
  let n = 0;
  const out = s.replace(re, (m, open, ind, close) => { n++; return `${open}\n${lines.map((l) => (l ? ind + l : l)).join('\n')}\n${ind}${close}`; });
  if (!n) die(`${file} 에 <!-- legal:${key} --> … <!-- /legal:${key} --> 표시가 없음`);
  if (out !== s) { fs.writeFileSync(p, out); changed++; console.log(`  ${file}`); }
}
inject('terms.html', 'terms', termsHtml);
inject('privacy.html', 'privacy', privacyHtml);
inject('member/join.html', 'join-agree', joinHtml);
inject('faq/contact-write.html', 'inquiry', inquiryHtml);
inject('index.html', 'inquiry', inquiryHtml);
console.log(`이용약관 ${termsArts.filter((a) => a.title).length}개 조항 · 개인정보처리방침 ${privacyArts.filter((a) => a.title).length}개 조항 · 가입 동의 ${JOIN_ITEMS.length}개 · 상담 동의 — ${changed ? `바뀐 파일 ${changed}개(위)` : '바뀐 파일 없음'} · 사업자 정보 원고와 같음`);
