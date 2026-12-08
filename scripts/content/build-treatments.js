/* ==========================================================================
   진료과목 6개 페이지·메뉴 만들기 — 데이터: assets/data/treatments.json (원고에서 생성: md-to-treatments.js)
   node scripts/content/build-treatments.js

   만드는 것 (모두 같은 데이터, 순서 = treatments.json 순서)
   1) treatment/{slug}.html 6개 — 원고 문장(h1·요약·포인트·기준·단계·FAQ)을 HTML 에 그대로 넣는다(검색엔진·AI 가 JS 없이 읽게)
      + title · description · canonical · og + MedicalWebPage · Dentist(창원점·마산점) 구조화 데이터
      '많이 묻는 질문'은 FAQ 데이터(faq.json)에서 화면이 불러온다 — treatments.json faq 는 원고 기록용(2026-12-08 FAQ 로 옮김), FAQPage 는 FAQ 페이지에만
      '지점 안내'(원고 '진료 연결' — 지점 탭·주소·전화·진료시간·버튼)만 화면에서 site-data.js 로 그린다(pages.js renderTreatmentPage)
   2) treatment/wisdom-scaling.html — 예전 주소 → wisdom-tooth.html 로 이동 (스케일링·사랑니 두 링크도 표시)
   3) components/header.html 진료과목 하위 메뉴(PC·모바일) — <!-- treatments:menu --> 표시 사이
   4) index.html 메인 진료안내 카드 — <!-- treatments:cards --> 표시 사이
   5) sitemap.xml 진료과목 주소 — <!-- treatments:sitemap --> 표시 사이
   ⚠️ 2026-12-08 실행 막음 — 진료과목 페이지 파일(treatment/*.html)을 직접 고쳐(사진 설명 alt · 사진 띠 등) 이 스크립트와 맞지 않음.
      실행하면 직접 고친 내용이 지워진다. 꼭 다시 만들어야 하면 차이를 확인한 뒤 `node scripts/content/build-treatments.js --force`
      ('많이 묻는 질문' 목록은 md-to-faq.js 가 따로 채우므로, --force 로 만든 뒤에는 md-to-faq.js 도 다시 실행)
   ========================================================================== */
if (!process.argv.includes('--force')) {
  console.error('build-treatments.js: 실행하지 않음 — 진료과목 페이지 파일(treatment/*.html)이 직접 수정되어 이 스크립트와 맞지 않습니다. 실행하면 수정 내용이 지워집니다.\n  꼭 실행해야 하면: node scripts/content/build-treatments.js --force (실행 뒤 node scripts/content/md-to-faq.js 도 다시)');
  process.exit(1);
}
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '../..');
const SITE_URL = 'https://wants-marketing.github.io/whitee-dental';
const TODAY = new Date().toISOString().slice(0, 10);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const write = (p, s) => fs.writeFileSync(path.join(ROOT, p), s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const jsonLd = (o) => `<script type="application/ld+json">\n${JSON.stringify(o, null, 2).replace(/</g, '\\u003c')}\n</script>`;

const DATA = JSON.parse(read('assets/data/treatments.json'));
const T = DATA.treatments;
// 지점 정보(주소·전화·진료시간) — site-data.js 를 그대로 읽는다(푸터·오시는길·히어로 진료시간 카드와 같은 값)
const sandbox = { window: {} };
vm.runInNewContext(read('assets/js/site-data.js'), sandbox);
const BRANCHES = sandbox.window.SITE.branches;

/** 표시 사이 내용 바꾸기 */
function replaceBetween(s, name, inner, file) {
  const re = new RegExp(`(<!-- ${name} -->)[\\s\\S]*?(\\s*<!-- /${name} -->)`, 'g');
  if (!re.test(s)) throw new Error(`${file}: <!-- ${name} --> 표시 없음`);
  return s.replace(re, (m, a, b) => `${a}\n${inner}${b}`);
}

/* ---------- 1) 페이지 ---------- */
const ICON_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9v11h13V9"/></svg>';

const dentistLd = () => BRANCHES.map((b) => ({
  '@type': 'Dentist',
  '@id': `${SITE_URL}/about/clinic.html#${b.id}`,
  name: b.fullName,
  url: `${SITE_URL}/about/clinic.html`,
  telephone: b.tel,
  address: { '@type': 'PostalAddress', streetAddress: b.address.replace(/^경상남도 창원시 /, ''), addressLocality: '창원시', addressRegion: '경상남도', addressCountry: 'KR' },
  openingHoursSpecification: (b.hours || []).filter((h) => /\d/.test(h.time)).map((h) => {
    const [opens, closes] = h.time.split(/[–~-]/).map((x) => x.trim());
    const days = /^평일|월/.test(h.label) ? ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] : /^토/.test(h.label) ? ['Saturday'] : [];
    return { '@type': 'OpeningHoursSpecification', dayOfWeek: days, opens, closes };
  }).filter((o) => o.dayOfWeek.length),
}));

function page(t) {
  const url = `${SITE_URL}/treatment/${t.slug}.html`;
  const tabs = T.map((x) => `            <li><a href="${x.slug}.html"${x.slug === t.slug ? ' aria-current="page"' : ''}>${esc(x.nameKo)}</a></li>`).join('\n');
  // 결정 기준 3칸 공통: 한 줄에 한 항목(흰 줄) — [아이콘] 글자. 아이콘: 검사 = 체크 / 선택지 = 오른쪽 화살표 / 질문 = Q
  const CRIT_ICON = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    option: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13.5 6l6 6-6 6"/></svg>',
    question: '<b aria-hidden="true">Q</b>',
  };
  const critList = (items, kind) => `<ul class="t-crit__list">${items.map((x) => `<li class="t-crit__item"><span class="t-crit__icon t-crit__icon--${kind}">${CRIT_ICON[kind]}</span><span class="t-crit__text">${esc(x)}</span></li>`).join('')}</ul>`;

  /* ---------- 추가 블록 (기존 상세 기반, treatments.json extras) ---------- */
  const X = t.extras || {};
  /* 이미지 칸: 자리표시(연한 회색 + '파일명 · 권장 크기')를 먼저 그리고, pages.js 가 assets/images/{file}.webp → .jpg → .png 를 찾아
     있으면 그 사진으로 바꾼다(없으면 자리표시 그대로 — 깨진 이미지 아이콘 없음). 파일 목록: docs/IMAGE-SLOTS.md */
  const slot = (s, alt = '', cls = '') => `<div class="t-slot${cls ? ` ${cls}` : ''}" style="aspect-ratio: ${s.ratio}" data-slot="${esc(s.file)}" data-slot-alt="${esc(alt)}"><span class="t-slot__ph" aria-hidden="true">${esc(s.name)} · ${esc(s.size)}</span></div>`;
  const photoStrip = X.photos ? `
        <!-- 추가 · 사진 띠 (기존 상세 기반, 원고 '추가 블록 — 사진 띠') -->
        <div class="t-photos"${X.photos.length > 2 ? ` style="--cols: ${X.photos.length}"` : ''}>
${X.photos.map((p) => `          <figure class="t-photo">${slot(p, "")}${p.caption ? `<figcaption class="t-photo__cap">${esc(p.caption)}</figcaption>` : ''}</figure>`).join('\n')}
        </div>
` : '';
  /* 이런 경우에도 상담해 보세요 — 가로형 카드 갤러리 (2026-11-30, Swiper 'Pagination progress' 방식 — assets/vendor/swiper/)
     [글자 탭 줄] → [진행 막대] → [카드 1장씩 넘김: 이미지 40% | 설명 60%] + 좌우 화살표(카드 양옆 바깥 — 공간이 없으면 카드 아래 가운데)
     카드 높이 = 가장 긴 카드 기준(768px 이하는 카드마다 내용만큼 — autoHeight) · 1024px 이하는 [이미지 위 | 설명 아래]
     동작: pages.js initTreatmentGallery · 모양: sub.css .t-gal · Swiper 파일은 갤러리가 있는 페이지에서만 불러옴(아래 head)
     게시: 아니요(네비게이션·자가혈)도 표시 + 안내 문구(note) — 병원 확인 대기(docs/HOSPITAL-CHECK.md #8) */
  const cases = X.cases || [];
  const caseSection = cases.length ? `
        <!-- 추가 · ${esc(X.casesTitle || '이런 경우에도 상담해 보세요')} (기존 상세 기반, 원고 '추가 블록') -->
        <section class="t-sec" id="t-cases" aria-labelledby="t-cases-title"><!-- 주소 #cases-N 으로 열면 N번 카드를 보여주고 이 섹션으로 이동(pages.js initTreatmentGallery — 예: 일반진료 틀니 → implant.html#cases-4) -->
          <h2 class="sr-only" id="t-cases-title">${esc(X.casesTitle || '이런 경우에도 상담해 보세요')}</h2><!-- 화면 제목은 2026-11-09 삭제(임플란트) — 두 페이지 같은 모양으로 화면낭독기용으로만 남김. 제목 문구는 원고 '### 추가 블록 — 이런 … 상담해 보세요' -->
          <div class="t-gal t-gal--${t.slug}" data-t-gal>
            <div class="t-gal__tabs" role="tablist" aria-label="상담해 볼 경우 선택">
${cases.map((c, i) => `              <button type="button" class="t-gal__tab" role="tab" id="t-case-tab-${i + 1}" aria-controls="t-case-panel-${i + 1}" aria-selected="${i === 0}"${i ? ' tabindex="-1"' : ''}>${esc(c.tab)}</button>`).join('\n')}
            </div>
            <div class="t-gal__progress" data-t-gal-progress></div>
            <div class="t-gal__frame">
              <div class="swiper t-gal__swiper" data-t-gal-swiper>
                <div class="swiper-wrapper">
${cases.map((c, i) => { const no = String(i + 1).padStart(2, '0'); return `                <div class="swiper-slide t-gal__slide" role="tabpanel" id="t-case-panel-${i + 1}" aria-labelledby="t-case-tab-${i + 1}"><div class="t-gal__card">
                  <div class="t-gal__media">${slot(c.image, '')}${c.illustrative !== false ? '<span class="t-gal__ill">이미지는 이해를 돕기 위한 예시입니다</span>' : ''}</div>
                  <div class="t-gal__body">
                    <span class="t-gal__num">${no}</span>
                    <h3 class="t-gal__title">${esc(c.titleMain).split(" / ").join("<br>")}${c.titleSub ? `<span class="t-gal__sub">${esc(c.titleSub)}</span>` : ''}</h3>
                    <p class="t-gal__desc">${esc(c.text).split(' / ').join('<br>')}</p>
                    <p class="t-gal__fits-title">이런 분이라면 상담해 보세요</p>
                    <ul class="t-gal__fits">${c.fits.map((f) => `<li>${CRIT_ICON.check}<span>${esc(f).split("//").join("<br>")}</span></li>`).join('')}</ul>
                    ${c.note ? `<p class="t-gal__note">${esc(c.note)}</p>` : ''}${c.link && c.linkHref ? `<a class="t-gal__link" href="${esc(c.linkHref)}">${esc(c.link)}</a>` : ''}
                    ${c.caseKey ? `<a class="t-gal__cases" href="../community/cases.html?category=${esc(c.caseKey)}">${esc(c.titleSub || c.tab)} 치료사례 보기 →</a>` : ''}
                  </div>
                </div></div>`; }).join('\n')}
                </div>
              </div>
              <button type="button" class="t-gal__arrow t-gal__arrow--prev" data-t-gal-prev aria-label="이전 항목"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button>
              <button type="button" class="t-gal__arrow t-gal__arrow--next" data-t-gal-next aria-label="다음 항목"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg></button>
            </div>
          </div>
        </section>
` : '';
  /* 안내 박스 (진료 포인트 바로 아래 — 2026-11-10 스케일링 '가글 마취'): #F8FAFD · 왼쪽 4px 파랑 선 · 라벨 14px 파랑 굵게 · 문장 17px (sub.css .t-guide — 하단 고지 .t-notice 와 다른 클래스) */
  const noticeBox = X.notice ? `
        <!-- 추가 · 안내 박스 — ${esc(X.notice.label)} (원고 '추가 블록 — 안내 박스') -->
        <aside class="t-guide" aria-label="${esc(X.notice.label)} 안내">
          <p class="t-guide__label">${esc(X.notice.label)}</p>
          <p class="t-guide__text">${esc(X.notice.text)}</p>
        </aside>
` : '';
  const labBlock = X.lab ? `
        <!-- 추가 · 기공센터 (기존 상세 공통 블록 F-02 기반, 원고 '추가 블록 — 기공센터') -->
        <section class="t-sec t-lab" aria-labelledby="t-lab-title">
          ${slot(X.lab, "", 't-lab__img')}
          <div class="t-lab__text">
            <span class="t-lab__label">${esc(X.lab.label)}</span>
            <h2 class="t-lab__title" id="t-lab-title">${esc(X.lab.title)}</h2>
            <p class="t-lab__body">${esc(X.lab.text)}</p>
          </div>
        </section>
` : '';
  /* 교정 장치 비교 — '검사부터 관리까지' 다음 독립 섹션 (치아교정, 2026-11-09 — 기존 상세 16 표 중 유형 · 겉보기 · 방문 간격만)
     표 하나로 [항목 열 160px | 장치 4열]: 맨 위 줄 = [섹션 제목 + 부제 | 장치 그림 4:3 + 이름 ×4] → 그림과 값 칸이 같은 세로줄
     폭 = 서브 레이아웃 컨테이너 폭(다른 섹션과 같음)
     표 값의 ' + ' 앞에서 줄바꿈(예: 치아색 브라켓 / + 은색 뚜껑 — 표시만, 모바일 카드는 한 줄)
     768px 이하 = 표를 숨기고 장치별 카드 세로 쌓기(그림 → 이름 → 항목 3줄) — 둘 중 하나만 보임(sub.css)
     단계 '링크 단계' 본문 끝에 '장치별 비교 보기 ↓' (pages.js: 부드럽게 스크롤)
     data-verified="false" = 병원 확인 전(docs/HOSPITAL-CHECK.md #14) — 화면에는 표시 */
  /* 장비 표 블록 — 치아교정 3D 디지털 시스템 · 심미치료 치아미백 장비·재료(2026-11-10, 2칸). 칸 수 = 장비 수(--cols)
     3D 디지털 시스템 (치아교정, 2026-11-09 — 기존 상세 05 기반, 2026-11-10 기존 홈페이지 명칭): 라벨(파랑) + 제목 + 소개 한 줄(모두 가운데)
     → 장비 3칸 표 [그림 4:3 + 이름 + 한 줄 설명, 가운데 정렬] — 위 2px 남색 · 아래 1px 선 · 칸 사이 세로선, 768px 이하 세로 쌓기(sub.css)
     위치: '치료를 결정하기 전 알아야 할 기준' 다음, '검사부터 관리까지' 앞 */
  // 2026-12-08: 치아교정 3D 디지털 시스템은 공통 블록으로 옮김 — treatments.json 에서 뺐고 데이터는 site-data.js SITE.digitalSystem,
  //   HTML 은 scripts/content/build-digital.js 가 씀. 이 스크립트를 --force 로 다시 돌리면 진료 페이지의 <section data-dsys> 껍데기가 사라지니 되살린 뒤 build-digital.js 실행
  const G = X.digital;
  const digitalSection = G ? `
        <!-- 추가 · ${esc(G.title)} (기존 상세 05 기반, 원고 '추가 블록 — 3D 디지털 시스템') -->
        <section class="t-sec t-digital" aria-labelledby="t-digital-title">
          <span class="t-digital__label">${esc(G.label)}</span>
          <h2 class="t-sec__title t-digital__title" id="t-digital-title">${esc(G.title)}</h2>
          <p class="t-digital__lead">${esc(G.text)}</p>
          <ul class="t-digital__list" style="--cols: ${G.items.length}${G.items.some((d) => d.treat) ? '; --rows: 4' : ''}">
${G.items.map((d) => `            <li class="t-digital__item">${slot(d.image, '')}<h3 class="t-digital__name">${esc(d.name)}</h3><p class="t-digital__text">${esc(d.text)}</p>${d.treat ? `<p class="t-digital__treat"><span class="t-digital__treat-label">검토하는 치료</span>${esc(d.treat)}</p>` : ''}</li>`).join('\n')}
          </ul>
        </section>
` : '';
  /* 비교 표 범용(2026-11-10): 행 이름 = D.rows(원고 '- 행:'), 값 = 칸마다 D.items[].values — 치아교정 장치 비교 · 일반진료 충치 치료 재료 비교 · 스케일링 잇몸 질환 단계
     값이 문장(20자 넘음)이면 .t-devices--text: 값 왼쪽 정렬 · 모바일 카드에서 항목 이름 위 · 값 아래. 제목이 길면(9자 이상) 왼쪽 위 칸에서 줄바꿈 허용(.t-devices__head--wrap) */
  const D = X.devices;
  const devText = D && D.items.some((d) => d.values.some((v) => v.length > 20));
  const deviceSection = D ? `
        <!-- 추가 · ${esc(D.title)} (기존 상세 기반, 원고 '추가 블록 — ${D.id === 't-devices' && D.rows[0] === '유형' ? '장치 비교' : '비교 표'}') -->
        <section class="t-sec t-devices${devText ? ' t-devices--text' : ''}" id="${esc(D.id)}" aria-labelledby="t-devices-title">
          <table class="t-devices__table">
            <caption class="sr-only">${esc(D.title)} — ${D.rows.map(esc).join(' · ')}</caption>
            <colgroup><col class="t-devices__col-label">${D.items.map(() => '<col>').join('')}</colgroup>
            <thead><tr><td class="t-devices__head${D.title.length > 8 ? ' t-devices__head--wrap' : ''}"><h2 class="t-sec__title" id="t-devices-title">${esc(D.title)}</h2>${D.sub ? `<p class="t-devices__sub">${esc(D.sub)}</p>` : ''}</td>${D.items.map((d) => `<th scope="col" data-verified="${d.verified}">${slot(d.image, '')}<span class="t-devices__name">${esc(d.name)}</span></th>`).join('')}</tr></thead>
            <tbody>${D.rows.map((label, r) => `<tr><th scope="row">${esc(label)}</th>${D.items.map((d) => `<td>${esc(d.values[r]).replace(/ \+ /g, '<br>+ ')}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
          <ul class="t-devices__cards">${D.items.map((d) => `<li class="t-devices__card" data-verified="${d.verified}">${slot(d.image, '')}<p class="t-devices__name">${esc(d.name)}</p><dl>${D.rows.map((label, r) => `<div><dt>${esc(label)}</dt><dd>${esc(d.values[r])}</dd></div>`).join('')}</dl></li>`).join('')}</ul>
          ${D.note ? `<p class="t-devices__note">${esc(D.note)}</p>` : ''}
        </section>
` : '';
  /* 단계 띠 (2026-11-10 일반진료 '신경치료 진행 과정' — 기존 상세 07): 라벨 · 제목 · 소개(가운데) → 번호 원을 가는 선으로 이은 가로 띠 [원 · 단계 이름 · 한 줄 설명]
     본문 칸이 좁으면(컨테이너 55rem 이하) · 모바일은 세로(원 왼쪽 · 글 오른쪽, 원 사이 세로선) — sub.css .t-flow */
  const F = X.flow;
  const flowSection = F ? `
        <!-- 추가 · ${esc(F.title)} (기존 상세 기반, 원고 '추가 블록 — 단계 띠') -->
        <section class="t-sec t-flow" aria-labelledby="t-flow-title">
          ${F.label ? `<span class="t-digital__label">${esc(F.label)}</span>` : ''}
          <h2 class="t-sec__title t-flow__title" id="t-flow-title">${esc(F.title)}</h2>
          ${F.text ? `<p class="t-digital__lead">${esc(F.text)}</p>` : ''}
          <ol class="t-flow__list" style="--n: ${F.items.length}">
${F.items.map((s, i) => `            <li class="t-flow__item"><span class="t-flow__no" aria-hidden="true">${i + 1}</span><div class="t-flow__body"><h3 class="t-flow__name">${esc(s.name)}</h3><p class="t-flow__text">${esc(s.text)}</p></div></li>`).join('\n')}
          </ol>
        </section>
` : '';
  const stepHtml = (s, i) => {
    const img = X.stepImage && X.stepImage.step === i + 1 ? X.stepImage : null;
    const L = X.stepLink && X.stepLink.step === i + 1 ? X.stepLink : null;
    const dev = (D && D.linkStep === i + 1 ? `<a class="t-step__link" href="#${esc(D.id)}" data-t-jump>${esc(D.link)}</a>` : '') + (L ? `<a class="t-step__link" href="${esc(L.href)}">${esc(L.text)}</a>` : '');
    const text = `<h3 class="t-step__title">${esc(s.title)}</h3><p class="t-step__body">${esc(s.body)}</p>${dev}`;
    return `            <li class="t-step${img ? ' t-step--media' : ''}"><span class="t-step__no" aria-hidden="true">${i + 1}</span><div${img ? ' class="t-step__media"' : ''}>${img ? `<div>${text}</div>${slot(img, img.alt)}` : text}</div></li>`;
  };
  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'MedicalWebPage', '@id': `${url}#page`, url, name: t.seoTitle, description: t.description, inLanguage: 'ko-KR', about: { '@type': 'MedicalProcedure', name: t.nameKo } },
      ...dentistLd(),
    ],
  };
  return `<!DOCTYPE html>
<html lang="ko" data-root="..">
<head>
  <!-- 이 파일은 scripts/content/build-treatments.js 가 만든다 — 문구는 docs/content/treatments-6-content.md(원고) → assets/data/treatments.json 에서 고칠 것 -->
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(t.seoTitle)}</title>
  <meta name="description" content="${esc(t.description)}">
  <meta name="naver-site-verification" content="9bc82b586e6aa173ce4c34f00fa7825fdf2832b1">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="화이트e치과">
  <meta property="og:title" content="${esc(t.seoTitle)}">
  <meta property="og:description" content="${esc(t.description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE_URL}/assets/images/og-image.jpg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="화이트e치과 창원점·마산점">
  <meta property="og:locale" content="ko_KR">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="../favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="icon" href="../assets/images/icons/icon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="../apple-touch-icon.png">
  <link rel="manifest" href="../site.webmanifest">
  <meta name="theme-color" content="#16233F">
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
${cases.length ? '  <link rel="stylesheet" href="../assets/vendor/swiper/swiper-bundle.min.css"><!-- 갤러리(Swiper 14.5.0, MIT) — 갤러리가 있는 페이지만. sub.css 보다 먼저(사이트 모양이 덮어씀) -->\n' : ''}  <link rel="stylesheet" href="../assets/css/variables.css">
  <link rel="stylesheet" href="../assets/css/common.css">
  <link rel="stylesheet" href="../assets/css/sub.css">
${cases.length ? '  <script src="../assets/vendor/swiper/swiper-bundle.min.js" defer></script>\n' : ''}  <script src="../assets/js/config.js" defer></script>
  <script src="../assets/js/site-data.js" defer></script>
  <script src="../assets/js/api.js" defer></script>
  <script src="../assets/js/include.js" defer></script>
  <script src="../assets/js/common.js" defer></script>
  <script src="../assets/js/pages.js" defer></script>
  ${jsonLd(ld)}
</head>
<body class="is-sub has-subnav no-hero" data-page="treatment"> <!-- no-hero: 상단 배너 없음 → 처음부터 흰 헤더, 본문은 헤더 아래 56px (common.css) -->
  <div data-include="header"></div>

  <main id="main">
    <!-- 서브 레이아웃: 가운데 단일 폭(최대 1200px) — 경로 · 제목 · 설명 → 같은 묶음 가로 탭(.sub-tabs) → 본문 (common.css '서브 레이아웃') -->
    <div class="sub-layout container">
      <div class="sub-body t-page">
        <div class="sub-head">
          <ol class="breadcrumb" aria-label="현재 위치">
            <li><a class="breadcrumb__home" href="../index.html" aria-label="홈">${ICON_HOME}</a></li>
            <li>진료과목</li>
            <li aria-current="page">${esc(t.nameKo)}</li>
          </ol>
          <p class="sub-head__title">${esc(t.nameKo)}</p><!-- 페이지 이름(제목 글자) — h1 은 아래 비주얼 박스 원고 문장 하나 -->
          <p class="sub-head__desc">${esc(t.description)}</p>
        </div>
        <nav class="sub-tabs" aria-label="진료과목 하위 메뉴" data-group="진료과목">
          <ul class="sub-tabs__list">
${tabs}
          </ul>
        </nav>

        <!-- 1. 비주얼 박스: 영문 라벨 + h1(원고 H1). 사진 = treatments.json image -->
        <div class="t-visual">
          <img class="t-visual__img${t.visualFlip ? ' t-visual__img--flip' : ''}" src="../assets/images/${esc(t.image)}" alt="">
          <div class="t-visual__text">
            <span class="t-visual__label">${esc(t.labelEn)}</span>
            <h1 class="t-visual__title">${t.h1Break && t.h1.startsWith(t.h1Break) ? `${esc(t.h1Break)}<br>${esc(t.h1.slice(t.h1Break.length).trim())}` : esc(t.h1)}</h1>
          </div>
        </div>

        <!-- 2. 요약 문단 -->
        <p class="t-summary${t.summaryCenter ? ' t-summary--center' : ''}">${(t.summaryBreaks || []).reduce((h, br) => h.replace(esc(br), `${esc(br)}<br class="only-desktop">`), esc(t.summary))}</p>

        <!-- 3. 화이트e치과 진료 포인트 (문장 끝 마침표는 화면에서 붙임 — 원고에는 없음) -->
        <section class="t-sec" aria-labelledby="t-points-title">
          <h2 class="t-sec__title t-sec__title--center" id="t-points-title">화이트e치과 진료 포인트</h2>
          <ol class="t-points">
${t.points.map((p, i) => `            <li class="t-point"><span class="t-point__no">${String(i + 1).padStart(2, '0')}</span><div class="t-point__body"><p class="t-point__text">${esc(p)}${/[.?!]$/.test(p) ? '' : '.'}</p></div></li>`).join('\n')}
          </ol>
        </section>
${noticeBox}${D && D.place === 'notice' ? deviceSection : ''}${photoStrip}
        <!-- 4. 치료를 결정하기 전 알아야 할 기준 -->
        <section class="t-sec" aria-labelledby="t-criteria-title">
          <h2 class="t-sec__title t-sec__title--center" id="t-criteria-title">치료를 결정하기 전 알아야 할 기준</h2>
          <div class="t-criteria">
            <div class="t-crit"><h3 class="t-crit__title">검사에서 확인할 것</h3><div class="t-crit__body">${critList(t.criteria.check, 'check')}</div></div>
            <div class="t-crit"><h3 class="t-crit__title">치료 선택지</h3><div class="t-crit__body">${critList(t.criteria.options, 'option')}${t.criteria.optionsNote ? `<p class="t-crit__note">${esc(t.criteria.optionsNote)}</p>` : ''}</div></div>
            <div class="t-crit"><h3 class="t-crit__title">이런 질문을 많이 하세요</h3><div class="t-crit__body">${critList(t.criteria.questions, 'question')}</div></div>
          </div>
        </section>

${digitalSection}${D && D.place === 'criteria' ? deviceSection : ''}
        <!-- 5. 검사부터 관리까지 (4단계 세로 타임라인) -->
        <section class="t-sec" aria-labelledby="t-steps-title">
          <h2 class="t-sec__title" id="t-steps-title">검사부터 관리까지</h2>
          <ol class="t-steps">
${t.steps.map(stepHtml).join('\n')}
          </ol>
        </section>

${flowSection}${D && D.place === 'steps' ? deviceSection : ''}
${caseSection}
        <!-- 6. 많이 묻는 질문 — FAQ 데이터(assets/data/faq.json · 관리자 FAQ)에서 불러옴: 분류 = 이 페이지 키 · 진료 페이지 노출 켜진 글 · 순서대로 앞 6개
             목록 HTML 은 scripts/content/md-to-faq.js 가 T-FAQ 표시 사이에 미리 써 둠(검색엔진용) → pages.js renderTreatmentFaq 가 데이터(관리자 수정 포함)와 다를 때만 다시 그림(아코디언 — 첫 번째만 열림). FAQPage 구조화 데이터는 FAQ 페이지에만(같은 질문 중복 방지, 2026-12-08)
             'FAQ 더보기' = FAQ 페이지 이 분류 탭 (전부 보여도 항상 표시) -->
        <section class="t-sec" aria-labelledby="t-faq-title">
          <h2 class="t-sec__title" id="t-faq-title">많이 묻는 질문</h2>
          <ul class="accordion t-faq" data-t-faq="${t.slug}">
            <!-- T-FAQ:START -->
            <!-- T-FAQ:END -->
          </ul>
          <p class="t-faq__more"><a class="btn btn--line" href="../faq/index.html?cat=${t.slug}">FAQ 더보기 <span aria-hidden="true">→</span></a></p>
        </section>
${labBlock}
        <!-- 7. 지점 안내 | 창원점 · 마산점 (원고 '진료 연결') — 지점 탭 + [주소 | 전화 | 진료시간 | 버튼]은 pages.js renderTreatmentPage 가 site-data.js 에서 그림
             담당 의료진은 표시하지 않음(의료진 변동 가능성, 2026-11-10 — specialties 는 데이터로만) -->
        <section class="t-sec t-connect" aria-labelledby="t-connect-title" data-t-connect>
          <h2 class="t-sec__title" id="t-connect-title">지점 안내 <span class="t-connect__sub">창원점 · 마산점</span></h2>
          <p class="t-connect__text">${esc(DATA.common.connectText)}</p>
          <div class="t-connect__box" data-t-connect-box></div>
        </section>

        <!-- 8. 하단 고지 (원고 공통 문구) — 의료진 검수일은 값이 있을 때만 -->
        <div class="t-notice">
          <p>${esc(DATA.common.notice)}</p>
${t.review && t.review.date ? `          <p>${esc(DATA.common.reviewLabel)}: ${esc(t.review.date)}${t.review.reviewer ? ` · ${esc(t.review.reviewer)}` : ''}</p>\n` : ''}        </div>
      </div>
    </div>
  </main>

  <div class="quick quick--float" data-include="quick" data-keep></div>
  <div data-include="footer"></div>
</body>
</html>
`;
}
T.forEach((t) => write(`treatment/${t.slug}.html`, page(t)));

/* ---------- 2) 예전 주소 wisdom-scaling.html → wisdom-tooth.html ---------- */
write('treatment/wisdom-scaling.html', `<!DOCTYPE html>
<html lang="ko" data-root="..">
<head>
  <!-- 예전 주소(사랑니·스케일링 한 페이지) — 2026-11-09 두 페이지로 나눔. scripts/content/build-treatments.js 가 만든다 -->
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>사랑니 발치 | 화이트e치과</title>
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="${SITE_URL}/treatment/wisdom-tooth.html">
  <meta http-equiv="refresh" content="0; url=wisdom-tooth.html">
  <link rel="icon" href="../favicon.ico" sizes="16x16 32x32 48x48">
  <link rel="icon" href="../assets/images/icons/icon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="../apple-touch-icon.png">
  <link rel="manifest" href="../site.webmanifest">
  <meta name="theme-color" content="#16233F">
  <link rel="stylesheet" href="../assets/css/variables.css">
  <link rel="stylesheet" href="../assets/css/common.css">
  <style>.moved { max-width: 520px; margin: 120px auto; padding: 0 24px; text-align: center; line-height: 1.8; } .moved a { color: var(--color-accent); font-weight: 600; text-decoration: underline; } .moved ul { margin-top: 16px; display: flex; justify-content: center; gap: 24px; }</style>
  <script>location.replace('wisdom-tooth.html' + location.hash);</script>
</head>
<body>
  <main class="moved">
    <p>사랑니·스케일링 안내가 두 페이지로 나뉘었습니다. 잠시 후 사랑니 발치 페이지로 이동합니다.</p>
    <ul>
      <li><a href="wisdom-tooth.html">사랑니 발치</a></li>
      <li><a href="scaling.html">스케일링</a></li>
    </ul>
  </main>
</body>
</html>
`);

/* ---------- 3) 헤더 진료과목 하위 메뉴 (PC·모바일) ---------- */
{
  let s = read('components/header.html');
  const items = (indent) => T.map((t) => `${indent}<li><a href="{{ROOT}}/treatment/${t.slug}.html">${esc(t.nameKo)}</a></li>`).join('\n');
  s = replaceBetween(s, 'treatments:menu', items('            '), 'header.html');
  s = replaceBetween(s, 'treatments:mnav', items('          '), 'header.html');
  write('components/header.html', s);
}

/* ---------- 4) 메인 진료안내 카드 ---------- */
{
  let s = read('index.html');
  const ARROW = '<span class="clinic-card__arrow" aria-hidden="true"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 3l5 5-5 5"/></svg></span>';
  const cards = T.map((t) => `          <a class="clinic-card clinic-card--${t.slug}" href="./treatment/${t.slug}.html">
            <span class="clinic-card__img img-ph"><img src="./assets/images/${esc(t.image)}" alt="${esc(t.imageAlt)}" loading="lazy"></span>
            <span class="clinic-card__body">
              <strong class="clinic-card__title">${esc(t.nameKo)}</strong>
              <span class="clinic-card__sub">${esc(t.cardSub)}</span>
            </span>
            ${ARROW}
          </a>`).join('\n');
  s = replaceBetween(s, 'treatments:cards', cards, 'index.html');
  write('index.html', s);
}

/* ---------- 5) sitemap ---------- */
{
  let s = read('sitemap.xml');
  s = replaceBetween(s, 'treatments:sitemap', T.map((t) => `  <url><loc>${SITE_URL}/treatment/${t.slug}.html</loc><lastmod>${TODAY}</lastmod></url>`).join('\n'), 'sitemap.xml');
  write('sitemap.xml', s);
}
console.log(`진료과목 ${T.length}개 페이지 + 예전 주소 이동 + 헤더 메뉴 + 메인 카드 + sitemap`);
