# 화이트e치과 홈페이지

화이트e치과의원 창원점 · 마산점 공식 홈페이지 (1차: 정적 화면)

- 소유: 화이트e치과의원 창원점 / 마산점 (제작·관리: WANTS-marketing)
- 저장소: https://github.com/WANTS-marketing/whitee-dental
- 시안 공유 주소: https://wants-marketing.github.io/whitee-dental/
- 최종 도메인(예정): whiteedental.co.kr — 오픈 시 연결 (`docs/HANDOVER.md` 참고)

## 기술 구성

- 순수 HTML / CSS / JavaScript (프레임워크·빌드 도구 없음)
- 폰트: Pretendard (jsDelivr CDN)
- 호스팅: GitHub Pages (GitHub Actions로 배포)
- 상담문의: 게시판형 — FAQ > 상담문의 = 목록(`faq/contact.html`) · 작성(`faq/contact-write.html`). github.io 는 **서버 없는 시안**(더미 JSON + 브라우저 저장), FTP 업로드본은 **PHP·MySQL 서버 저장**(2026-12-23, `docs/HANDOVER.md` '상담 문의 · 관리자 서버 기능'). 병원 메일 알림은 Web3Forms(**임시** — 운영에서는 서버 DB 저장으로 대체, 처리방침에 Web3Forms 없음 · `docs/API-SPEC.md` 2-1)
- 서버 연결: `docs/API-SPEC.md` 참고, `assets/js/api.js` 함수 안쪽만 교체 (특정 서비스에 묶이지 않음)

### 시안 확인용 더미 비밀번호

- 상담문의 목록(`faq/contact.html`)의 더미 상담 글 11건은 **비밀번호가 모두 `1234`** 입니다 (`assets/data/inquiries.json`)
- 새로 쓴 글·관리자 답변은 그 브라우저 탭에만 저장되고, 탭을 닫으면 더미로 돌아갑니다
- 관리자 화면 `admin/` 은 로그인 화면(`admin/login.html`)을 거칩니다. **시안이라 보안 기능이 아니며**, 주소에 `?mock=admin` 을 붙이면 통과합니다 — `admin/login.html?mock=admin`(아무 아이디·비밀번호) 또는 `admin/index.html?mock=admin`. 통과 후 `admin/index.html?mock=4` 처럼 예시 데이터 개수를 붙여 볼 수 있음. 관리자에서 바꾼 내용은 **이 브라우저에만** 저장되고(글 = localStorage, 사진 = IndexedDB) 같은 브라우저의 홈페이지에 바로 반영됩니다. 다른 기기에도 보이게 하려면 대시보드 '데이터 내보내기' zip 을 저장소에 반영 — `docs/HANDOVER.md` '서버 연결' · `docs/API-SPEC.md` 4-11 (실제 운영 시 서버 인증 필요 — 4-8). 회원 관리·관리자 계정도 같은 시연 방식 — 홈페이지 `member/join.html` 에서 가입하면 관리자 '회원 관리'에 바로 보이고, 정지·탈퇴하면 홈페이지 로그인이 안 됩니다. 실제 개인정보를 넣지 마세요 (API-SPEC 4-12·4-13)

## 로컬에서 실행하기

헤더·푸터를 `fetch`로 불러오기 때문에 **파일을 더블클릭하면 메뉴가 안 보입니다.** 로컬 서버로 열어 주세요.

```bash
# 1) 환경변수 파일 만들기 (처음 한 번)
cp .env.example .env        # 값 채우기 — .env 는 커밋되지 않음

# 2) 환경변수 → assets/js/config.js 생성
node scripts/build-config.js

# 3) 로컬 서버 실행 (아래 중 하나)
npx serve .                  # 또는 VS Code "Live Server" 확장
```

### 어떤 주소로 열어야 하나

모든 CSS·JS·컴포넌트 경로가 **상대경로**(`./assets/…`, 컴포넌트는 `{{ROOT}}/…`)라서 아래 두 방식 모두 똑같이 동작합니다. (404 나는 파일 없음 — 2026-11-05 확인)

| 서버 루트 | 여는 주소 |
|---|---|
| `whitee-dental` 폴더 (VS Code에서 이 폴더를 열고 Live Server, 또는 `npx serve .`) | `http://localhost:5500/` (serve 는 `:3000`) |
| 상위 폴더 (`회사` 폴더를 열고 Live Server) | `http://localhost:5500/whitee-dental/` |

※ 서버 루트와 주소가 안 맞으면(예: `whitee-dental` 폴더를 루트로 열고 `/whitee-dental/` 로 접속) 페이지 자체가 404 입니다.
※ `hero-01.jpg`·`branch-bar-bg.jpg` 등 일부 원본 사진은 아직 없어서 404 가 뜨고 `temp/` 임시 사진으로 대체됩니다 — 배포본도 같습니다.

### Live Server 로 볼 때 주의 (메가메뉴 배경이 빠지는 문제)

VS Code Live Server 는 `fetch` 로 불러오는 컴포넌트(`components/*.html`)에도 자동 새로고침 스크립트를 끼워 넣는데, `</body>` 가 없는 파일이면 **모든 `</svg>` 앞에 넣으면서 응답 길이는 1번만큼만 계산해 파일 끝이 잘립니다.** 그러면 헤더 뒷부분(메가메뉴 흰 패널 `.mega`·유틸 메뉴)이 사라져 로컬에서만 메가메뉴 배경이 빠져 보입니다.

그래서 각 컴포넌트 파일 맨 끝에 아래 한 줄이 있습니다. **지우지 말고, 새 컴포넌트를 만들 때도 끝에 넣어 주세요.** (`include.js` 가 삽입할 때 이 줄을 지우므로 화면·배포본에는 영향 없음)

```html
<template data-dev-trap></body></template>
```

### 내용 생성 → 업로드 순서

작업 순서 (2026-12-08) — **원고·데이터 수정 → build-all → 커밋·main 반영 → build-ftp → 업로드**

| 순서 | 할 일 | 명령 |
|---|---|---|
| 1 | 원고·데이터 수정 — FAQ 원고 `docs/content/faq-50.md`, 약관·개인정보 원고 `docs/content/terms-privacy.md`, 3D 디지털 시스템 `assets/js/site-data.js` `SITE.digitalSystem`, 아이콘 원본 `assets/images/favicon-source.png` 등 | — |
| 2 | 내용 생성 한 번에 — `md-to-faq.js` → `build-digital.js` → `build-encyclopedia.js` → `md-to-legal.js` → (아이콘 원본이 바뀌었을 때만) `build-icons.js` → `build-seo.js`(메타태그·구조화 데이터) → `build-sitemap.js`(sitemap·RSS·robots) → `check-seo.js`(검사). 끝나면 바뀐 파일 목록 출력 | `node scripts/build-all.js` |
| 3 | 바뀐 파일 확인 → develop 에 커밋 → main 에 반영(merge) · push | git |
| 4 | 업로드 폴더 만들기 — 시작할 때 build-all 을 다시 돌려, 생성 결과가 커밋되지 않았으면(작업 폴더에 커밋 안 된 파일이 있으면) '내용 생성 결과가 커밋되지 않음 — 커밋 후 다시 실행' 으로 멈춤. 지난번과 비교한 '올릴 파일 · 지울 파일' 출력 | `node scripts/build-ftp.js` |
| 5 | FTP 로 올리기 — 4 에서 나온 목록대로 (처음이면 `dist-ftp` 안 전체) | FTP 프로그램 |

- `build-treatments.js` 는 build-all 에 넣지 않는다(실행 막음 — 진료 페이지를 직접 고쳐 덮어쓰게 됨)
- 아이콘은 원본 해시를 `scripts/.icons-source.sha256`(git 에 올림)과 비교해 바뀌었을 때만 다시 만든다
- 개별 스크립트를 따로 돌려도 되지만, 업로드 전에는 build-all 결과가 커밋돼 있어야 build-ftp 가 진행된다

### 배포 때만 하는 작업과 로컬에서 똑같이 만들기

`.github/workflows/deploy.yml` 이 배포 때 하는 일입니다. 파일 합치기·변환(번들·압축)은 없습니다.
**main · develop 어느 쪽에 push 해도 두 브랜치를 모두 받아** main = 사이트 루트, develop = `develop/` 하위 주소로 함께 배포합니다 (주소·용도는 `docs/HANDOVER.md` '배포 주소').

1. `node scripts/build-config.js` — GitHub Secrets 값으로 `assets/js/config.js` 생성 (로컬은 `.env` 에서 읽음).
2. 배포 대상만 `_site/` 로 복사 — `index.html 404.html fee.html terms.html privacy.html favicon.ico apple-touch-icon.png site.webmanifest robots.txt sitemap.xml .nojekyll about treatment community faq encyclopedia member admin components assets` (`docs/`·`scripts/`·`README.md` 등은 올라가지 않음) — 두 브랜치 각각
3. develop 쪽만 `node scripts/build-preview.js _site/develop` — 모든 페이지에 noindex + 맨 위 '작업 중 미리보기' 띠(`assets/js/preview.js`)

배포본과 똑같은 결과물로 확인하고 싶을 때 (Git Bash):

```bash
node scripts/build-config.js
rm -rf _site && mkdir -p _site
cp -r index.html 404.html fee.html terms.html privacy.html favicon.ico apple-touch-icon.png site.webmanifest robots.txt sitemap.xml .nojekyll \
      about treatment community faq encyclopedia member admin components assets _site/
npx serve _site              # → http://localhost:3000/
```

(`_site/` 는 커밋되지 않습니다 — `.gitignore`)

## 폴더 구조

```
index.html                 메인
about/ treatment/ community/ faq/ encyclopedia/ member/   서브페이지
fee.html, terms.html, privacy.html   비급여 진료비용, 이용약관, 개인정보처리방침
admin/                     관리자 화면 (시안) — index.html(대시보드·상담문의·팝업 관리·공지·치과소식·치료사례·치과활동·FAQ) · login.html
inc/ setup/ admin/api.php   업로드본 서버 코드 (PHP 5.6 — 상담문의·관리자·설치). DB 접속 정보 inc/config.local.php 는 git 에 없음
components/                공통 헤더·푸터·퀵메뉴 (include.js가 삽입)
assets/css/                variables.css(디자인 토큰) · common.css · main.css(메인) · sub.css(서브 콘텐츠 블록) · admin.css
assets/js/
  site-data.js             지점 정보·의료진·SNS 주소  ← 병원 정보 수정은 여기서
  api.js                   데이터 함수 전부(게시판·상담문의·로그인 상태) — 서버 연결 때 바꾸는 파일 (docs/API-SPEC.md)
  api-consult.js           업로드본 전용 — 상담문의·관리자 로그인을 서버(PHP)에 연결 (build-ftp 가 api.js 끝에 붙임)
  inquiry.js               상담문의 목록·비밀번호 열람·내 문의 표시 (faq/contact.html)
  include.js               컴포넌트 삽입
  common.js                헤더·모바일 메뉴·퀵메뉴·아코디언 등 공통 동작
  main.js / pages.js / board.js   페이지별 동작
  popup.js                 메인 레이어 팝업 (index.html 전용 — 데이터 API.getPopups, 미리보기 ?mockPopup=N)
  admin-board.js           관리자 공통 게시판 틀(목록·필터·10개씩 페이지·등록/수정 폼·삭제 확인·게시·순서)
  admin-export.js          관리자 대시보드 데이터 내보내기 zip 만들기 (시연용 — 서버 연결 때 삭제)
  admin.js                 관리자 메뉴별 항목 정의(fields)·대시보드·로그인 확인 — 새 항목은 MENUS 의 fields 에 한 줄 추가
  config.js                자동 생성 (커밋 안 함)
assets/data/*.json         공지·사례·FAQ·문의 더미 데이터 · news.json + news/ = 치과소식(기존 사이트 치과스토리 88개)
assets/images/             이미지 (목록: assets/images/README.md) · temp/ = 임시 스톡 이미지(Pexels)
scripts/site.config.js     사이트 주소(SITE_URL) · 검색 허용 여부 · 소유 확인 값 · 기능 스위치(FEATURES) · 항상 차단(noindex) 목록 — 여기 한 곳
scripts/build-config.js    환경변수 → config.js
scripts/build-all.js       내용 생성 한 번에 (FAQ 원고 → 데이터 · 3D 디지털 시스템 블록 · 약관·개인정보 원고 → 화면 · 아이콘[원본이 바뀌었을 때만]) — 아래 '내용 생성 → 업로드 순서'
scripts/build-ftp.js       FTP 업로드 폴더 dist-ftp/ (main 기준 · HTML 원본을 PHP 5.6 으로 변환 = scripts/lib/php.js · 검사 scripts/check-php.js · 검색 차단 · 시안 코드 빼기 · 올릴 파일/지울 파일 목록)
scripts/content/           원고 → 데이터·HTML (md-to-faq.js · build-digital.js · build-encyclopedia.js · md-to-legal.js — build-all 이 실행 / build-treatments.js 는 실행 막음)
scripts/content/build-seo.js · build-sitemap.js  메타태그·구조화 데이터 / sitemap.xml·rss.xml·robots.txt (공용 함수 scripts/lib/seo.js, 검사 scripts/check-seo.js)
scripts/search-open.js     정식 오픈 때 검색 허용으로 바꾸기 (docs/HANDOVER.md '정식 오픈 시 할 일')
scripts/import/            기존 사이트 치과스토리 → 치과소식 가져오기 (docs/HANDOVER.md "기존 사이트 글 가져오기")
docs/                      배포·인수인계 문서
```

## 자주 하는 수정

| 하고 싶은 것 | 고칠 곳 |
|---|---|
| 전화번호·주소·진료시간 | `assets/js/site-data.js` + `index.html` ③ 지점 카드 + `faq/contact-write.html` 오른쪽 카드 |
| 의료진 추가·순서 | `assets/js/site-data.js` 의 `doctors` |
| SNS 주소 | `assets/js/site-data.js` 의 `social` |
| 색상·글자 크기 | `assets/css/variables.css` (색은 아래 '색 역할 규칙'대로) |
| 버튼·탭·입력칸 모서리 | `assets/css/variables.css` 의 `--radius-btn` (지금 4px) — 한 곳만 바꾸면 전체 적용 |
| 서브 본문 제목 아래 부제 (진료과목) | 각 진료과목 페이지 `.sub-head__desc` |
| 메뉴 | `components/header.html` (데스크톱·모바일 두 군데) |
| 서브페이지 가로 탭 줄(제목 아래 같은 묶음 메뉴 — 2026-11-30 왼쪽 사이드 메뉴 대신) · 단일 폭 컨테이너(최대 1200px) | 각 서브페이지 `<nav class="sub-tabs">` (같은 메뉴 묶음 페이지 모두 · 진료과목은 `scripts/content/build-treatments.js`) · 스타일 `common.css` '서브 레이아웃' |
| 서브 배너 문구(영문 라벨·슬로건) · 본문 맨 위 경로·페이지 제목 | 각 서브페이지 `.sub-visual` (대메뉴 묶음마다 같은 문구) · `.sub-head` |
| 서브 배너 사진 (공통 1장 + 병원소개·의료진 소개 예외) | `assets/images/banner-sub.jpg` 를 같은 이름으로 교체 (지정: `sub.css` `.sub-visual__bg`) · 어두운 막·위쪽 그라데이션도 한 값 · **병원소개** `assets/images/banner-clinic.jpg` · **의료진 소개** `banner-doctors.jpg` 만 예외 (`sub.css` `.sub-visual__bg--clinic` · `--doctors`) |
| 서브 배너 높이 (PC 화면 높이 60%·520~680px, 모바일 45%·최소 320px) | `common.css` '.has-subnav .sub-visual' (모바일은 768px 이하 반응형 쪽) |
| 서브페이지 시작 위치 (같은 대메뉴 안 이동 = 본문부터, 그 밖 = 배너 맨 위부터) | `assets/js/subnav-jump.js` (맨 위 설명에 규칙 정리) |
| FAQ (병원 원고 50문항 + 진료 페이지 원고 16문항) | `docs/content/faq-50.md` 고친 뒤 `node scripts/build-all.js`(= `node scripts/content/md-to-faq.js` 포함) → `assets/data/faq.json` + `faq/index.html` 구조화 데이터 + 진료과목 페이지 '많이 묻는 질문' 목록 |
| 페이지 제목 · 설명(검색 결과 문구) | `scripts/content/build-seo.js` `PAGES` 고친 뒤 `node scripts/build-all.js` (HTML `<head>` 의 SEO 표시 사이는 직접 고치지 않음) |
| 사이트 주소(도메인) | `scripts/site.config.js` `SITE_URL` 고친 뒤 `node scripts/build-all.js` |
| 치과 백과사전 (용어 120개) | `assets/data/encyclopedia.json` 고친 뒤(문장을 고친 용어에는 `"edited": true`, 맨 위 `updated` 날짜도) `node scripts/build-all.js` → `encyclopedia/` 121개 페이지. `encyclopedia/*.html` 은 직접 고치지 않음. 원본 `docs/content/encyclopedia-source.html` 과 개수·문장이 다르면 멈춤 |
| 이용약관 · 개인정보처리방침 · 회원가입 동의 4개 · 상담 폼 개인정보 동의 문구 | `docs/content/terms-privacy.md` 고친 뒤 `node scripts/build-all.js`(= `md-to-legal.js`) → `terms.html` · `privacy.html` · `member/join.html` 동의 묶음 · `faq/contact-write.html`·`index.html` 상담 동의(`<!-- legal:… -->` 사이). [대괄호] = 미정 값, 그대로 화면에 나옴. 사업자 정보(상호·대표자·사업자등록번호·대표전화·주소)는 `site-data.js` 지점 `bizName`·`ceo`·`bizNo`·`tel`·`address (addressNote)` 도 원고 0번 표와 같게 — 다르면 스크립트가 멈춤 (푸터가 이 값을 씀) |
| 공지 (시안) | `assets/data/*.json` |
| 비급여 진료비용 금액·항목·기준일·표 아래 문구 | **`assets/data/fee.json` 만** — 한 줄 = 항목 하나 `{ category(진료), name(구분), amount(숫자) }`, 금액 뒤 `~` 가 필요하면 `"from": true`, 화면·인쇄에서 뺄 행은 `"hidden": true`. 기준일 `baseDate`(`2026-12`)·`baseDateLabel`(`2026년 12월`)·`baseDateNote`(괄호 문구). 분류 칩 순서 = `categories`. 표 아래 안내 = `notes`, 그 맨 위 파란 한 줄 = `promo` (`lines` 를 쉼표로 잇고 `note` 는 앞 `*` 빼고 괄호로 — `promo` 를 지우면 그 줄만 사라짐). 화면 `fee.html` · `pages.js` `renderFeePage` · 스타일 `sub.css` '비급여 진료비용' (API-SPEC 4-4-1) |
| 상담문의 폼 칸·검사(비밀번호 4자리·내용 5자·링크 막기) | 각 폼 HTML (`faq/contact-write.html` · `treatment/*.html` 빠른상담 · `index.html` 빠른 상담문의) + `common.js` `inquiryForm` |
| 상담문의 목록(15개·지점 칩·모바일 카드형·내 문의) · 비밀번호 팝업 — 연결: 메뉴·가로 탭 상담문의 = 목록, 퀵메뉴·하단 바·FAQ 하단 상담문의 = 작성 | `assets/js/inquiry.js` · 스타일 `common.css` '상담 현황' · 팝업 `common.js` `UI.dialog` |
| 상담 데이터 저장 방식 (지금 더미 → 서버) | `assets/js/api.js` 상담문의 함수 8개 + `docs/API-SPEC.md` |
| 치료사례 | `assets/data/cases.json` — 지금 0건. 기존 사이트 14건은 이관하지 않음(병원이 게시 동의를 받은 사례만 관리자에서 새로 등록, HOSPITAL-CHECK #20). 시안 미리보기 `?mock=N`, 로그인 상태 `?login=1`(`?login=0` 해제) |
| 의료진 소개 페이지 사진 크롭(김영우 원장 구도 기준 — 얼굴 크기·정수리 높이 통일) | `assets/js/site-data.js` 각 원장 `staffCrop: { scale, x, y }` (scale = 사진 높이 ÷ 사진 칸 높이, x = 얼굴 가운데 가로 위치, y = 정수리 세로 위치 — 사진 대비 0~1). 메인 의료진 `photoScale`·`photoOffset*` 과 따로. 페이지 가로 배치(위쪽 묶음·원장 목록이 같은 가운데 단일 폭 최대 1200px)는 `common.css` '서브 레이아웃' `:is(.sub-layout, .doc-list)`. 약력은 3개 이하 1열, 4개 이상 2열(왼쪽 열을 위→아래로 먼저, 열 사이 48px — `pages.js` `CAREER_2COL_MIN` · `careerOf`), 행 수로 글자·간격 3단계(`.rows-s`·`.rows-m`·`.rows-l`, `common.css`), 768px 이하 항상 1열 16px |
| 의료진 나열 순서 | 의료진 소개 페이지 = `assets/js/site-data.js` 의 `doctorOrder`, 메인 의료진 = `mainDoctorOrder` (따로 관리) |
| 메인 히어로 슬라이드별 사진 위치·확대·인물 이름표 (PC) | `assets/js/site-data.js` 의 `heroSlides` (`pos` · `scale` · `origin` · `caption {name, role, x, y}`) — `main.js` `initHero` 가 적용. 모바일 사진 위치는 `main.css` 768px 이하 |
| 의료진 소개 지점 이동 버튼(화면 아래 [창원점 N][마산점 N]) · 지점별 묶음 | `assets/js/pages.js` `renderDoctorsPage` · `initDoctorBranchNav` (원장 수는 site-data.js 에서 자동) · 스타일 `common.css` '의료진 소개 — 소개 블록' · '의료진 소개 — 원장' · '지점 이동 버튼' |
| 의료진 소개 위 소개 블록(네이비 문구 · 원형 배지 · 하단 바 · 오른쪽 흑백 사진) | `about/doctors.html` `.doc-intro` — 사진은 임시 `tour-masan-04.jpg` (CSS 로 흑백) |
| 의료진 소개 약력 상자 색 | `variables.css` `--color-doctor-box` (지금 #F3F6FB 아주 옅은 파랑) |
| 의료진 소개 주요 진료 · 학회·학교 로고 | `assets/js/site-data.js` 각 원장 `focus` · `logos: [{ src, alt }]` (로고 파일은 `assets/images/`, 이름 줄 오른쪽 끝) |
| 약력 분류(학력·경력·학회 활동 — 메인 팝업 · 의료진 소개 공통) | `assets/js/site-data.js` `SITE.classifyCareer` · `isTraining`(연수·세미나) · `splitSociety` |
| 커뮤니티 게시판 목록·상세 (분류 칩·정렬·보기 방식·검색·페이지 번호·이전/다음글) | `assets/js/board.js` 맨 위 `BOARDS` (게시판별 분류·기본 보기·검색 대상) · 스타일 `common.css` '게시판 목록' — 한 페이지 12개(카드 4개 16개) |
| 게시판 조회수 | 지금 데이터에는 없음 — `api.js` 가 0 으로 채우고 모두 0 이면 화면에서 조회수 칸을 숨김. 서버 연결 때 `views` 값으로 (API-SPEC 4-7) |
| 치과소식 글 | `scripts/import/build-story.js` 로 생성 (분류 규칙·본문 정리도 여기) — 새 글은 서버 연결 후 게시판에서 |
| 의료진 사진 크기·위치 맞추기 (메인 의료진 · 의료진 소개 카드 공통 — 칸 아래 맞춤 + 같은 보정값) | `assets/js/site-data.js` 의 각 원장 `photoScale` · `photoOffsetY` · `photoOffsetX` (아래 '의료진 사진 보정') |

### 색 역할 규칙

| 색 | 변수 | 쓰는 곳 |
|---|---|---|
| 딥 네이비 `#16233F` | `--color-point` (옅은 면 `--color-point-soft`) | **면** — 블록·버튼 배경·선택 행 (주요 버튼, 공지 태그, 하단 메뉴 선택바) · 선(메가메뉴 열 위 선, 카드 hover 테두리)<br>**+ 고정된 라벨·번호·아이콘** — 섹션 라벨(NOTICE·STORY 포함), 분류 글자(치과소식 카드·글 보기), 선택 상태 글자(서브 가로 탭 현재 탭), 번호·불릿·화살표(흰 헤더 대메뉴 화살표, 치과소식 넘김 화살표) |
| 파랑 `#194EBF` | `--color-accent` | **강조 글자** — 타이틀 강조(`.text-point`, 메인 FAQ 타이틀의 'FAQ')<br>**진행 표시** — 페이지 점 현재 막대, 히어로 진행 단계, 치과소식 진행 바, 서브 가로 탭 현재 밑줄<br>**hover·링크·체크** — 헤더 메뉴 hover, 약력 보기 hover, 선택 목록 체크 등 |
| 창원 핑크 `#FD5B9B` · 마산 주황 `#FE6D33` · 지점 그라데이션 | `--color-changwon` · `--color-masan` · `--color-point-gradient(-v)` | **창원·마산 구분용만** — 지점 탭(메인 의료진·병원소개), 지점 카드, 의료진 진료과·지점 태그, 지점 바로가기, 퀵메뉴 지점 버튼, 지점 선택 토글, 선택 목록 지점 점 |

- **클릭해서 고르는 선택 상태(칩·보기 토글·탭·페이지 번호)는 `--color-accent` 면** — 선택 = 파랑 면 + 흰 글자·아이콘, hover = 옅은 파랑 테두리·글자, 눌림 = `--color-accent-hover` (게시판 분류 칩·보기 토글·페이지 번호, FAQ 카테고리). 고정 표시(공지 태그, 서브 가로 탭 현재 글자)는 네이비 그대로
- **예외: 플로팅 퀵메뉴 상담문의 버튼은 `--color-accent` 면 사용** — 파랑 면·테두리 + 흰 아이콘·글자, hover `--color-accent-hover` (페이지 점 현재 막대와 같은 파랑으로 맞춤, `common.css` `.quick__sns-btn--consult`)
- 사이트 강조는 중립색인 파랑으로 통일 — 지점 색을 강조에 쓰면 한 지점에 치우쳐 보인다
- 어두운 배경 위에서는 네이비·파랑 대신 흰색(+밑줄) — 예: 히어로 '49만원'
- 새로 색을 쓸 때 이 표에 맞춘다

### 의료진 사진 보정 (메인 의료진 섹션 · 의료진 소개 카드)

원장마다 촬영 거리가 달라 얼굴 크기가 다르게 보이면, `site-data.js` 의 원장 항목에 보정값을 넣습니다. 사진은 `assets/images/doctor-{영문 이름}-cut.png` (400×664, 흰 배경)입니다.

| 값 | 뜻 | 예 |
|---|---|---|
| `photoScale` | 사진 배율. 1 = 기본. 얼굴이 작아 보이면 키우고 커 보이면 줄입니다 | `1.1` (10% 키움), `0.85` (15% 줄임) |
| `photoOffsetY` | 위아래 이동, 사진 칸 높이 대비 %. `+` 아래로, `-` 위로. 정수리 선을 맞출 때 | `5` (칸 높이의 5% 아래로) |
| `photoOffsetX` | 좌우 이동, 사진 칸 높이 대비 %. `+` 오른쪽, `-` 왼쪽. 없으면 0 | `-3` |
| `photoHeadTop` | **의료진 소개만** — 사진 안 머리 위 끝 위치(사진 높이 대비 0~1). 이 값으로 머리가 약력 상자 위로 100px 나오게 사진 높이를 정한다(사진 칸 너비도 사진 비율대로 자동). 사진을 자르지 않으려고 이 페이지에서는 `photoScale`·`photoOffsetY`·`photoOffsetX` 를 쓰지 않음(메인 의료진에서만, 값은 그대로 둠). 사진을 바꾸면 다시 잴 것 | `0.08` |

```js
{ name: '이은주', ..., photo: 'doctor-lee-eunju.jpg', photoScale: 1.06, photoOffsetY: 4.8, ... }
```

새 사진을 넣었을 때 값 구하기 (사진 원본 400×664 기준 픽셀):

1. 사진에서 정수리 위치 `t`, 턱 끝 위치 `c` 를 잽니다 (위에서부터 px).
2. `photoScale = 225 ÷ (c − t)` — 모든 원장의 '정수리 ~ 턱' 높이를 225px 로 맞춥니다.
3. `photoOffsetY = (0.07 − 1 + photoScale × (1 − t ÷ 664)) × 100` — 정수리를 사진 칸 위에서 7% 선에 맞춥니다.
4. 메인에서 확인하고 눈으로 조금씩 다듬습니다. 사진 아래 끝·좌우 끝은 자동으로 흐리게 녹고, 옆 사람과 어깨가 조금 겹쳐도 괜찮습니다.

사진이 아직 없으면 (`-cut.png` 파일 없음) 회색 인물 실루엣이 보이고 보정값은 쓰이지 않습니다.

## 환자 사진 규칙 (2026-11-09)

- **실제 환자의 치료 전·후 사진은 저장소에 넣지 않는다.** 이 저장소는 공개(public)이고 GitHub Pages 로 그대로 배포되므로, 저장소에 들어간 파일은 화면에서 가려도 주소로 누구나 열 수 있다. 커밋했다가 지워도 git 이력에 남는다
- 기존 사진 보관(이관하지 않음 — 인수인계 때 병원에 돌려줄지 삭제할지 결정): 저장소 밖 `자료/치료사례/`(기존 사이트 14건 BEFORE·흐림 미리보기) · `자료/기존사이트-치료사례/`(원본 합본 · AFTER 원본) · `자료/기존상세/orthodontics/before-after/`(기존 교정 상세 14쌍). `.gitignore` 에 `assets/images/cases/`
- 운영: 사진은 서버의 비공개 저장소에 두고, 로그인·게시 동의(`consentChecked`)를 확인한 요청에만 기한 있는 주소로 내려준다 — `docs/API-SPEC.md` '치료사례'
- 진료 안내용 그림(갤러리·장치·3D 진단 등)은 치아 모형·3D 그림·스톡 이미지만. 실제 환자 얼굴·구강 사진은 쓰지 않는다(`docs/IMAGE-SLOTS.md`)
  - 예외(2026-11-10, 병원 결정): 치아교정 갤러리 7장(`assets/images/treatment/orthodontics/ortho-case-*.jpg`)은 병원 제공 구강 사진(얼굴 없음)을 사용 — 변경 요청이 오면 교체. 공개 저장소라 교체하더라도 git 이력에는 남는다

## 서브페이지 문구 출처

진료과목·치과소개·오시는길 문구는 기존 사이트(whiteedental.co.kr) 내용을 정리한 `화이트e치과 리뉴얼 콘텐츠 정리.docx` (2026-10-30) 를 기준으로 작성했습니다. 병원 확인 전 문구이므로 오픈 전 검수가 필요합니다.

## 남은 TODO

코드 전체에서 `TODO` 를 검색하면 병원 확인이 필요한 항목이 나옵니다.
(이벤트 기간, FAQ 답변, 정호석 대표원장 진료과 표기, 비급여 비용표, 개인정보처리방침 전문, 이미지·로고 등)

---

© 화이트e치과의원 창원점 / 마산점. All rights reserved.
