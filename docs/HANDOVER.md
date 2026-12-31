# 인수인계 · 진행 기록

## 소유·계정

| 항목 | 내용 |
|---|---|
| 소유 | 화이트e치과의원 창원점 / 마산점 |
| GitHub 저장소 | `WANTS-marketing/whitee-dental` (Public — GitHub Pages 무료 배포 조건). 조직에서 바로 만들었으므로 Transfer 단계 없음 |
| 호스팅 | GitHub Pages (시안 공유 → 최종 배포까지 동일) |
| 문의 폼 서비스 | Web3Forms — **임시(시안 확인용), 운영에서는 서버 DB 저장으로 대체** (2026-12-11 — 개인정보처리방침에 Web3Forms 국외 이전 조항이 없음. API-SPEC 2-1 '운영 방식') |
| 키 보관 위치 | GitHub 저장소 Secrets (`WEB3FORMS_ACCESS_KEY`). 값은 이 문서에 쓰지 않는다 |

## 도메인

- **기존 도메인 whiteedental.co.kr 사용 예정 (업체 명의), 오픈 시 연결**
  - apex(`@`)는 **A 레코드**, `www`는 **CNAME** (`wants-marketing.github.io`)
  - **기존 MX 레코드 유지**
  - **도메인 관리 계정 확인 필요** (구매처·로그인 계정·담당자)
- 현재 이 도메인에서 기존 사이트가 운영 중 → **오픈 전까지 DNS 변경 금지**
- 갱신일: 미확인 / 자동 갱신 여부: 미확인 ← 도메인 관리 계정 확인 시 기록
- 연결 절차: `docs/DEPLOYMENT.md` "도메인 연결"
- **기존 주소 이어받기:** 기존 사이트 치과스토리 글(`/bbs/board.php?bo_table=story&wr_id=N`)은 `404.html` 이 새 주소(`community/news-view.html?id=story-N`)로 자동 이동시킨다.
  글마다 기존 번호는 `assets/data/news.json` 의 `wrId`·`legacyUrl`. 다른 게시판(공지 등)을 옮기면 같은 방식으로 404.html 에 추가

## 배포 주소 (2026-12-07 — develop 하위 주소 함께 배포)

| 주소 | 브랜치 | 용도 |
|---|---|---|
| https://wants-marketing.github.io/whitee-dental/ | `main` | **확정본** — 병원에 보여 주는 기준 화면 |
| https://wants-marketing.github.io/whitee-dental/develop/ | `develop` | **작업 중 미리보기** — 검색 제외(noindex), 화면 맨 위 '작업 중 미리보기 · 확정본 보기 →' 띠 |

- main · develop 어느 쪽에 push 해도 `.github/workflows/deploy.yml` 이 **두 브랜치를 모두 받아** main 을 루트, develop 을 `develop/` 에 넣어 한 번에 배포 → 두 주소가 함께 갱신
- 워크플로 파일은 **두 브랜치에 똑같이** 있어야 함 (한쪽만 예전 파일이면 그쪽 push 때 `develop/` 이 사라짐)
- GitHub 설정: Settings → Environments → `github-pages` → Deployment branches 에 **main · develop 둘 다** 허용 (develop push 로도 배포하므로)
- develop 전용 처리는 배포 때만 — `scripts/build-preview.js` 가 `develop/` 의 모든 페이지에 noindex 메타 + `assets/js/preview.js`(띠)를 넣음. main 에는 들어가지 않음
- 관리자 시연 데이터(localStorage·IndexedDB)는 주소별로 따로 — develop 은 저장 이름 앞에 `dev:` · 사진 저장소 `witee-admin-dev` (`api.js` `NS`). 같은 브라우저에서도 develop 에서 고친 내용이 확정본에 섞이지 않음
- `robots.txt` 에 develop 을 따로 막지 않음: `/whitee-dental/robots.txt` 는 사이트 맨 위(도메인 루트)가 아니라 검색엔진이 읽지 않는다 → 페이지마다 noindex 메타로 막음
- 관리자 주소: 확정본 `…/whitee-dental/admin/login.html?mock=admin` · 미리보기 `…/whitee-dental/develop/admin/login.html?mock=admin`
- **상담 폼: develop 은 전송 차단** (2026-12-07) — `/develop/` 주소에서는 Web3Forms 로 보내지 않음(`api.js` `isPreview` → `isDeliveryReady` false · `notifyByEmail` 생략). 입력 검사는 main 과 같고, 폼 버튼 아래·접수 뒤 화면에 '미리보기 화면에서는 실제로 접수되지 않습니다'. main 확정본은 지금처럼 실제 전송(키가 있을 때)
- **정식 도메인 연결 시 develop 하위 주소는 뺀다** — 워크플로에서 'develop 받기' · 'develop/ 에 복사' · '미리보기 표시' 단계를 지우고 트리거를 main 만으로 (미리보기가 필요하면 별도 비공개 주소로)

## FTP 업로드 (병원 서버 · Apache, 2026-12-07)

> 접속 정보(호스트·계정·비밀번호)는 이 문서·저장소에 적지 않는다 — 따로 전달받아 보관

**서버 환경 (2026-12-23):** Apache 2.4.46 (Unix) · PHP 5.6.40 · MySQL 5.5.30 — 업로드본의 PHP 는 이 버전에서 돌아가는 문법만 쓴다

**업로드본 = PHP (2026-12-23):** 저장소 원본은 HTML 그대로(github.io 시안 · 로컬 미리보기)이고, `build-ftp.js` 가 HTML 원본에서 PHP 로 변환해 `dist-ftp/` 를 만든다 (변환 규칙 `scripts/lib/php.js`)

- ⚠️ **서버에서 PHP 파일을 직접 고치면 다음 업로드 때 덮어써진다** — 고칠 것은 저장소의 HTML·원고에서. **최종 인계 후에는 PHP 결과물이 기준**(그 뒤로는 build-ftp 로 다시 만들어 올리지 않는다)
- 페이지 `.html` → `.php`, 사이트 안 링크(메뉴 · 푸터 · 카드 · 백과사전 · JS 가 만드는 링크 포함)도 `.php`
- 각 페이지 맨 위 `$page`(제목 · 설명 · 경로 · 항상 차단 여부 · 스키마) → `inc/` 를 불러옴: `config.php`(사이트 주소 · 검색 허용 · 소유 확인 값 · DB 설정 자리는 주석) · `schema.php`(병원·지점 공용 구조화 데이터) · `head.php`(메타태그 · JSON-LD) · `header.php` · `quick.php` · `footer.php`(= 저장소 `components/`)
- PHP 검사 `scripts/check-php.js` — build-ftp 가 자동 실행. PHP 5.6 이 있으면(`.env` 의 `PHP56_BIN` 에 php.exe 경로 · PATH 의 php · Docker `php:5.6-cli` 순서) `php -l`, 없으면 5.6 에 없는 문법을 스크립트로만 찾고 그렇게 했다고 표시한다. Windows 용 5.6.40 은 windows.php.net 의 archives 에서 받을 수 있음(설치 없이 압축만 풀면 됨)
- 서버에 있는 `index_old.php` 는 건드리지 않는다 (업로드본에 없고 '지울 파일' 목록에도 나오지 않음)
- PHP 로 바뀐 뒤 **첫 업로드**: '지울 파일'에 예전 `.html` 페이지와 `components/` 가 나온다 → 서버에서 지운다. 남겨 두어도 `.htaccess` 가 `.php` 로 보내지만 헷갈리지 않게 지우는 편이 좋다. **`assets/data/news/*.html`(치과소식 본문)은 지우지 말 것**

작업 순서 (2026-12-08) — **원고·데이터 수정 → build-all → 커밋·main 반영 → build-ftp → 업로드**

| 순서 | 할 일 | 명령 |
|---|---|---|
| 1 | 원고·데이터 수정 — FAQ 원고 `docs/content/faq-50.md`, 3D 디지털 시스템 `assets/js/site-data.js` `SITE.digitalSystem`, 아이콘 원본 `assets/images/favicon-source.png` 등 | — |
| 2 | 내용 생성 한 번에 — `md-to-faq.js` → `build-digital.js` → `build-encyclopedia.js` → `md-to-legal.js` → (아이콘 원본이 바뀌었을 때만) `build-icons.js` → `build-seo.js`(메타태그·구조화 데이터) → `build-sitemap.js`(sitemap·RSS·robots) → `check-seo.js`(검사). 끝나면 바뀐 파일 목록 출력 | `node scripts/build-all.js` |
| 3 | 바뀐 파일 확인 → develop 에 커밋 → main 에 반영(merge) · push | git |
| 4 | 업로드 폴더 만들기 — 시작할 때 build-all 을 다시 돌려, 생성 결과가 커밋되지 않았으면(작업 폴더에 커밋 안 된 파일이 있으면) '내용 생성 결과가 커밋되지 않음 — 커밋 후 다시 실행' 으로 멈춤. 지난번과 비교한 '올릴 파일 · 지울 파일' 출력 | `node scripts/build-ftp.js` |
| 5 | FTP 로 올리기 — 4 에서 나온 목록대로 (처음이면 `dist-ftp` 안 전체) | FTP 프로그램 |

- `build-treatments.js` 는 build-all 에 넣지 않는다(실행 막음 — 진료 페이지를 직접 고쳐 덮어쓰게 됨)
- 아이콘은 원본 해시를 `scripts/.icons-source.sha256`(git 에 올림)과 비교해 바뀌었을 때만 다시 만든다
- 개별 스크립트를 따로 돌려도 되지만, 업로드 전에는 build-all 결과가 커밋돼 있어야 build-ftp 가 진행된다

자세히

1. 원고·데이터를 고친 뒤 `node scripts/build-all.js` — 바뀐 파일 목록이 나오면 확인 후 develop 에 커밋
2. 올릴 내용을 **main 에 먼저 반영**(develop → main merge · push). 업로드 스크립트는 작업 폴더가 아니라 git 의 `main` 을 읽는다 (지금 브랜치에 main 에 없는 커밋이 있으면 경고)
3. **DB 접속 정보** — `inc/config.local.php.example` 을 `inc/config.local.php` 로 복사해 채워 둔다(커밋 안 됨). build-ftp 가 있으면 `dist-ftp/inc/` 에 넣고, 없으면 경고한다. 병원 메일 알림(Web3Forms)은 업로드본에서 쓰지 않는다
4. `node scripts/build-ftp.js` 실행 → 먼저 build-all 확인(커밋 안 된 파일이 있으면 멈춤) → `dist-ftp/` 가 새로 만들어짐 (실행할 때마다 비우고 다시). '검사 통과' 와 '바뀐 파일 — 올릴 파일 · 지울 파일' 목록 확인
   - 서버에서 지울 파일은 `ftp-delete-list.txt`(저장소 맨 위, git 에 안 올림)에도 폴더별로 저장 — '폴더째 삭제 가능' · 남겨야 할 파일 '주의' 표시. 지울 파일이 없으면 예전 목록을 그대로 둔다(맨 위 날짜 확인). 서버에서 다 지웠으면 이 파일도 지울 것
   - 목록 기준 = 지난번 build-ftp 실행 때 저장한 `scripts/.ftp-manifest.json`(git 에 안 올림). 만들고 올리지 않았다면 다음 목록이 어긋남 — 기록이 없거나 어긋났을 때는 `--since <지난 업로드 때 main 커밋>` 으로 git 비교
5. FTP 프로그램으로 **`dist-ftp` 폴더 안의 파일·폴더들**을 서버 웹 루트(예: `public_html/`, `www/` — 호스팅마다 다름)에 올린다. `dist-ftp` 폴더 자체를 올리지 않는다(주소가 `/dist-ftp/…` 가 됨)
   - `.htaccess` 는 점(.)으로 시작하는 숨김 파일이라 FTP 프로그램에서 안 보일 수 있음 → 숨김 파일 표시를 켜고 함께 올릴 것
   - 다시 올릴 때 서버에서 지워진 파일은 자동으로 지워지지 않는다 → 이름이 바뀐 파일이 있으면 서버의 예전 파일을 지울 것

`dist-ftp/` 에 들어가는 것 · 빠지는 것 (`scripts/build-ftp.js` 맨 위 INCLUDE · EXCLUDE)

- 넣음: 페이지(원본 이름, 업로드본은 `.php` — `index.html` · `404.html` · `fee.html` · `terms.html` · `privacy.html` · `about/` · `treatment/` · `community/` · `faq/` · `encyclopedia/` · `member/`), `inc/`(생성 — `components/` 대신), `assets/`, `favicon.ico` · `apple-touch-icon.png` · `site.webmanifest`, `robots.txt`, `.htaccess`(생성), 서버 코드 `inc/`(상담 문의·관리자) · `admin/`(로그인 필수, 상담문의 메뉴만) (2026-12-23)
- 뺌: 설치 화면 `setup/` — 서버 설치가 끝나 기본으로 넣지 않는다(2026-12-23). 다시 설치할 때만 `node scripts/build-ftp.js --with-setup`, 끝나면 서버에서 `setup/` 삭제
- 뺌: 시안 전용 코드·데이터 — `demo:start ~ demo:end` 구간(`?mock=` · 브라우저 저장 · '시안 화면입니다'), 시안·시연 메모 주석, `admin-export.js` · `inquiries.json` · `members.json` · `_dummy` 글 · `config.js`. 남아 있으면 build-ftp 검사에서 멈춘다
- 뺌: `assets/js/preview.js`(develop 미리보기 띠), `docs/` · `scripts/` · `README.md` · `.github/` · `.nojekyll`, `sitemap.xml` · `rss.xml`(검색 차단 중에는 제외 — 검색 허용으로 바꾸면 자동으로 들어감)
- 뺌: 안 쓰는 이미지 — 퀵바 아이콘 5개(`icons/quick-*.png`), `promise-lab.jpg`, `temp/` 중 쓰는 곳 없는 것(`hero-bg` · `hero-03-event-implant` · `visual-general`)과 같은 이름의 실제 사진이 있어 안 쓰이는 임시 사진(자동)
- **검색 차단(정식 오픈 전):** `robots.txt` 를 전체 금지(`Disallow: /`)로 바꾸고 `inc/config.php` `SEARCH_OPEN` 을 `false` 로 → 모든 페이지에 `<meta name="robots" content="noindex, nofollow">`. 저장소(main)의 파일은 그대로이고 업로드본에만 들어감
  - 정식 오픈(검색 허용) 때: `node scripts/search-open.js` — 순서는 아래 '정식 오픈 시 할 일'
- `.htaccess`: 첫 화면 `index.php` → `index.html` 순서, 예전 `.html` 주소 → 같은 이름의 `.php` 로 301(그 `.php` 가 있을 때만), `inc/` 직접 접근 차단(`inc/.htaccess` — 상담 화면이 부르는 `inc/api/inquiry.php` 하나만 `inc/api/.htaccess` 로 허용), 404 → `/404.php`(기존 사이트 `/bbs/board.php?bo_table=story…` 주소 이동도 여기서), http → https 이동은 **주석 처리** — 인증서 적용(https 로 정상 접속) 확인 후 주석 해제
- 빈 이미지 칸(사진이 아직 없는 칸)의 자리표시 글자(파일명 · 권장 크기)는 **업로드본에서만 숨김** — `sub.css` 끝에 `.t-slot__ph { visibility: hidden; }` 추가. 회색 칸은 남고, 사진을 넣으면 그대로 채워짐. 저장소·github.io 에서는 글자가 보임(어떤 파일을 넣을지 확인용)
- 아이콘: 원본 `assets/images/favicon-source.png` 를 바꾼 뒤 `node scripts/build-all.js`(원본이 바뀌었을 때만 `build-icons.js` 실행 · 직접 `node scripts/build-icons.js` 도 가능) → `favicon.ico`(16·32·48) · `apple-touch-icon.png`(180) · `assets/images/icons/icon-192.png` · `icon-512.png` · `site.webmanifest` 다시 생성(Node 만 있으면 됨). 원본은 업로드본에 넣지 않음

## 기존 사이트 글 가져오기 (치과스토리 → 치과소식, 2026-11-05)

- 원본: https://whiteedental.co.kr/bbs/board.php?bo_table=story — 공개된 글 88개 전부 (게시판 상단 'Total 96건'은 삭제된 글이 포함된 카운터. 목록 7페이지는 비어 있고 wr_id 1·5·91 이후는 '글이 존재하지 않습니다')
- 다시 가져오기: `cd scripts/import && npm install` → `npm run fetch` (원본 HTML → `raw/`, 1초 간격) → `npm run build` (이미지 받기·줄이기 + 데이터 생성)
  - 받은 원본 이미지는 `scripts/import/cache/` (커밋 안 함, 약 1.6GB). 없으면 다시 받는다
  - 생성물: `assets/data/news.json`(목록) · `assets/data/news/story-N.html`(본문) · `assets/images/news/N/`(이미지, 가로 최대 1200px · 썸네일 720px)
  - 생성물을 직접 고치면 다시 build 할 때 덮어쓴다 → 고칠 것은 `build-story.js` 규칙(분류 CATEGORY_RULES, 본문 정리)으로
- 분류는 제목 키워드로 자동(진료안내·치료정보·임플란트·틀니·치아교정·병원소식). 지점(branch)은 제목만으로 정할 수 없어 모두 'both'
- 본문 정리: 글꼴·크기·색 인라인 스타일과 빈 문단 삭제, 굵게·색 강조 → `<strong>`, 밑줄 → `<mark>`(형광펜), 이미지 링크(view_image) 제거. 원래 글처럼 가운데 정렬
- 본문 문구는 기존 사이트 그대로 — 의료광고 심의 기준 검토는 별도

## 기존 사이트에서 옮긴 자료

### 치료사례 (시술 전후) — 기존 사례는 이관하지 않음 (2026-11-10)

- 기존 홈페이지 갤러리 게시판의 '시술 전후' 14건은 **새 사이트로 이관하지 않는다.** 병원이 환자 게시 동의를 받은 사례만 관리자 화면에서 새로 등록한다 (HOSPITAL-CHECK #20)
- 2026-11-06에 옮겨 왔던 데이터(`assets/data/cases.json` 14건)와 가져오기 스크립트(`scripts/import/fetch-gallery.js` · `build-gallery.js` · `raw/gallery/list.json`)는 2026-11-10 삭제했고, git 이력에서도 지웠다(사진 · 사례별 기간 · 내용 포함)
- 지금 `assets/data/cases.json` 은 빈 목록(`[]`) → 치료사례 목록 0건, 메인 치료사례 섹션 숨김, 관리자 치료사례 탭은 빈 상태 문구. 시안 미리보기는 `?mock=N`(예시 사례)
- 기존 사진은 저장소 밖에만 보관: `자료/치료사례/` · `자료/기존사이트-치료사례/` · `자료/기존상세/orthodontics/before-after/` — 병원에 돌려줄지 삭제할지는 인수인계 때 결정
- [ ] 병원 확인: 새로 등록할 사례의 사진 게시 동의(환자 동의서) · 의료광고 심의 필요 여부 · 지점(창원 · 마산)

### 비급여 진료비용 수가표 (A4 스캔 12장) — 2026-11-08

> **2026-12-18 교체됨** — 병원 제공 비급여 수가표(창원점·마산점 동일, 20항목)로 `fee.json` 전체 교체. 아래 스캔본 503행 데이터와 `assets/images/fee/` 압축본 24개는 저장소에서 삭제(git 이력에 남음 · 원본은 저장소 밖 `자료/기존사이트-비급여/`), 화면의 '원본 수가표 보기'·수가명 검색·'금액 표기 항목만'도 삭제. 아래는 이전 기록

- 원본 페이지: https://whiteedental.co.kr/bbs/content.php?co_id=pay (페이지 CSS `background-image` 로 들어간 A4 스캔 이미지 12장, 각 1241×1755)
- 업로드 시기: **2025년 2월** (이미지 폴더 `/data/editor/2502/`, 파일 이름 시각 1738829957~67 = 2025-02-06) → 화면 기준일 '2025년 2월' (`fee.json` `baseDateLabel`)
- 원본 보관: 저장소 밖 `자료/기존사이트-비급여/` (`fee-NN-원본파일명.jpg` = 원본 페이지 순서 + 원본 페이지 HTML). 오픈 후 기존 서버가 사라지므로 병원 자료와 함께 따로 백업
- 사이트에는 압축본만: `assets/images/fee/fee-NN.jpg`(1241px, 약 290KB) + `fee-NN-thumb.jpg`(360px) — 공개 자료라 저장소에 올림
- **원본 페이지에서 11·12번 이미지 순서가 뒤바뀌어 있음** (10번 끝 WELEE035 → 12번 첫 행 WELEE036, 12번 끝 N8T005 → 11번 첫 행 N8T006). 사이트·`fee.json` 은 표가 이어지는 순서(page 1~12)로 정리 — 원본 12번 = page 11, 원본 11번 = page 12
- 텍스트로 옮김: 이미지를 한 장씩 읽어 `assets/data/fee.json` 503행 (코드·수가명·상세구분·적용단위·금액). **금액이 적힌 행은 61개뿐**, 나머지는 원본도 금액 칸이 비어 있음(화면 '–'). 범위 금액(최소~최대) 없음, 원본에 비고 칸 없음
  - 대조: 이미지별 행 수(표 가로 격자선 자동 집계) = json 행 수 12장 모두 일치 · 금액 칸 전체(코드+금액 칸 확대본)를 이미지와 다시 대조해 61개 모두 일치 · 읽기 애매해 '확인필요'로 둔 칸 0개
  - page 11 첫 행(N8T006 소견서(보험회사 제출용) 발급)이 원본 이미지에 **같은 행이 두 번 인쇄**되어 있음 → json 에는 두 행 모두 두고 첫 행에 `duplicate: true`, 화면에는 한 번만 (화면 502개 항목)
  - 글자 판독: 코드의 `N5I…`(영문 I)·`N7O…`(영문 O)는 확대해서 숫자 1·0 과 모양이 다른 것을 확인. 'Class II/III Elastic', 'FR II/III' 은 원본 글꼴에서 I 와 l 이 같아 보여 로마 숫자 II·III 으로 적음
  - **화면 기본값 (2026-11-08)**: '금액 표기 항목만' 체크가 기본으로 켜짐(61개) — 끄면 전체 495개. 분류 칩 숫자도 체크·검색 기준
  - **내부 관리용으로 보이는 7행 숨김** (`fee.json` `hidden: true`, 데이터는 남김 · 화면·인쇄 제외 · 모두 금액 없음): 000000 GBR F/U 체크 · NNNNN hole R/F · SCRPIPT scrp · 11111111 bite ck · 22222222 지그바이트 체크 · ADFASDFAS 상태 ck · DDDDS Polishing. 이름이 뜻 있는 CEMENT(cement type) · IMPEXT(발치) · RM0001~RM0006(contact 수정·fracture 등 재제작 사유) 은 그대로 표시
  - 원본 표기 그대로 둔 것(오타로 보여도 고치지 않음): Wire Temprary · Metal Braket · Resin braket · Tongue clib · Bite oring · 아테로케어/아트로케어 · 같은 이름 다른 코드(Hyrax R.P.E N6L070·N6L091, 치근단 촬영 N7O030·N7O031, Re-Tie N6K170·N6L229 등)

| 원본 순서 | 원본 주소 | 화면 page | 사이트 파일 | 행 수 | 금액 있는 행 |
|---|---|---|---|---|---|
| 1 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829957_1311.jpg | 1 | `assets/images/fee/fee-01.jpg` | 41 (머리글 제외) | 4 |
| 2 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829957_2108.jpg | 2 | `assets/images/fee/fee-02.jpg` | 42 | 5 |
| 3 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829957_6829.jpg | 3 | `assets/images/fee/fee-03.jpg` | 42 | 6 |
| 4 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829958_3193.jpg | 4 | `assets/images/fee/fee-04.jpg` | 42 | 2 |
| 5 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829958_4213.jpg | 5 | `assets/images/fee/fee-05.jpg` | 42 | 13 |
| 6 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829958_4901.jpg | 6 | `assets/images/fee/fee-06.jpg` | 42 | 3 |
| 7 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829959_2476.jpg | 7 | `assets/images/fee/fee-07.jpg` | 42 | 0 |
| 8 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829959_5898.jpg | 8 | `assets/images/fee/fee-08.jpg` | 42 | 0 |
| 9 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829959_8184.jpg | 9 | `assets/images/fee/fee-09.jpg` | 42 | 1 |
| 10 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829960_5517.jpg | 10 | `assets/images/fee/fee-10.jpg` | 42 | 16 |
| 11 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829967_2018.jpg | 12 | `assets/images/fee/fee-12.jpg` | 42 | 5 |
| 12 | https://whiteedental.co.kr/data/editor/2502/759a746f884d7c6e38f1db49e42847ac_1738829967_7662.jpg | 11 | `assets/images/fee/fee-11.jpg` | 42 | 6 |

## 사용한 외부 서비스·라이브러리

| 이름 | 용도 | 라이선스·조건 | 계정 |
|---|---|---|---|
| Pretendard (jsDelivr CDN) | 웹폰트 | SIL Open Font License 1.1 (상업 사용 가능) | 없음 |
| Web3Forms | 상담문의 메일 발송 — **임시, 운영에서는 서버 저장으로 대체**(서버 연결 시 제거) | 무료 플랜 월 250건 | 미정 |
| GitHub Pages / Actions | 호스팅·배포 | Public 저장소 무료 | WANTS-marketing |
| 카카오맵 지도 퍼가기 (API 키 없음) | 병원소개 ③오시는길 지도 — 코드 붙여넣을 위치: `about/clinic.html` 의 `▼▼▼ [창원점]/[마산점] 카카오맵` 주석 | 카카오맵 이용약관. 지도 로드 시 방문자 정보가 카카오로 전송됨 → 개인정보처리방침 반영 필요 | 없음 (퍼가기 코드 생성에 카카오 로그인 필요할 수 있음) |
| 네이버 지도 단축 링크 | 병원소개 ③오시는길 "네이버 지도로 보기" 버튼 (창원 naver.me/FY3f3LdP · 마산 naver.me/xWTYEspr) | 링크만 사용 | 없음 |
| Pexels 스톡 이미지 | 임시 이미지 | Pexels License (아래 표) | 없음 |
| 아이콘 (인라인 SVG) | 메뉴·진료 아이콘·SNS | 이 프로젝트에서 직접 그림 | — |
| uiverse.io — [elijahgummer/bright-chicken-11](https://uiverse.io/elijahgummer/bright-chicken-11) | 오른쪽 플로팅 퀵메뉴 [인스타그램][블로그] 버튼 hover 효과(빛 지나가기·바깥 링) — Tailwind 를 순수 CSS 로 바꿔 `assets/css/common.css` 퀵메뉴 부분에 적용 | MIT License (상업 사용·수정 가능, 저작권·라이선스 고지 유지) | 없음 |
| uiverse.io — [doniaskima/nervous-wombat-2](https://uiverse.io/doniaskima/nervous-wombat-2) | 하단 지점 바로가기 바(창원점·마산점 칸) hover 줄무늬 채우기 — 지점 색 4칸 줄무늬가 위·아래에서 맞물림, mix-blend-mode 제외하고 순수 CSS 로 `assets/css/common.css` 에 적용 | MIT License (상업 사용·수정 가능, 저작권·라이선스 고지 유지) | 없음 |
| [Swiper](https://swiperjs.com) **14.5.0** (2026-11-27 배포, npm `swiper@14.5.0`) — 저장소에 직접 보관 `assets/vendor/swiper/` (`swiper-bundle.min.js` · `swiper-bundle.min.css` · `LICENSE`, 파일은 손대지 않음) | 진료과목 '이런 경우에도 상담해 보세요' 가로형 카드 갤러리(임플란트·치아교정·심미치료·일반진료) — 'Pagination progress' 방식(진행 막대 + 좌우 화살표 · 키보드 · a11y). 갤러리가 있는 페이지만 불러옴(`build-treatments.js` 가 head 에 넣음). 설정: `pages.js` `initTreatmentGallery`, 모양: `sub.css` '.t-gal' | MIT License (상업 사용·수정 가능, `LICENSE` 파일 함께 보관) | 없음 |

## 이미지 출처 (작업하며 계속 기록)

### 임시 이미지 — `assets/images/temp/` (2026-11-02 추가)

실제 병원 사진을 받기 전, 디자인 확인용으로 넣은 스톡 이미지입니다. **실제 사진이 오면 교체 대상입니다.**

- 출처: Pexels (https://www.pexels.com) — 다운로드 주소 `images.pexels.com/photos/{ID}/`
- 라이선스: [Pexels License](https://www.pexels.com/license/) — 상업적 사용 무료, 출처 표기 의무 없음, 수정 가능.
  금지: 이미지 자체를 그대로 판매, 사진 속 인물이 병원·제품을 보증하는 것처럼 표현, 상표·로고로 사용
- ⚠️ 의료진·환자·원내 사진처럼 **실제 병원을 대표하는 것처럼 보일 수 있는 사진은 오픈 전 반드시 실제 사진으로 교체** (의료광고·소비자 오인 방지)
- 치료사례의 예전 스톡 더미 사진은 지웠습니다. 기존 사이트 '시술 전후' 14건은 이관하지 않습니다 (2026-11-10, 위 '기존 사이트에서 옮긴 자료')

| 파일 (assets/images/temp/) | Pexels 사진 ID | 촬영자 | 라이선스 |
|---|---|---|---|
| hero-01.jpg | [3779713](https://www.pexels.com/photo/3779713/) | Andrea Piacquadio | Pexels License |
| hero-02.jpg | [3845625](https://www.pexels.com/photo/3845625/) | Pexels 페이지에서 확인 | Pexels License |
| hero-03-event-implant.jpg | [6502306](https://www.pexels.com/photo/6502306/) | cottonbro studio | Pexels License |
| hero-bg.jpg, tour-*-01/05 (temp/og-image.jpg 도 — 실제 og-image.jpg 는 2026-12-07 병원 로고 디자인으로 교체) | [6812453](https://www.pexels.com/photo/6812453/) | Pavel Danilyuk | Pexels License |
| doctors-bg.jpg, tour-*-04/01 | [8459996](https://www.pexels.com/photo/8459996/) | Pexels 페이지에서 확인 | Pexels License |
| branch-bar-bg.jpg, tour-*-05/03 | [305568](https://www.pexels.com/photo/305568/) | Pexels 페이지에서 확인 | Pexels License |
| clinic-implant.jpg | [6502340](https://www.pexels.com/photo/6502340/) | cottonbro studio | Pexels License |
| clinic-aesthetic.jpg | [12474261](https://www.pexels.com/photo/12474261/) | Pexels 페이지에서 확인 | Pexels License |
| clinic-orthodontics.jpg | [5524021](https://www.pexels.com/photo/5524021/) | Anna Avilova | Pexels License |
| clinic-wisdom-scaling.jpg, visual-wisdom-scaling.jpg(본문·공지 더미), tour-*-06 | [6812456](https://www.pexels.com/photo/6812456/) | Pavel Danilyuk | Pexels License |
| visual-general.jpg(치과소개 본문) | [5355715](https://www.pexels.com/photo/5355715/) | Tima Miroshnichenko | Pexels License |
| clinic-general.jpg | [33359445](https://www.pexels.com/photo/33359445/) | Marta Branco | Pexels License |
| visual-intro.jpg(진료과목 본문·공지 더미), news-dummy-04.jpg | [12745979](https://www.pexels.com/photo/12745979/) | Esma Karagoz | Pexels License |
| news-dummy-01.jpg | [3845767](https://www.pexels.com/photo/3845767/) | Anna Shvets | Pexels License |
| news-dummy-02.jpg | [5355720](https://www.pexels.com/photo/5355720/) | Tima Miroshnichenko | Pexels License |
| news-dummy-03.jpg | [6627424](https://www.pexels.com/photo/6627424/) | kaboompics.com | Pexels License |
| tour-*-02/03, tour-*-04/02 | [30902075](https://www.pexels.com/photo/30902075/) · [4269276](https://www.pexels.com/photo/4269276/) | Duy Tân Đại học · Cedric Fauntleroy | Pexels License |

### 실제 화면에 쓰는 스톡 사진 — `assets/images/` (temp 아님)

| 파일 | 출처 | 촬영자 | 라이선스 |
|---|---|---|---|
| clinic-implant.jpg (메인 진료안내 임플란트 카드 — 2026-11-06 교체, 7200×4066 → 1600×904) | 제공 자료 `자료/메인페이지/pc0040716569.jpg` — **출처·라이선스 확인 필요** (구매한 스톡 이미지인지, 웹 사용 범위) | 확인 필요 | 확인 필요 |
| clinic-wisdom-scaling.jpg (메인 진료안내 사랑니·스케일링 카드 — 2026-11-06 교체, 4200×4200 PNG → 1600×1600 JPG) | 제공 자료 `자료/메인페이지/스케일링.png` — **출처·라이선스 확인 필요** | 확인 필요 | 확인 필요 |
| clinic-general.jpg (메인 진료안내 일반치료 카드 — 2026-11-06 교체, 6800×5100 → 1600×1200) | 제공 자료 `자료/메인페이지/cb1700001631.jpg` — **출처·라이선스 확인 필요** | 확인 필요 | 확인 필요 |
| hero-02.jpg (메인 히어로 2번 — 2026-11-06) | 병원 제공 진료 상담 사진 `2.의료진/환자상담/진료상담(1).JPG` 를 참고 이미지(`자료/서브/hero-2참고이미지.png`) 구도대로 넓게 자름 (3000×1247 — 원장님 얼굴이 사진 가로 약 60%, PC 화면 가로 60~85%) | 병원 | 병원 제공 |
| clinic-orthodontics.jpg (메인 진료안내 치아교정 카드 — 2026-11-06 교체, 6000×3375 PNG 에서 왼쪽 흐린 부분 빼고 1.2:1 로 잘라 1600×1333 JPG) | 제공 자료 `자료/메인페이지/pc0040589545.png` — **출처·라이선스 확인 필요** | 확인 필요 | 확인 필요 |
| clinic-aesthetic.jpg (메인 진료안내 심미치료 카드 — 2026-11-06 교체, 6638×5000 에서 위쪽 흐린 잇몸 30% 잘라 1600×844) | 제공 자료 `자료/메인페이지/tci01060000008.jpg` — **출처·라이선스 확인 필요** | 확인 필요 | 확인 필요 |
| banner-sub.jpg (서브페이지 공통 배너 — 임시, 실제 원내 사진으로 교체 대상) | [Pexels 8459996](https://www.pexels.com/photo/8459996/) (temp/doctors-bg.jpg 와 같은 사진) | Pexels 페이지에서 확인 | Pexels License |
| treatment/orthodontics/ortho-case-crowding · protrusion · openbite · deepbite · crossbite · partial · child .jpg (치아교정 갤러리 7장 — 2026-11-10) | 병원 제공 구강 사진 `자료/서브/덧니 · 돌출입 · 개방교합 · 과개교합 · 반대교합 · 틈새교정 · 어린이교정.png`(518×924) → 가운데 기준 4:5 518×646 JPG(메타데이터 삭제). 실제 환자 구강 사진 — 병원 결정으로 사용, 변경 요청 시 교체 | 병원 | 병원 소유 |
| treatment/orthodontics/ortho-device-clippyc · clippym · metal · clear .jpg (치아교정 '교정장치 비교' 4장 — 2026-12-07, 4:3 으로 잘라 800×600 · 클리피엠은 원본이 작아 587×440 그대로) | 제공 자료 `자료/서브/img/클리피씨.png · 클리피엠.png · 메탈교정.png · 투명교정.png` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| treatment/orthodontics/ortho-photo-01 · 02 .jpg (치아교정 진료 포인트 아래 사진 띠 — 2026-12-07, 4:3 로 잘라 1200×900) | 제공 자료 `자료/서브/img/cb2000004758.jpg · cb2000005147.jpg` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| treatment/general/general-photo-01 · 02 .jpg (일반진료 진료 포인트 아래 사진 띠 — 2026-12-07, 4:3 로 잘라 1200×900) | 제공 자료 `자료/서브/img/일반치료1.jpg · 일반치료2.jpg` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| treatment/general/general-cavity-1 · 2 · 3 · 4 .webp (일반진료 '충치 진행 단계' 1~4단계 — 2026-12-07, 600×600 투명 배경) | 제공 자료 `자료/서브/img/001.png ~ 004.png` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| treatment/scaling/scaling-photo-01 · 02 .jpg (스케일링 진료 포인트 아래 사진 띠 — 2026-12-07, 4:3 로 잘라 1200×900) | 제공 자료 `자료/서브/img/스케일링1.jpg · 스케일링2.jpg` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| treatment/scaling/scaling-photo-01 · 02 .jpg (스케일링 진료 포인트 아래 사진 띠 — 2026-12-07, 4:3 로 잘라 1200×900) | 제공 자료 `자료/서브/img/스케일링1.jpg · 스케일링2.jpg` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| treatment/wisdom-tooth/wisdom-photo-01 · 02 .jpg (사랑니 발치 진료 포인트 아래 사진 띠 — 2026-12-07, 4:3 로 잘라 1200×900) | 제공 자료 `자료/서브/img/td06090019162.jpg · pc0040589631.jpg` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| treatment/implant/implant-photo-01 · 02 .jpg (임플란트 진료 포인트 아래 사진 띠 — 2026-12-07, 4:3 로 잘라 1200×900) | 제공 자료 `자료/서브/img/임플란트1.jpg · 임플란트2.jpg` | — | 병원·회사 제공 자료 (출처 확인 필요 시 병원에 문의) |
| hero-03-night.jpg (메인 히어로 3번, 좌우 반전·축소) | [Unsplash J39gT2aIgOM](https://unsplash.com/photos/J39gT2aIgOM) | Klarin Steffens | Unsplash License (상업 사용·수정 가능, 출처 표기 의무 없음) |

### 교체 방법
같은 파일명으로 `assets/images/` 에 넣으면 자동으로 실제 사진이 먼저 표시됩니다 (`temp/` 는 실제 파일이 없을 때만 사용).
모두 교체한 뒤 `assets/images/temp/` 폴더를 지우면 됩니다. 의사 사진(`doctor-*.jpg`)은 임시 이미지 없이 그라데이션 자리만 표시됩니다.
참고: 실제 파일을 먼저 찾고 없으면 temp 로 넘어가는 방식이라, 교체 전까지는 브라우저 콘솔에 404가 보입니다 (동작에는 영향 없음).

## 병원에 받아야 할 자료 (TODO)

- [x] 지점별 인스타그램·블로그 주소 4개 (`assets/js/site-data.js` → `social`)
- [ ] **서브페이지 공통 배너 사진 1장** (가로 2400px 이상, 원내 전경, 두 지점 공통 느낌 — 특정 지점 간판·인물이 드러나지 않는 컷) → `assets/images/banner-sub.jpg` 로 덮어쓰면 치과소개·의료진 소개·병원소개·진료과목 배너가 모두 바뀜. 받은 원내 사진(240307_MED_0090 간판 · 0180 로고 · 0162 진료실)은 마산점이 드러나 공통 배너로는 쓰지 않음
- [ ] **지점별 네이버 예약 링크 2개** (`assets/js/site-data.js` → `branches[].naverBooking`) — 퀵메뉴 '네이버예약' 칩·모바일 '+' 메뉴에 쓰임. 받기 전까지는 각 지점 네이버 지도(`naverMap`)로 대신 연결됨
- [ ] 히어로 4번 임플란트 이벤트 기간
- [x] ~~FAQ 답변~~ → **병원 제공 FAQ 50문항 반영(2026-12-07)** — 원고 `docs/content/faq-50.md` → `node scripts/content/md-to-faq.js` (faq.json + faq/index.html 구조화 데이터 + 진료과목 페이지 '많이 묻는 질문' 목록 — 2026-12-08 진료 페이지 원고 16문항 추가해 66문항). 원고를 고치면 이 명령만 다시 실행. 게시 전 확인 사항은 `docs/HOSPITAL-CHECK.md` #39~#48
- [ ] 이벤트 가격 배지(임플란트 49만원 · 교정 350만원~ · 어린이 교정 100만원) 유지 여부·기간, 의료광고 심의 검토
- [ ] 창원점 대중교통 안내, 마산점 주차 안내
- [x] ~~협력 기관 29곳·강조 3개 출처 불명~~ → **병원 제공 자료로 확정(2026-11-11)**: 협약 기관 69곳·로고 47개 반영 (`docs/PARTNERS-CHECK.md`). 남은 확인: 엑셀 '창원지방 병무청' = '경남지방병무청' 맞는지, 로고 없는 22곳 로고 파일(선택)
- [ ] 부산대학병원 협력·경찰 자문 상세 내용 — 받으면 `site-data.js` `SITE.partners`·`SITE.promises` 한 곳만 고치면 메인(협력기관 띠·4가지 약속)과 치과소개에 같이 반영
- [x] 정호석 대표원장 진료과 표기 확인 — 원내 약력(2023.04)에도 "통합치의학과", 통합치의학과 전문의 추가 (2026-11-06)
- [ ] 의료진 사진, 약력 검수 (기존 사이트 이미지에서 옮겨 적어 오탈자 가능 — `assets/js/site-data.js` 의 `career`)
  - 이은주·정호석: 원내 약력 파일(`자료/원내 원장님 약력_2023.04월 원내약력.hwp`)과 대조해 반영함 (2026-11-06). 나머지 6명(권진선·이휘소·송희태·조용정·조혜진·김영우)은 아직 원내 약력 자료 없음
  - 같은 파일에 있는 **조세인 원장(구강악안면외과)** 은 사이트 의료진에 없음 — 현재 근무 여부 병원 확인 후 추가
- [ ] **의료진 소개 '보건복지부 인증 전문의' 문구 병원 확인** (2026-11-06) — 소개 블록 하단 바 '화이트e치과 의료진은 보건복지부 인증 전문의가 함께합니다.' (`about/doctors.html` `.doc-intro__bar`)
  - 지금 약력에 '보건복지부 인증 … 전문의'가 없는 원장: **이휘소 원장(보철·보존)** — 전원 전문의라고 쓰면 안 되므로 '함께합니다'로 적어 둠. 의료광고 표현 검토 필요
  - 큰 문구 '교정·보철·치주·보존·구강외과' (`about/doctors.html` `.doc-intro__title`) — **치주과 전문의는 정정원 원장**(약력 첫 줄 '보건복지부 인증 치주과 전문의', 원내 약력 2023.04 대조)이었고, 퇴사로 사이트에서 삭제(2026-11-06) → 지금 사이트 의료진 8명 중 치주과 전문의 없음 (정호석 원장은 대한치주과학회 정회원일 뿐 전문의 아님). 교정(이은주·송희태)·보철(권진선·조용정)·보존(조혜진)·구강외과(김영우)는 전문의 있음
    - 병원 확인: 치주과 전문의 후임이 있으면 약력 받아 추가, 없으면 큰 문구에서 '치주' 삭제
    - 같은 이유로 확인할 곳: `about/intro.html` 강점 '치과교정과·치주과·보철과·구강악안면외과·통합치의학과 전문의가 함께 진료합니다.' + 전문의 동그라미 '치주과 전문의'. (치과소식 옛 글 `assets/data/news/` 의 '치주과 전문의' 표기는 작성 당시 기록이라 그대로 둠)
- [ ] **의료진 주요 진료(focus) 병원 확인** (2026-11-06) — 진료과 기준으로 임시 작성 (`assets/js/site-data.js` 각 원장 `focus`)
  - 이은주 교정치료, 투명교정, 설측교정 · 권진선 임플란트, 보철치료 · 이휘소 충치치료, 신경치료, 보철치료 · 정호석 임플란트, 보철치료, 소아치료 · 송희태 교정치료, 투명교정 · 조용정 임플란트, 보철치료 · 조혜진 충치치료, 신경치료 · 김영우 임플란트, 사랑니발치
- [ ] 의료진 학회·학교 로고 이미지 (원장별, 투명 PNG·SVG) → `site-data.js` `logos` — 지금은 비어 있음
- [ ] 의료진 소개 소개 블록 오른쪽 사진 — 지금 임시로 마산점 진료실(`tour-masan-04.jpg`)을 흑백으로. 진료 장면 사진을 받으면 교체
- [ ] **약력 분류 병원 확인** — 메인 의료진 패널은 약력을 학력 / 경력 / 학회 활동으로 자동 분류해 보여준다 (`assets/js/site-data.js` `SITE.classifyCareer` — 메인 팝업·의료진 소개 공통. 의료진 소개는 학력·경력 네이비 굵게 / 연수(`isTraining`)·학회 기본 글자)
  - 규칙: "보건복지부 인증 ○○ 전문의" → 전문의(굵게) · 졸업·석사·박사·학사 → 학력 · 학회·연맹의 회원·정회원·인정의·펠로우 → 학회 활동 · 나머지 → 경력
  - 분류가 애매해 경력으로 들어간 항목 (병원 확인 필요):
    - 정호석 — "원광대학교 치과대학원 수료"(학력?), "대한치과보철학회 인증 우수보철치과의사과정 수료"
    - 이은주 — "대한치과교정학회 우수포스터 수상"
    - 송희태 — "인코그니토·인비절라인·MTA(Mini tube appliance) 인증의", "「Plus+ smile excellence」 2016 편저", "대한치과교정학회 우수증례상 (2020, 2022)"
    - 이휘소 — "대한치과의사협회지 2021.06 논문 저자", "오스템 엔도 세미나, 김평식 엔도 세미나 수료"
  - 다르게 분류해야 하면 `site-data.js` 에 그룹을 직접 적는 방식으로 바꾸는 것을 권장
- [x] 오시는길 카카오맵 퍼가기 코드 2개 (2026-11-02 적용). 카카오 장소정보 주소(창원 "301호", 마산 "본관 9-10층")는 사이트 표기와 달라 지도 아래 주소 블록을 CSS로 숨김 — 카카오맵 장소정보 수정 요청 여부는 병원과 상의
- [x] 히어로 3번(평일 야간진료) 사진 — Unsplash 야경 건물 사진(좌우 반전)으로 교체 (2026-11-05). 원내·건물 실사진으로 바꾸려면 assets/images/hero-03-night.jpg 교체
- [ ] **의료진 소개 사진 (2026-11-08)** — 이 페이지는 사진 크롭을 김영우 원장 구도(머리~가슴)로 통일: `site-data.js` 원장별 `staffCrop: { scale, x, y }` (메인 의료진 photoScale 등과 따로). 정수리·얼굴 길이(정수리~턱)·얼굴 가운데를 원본에서 재서 계산 — 사진을 바꾸면 다시 재야 함 (방법은 site-data.js 의료진 위 주석)
  - 흰 배경 사진은 multiply 를 끄고 사진 칸 좌우 끝 24px 만 흰색→투명으로 녹임
  - (2026-11-09) 원장 블록 구조: 이름·태그·약력이 모두 옅은 파랑 상자 안(묶음 세로 가운데), 상자 높이 480px 고정(넘치는 원장만 내용만큼). 약력 4개 이상 2열(왼쪽 열 먼저), 행 수로 글자·간격 3단계(rows-s·m·l). 사진은 높이 540px 고정(좁은 본문 500px) + 상자 아래 끝 기준 — 상자보다 높으면 위로 솟고, 상자가 더 크면 사진 위가 빈다 (예전 `.is-short` 아래 녹이기 삭제). 이은주 원장은 가깝게 찍힌 사진이라 staffCrop scale 1.523 → 1.32 (김영우 원장과 머리 크기·어깨선 높이 맞춤)
  - **고해상도 원본 필요** (얼굴 크기를 맞추느라 400×664 원본을 확대해서 씀 — 1920 화면 기준 확대 배율, 레티나는 그 2배): **이휘소 1.30× · 정호석 1.24× · 권진선 1.14×** (레티나에서 머리카락·안경테가 뭉개져 보임), 조혜진 1.12× · 송희태 1.06× (약간). 김영우 0.86×, 이은주(1000px)·조용정(2048px)은 선명. 세로 1600px 이상 원본(가능하면 배경 제거 PNG)을 받으면 같은 이름으로 교체 후 staffCrop 다시 계산
  - **배경 투명 여부 검사 (2026-11-08)**: 실제 투명(알파) = **이은주만**. 권진선·정호석·송희태·조혜진·김영우·조용정 = RGBA 지만 투명 픽셀 0%(흰색으로 칠해짐), 이휘소 = 알파 채널 없는 RGB → 7명 모두 흰 배경
  - [ ] **배경 제거 보류** — rembg(Python) 로 처리하기로 했으나 이 PC 에 Python 이 없어 멈춤. Python 설치 후 진행: 원본은 저장소 밖 `자료/의료진-원본/` 백업 → 같은 파일명 투명 PNG → site-data.js `photoBlend: false` → 의료진 소개의 칸 끝 녹임(.is-whitebg) 제거
  - 팔·어깨가 원본 사진 좌우 끝에 닿아 있는 정호석·송희태·조용정·김영우 원장은 칸 끝 녹임 구간에서 소매 끝이 옅어짐 — 배경 제거 PNG 를 받으면 `photoBlend: false`
- [ ] 배경 제거된 상반신 사진(PNG, 세로 1200px 이상, 같은 크롭 기준) — 메인 의료진 섹션 인물 나열용. **받음(7명, 2026-11-04)**: 이은주(2026-11-06 배경 투명 PNG 로 교체)·권진선·이휘소·김영우·정호석·조혜진·송희태 (흰 배경 400×664 — 고해상도 받으면 교체 권장) / **남은 1명**: 조용정. (정정원 원장 퇴사로 사이트에서 삭제, 2026-11-06) 파일명 `assets/images/doctor-{영문 이름}-cut.png` (예: doctor-lee-eunju-cut.png, `assets/images/README.md` 표 참고). 지금은 실루엣 플레이스홀더
- [ ] 공식 로고 고해상도(SVG 또는 2배 PNG) — 현재 1배 PNG(logo.png) 적용됨, 원내 사진, 진료 사진
- [ ] 흰색 로고 파일 요청 (SVG 또는 2배 PNG, 투명 배경) — 메인 투명 헤더(히어로 위)·푸터용. 지금은 컬러 logo.png 를 CSS filter 로 흰색 처리 중 (main.css '투명 헤더', common.css .logo__img--white)
- [x] **비급여 진료비용 최신 원본** — 2026-12-18 병원 제공 수가표(20항목)로 교체 완료 (`fee.json` · `fee.html`, API-SPEC 4-4-1). 아래 두 줄은 스캔본 때 질문이라 이제 해당 없음. ~~현재는 기존 홈페이지 2025년 2월 스캔본 기준~~ (`fee.html` · `assets/data/fee.json`, 위 '기존 사이트에서 옮긴 자료'). 받으면 `fee.json` 의 `items`·`baseDate`·`baseDateLabel` 교체 + `assets/images/fee/` 원본 이미지 영역 정리
  - 금액 칸이 빈 항목 442개(원본도 빈칸 — 화면 '–') 를 그대로 고지할지, 금액 있는 항목만 고지할지
  - 내부 관리용으로 보이는 7행은 숨김 처리함(2026-11-08, 위 '비급여 진료비용 수가표') — 병원이 고지 목록에 넣어야 한다고 하면 `hidden` 만 지우면 됨. CEMENT·IMPEXT·RM0001~6 도 뺄지 확인
  - 원본 표기 오타(Wire Temprary · Metal Braket · Tongue clib 등)는 원본 그대로 유지하기로 함(2026-11-08) — 병원 엑셀 받을 때 바뀌면 반영
- [x] ~~**개인정보처리방침 병원 확인**~~ — **2026-12-11 병원 답변 기준 새 원고(`docs/content/terms-privacy.md` 4번)로 본문 전체 교체.** 남은 미정 값([대괄호])은 시행일만(`docs/HOSPITAL-CHECK.md` #60). 아래는 옛 원문 기준 기록
  - (기록) `privacy.html` 은 기존 사이트(whiteedental.co.kr/privacy.php) 원문을 문장·순서·기호 그대로 보여 줬음
  - 원문에서 바꾼 곳: 조항 제목 앞 번호(1.~12.)만, 그리고 12조 신고 기관 4곳을 현재 기관으로 — 개인정보분쟁조정위원회(www.kopico.go.kr/1833-6972) · 개인정보침해신고센터(privacy.kisa.or.kr/118) · 대검찰청(www.spo.go.kr/1301) · 경찰청 사이버수사국(ecrm.police.go.kr/182). 원문은 개인분쟁조정위원회 1336 · 정보보호마크인증위원회 · 대검찰청 인터넷범죄수사센터 · 경찰청 사이버테러대응센터
  - 수집 항목: 새 사이트에서 추가로 받는 항목이 원문에 없음 — 상담 비밀번호(숫자 4자리) · 지점(창원점·마산점)·진료과목 · 회원가입 정보(카카오 로그인 예정) · 수집방법(게시판 외 상담문의·빠른상담·빠른 질문 폼)
  - 보유 기간: 구체적 기간 없음 — 상담 기록 · 회원 정보 · 접속 기록 각각 정하기
  - 위탁: 원문은 '위탁하지 않음' — 실제로는 Web3Forms(상담 메일 발송) · 카카오맵(지도) · 서버·데이터 보관 업체(미정)
  - 보호책임자: 성명(직책) 없음 · 055-634-1275 가 지점 번호(창원점 055-716-2884 · 마산점 055-255-2000)와 다름
  - 시행일자 없음 — 맨 끝에 '이 개인정보처리방침은 20○○년 ○월 ○일부터 적용됩니다.' 필요
  - 원문이 옛 법(정보통신망법)·'개인정보취급방침' 표현 기준 — 병원 새 방침을 받으면 본문 전체 교체
- [ ] **기존 홈페이지 상담문의 74건 이전 여부 (병원 확인)** — 이름·연락처·상담 내용이 든 개인정보라 **옮기지 않는 것을 기본**으로 함. 옮겨야 한다면 병원이 이용 목적·보유 기간·동의 범위를 확인한 뒤, 서버 연결 후 관리자만 볼 수 있게 이전 (상담 현황 공개 목록에 섞지 않는 것을 권장)
- [x] 회원 이용약관 — `terms.html` (2026-12-11, 원고 `docs/content/terms-privacy.md` 1번 · 푸터 '이용약관')
- [ ] 주차·대중교통 안내

## 상담 문의 · 관리자 서버 기능 (2026-12-23, 업로드본 전용)

PHP 5.6 · MySQL 5.5. github.io 화면은 지금처럼 시연용(브라우저 저장)으로 움직이고, 업로드본만 서버를 쓴다.

| 파일 | 하는 일 |
|---|---|
| `inc/config.local.php` | DB 접속 정보 — **git 에 없음**, 직접 채움 (견본 `inc/config.local.php.example`) |
| `inc/server.php` | DB 연결 · 세션 · CSRF 토큰 · 횟수 제한 |
| `inc/inquiries.php` · `inc/api/inquiry.php` | 상담 접수 · 목록 · 비밀번호 확인 · 1년 파기 |
| `inc/admin-auth.php` · `inc/admin-api.php` · `admin/api.php` | 관리자 로그인 · 상담 목록/답변/삭제 |
| `setup/install.php` | 테이블 · 첫 관리자 만들기 (한 번 실행 후 삭제 — 업로드본에는 `--with-setup` 일 때만) |
| `assets/js/api-consult.js` | 화면 → 서버 연결 (업로드본 `api.js` 끝에 붙음) |

- 테이블: `wd_inquiries`(상담) · `wd_admins`(관리자) · `wd_attempts`(횟수 제한용 — 대상은 해시로만 저장, 시간이 지나면 지움). 예전 사이트 `g5_` 등 다른 테이블은 읽지도 바꾸지도 않는다
- 기능 스위치: `scripts/site.config.js` `FEATURES` — `consult: true`(false 면 '전화로 문의' 안내), `member: false`(2단계 — true 로 바꾸면 build-ftp 가 멈춤). 회원이 꺼져 있으면 로그인·회원가입 링크가 없고 `member/` 는 메인으로 이동, 치료사례는 '내원 상담 시 안내'
- 제한: 접수 = 같은 연락처 10분 1번 · 같은 IP 10분 5번 / 글 비밀번호 5회 틀리면 10분 잠금(여러 글에 나눠 시도하면 1시간 30회) / 관리자 로그인 5회 틀리면 10분 잠금 / 관리자는 2시간 쓰지 않으면 다시 로그인
- 파기: 답변 시각부터 1년(답변이 없으면 접수 시각부터 1년) 지난 글은 상담 접수 · 관리자 접속 때 자동 삭제. 접수도 관리자 접속도 없으면 실행되지 않으니 관리자에 가끔 들어갈 것
- 서버(호스팅)의 DB 백업에는 지운 글이 남을 수 있음 → 백업 보관 기간 확인
- 시안 전용 코드 표시: JS `/* demo:start */ … /* demo:end */`, HTML `<!-- demo:start --> … <!-- demo:end -->` (`demo:else` 는 업로드본에 대신 들어갈 내용). 회원 링크는 `member:start ~ member:end`

### 서버 테스트 순서

**서버 설치 완료 (2026-12-23, 병원 서버)** — 문자셋 utf8mb4(이모지 저장 확인) · `setup/` 삭제 · `DEBUG` false · 상담 작성 · 열람 · 관리자 답변 · 삭제 통과 · 테스트 글 모두 삭제. 아래 [ ] 는 결과를 아직 기록하지 않은 항목(8·9 는 괄호 안의 것만 남음)

⚠️ **먼저 https 인증서** — 인증서가 없으면 이름·연락처·비밀번호와 관리자 비밀번호가 암호화되지 않고 전송된다. https 로 열리는 것을 확인하고 `build-ftp.js` 의 'http → https 이동' 주석을 푼 뒤 실제 접수를 받을 것

1. [x] `inc/config.local.php.example` 을 같은 폴더에 `config.local.php` 로 복사 → `DB_HOST` · `DB_PORT` · `DB_NAME` · `DB_USER` · `DB_PASS` 와 `SETUP_KEY`(직접 정한 12자 이상) 입력, UTF-8(BOM 없음)로 저장
2. [ ] 서버 DB 백업 (예전 사이트와 같은 DB 를 쓰므로)
3. [x] 커밋 → main 반영 → `node scripts/build-ftp.js --with-setup`(처음 설치할 때만 `--with-setup`) — 'DB 접속 정보: … 포함' 과 '검사 통과' 확인
4. [x] FTP 업로드 (숨김 파일 `.htaccess` 가 루트 · `inc/` · `inc/api/` · `inc/sessions/` 네 곳에 있는지 확인)
5. [ ] 브라우저로 `/inc/config.local.php` · `/inc/server.php` 가 **403** 인지 확인 — 열리거나 빈 화면이면 `.htaccess` 가 동작하지 않는 것이니 멈추고 호스팅에 문의
6. [x] `/setup/install.php` → 확인 항목이 모두 '확인' 인지 보고 `SETUP_KEY` · 첫 관리자 아이디·이름·비밀번호 입력 → 설치
7. [x] **서버에서 `setup/` 폴더 삭제** → `/setup/install.php` 가 404 인지 확인 (남아 있으면 관리자 화면 위에 경고가 뜬다). 그 뒤의 업로드본에는 `setup/` 이 들어가지 않는다
8. [ ] 상담문의에서 테스트 글 작성(메인 빠른 질문도 한 번 — 다른 연락처로) → 목록에 '홍*동' 처럼 가려져 보이는지 → 비밀번호로 열람 (작성·열람 확인 — 남은 것: 메인 빠른 질문)
9. [ ] `/admin/` → 로그인 화면 → 로그인 → 목록 · 이름/연락처 검색 · 지점 필터 → 답변 저장 → 홈페이지에서 답변이 보이는지 (로그인·답변 확인 — 남은 것: 검색 · 지점 필터)
10. [x] 관리자에서 테스트 글 **모두 삭제** → 홈페이지 목록과 관리자 목록이 0건인지(테스트 글이 남지 않았는지) 확인
    - [ ] 로그아웃 뒤 `/admin/index.php` 가 로그인 화면으로 가는지
11. [ ] `/member/login.php` 가 메인으로 가는지, 헤더에 로그인 링크가 없는지

- 안 될 때: 설치 화면은 실패한 단계(세션 저장 · CSRF · DB 접속 · 문자셋 설정 · 권한 · 테이블 · 관리자)를 표시한다. 더 자세한 원인은 서버의 `inc/config.local.php` 에 `define('DEBUG', true);` → 설치 화면 · 상담 · 관리자에 `[DEBUG]` 로 실제 오류가 나온다(DB 아이디·비밀번호·SETUP_KEY 는 가림). **방문자에게도 보이므로 확인 뒤 바로 false.** 서버 PHP 오류 로그에서는 `[whitee]` 로 찾기
- **서버 MySQL 연결은 utf8mb4(이모지 저장됨)** — 2026-12-23 병원 서버에서 확인. 접속 옵션의 문자셋을 무시하는 서버가 있어 접속한 뒤 `SET NAMES` 로 지정한다(`inc/server.php` `wd_set_charset`). 서버를 옮겨 utf8mb4 가 안 되면 utf8 로 자동 전환되고, 그때는 이모지를 저장 전에 뺀다
- 세션: 서버 기본 폴더에 쓸 수 없으면 `inc/sessions/`(외부 접근 차단)에 저장한다. 이 폴더도 '쓸 수 없음'으로 나오면 FTP 에서 권한을 707(안 되면 777)로
- 관리자 비밀번호를 잊었을 때: DB 관리 도구에서 **`wd_admins` 의 그 관리자 행만** 지우고 `node scripts/build-ftp.js --with-setup` 으로 만든 `dist-ftp/setup/` 만 올려 6~7 을 반복 (상담 글은 그대로)
- 로컬 확인 결과(2026-12-23): Apache 2.4 + PHP 5.6.40 + MySQL 5.5.30 에서 작성 · 목록 · 열람 · 답변 · 삭제 · 1년 파기(시각 조작) · 잠금 · CSRF · 비로그인 차단 통과. 병원 서버 확인은 위 '서버 설치 완료'

## 정식 오픈 전 할 일

시안용으로 넣어 둔 장치 — 정식 오픈 때 끄거나 지운다. 서버 연결 항목은 아래 '서버 연결'에 있다.

- [x] 관리자 `?mock=admin` 시연 로그인 제거 → 업로드본은 PHP 로그인 (2026-12-23). github.io 시안에는 남아 있음
- [ ] **develop 하위 주소(`/whitee-dental/develop/`) 배포 빼기** — 정식 도메인 연결 때 (위 '배포 주소')
- [x] **다른 `?mock=` 주소 장치 끄기** — 업로드본에서는 모두 빠짐(2026-12-23, build-ftp 가 검사). github.io 시안에서는 주소만 붙이면 누구나 더미 화면을 볼 수 있음. 모두 `assets/js/api.js` 안 (`mockCount` · `mockRows` · `mockBranch` · `previewQuery` 와 이를 부르는 곳)
  - `?mock=N` — 공지사항 더미 글 N개 · 치료사례·치과 활동 등 미리보기 (관리자 `?mock=admin` 과 같은 이름이라 함께 정리)
  - `?mockNews=N` — 치과소식 글 N개
  - `?mockBranch=changwon|masan|both` — 더미 공지 지점 바꾸기
  - `?mockPopup=N` — 메인 레이어 팝업 미리보기
  - 같은 성격: `?login=1` / `?login=0` — 비로그인인데 로그인 상태로 보이게(치료사례 사진 등 확인용, `isLoggedIn`)
- [ ] 관리자 시연 데이터(브라우저 localStorage·IndexedDB 저장, 대시보드 '데이터 내보내기'·'시연 데이터 초기화')는 시안용 → 서버 연결 시 대체 — 지울 곳은 아래 '서버 연결' '현재 관리자 저장은 브라우저 저장소(시연용)' 항목

## 정식 오픈 시 할 일 (검색 허용 · 검색엔진 등록)

위 '정식 오픈 전 할 일'과 '서버 연결'의 필수 항목을 끝낸 뒤 차례대로.

1. [ ] **주소 확인** — `scripts/site.config.js` `SITE_URL`(지금 `https://whiteedental.co.kr`). 도메인이 다르게 정해졌으면 이 값만 고친다. `www` 있는 주소와 없는 주소 중 `SITE_URL` 쪽으로 모이게 서버에서 이동 설정(호스팅 업체에 요청)
2. [ ] **소유 확인 값 받기** — 구글 서치 콘솔 · 네이버 서치어드바이저에 사이트를 추가하고 'HTML 태그' 방식의 content 값을 `scripts/site.config.js` `VERIFY`(google · naver)에 넣기. 네이버는 기존 사이트에서 쓰던 값이 같은 파일 주석에 있음 — 같은 계정이면 그대로 쓸 수 있는지 확인
3. [ ] `node scripts/build-all.js` — 모든 페이지의 메타태그 · 구조화 데이터 · sitemap · RSS 를 다시 만들고 검사
4. [ ] `node scripts/search-open.js` — 검색 허용으로 바꾸고 `robots.txt` 에 `Sitemap:` 줄 추가 (되돌리기 `--close`)
5. [ ] 커밋 → main 반영 — build-ftp 는 main 에 커밋된 설정을 읽는다
6. [ ] `node scripts/build-ftp.js` — `sitemap.xml` · `rss.xml` 이 들어가고 검색 차단이 빠짐. '검사 통과' 확인
7. [ ] FTP 업로드 → 브라우저로 `/robots.txt` · `/sitemap.xml` · `/rss.xml` 이 열리는지 확인
8. [ ] 구글 서치 콘솔 — 소유 확인 → 사이트맵에 `sitemap.xml` 제출
9. [ ] 네이버 서치어드바이저 — 소유 확인 → 사이트맵 `sitemap.xml` · RSS `rss.xml` 제출

### '항상 차단' 페이지 (오픈 뒤에도 noindex, nofollow)

목록 = `scripts/site.config.js` `ALWAYS_BLOCKED`. `search-open.js` 는 이 목록을 풀지 않는다. sitemap 에도 넣지 않고, build-ftp 가 빠짐없이 차단됐는지 검사한다.

| 페이지 | 이유 |
|---|---|
| `faq/contact` · `faq/contact-write` | 상담문의 목록 · 글 보기 · 비밀번호 확인 / 작성 — 개인정보 |
| `member/` 전부 | 로그인 · 회원가입 · 아이디·비밀번호 찾기 (마이페이지가 생기면 자동 포함) |
| `admin/` 전부 | 관리자 (로그인해야 열림) |
| `404` | 없는 주소 안내 |
| `about/location` · `about/tour` · `faq/status` · `treatment/wisdom-scaling` | 예전 주소 → 새 페이지로 이동 |
| 목록 주소 뒤 `?q=` (검색 결과) | 따로 파일이 없음 — 업로드본 `inc/head.php` 가 `?q=` 가 있으면 차단 |

- 오픈용 `robots.txt`: `Disallow` `/admin/` · `/inc/` + `Sitemap:` 줄 (`ROBOTS_DISALLOW`). **회원 · 상담문의는 robots.txt 로 막지 않고 페이지의 `noindex, nofollow` 로만 검색에서 뺀다** — robots.txt 로 막으면 검색엔진이 페이지를 열지 않아 noindex 를 읽지 못하고, 다른 사이트가 링크한 주소가 검색에 남을 수 있기 때문. 이미 검색에 나온 주소가 있으면 `Disallow` 를 추가하지 말고, 그 페이지에 noindex 가 있는지 확인한 뒤 구글 서치 콘솔 · 네이버 서치어드바이저에서 삭제(수집 제외)를 요청한다
- 이용약관 · 개인정보처리방침은 sitemap 에 넣되 우선순위를 낮게(0.1)
- 상담·회원 페이지의 구조화 데이터는 병원(Organization)만. 상담·회원 데이터(이름 · 연락처 · 글)가 메타태그 · JSON-LD · sitemap · RSS 에 없는지 `check-seo.js` 가 검사. RSS 는 공지·치과소식만
- 정식 주소(canonical · og:url · 구조화 데이터 · sitemap · RSS)는 저장소의 HTML 원본에서도 업로드본 기준 `.php` 로 적혀 있다 (`PAGE_EXT`)

## 서버 연결 (회원·게시판·상담문의·관리자)

**`docs/API-SPEC.md` 참고 — `assets/js/api.js` 만 교체하면 서버 연결됨.** 화면 코드는 `window.API` 함수만 부르고 저장 방식을 모른다.
함수 이름·입력값·반환 형식은 유지하고 함수 안쪽만 바꾼다. 어떤 서버를 쓸지는 아직 정하지 않음(특정 서비스에 묶지 않음). Supabase 를 고를 때의 테이블·RLS 예시는 API-SPEC 부록(선택 사항).

지금 상태 (2026-11-06): 상담문의는 **서버 없는 시안** — 폼(`faq/contact-write.html`·빠른상담) → 상담문의 목록(`faq/contact.html`) → 비밀번호 열람 → 관리자 답변(`admin/`) 흐름이 더미 JSON + 브라우저 저장소(localStorage — 2026-12-07부터 같은 브라우저에서는 탭을 닫아도 유지)로 동작. 더미 비밀번호는 모두 `1234`. 병원 메일 알림은 지금 Web3Forms(**임시** — 운영에서는 서버 DB 저장 + 관리자 상담 목록 조회·답변으로 대체, 상담 완료 후 1년 자동 파기 — API-SPEC 2-1).

- [x] **상담 문의 서버 DB 저장** (2026-12-23 구현 · 병원 서버 설치·테스트 완료 — 위 '서버 테스트 순서'). (이전 설명) — 2026-12-11부터 개인정보처리방침이 '서버 저장' 기준(Web3Forms 국외 이전 조항 삭제)이라 **Web3Forms 키만 등록해 운영하면 방침과 어긋남**. Web3Forms 는 시안 확인용 임시. (이전 설명)  지금 시안 주소에는 키가 비어 있어 접수한 글이 방문자 브라우저 탭에만 남고 병원에는 전달되지 않음 (2026-11-06 확인). 그래서 키가 없으면 모든 상담 폼 버튼 아래와 접수 완료 문구에 '시안 화면입니다. 실제로 병원에 전달되지 않습니다.' 이 나온다 (api.js `isDeliveryReady`). 키를 등록하면 자동으로 사라지고 원래 '접수되었습니다' 문구
- [ ] 서버 선택 (병원 또는 회사 명의 계정 — 개인 계정 금지) · 비용·데이터 보관 위치(국외 이전 여부) 확인 — 국외 저장이거나 외부 업체가 운영하면 처리방침에 국외 이전·위탁 항목 추가(HOSPITAL-CHECK #54)
- [x] 상담문의 8개 함수 연결 (`listInquiries` · `getInquiry` · `createInquiry` · `adminListInquiries` · `adminGetInquiry` · `answerInquiry` · `updateInquiryStatus` · `deleteInquiry`)
- [x] **API-SPEC 3장 '서버에서 반드시 처리할 것'** 상담문의·관리자 부분 (회원은 2단계) — 비밀번호 해시·틀린 횟수 제한, 목록은 공개 필드만, 관리자 인증·권한, 스팸(같은 연락처 10분 내 재등록·링크 글)·요청 횟수 제한, 보관 기간 지나면 파기
- [x] 관리자 로그인 + `/admin/` 접근 막기 — 업로드본 PHP 세션 로그인 (2026-12-23). github.io 의 `admin/` 은 계속 시안(`?mock=admin`, 보안 아님)
- [x] (업로드본은 해결 — github.io 배포를 정식 도메인에 쓰는 경우에만 해당) **정식 오픈 시 서버 인증 연결 전까지 `admin/` 배포 제외 또는 접근 차단 필요** — 지금은 배포 대상에 `admin` 이 들어 있음(`.github/workflows/deploy.yml` 복사 목록 · README '배포 때만 하는 작업'). 검색 노출은 `robots.txt` `Disallow: /admin/` + 모든 admin 페이지 `noindex, nofollow` 로 막아 두었지만 주소를 알면 열림 — **FTP 업로드본(`scripts/build-ftp.js`)은 `admin/` 을 뺌(2026-12-07)**, GitHub Pages 확정본에는 아직 들어 있음
- [ ] (2단계 — 상담문의 말고 게시판) **현재 관리자 저장은 브라우저 저장소(시연용) — 서버 연결 시 `api.js` 함수만 교체** (2026-12-07, API-SPEC 4-11). 관리자에서 바꾼 글·사진(localStorage·IndexedDB)은 **같은 브라우저에서만** 홈페이지에 반영되고, 다른 기기·다른 사람에게는 안 보임. 서버 연결 때 api.js '시연용 브라우저 저장소' 덩어리 · `sourceRows` · 내보내기·초기화 · `admin-export.js` · 대시보드 '시연 데이터' 칸을 지움
- **관리자 수정 내용을 누구에게나 보이게 반영하는 법 (서버 연결 전)**
  1. 관리자에서 수정 → 대시보드 아래 '시연 데이터' → **데이터 내보내기** → `witee-admin-data-날짜-시각.zip` 이 내려받아짐 (`?mock=N` 미리보기 주소에서는 막힘)
  2. zip 을 개발 담당자에게 전달. 안의 폴더 구조가 저장소와 같다 — `assets/data/*.json`(메뉴별 6개) · `assets/data/news/{id}.html`(고친 소식 본문) · `assets/images/admin/`(새 사진, 목록 `PHOTOS.txt`) · `README.txt`
  3. 담당자: zip 의 `assets/` 를 저장소 `assets/` 위에 덮어쓰고 변경 내용(diff) 확인 → develop 에 올림 → develop 을 누가 열어도 보임. 사진은 용량을 확인하고 필요하면 줄여서(webp 권장) 같은 이름으로
  4. 반영 뒤 그 브라우저에서 **시연 데이터 초기화**(확인 창) → 원본 파일 상태로 돌아가 반영 결과와 같은지 확인
  - 상담문의는 개인정보라 내보내지 않음. 상담 시연 기록도 초기화로 지워짐
- [ ] (2단계) **회원 관리 · 관리자 계정 — 현재는 브라우저 저장 시연용, 실제 개인정보 저장 아님** (2026-12-07, API-SPEC 4-12·4-13). 홈페이지 이메일 가입·로그인 ↔ 관리자 '회원 관리'(정지·탈퇴), 관리자 '관리자 계정'(최고관리자만). 서버 연결 시 필수: 비밀번호 단방향 암호화(bcrypt·argon2), 관리자 권한 검사(계정 API 는 최고관리자만), 회원 개인정보 열람 기록, 탈퇴 회원 정보 파기 기준(개인정보처리방침과 맞춤), 로그인 실패 횟수 제한 — API-SPEC 3장 표 아래쪽. 비밀번호 초기화·변경은 지금 안내만
- [x] 개인정보처리방침에 회원 수집 항목·보관 기간·탈퇴 시 파기 반영 — 2026-12-11 새 원고. 마케팅 수신 동의는 원고에 없어 가입 화면에서 뺌
- [x] 메인 화면 레이어 팝업 표시 (2026-12-07 — `assets/js/popup.js`, 데이터는 관리자 '팝업 관리' → `getPopups()`. 서버 연결 전에는 `popups.json` 이 비어 있어 뜨지 않음, 미리보기 `index.html?mockPopup=3`)
- [x] 업로드본은 메일을 보내지 않음(개인정보를 메일로 보내지 않기 위해) · 시안 안내 없음 (2026-12-23)
- [ ] (2단계) 공지·치과소식·치료사례·FAQ 함수 연결 (API-SPEC 4장) — 치료사례 사진은 로그인 사용자에게만 주소 제공
- [ ] (2단계) **소셜 로그인 (카카오 · 네이버)** — Google 은 2026-12-11 제거함(원고가 카카오·네이버 기준, API-SPEC 4-14).  화면·흐름은 시연용으로 완성(2026-12-07, API-SPEC 4-14). 서버 연결 시 `api.js socialLogin` 을 OAuth 로 교체
  - [ ] 개발자 앱 등록 2곳 — Kakao Developers · NAVER Developers(네이버 로그인). **병원 명의 계정 권장**(개인 계정 금지 — 담당자가 바뀌면 관리 불가)
  - [ ] 도메인 연결 후 각 앱에 **리다이렉트 주소(서버 콜백)** 와 사이트 도메인 등록 — 시안 주소도 테스트용으로 함께
  - [ ] 카카오에서 이메일·전화번호를 받으려면 추가 절차(비즈 앱 전환·검수 등)가 필요한지 확인 — 안 되면 지금처럼 '추가 정보 입력'에서 휴대폰을 직접 받음
  - [ ] 네이버는 앱 검수(서비스 적용 신청) 필요 — 개인정보처리방침 주소 필요
  - [x] 개인정보처리방침에 '소셜 로그인 시 제공받는 항목' — 2026-12-11 새 원고 제2조 2(카카오·네이버). Google 로그인은 2026-12-11 제거
  - [ ] 이메일(아이디) 회원가입을 함께 유지할지 결정
  - 버튼 문구 근거(2026-12-07 확인): 카카오 로그인 디자인 가이드 — 일반 카카오 로그인은 '카카오 로그인'(또는 '로그인'), '카카오로 시작하기'는 **카카오싱크** 적용 서비스용 → 카카오싱크를 쓰면 가입 화면 문구를 '카카오로 시작하기'로 바꿀 수 있음 / Google 브랜딩 가이드 — 'Sign in · Sign up · Continue with Google' 의 현지화만 허용 → 'Google 계정으로 가입'·'Google 계정으로 로그인' / 네이버 — 공식 버튼 가이드(developers.naver.com)에서 '네이버로 시작하기' 허용 여부를 확인하지 못해 기본 '네이버 로그인' 사용, 앱 등록 때 가이드 다시 확인
- [ ] 메인 이벤트 배너를 관리자에서 바꾸려면 `getBanners` 추가 (지금은 index.html 에 직접 적혀 있음)
- [x] 개인정보처리방침에 상담 수집 항목(비밀번호 포함)·보관 기간·처리 위탁 반영 — 2026-12-11 새 원고(상담 완료 후 1년 · 위탁 덴트웹 · 상담 문의 서버 저장 — 2026-12-11 확정)

## 작업 시 지킬 것

- 새 외부 서비스·라이브러리·폰트·이미지를 추가하면 이 문서와 `docs/DEPLOYMENT.md` 를 갱신
- 비밀번호·키 값은 절대 문서·코드에 쓰지 않는다 (이름과 보관 위치만)
- **`scripts/content/build-treatments.js` 는 실행하지 않는다 (2026-12-08 실행 막음)** — 진료과목 페이지 파일(`treatment/*.html`)을 직접 고쳐(사진 설명 alt · 사진 띠 등) 이 스크립트와 맞지 않음. 실행하면 직접 고친 내용이 지워지므로 그냥 실행하면 안내만 출력하고 끝난다. 꼭 다시 만들어야 하면 차이를 확인한 뒤 `--force` 로 실행하고, 이어서 `md-to-faq.js` 도 다시 실행. 진료 페이지 문구는 지금은 HTML 을 직접 고친다
- **FAQ 원고(`docs/content/faq-50.md`) → `node scripts/build-all.js`(= `md-to-faq.js` 포함)** — `assets/data/faq.json` + `faq/index.html` FAQPage 구조화 데이터 + 진료과목 페이지 6개 '많이 묻는 질문' 목록 HTML(`<!-- T-FAQ:START -->` ~ `END` 사이, 진료 페이지 노출 · 앞 6개). 진료 페이지 화면은 데이터(관리자 수정 포함)와 다를 때만 다시 그림
- **치과 백과사전(2026-12-23)**: 데이터 `assets/data/encyclopedia.json` → `node scripts/build-all.js`(= `build-encyclopedia.js` 포함) — `encyclopedia/` 121개 페이지. 매번 원본(`docs/content/encyclopedia-source.html`, 사이트에 올리지 않음)과 대조해 하나라도 다르면 멈춘다. 병원 요청으로 문장을 고친 용어는 데이터에 `"edited": true`. `--extract` 는 원본에서 처음부터 다시 뽑는 옵션(고친 내용이 지워짐)
- **메타태그 · 구조화 데이터(JSON-LD) · 사이트맵(2026-12-23)**: 페이지 `<!-- SEO:START -->` ~ `<!-- SEO:END -->` 사이는 자동 생성 — HTML 에서 직접 고치지 말 것
  - 주소 = `scripts/site.config.js` `SITE_URL` 한 곳 · 제목·설명 = `scripts/content/build-seo.js` `PAGES`(설명 80~120자, 페이지마다 다르게) · 지점·의료진·SNS·진료시간 = `site-data.js` · 경로(BreadcrumbList) = `components/header.html` 메뉴
  - 새 페이지를 만들면 `PAGES` 에 한 줄 추가 (빠지면 `check-seo.js` 가 알림). 별점·후기(AggregateRating · Review)는 넣지 않는다
  - 지점 좌표(`site-data.js` `geo`)는 오시는길 카카오맵 마커와 같은 값 — 지도 코드를 바꾸면 같이 고칠 것
  - 네이버 예약 링크(`naverBooking`)를 넣으면 구조화 데이터에도 자동으로 들어감. 공휴일 진료시간은 구조화 데이터에 넣지 않음(평일·토요일 공휴일 시간이 다르고 명절은 휴진이라 정확히 적을 수 없음 — 화면 표에는 있음)
  - `sitemap.xml` 날짜 = 파일의 마지막 커밋 날짜(커밋 전이면 오늘). 고친 날과 커밋한 날이 다르면 build-all 이 `sitemap.xml` 만 한 번 더 바꿀 수 있음 → 그대로 커밋
- 커밋 전 개인 계정 이름·개인 이메일이 코드에 들어가지 않았는지 검색
- 메인 의료진 순서(`site-data.js` `mainDoctorOrder`)와 의료진 소개 페이지 순서(`doctorOrder`)는 **따로 관리**한다 (2026-11-10 — 의료진 소개는 대표원장 → 김영우 → …, 메인은 대표원장 가운데 배치)
- 진료과목 페이지 '지점 안내'(원고 '진료 연결')에는 **담당 의료진을 표시하지 않는다** — 의료진 변동 가능성 때문(2026-11-10). 원고의 관련 진료과(`treatments.json` `specialties`)는 데이터로만 남겨 두고 화면에서는 쓰지 않음. 지도·전화하기 버튼도 뺐다(전화는 하단 바·퀵메뉴·카드 안 전화번호 링크로)
- **서브페이지 레이아웃(2026-11-30): 사이드 메뉴 없이 가운데 단일 폭(최대 1200px) + 제목 아래 가로 탭** — 진료과목·의료진 소개·병원 오시는길·커뮤니티(목록·상세)·FAQ·상담문의(목록·작성) 모두 같은 틀. 치과소개(`about/intro.html`)는 풀스크린이라 제외
  - 구조: `.sub-layout`(컨테이너) > `.sub-body` > [`.sub-head` 경로 · 제목 52px · 설명 18px(왼쪽 정렬)] → [`.sub-tabs` 같은 묶음 가로 탭(가운데)] → 본문 섹션. 모든 섹션이 이 한 컨테이너 안(페이지별로 화면 가운데로 옮기거나 폭을 따로 계산하지 않음)
  - 컨테이너 좌우 여백 40px(768px 이하 20px). PC 에서 플로팅 퀵메뉴에 글이 가리지 않게, 화면이 좁으면(1280px 근처) 여백이 퀵메뉴 폭만큼 늘어남(왼쪽 = 오른쪽)
  - 가로 탭은 HTML 에 직접 쓴다(진료과목은 `build-treatments.js` 가 만듦). 탭 줄이 화면 위로 사라지면 하단 메뉴 선택바(`.subnav-bar`, common.js `initSubnavBar`)가 나타남
  - 왼쪽 사이드 메뉴(`.lnb`)를 다시 만들지 않는다 — 넓은 화면에서 본문 폭을 줄이고, 진료 페이지 위·아래 영역 폭이 달라지는 문제가 있었음
