# 데이터 연결 명세 (API-SPEC)

이 문서와 `assets/js/api.js` 만 보면 어떤 서버(직접 만든 API, BaaS, 호스팅 게시판 등)로든 연결할 수 있게 정리한 문서입니다.
지금 사이트는 **서버 없이 동작하는 시안**입니다. 데이터는 `assets/data/*.json` 더미 + 브라우저 저장소(관리자 수정본·상담 = localStorage, 사진 = IndexedDB — 시연용, 4-11)로 움직입니다.

- 작성: 2026-11-06 · 대상: 서버 연결을 맡을 개발자
- 특정 서비스에 묶여 있지 않습니다. 부록의 Supabase 예시는 **선택 사항**입니다.

**구현 상태 (2026-12-23 — FTP 업로드본, PHP 5.6 · MySQL 5.5)**

| 부분 | 상태 | 서버 코드 |
|---|---|---|
| 2장 상담문의 함수 8개 | ✅ 구현 | `inc/api/inquiry.php` · `inc/inquiries.php` · `inc/admin-api.php` |
| 4-8 관리자 로그인 | ✅ 구현 (관리자 1명, 권한 구분 없음) | `inc/admin-auth.php` |
| 4-1 ~ 4-4, 4-6, 4-9, 4-10 게시판·팝업 관리 | ⏳ 2단계 — 지금은 `assets/data/*.json` 을 읽기만 | — |
| 4-5, 4-12 회원 · 4-13 관리자 계정 관리 · 4-14 소셜 로그인 | ⏳ 2단계 — 업로드본에서는 숨김 | — |

화면 → 서버 연결은 `assets/js/api-consult.js`. 아래 '지금'·'시안' 설명은 github.io 시안 기준입니다. 설치·테스트 순서는 `docs/HANDOVER.md` '상담 문의 · 관리자 서버 기능'.

---

## 1. 구조 — 무엇을 바꾸면 되나

```
화면 코드 (common.js 폼 · inquiry.js 상담 현황 · admin.js·admin-board.js · board.js · main.js · pages.js)
        │  window.API.함수() 만 부른다. 저장 방식은 모른다
        ▼
assets/js/api.js   ← 서버 연결 때 바꾸는 곳은 여기 하나 (함수 '안쪽'만)
        │
        ▼
지금: assets/data/*.json + 브라우저 저장소(4-11) →   나중: 서버 API
```

- **함수 이름 · 입력값 · 반환 형식은 그대로 두고, 함수 안쪽만 서버 호출로 바꿉니다.** 그러면 화면 코드는 한 줄도 고치지 않아도 됩니다.
- 서버 주소·공개 키처럼 브라우저에 보여도 되는 값은 `.env` → `scripts/build-config.js` → `assets/js/config.js` (`window.SITE_CONFIG`) 로 넣습니다.
  배포는 GitHub Secrets 에 넣으면 Actions 가 생성합니다 (`docs/DEPLOYMENT.md`). **비밀 키(관리자 키·DB 비밀번호)는 절대 넣지 않습니다** — config.js 는 누구나 볼 수 있습니다.
- `scripts/build-config.js` 의 `PUBLIC_KEYS` 에 새 키 이름을 추가하면 config.js 에 들어갑니다. 지금 이름 `SUPABASE_URL`·`SUPABASE_ANON_KEY` 는 예전 계획의 흔적이라, 다른 서버를 쓰면 `API_BASE_URL` 같은 이름으로 바꿔도 됩니다.

### 1-1. 공통 규칙 (상담문의 함수)

모든 상담문의 함수는 `Promise` 를 돌려주고, 결과는 아래 두 형식 중 하나입니다.

```json
{ "ok": true, "data": { } }
```
```json
{ "ok": false, "error": { "code": "WRONG_PASSWORD", "message": "비밀번호가 일치하지 않습니다.", "field": "password", "retryAfter": 30 } }
```

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `ok` | boolean | 필수 | 성공 여부 |
| `data` | object | 성공 시 | 함수별 반환 데이터 |
| `error.code` | string | 실패 시 | 아래 오류 코드 중 하나 |
| `error.message` | string | 실패 시 | **화면에 그대로 보여 줄 한국어 문장** (서버 응답 문구를 그대로 써도 되고, api.js 에서 코드별 문구로 바꿔도 됨) |
| `error.field` | string | 선택 | `VALIDATION` 일 때 문제 있는 칸 (`branch`·`treatment`·`name`·`phone`·`password`·`content`·`answer`·`status`) — 화면이 그 칸에 포커스 |
| `error.retryAfter` | number | 선택 | `LOCKED`·`RATE_LIMITED` 일 때 다시 시도까지 남은 초 |

| 오류 코드 | 언제 | 화면 동작 |
|---|---|---|
| `VALIDATION` | 입력값 오류 (빈 칸, 형식, 길이, 링크 포함) | 폼 아래 빨간 문구 + 해당 칸 포커스 |
| `NOT_FOUND` | 없는(삭제된) 글 | 안내 문구 |
| `WRONG_PASSWORD` | 상담 글 비밀번호 틀림 | '비밀번호가 일치하지 않습니다. (n/5)' |
| `LOCKED` | 서버가 틀린 횟수 초과로 잠금 | 안내 문구 (retryAfter 초) |
| `RATE_LIMITED` | 짧은 시간에 너무 많이 등록·조회 (같은 연락처 10분 내 재등록 등) | 안내 문구 |
| `UNAUTHORIZED` | 관리자 함수를 관리자가 아닌 사람이 부름 | 안내 문구 (관리자 로그인 화면으로 보내는 것은 서버 연결 때 추가) |
| `NETWORK` | 서버 연결 실패·서버 오류 | '잠시 후 다시 시도하거나 전화로 문의해 주세요' |

공통 값

| 이름 | 값 |
|---|---|
| 지점 `branch` | `'changwon'`(창원점) · `'masan'`(마산점). 공지·소식·사례는 두 지점 공통 `'both'` 도 있음 |
| 상담 상태 `status` | `'received'`(접수) · `'answered'`(답변완료) |
| 날짜 | ISO 8601 문자열 — `'2026-11-06T14:10:00+09:00'` 또는 UTC `'2026-11-06T05:10:00.000Z'` |
| 진료과목 `treatment` | `'임플란트'`·`'치아교정'`·`'일반치료'`·`'사랑니·스케일링'`·`'심미치료'`·`'기타'` (폼 select 의 글자 그대로. 메인 빠른 상담문의는 `'기타'`) |

---

## 2. 상담문의 (게시판)

### 2-1. 화면과 흐름

| 화면 | 파일 | 부르는 함수 |
|---|---|---|
| 상담문의 작성 폼 (전송 성공 → 목록으로, 방금 쓴 글 맨 위 '내 문의') | `faq/contact-write.html` | `createInquiry` |
| 진료과목 5페이지 빠른상담 (내용 칸 없음) | `treatment/*.html` | `createInquiry` |
| 메인 FAQ 옆 빠른 상담문의 | `index.html` | `createInquiry` |
| 상담문의 목록 (FAQ > 상담문의) · 비밀번호 열람 | `faq/contact.html` (`assets/js/inquiry.js`) — 예전 주소 `faq/status.html` 은 쿼리를 유지한 채 여기로 자동 이동 | `listInquiries` · `getInquiry` |
| 모든 상담 폼·완료 문구의 시안 안내 | common.js `inquiryForm` · main.js · inquiry.js | `isDeliveryReady` |
| 관리자 | `admin/index.html` (`assets/js/admin.js`) | `adminListInquiries` · `adminGetInquiry` · `answerInquiry` · `updateInquiryStatus` · `deleteInquiry` |

'내 문의' 표시는 화면 기능이다 — 이 탭에서 쓴 글 번호를 sessionStorage(`witee-inquiry-mine`)에 남겨 표시만 한다(열람에는 여전히 비밀번호 필요). 서버 연결 뒤에도 그대로 동작한다.

**운영 방식 (2026-12-11 결정 — 개인정보처리방침과 맞춤)**
- 상담 문의는 **서버 DB 에 저장**한다. 외부 메일 전송 서비스(Web3Forms)는 쓰지 않는다 — 처리방침에서 Web3Forms 국외 이전 조항을 삭제했으므로 운영에서 Web3Forms 로 보내면 방침과 어긋남
- 병원은 **관리자 상담 목록**(`adminListInquiries` · `adminGetInquiry`)에서 조회하고 `answerInquiry` 로 답변한다. 알림이 필요하면 서버가 보냄(아래 '메일 알림')
- **보유 기간: 상담 완료 후 1년** (처리방침 제3조 2 · 상담 동의 문구). 기준 시각 = 상담 완료(답변완료 `answeredAt`, 답변을 다시 고치면 마지막 시각). 1년이 지나면 서버 스케줄 작업이 **자동 파기**(복구 불가 삭제, 백업본 포함) + 파기 기록(건수·일시)만 남김. 답변 없이 남은 글의 처리 기준(예: 접수일 기준 1년)은 서버 만들 때 정할 것
- 서버 저장 위치가 국외(해외 리전)이거나 서버 운영을 외부 업체에 맡기면 처리방침에 국외 이전·위탁 항목을 다시 넣어야 함(HOSPITAL-CHECK #54)
- **Web3Forms = 시안용 임시. 서버 연결 시 제거 대상**: `api.js` `notifyByEmail` · `isDeliveryReady` 의 키 판단 · `.env.example`·GitHub Secrets 의 `WEB3FORMS_ACCESS_KEY` · `build-config.js` 의 해당 값

흐름: 폼 작성 → `createInquiry` 저장(+ 병원 메일 알림 — 지금 시안만 Web3Forms) → 상담문의 목록 맨 위에 '접수' → 제목을 누르고 비밀번호 4자리 → `getInquiry` 로 본인 내용 → 관리자 답변 `answerInquiry` → 목록 '답변완료', 본인 화면에 답변 표시.

### 2-2. 데이터 항목 (`inquiries`)

| 필드 | 타입 | 필수 | 설명 | 공개 범위 |
|---|---|---|---|---|
| `id` | number | 필수 | 글 번호 (서버가 발급, 1부터 증가) | 누구나 |
| `branch` | `'changwon'`\|`'masan'` | 필수 | 상담 지점 | 누구나 |
| `treatment` | string | 필수 | 진료과목 | 누구나 |
| `name` | string (1~20자) | 필수 | 이름 | 목록은 **가린 이름만** (`홍*동`, 두 글자 `이*`, 네 글자 `남**수`) · 실명은 관리자만 |
| `phone` | string (`010-1234-5678`) | 필수 | 연락처 | 본인에게도 **일부만** (`010-****-5678`) · 전체는 관리자만 |
| `content` | string (0~1000자) | 선택 | 문의 내용. 빠른상담 폼은 내용 칸이 없어 빈 문자열 | 비밀번호 확인 후 본인 · 관리자 |
| `password` | string | 필수 | 숫자 4자리. **서버는 해시로만 저장** (bcrypt·argon2 등). 어떤 응답에도 넣지 않음 | 없음 |
| `status` | `'received'`\|`'answered'` | 필수 | 기본 `'received'`, 답변 등록 시 자동 `'answered'` | 누구나 |
| `answer` | string (0~2000자) | 선택 | 병원 답변 | 비밀번호 확인 후 본인 · 관리자 |
| `answeredAt` | 날짜 \| null | 선택 | 마지막 답변 등록 시각 | 본인 · 관리자 |
| `createdAt` | 날짜 | 필수 | 접수 시각 (서버 시각으로) | 누구나 (목록은 날짜만 표시) |
| `source` | string | 선택 | 어느 폼에서 왔는지 — `'상담문의'`·`'빠른상담'`·`'빠른 질문'` (관리자 '경로' 칸) | 관리자 |

서버에 함께 두면 좋은 항목(화면에는 안 씀): `agreedAt`(개인정보 동의 시각), `ip`·`userAgent`(스팸 대응, 보관 기간 짧게), `deletedAt`(복구가 필요하면 소프트 삭제).

화면이 만드는 값(서버가 주지 않아도 됨): 목록 번호(전체 건수 기준 역순), 자동 제목 `'{진료과목} 상담 문의입니다'` — 단, 지금 시안은 api.js 가 `title` 을 만들어 돌려줍니다. 서버가 주지 않으면 api.js 에서 붙이세요.

### 2-3. 함수별 명세

#### `listInquiries({ branch, page, perPage })` — 상담 현황 목록 (공개, 누구나)

요청

| 필드 | 타입 | 필수 | 기본 | 설명 |
|---|---|---|---|---|
| `branch` | `'changwon'`\|`'masan'` | 선택 | 전체 | 지점 필터 |
| `page` | number | 선택 | 1 | 1부터. 범위를 넘으면 마지막 페이지 |
| `perPage` | number | 선택 | 15 | 화면은 15 (지점별 건수 칩에는 1 로 불러 `total` 만 씀) |

반환 `data`

```json
{
  "items": [
    { "id": 12, "branch": "masan", "treatment": "임플란트", "title": "임플란트 상담 문의입니다",
      "maskedName": "홍*동", "status": "received", "createdAt": "2026-11-06T13:32:00+09:00" }
  ],
  "total": 12, "page": 1, "perPage": 15, "totalPages": 1
}
```

- `items` 는 최신순. **`name`·`phone`·`content`·`answer` 는 절대 넣지 않습니다** (가린 이름은 서버에서 만들어 보낼 것 — 실명을 보내고 화면에서 가리면 개발자 도구로 보입니다).
- 오류: `NETWORK`, `RATE_LIMITED`

#### `getInquiry(id, password)` — 본인 문의 열람 (비밀번호 확인)

요청: `id` number (필수), `password` string 숫자 4자리 (필수)

반환 `data`

```json
{ "id": 12, "branch": "masan", "treatment": "임플란트", "title": "임플란트 상담 문의입니다",
  "maskedName": "홍*동", "maskedPhone": "010-****-5678",
  "content": "임플란트 비용이 궁금합니다.", "status": "answered",
  "answer": "검진 후 안내드립니다.", "answeredAt": "2026-11-06T15:00:00+09:00",
  "createdAt": "2026-11-06T13:32:00+09:00" }
```

- 오류: `NOT_FOUND` · `WRONG_PASSWORD` · `LOCKED`(retryAfter) · `RATE_LIMITED` · `NETWORK`
- 비밀번호는 URL 쿼리에 넣지 말고 **POST 본문**으로 보냅니다 (서버 로그·브라우저 기록에 남지 않게).
- 시안은 화면(inquiry.js)이 같은 글 5회 연속 틀리면 30초 입력을 막습니다(sessionStorage). **새로고침·다른 브라우저로 쉽게 피할 수 있어서 실제 제한은 서버가 해야 합니다** (아래 3장).

#### `createInquiry(data)` — 상담 등록 (누구나)

요청

| 필드 | 타입 | 필수 | 규칙 |
|---|---|---|---|
| `branch` | `'changwon'`\|`'masan'` | 필수 | |
| `treatment` | string | 필수 | 진료과목 글자 |
| `name` | string | 필수 | 앞뒤 공백 제거, 1~20자 |
| `phone` | string | 필수 | `^01[016789]-?\d{3,4}-?\d{4}$` (화면이 하이픈을 넣어 보냄) |
| `password` | string | 필수 | `^\d{4}$` |
| `content` | string | 선택 | 앞뒤 공백 제거, 최대 1000자, `http://`·`https://`·`www.` 포함 금지 |
| `contentRequired` | boolean | 선택 | 내용 칸이 있는 폼이면 true → 5자 미만 금지. (서버는 `source` 로 판단해도 됨) |
| `source` | string | 선택 | `'상담문의'`·`'빠른상담'`·`'빠른 질문'` |

(개인정보 동의 체크는 화면에서 필수로 막습니다. 서버에 `agreedAt` 을 남기려면 `agreed: true` 필드를 추가하세요.)

```json
{ "branch": "masan", "treatment": "임플란트", "name": "홍길동", "phone": "010-1234-5678",
  "password": "4321", "content": "임플란트 비용이 궁금합니다.", "contentRequired": true, "source": "상담문의" }
```

반환 `data`

```json
{ "id": 12, "createdAt": "2026-11-06T13:32:00+09:00", "notified": true }
```

- `notified`: 병원 메일 알림을 보냈는지. 화면은 쓰지 않습니다(정보용).
- 오류: `VALIDATION`(field) · `RATE_LIMITED` · `NETWORK`
- **시안 안내**: `isDeliveryReady()`(동기, boolean)가 false 면 화면이 상담 폼 버튼 아래(메인 FAQ 빠른 질문 박스는 제외 — main.js `demoNote: false`)와 접수 완료 문구에 '시안 화면입니다. 실제로 병원에 전달되지 않습니다.' 를 보입니다. 지금은 Web3Forms 키가 있으면 true. **서버에 저장·알림을 연결하면 true 를 돌려주도록 바꾸세요** — 그러면 안내가 사라지고 원래 '접수되었습니다'
- **메일 알림**: 지금은 api.js 가 저장 뒤 Web3Forms 로 병원에 메일을 보냅니다(키 `WEB3FORMS_ACCESS_KEY`, 실패해도 저장은 성공). **⚠️ 시안용 임시 — 서버 연결 시 제거 대상**(2-1 '운영 방식': 운영은 서버 DB 저장, 처리방침에 Web3Forms 없음). 서버가 저장 시 알림(메일·문자·카카오 알림톡 등)을 보내게 되면 api.js 의 `notifyByEmail` 호출을 지우세요. 알림 메일에 문의 내용·연락처가 들어가므로 수신 주소 관리에 주의.
- 허니팟: 폼의 숨은 칸 `website` 에 값이 있으면 화면이 **보내지 않고** 성공처럼 보여 줍니다. 서버로 보내지 않으므로 서버 쪽 스팸 차단은 따로 필요합니다.

#### `adminListInquiries({ branch, status, q, page, perPage })` — 관리자 목록 (관리자만)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `branch` | string | 선택 | 지점 |
| `status` | `'received'`\|`'answered'` | 선택 | 상태 |
| `q` | string | 선택 | 이름 일부 또는 연락처 숫자 2자리 이상 (하이픈 무시) |
| `page`·`perPage` | number | 선택 | 기본 1 · 15 |

반환 `data`

```json
{
  "items": [
    { "id": 12, "branch": "masan", "treatment": "임플란트", "title": "임플란트 상담 문의입니다",
      "name": "홍길동", "phone": "010-1234-5678", "content": "임플란트 비용이 궁금합니다.",
      "source": "상담문의", "status": "received", "answer": "", "answeredAt": null,
      "createdAt": "2026-11-06T13:32:00+09:00" }
  ],
  "total": 12, "page": 1, "perPage": 15, "totalPages": 1,
  "counts": { "all": 12, "received": 6, "answered": 6 }
}
```

- `counts` 는 지점·검색 조건만 적용하고 상태 필터는 빼고 센 값 (화면 위 '전체 · 접수 · 답변완료').
- `password` 는 관리자에게도 보내지 않습니다.
- 오류: `UNAUTHORIZED` · `NETWORK`

#### `adminGetInquiry(id)` — 관리자 상세 (관리자만)

반환 `data` = `adminListInquiries` 의 `items` 한 개와 같은 형식. 오류: `NOT_FOUND` · `UNAUTHORIZED` · `NETWORK`

#### `answerInquiry(id, answer)` — 답변 등록·수정 (관리자만)

요청: `id` number, `answer` string 1~2000자 (앞뒤 공백 제거)
반환 `data`: `{ "id": 12, "status": "answered", "answer": "…", "answeredAt": "2026-11-06T15:00:00+09:00" }`
- 상태는 **자동으로 `'answered'`**. 다시 등록하면 답변을 덮어쓰고 `answeredAt` 갱신 (이력이 필요하면 서버에 별도 보관).
- 오류: `VALIDATION`(field `answer`) · `NOT_FOUND` · `UNAUTHORIZED` · `NETWORK`

#### `updateInquiryStatus(id, status)` — 상태 변경 (관리자만)

요청: `id` number, `status` `'received'`\|`'answered'`
반환 `data`: `{ "id": 12, "status": "received" }` — `'received'` 로 되돌려도 답변 내용은 지우지 않습니다.
오류: `VALIDATION`(field `status`) · `NOT_FOUND` · `UNAUTHORIZED` · `NETWORK`

#### `deleteInquiry(id)` — 삭제 (관리자만)

요청: `id` number · 반환 `data`: `{ "id": 12 }` · 오류: `NOT_FOUND` · `UNAUTHORIZED` · `NETWORK`
화면은 사이트 확인 팝업(`UI.confirm`)으로 한 번 더 묻고 부릅니다.

### 2-4. 서버 주소

**✅ 실제 구현 (2026-12-23)** — POST 는 모두 `csrf` 필수(먼저 `action=token` 으로 받음, 오래되면 오류 코드 `CSRF` → 화면이 한 번 다시 받아 재시도). 그 밖의 추가 오류 코드: `NOT_READY`(DB 설정·설치 전 또는 상담 끔)

| 함수 | 주소 | 보내는 값 |
|---|---|---|
| (토큰) | `GET inc/api/inquiry.php?action=token` · `GET admin/api.php?action=token` | — |
| `listInquiries` | `GET inc/api/inquiry.php?action=list` | branch · page · perPage(최대 50) |
| `createInquiry` | `POST inc/api/inquiry.php` action=create | branch · treatment · name · phone · password · content · source · agree=1 · website(숨김 칸, 비어 있어야 함) |
| `getInquiry` | `POST inc/api/inquiry.php` action=view | id · password |
| `login` · `logout` | `POST admin/api.php` action=login · logout | id · password |
| `checkSession` | `GET admin/api.php?action=session` | — |
| `adminListInquiries` | `POST admin/api.php` action=list | branch · status · q · page · perPage(최대 500) |
| `adminGetInquiry` · `deleteInquiry` | `POST admin/api.php` action=get · delete | id |
| `answerInquiry` · `updateInquiryStatus` | `POST admin/api.php` action=answer · status | id · answer / status |

다른 서버에서 REST 로 다시 만든다면 (예시 — 형식은 자유)

| 함수 | 메서드·경로 예시 | 인증 |
|---|---|---|
| `listInquiries` | `GET /inquiries?branch=masan&page=1&perPage=15` | 없음 |
| `getInquiry` | `POST /inquiries/{id}/verify` 본문 `{ "password": "4321" }` | 없음 (횟수 제한) |
| `createInquiry` | `POST /inquiries` | 없음 (스팸·횟수 제한) |
| `adminListInquiries` | `GET /admin/inquiries?branch=&status=&q=&page=` | 관리자 |
| `adminGetInquiry` | `GET /admin/inquiries/{id}` | 관리자 |
| `answerInquiry` | `PUT /admin/inquiries/{id}/answer` 본문 `{ "answer": "…" }` | 관리자 |
| `updateInquiryStatus` | `PATCH /admin/inquiries/{id}` 본문 `{ "status": "received" }` | 관리자 |
| `deleteInquiry` | `DELETE /admin/inquiries/{id}` | 관리자 |

api.js 안에서 HTTP 상태 코드를 위 오류 코드로 바꿔 주면 됩니다 (예: 400→`VALIDATION`, 401/403→`UNAUTHORIZED` 또는 `WRONG_PASSWORD`, 404→`NOT_FOUND`, 423→`LOCKED`, 429→`RATE_LIMITED`, 그 외·연결 실패→`NETWORK`).

---

## 3. 서버에서 반드시 처리할 것

화면에서 하는 검사는 **사용 편의를 위한 것**이고 보안이 아닙니다. 브라우저 코드는 누구나 고치거나 건너뛸 수 있으므로, 아래 '서버' 칸은 전부 서버에서 다시 해야 합니다.

**구현 상태 (2026-12-23):** 상담문의 · 관리자 로그인에 해당하는 줄은 ✅ 업로드본에 구현. 아직 없는 것 — 목록 조회 횟수 제한 · 관리자 변경 기록(감사 로그) · 파기 기록 · 캡차 · HTTPS 강제(인증서 적용 뒤) · 백업 정책(호스팅). 회원 · 관리자 권한 구분 · 열람 기록 · 탈퇴 파기는 2단계.

| 항목 | 화면에서 하는 것 (지금) | 서버가 해야 하는 것 |
|---|---|---|
| 비밀번호 저장·확인 | 숫자 4자리 형식 검사. 시안은 평문 비교 | **해시로 저장**(bcrypt·argon2, 솔트 포함), 확인도 해시 비교. 응답·로그에 비밀번호를 남기지 않음 |
| 틀린 횟수 제한 | 같은 글 5회 연속 틀리면 30초 입력 막기 (sessionStorage — 새로고침·다른 브라우저로 피할 수 있음) | 글 번호 + IP 기준 연속 실패 횟수 저장, 5회면 일정 시간 잠금(`LOCKED`, `retryAfter`). 4자리는 경우의 수가 1만 개뿐이라 **반드시 필요** |
| 목록 공개 범위 | 받은 값만 표시 | 목록 응답에는 **번호·지점·진료과목·가린 이름·상태·작성일만**. 실명·연락처·내용·답변은 넣지 않음 (가린 이름은 서버에서 만들 것) |
| 내용·연락처·답변 | 비밀번호가 맞을 때만 팝업에 표시, 연락처는 일부만 | 비밀번호 확인을 통과했을 때만, 또는 관리자에게만 응답. 본인에게도 연락처는 `010-****-5678` |
| 관리자 인증·권한 | 로그인 화면 흐름만(시안 — `?mock=admin` 이면 통과, 보안 기능 아님 — 4-8) | 관리자 로그인(세션·토큰), 모든 관리자 함수에서 권한 확인 → 아니면 `UNAUTHORIZED`. `/admin/` 은 로그인 전 접근 시 로그인 화면으로. 관리자 계정은 병원 명의, 2단계 인증 권장 |
| 답변·상태 변경·삭제 | 관리자 화면 버튼 | 관리자만 가능. 누가 언제 바꿨는지 기록(감사 로그) 권장 |
| 입력값 검사 | 빈 칸·형식·길이·내용 5자 미만·링크 포함 막기 | 같은 규칙을 서버에서 다시 검사(`VALIDATION`). HTML 태그는 저장 전 이스케이프 또는 표시 때 이스케이프(지금 화면은 표시할 때 이스케이프함) |
| 스팸 차단 | 허니팟(숨은 칸), 링크 포함 글 막기 | 같은 연락처 **10분 안 재등록 막기**, 링크 포함 글 막기, 같은 IP 짧은 시간 다수 등록 막기(`RATE_LIMITED`). 필요하면 캡차(reCAPTCHA·Turnstile 등) |
| 요청 횟수 제한 | 없음 | 목록 조회·비밀번호 확인·등록 모두 IP 기준 요청 횟수 제한 |
| 메일 알림 | 저장 뒤 Web3Forms 로 발송 (공개 키, 실패해도 저장 유지) — **시안용 임시, 서버 연결 시 제거** | 저장은 서버 DB. 알림이 필요하면 서버에서 보내고 화면 발송(`notifyByEmail`)·Web3Forms 키 제거. 알림 실패 재시도 |
| 개인정보 보관·파기 | 없음 | 보관 기간이 지나면 자동 파기(스케줄 작업) 또는 관리자 파기 절차. **상담 문의: 상담 완료(답변완료 `answeredAt`) 후 1년 지나면 자동 파기**(처리방침 제3조 2, 2-1 '운영 방식'). 회원: 탈퇴 시 파기. 파기 기록 보관 |
| 통신 | — | HTTPS 만. 관리자 API 는 CORS 를 사이트 도메인으로 제한 |
| 백업 | — | 정기 백업 + 백업본도 같은 보관 기간 적용 |
| 회원·관리자 비밀번호 | 시연: 브라우저에 SHA-256 해시만(원문 저장 안 함 — 그래도 보안 아님) | **단방향 암호화 저장**(bcrypt·argon2 등 솔트 포함 느린 해시). 관리자에게도 비밀번호·해시를 주지 않음. 비밀번호 초기화는 임시 비밀번호·재설정 메일로 |
| 회원·관리자 로그인 실패 제한 | 없음(시연) | 아이디·IP 기준 연속 실패 횟수 → 일정 시간 잠금(`LOCKED`, `retryAfter`) |
| 관리자 권한 검사 | 메뉴 숨김만(시안: 로그인한 계정을 최고관리자로 간주) | 모든 관리자 API 에서 세션 + 권한(`최고관리자`/`일반`) 확인. **관리자 계정 API 는 최고관리자만**. 사용 중지 계정은 로그인·API 모두 거부 |
| 회원 개인정보 열람 기록 | 없음 | 관리자가 회원 상세를 열거나 상태를 바꿀 때 **누가·언제·누구를·무엇을** 기록(개인정보 접속기록 — 보관 기간은 법령·방침 확인) |
| 탈퇴 회원 정보 파기 | 시연: 상태만 '탈퇴'로(정보는 브라우저에 남음) | 탈퇴 즉시 또는 방침에 정한 기간 뒤 이름·연락처·이메일 등 파기(아이디는 재사용 막기용 해시만 남기는 방식 권장). **기준은 개인정보처리방침과 맞출 것** |

개인정보처리방침에 추가할 것: 수집 항목(이름·연락처·상담 내용·비밀번호), 보관 기간, 처리 위탁(서버·메일 서비스 업체, 국외 이전 여부), 파기 방법.

---

## 4. 그 밖의 데이터 (지금 더미 JSON 으로 동작)

이 함수들은 상담문의보다 먼저 만들어져서 **`{ ok, data }` 로 감싸지 않고 값을 바로 돌려줍니다** (실패하면 예외). 화면 코드가 이 형식으로 쓰고 있으므로 형식을 바꾸려면 화면 코드도 같이 고쳐야 합니다 — 그대로 두는 것을 권장합니다.

### 4-1. 공지사항 — `getNotices({ limit })`, `getNotice(id)` — **2단계**

- 더미: `assets/data/notice.json` · 화면: 메인 공지 4개, `community/notice.html`(목록), `community/notice-view.html?id=`
- `getNotices` 반환: 배열 — 고정 먼저, 그다음 최신순. `limit` 이 있으면 그 개수만

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | string | 필수 | 글 id |
| `title` | string | 필수 | 제목 |
| `branch` | `'changwon'`\|`'masan'`\|`'both'` | 필수 | 지점 |
| `date` | 날짜 | 필수 | 작성일 |
| `pinned` | boolean | 필수 | 상단 고정 |
| `summary` | string | 선택 | 요약(카드 보기) |
| `body` | string | 선택 | 본문 — 지금은 글자. 서버는 HTML 권장(표시 전에 허용 태그만 남기는 정리 필요) |
| `thumbnail` | string | 선택 | 이미지 경로(`assets/images/` 기준 파일명) 또는 전체 URL |
| `views` | number | 선택 | 조회수. 없으면 api.js 가 0 → 모두 0 이면 화면에서 조회수 칸 숨김 |

- `getNotice(id)` 반환: `{ post, prev, next }` (prev = 먼저 쓴 글, next = 나중에 쓴 글, 날짜순) 또는 없으면 `null`
- **빈 배열([])이면 화면은 빈 상태로 처리됩니다** (2026-11-09): 메인 = 공지 칸을 숨기고 소식이 전체 폭(공지·소식 둘 다 0개면 섹션 숨김), `community/notice.html` = 빈 상태 박스(진료시간·오시는길 / 상담문의 버튼). 1~4개면 있는 만큼만 표시
- 지금 `notice.json` 의 글은 모두 더미(`_dummy: true`)라 기본 화면에는 나오지 않습니다(실제 공지 0개)
- **`?mock=N` 파라미터는 시안 테스트용**: 주소에 `?mock=0` · `?mock=2` · `?mock=15` 등을 붙이면 더미 공지를 그 개수만큼 보여줍니다(api.js mockCount·mockRows, 상세 링크에도 이어 붙음). `?mockBranch=changwon`(또는 `masan`·`both`)을 함께 붙이면 더미 공지의 지점을 모두 그 값으로 바꿉니다(지점 필터 결과 0개 확인용, `?mock` 없이 쓰면 더미 전부). 관리자 화면(`admin/index.html?mock=N`)도 같습니다. 서버 연결 후에는 지워도 됩니다

### 4-2. 치과소식 — `getNews({ limit })`, `getNewsPost(id)` — **2단계**

- 소식도 공지와 같은 방식: `_dummy: true` 글은 기본 화면에서 빼고, 빈 배열이면 빈 상태 처리. 시안 테스트용 `?mockNews=N` = 실제 글 중 최신 N개만
- 더미: `assets/data/news.json`(88개, 기존 사이트 치과스토리에서 가져옴) + 본문 `assets/data/news/{id}.html` · 화면: 메인 캐러셀, `community/news.html`, `news-view.html?id=`
- 필드: `id`(예 `story-90`), `wrId`·`legacyUrl`(기존 사이트 글 번호·주소 — 404.html 이 옛 주소를 새 주소로 넘김), `title`, `category`(진료안내·치료정보·임플란트·틀니·치아교정·병원소식), `date`, `summary`, `thumbnail`, `imageCount`, `branch`, `views`(선택)
- `getNewsPost(id)` 반환: `{ post, html, prev, next }` 또는 `null`. `html` 안의 이미지 경로는 현재 페이지 기준으로 바꿔서 돌려줍니다(서버가 전체 URL 을 주면 변환 불필요)

### 4-3. 치료사례 — `getCases({ limit })`, `getCase(id)` (치료 전·후 사진 모두 로그인 회원만 — 2026-11-09) — **2단계**

- 데이터: `assets/data/cases.json` · 화면: `community/cases.html`(목록), `case-view.html?id=…`(상세), 메인 최신 3건 카드, 치아교정 갤러리 '{진료명} 치료사례 보기 →'(`cases.html?category=ortho-crowding` 등)
- **게시 동의가 확인된 사례만 내보낸다(`consentChecked: true`).** 기존 사이트 14건은 이관하지 않는다 — 병원이 게시 동의를 받은 사례만 관리자에서 새로 등록(HOSPITAL-CHECK #20). 지금 `cases.json` 은 0건
- **환자 이름(성씨 포함)은 데이터에 두지 않는다** — 이름 필드 없음. 제목·본문에도 쓰지 않을 것

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | string | 필수 | `case-{번호}` |
| `no` | number | 필수 | 번호 |
| `title` | string | 필수 | 목록 제목 (예: '덧니교정 — 비발치') |
| `categories` | string[] | 필수 | 큰 분류 (복수 가능: '치아교정' · '심미치료' · '보철' · '임플란트') |
| `category` | string | 선택 | 세부 분류 키 — 교정 7종: `ortho-crowding`(덧니교정) · `ortho-protrusion`(돌출입교정) · `ortho-openbite`(개방교합) · `ortho-deepbite`(과개교합) · `ortho-crossbite`(반대교합) · `ortho-partial`(부분·틈새교정) · `ortho-child`(어린이교정, 2026-11-10) / 심미치료 4종(2026-11-10): `aes-whitening`(치아미백) · `aes-laminate`(라미네이트) · `aes-allceramic`(올세라믹) · `aes-gum`(잇몸성형). 이름은 api.js `CASE_CATEGORIES` |
| `beforeImage` | string | null | 로그인 시 | 치료 전 사진 — **서버가 로그인 확인 후에만 값을 담을 것** (비로그인 응답에는 주소·파일 이름 모두 넣지 않음) |
| `afterImage` | string | null | 로그인 시 | 치료 후 사진 — 같은 규칙 |
| `period` | string | 필수 | 치료 기간 (예: '1년 8개월') |
| `extraction` | '발치' | '비발치' | 선택 | 발치 여부 |
| `consentChecked` | boolean | 필수 | 환자 게시 동의 확인 여부 — `true` 인 사례만 목록·상세·메인에 나옴 |
| `date` | 날짜 | 필수 | 등록일 |
| `branch` | 'changwon' | 'masan' | null | 선택 | 지점 |
| `body` | string | 선택 | 설명 (줄바꿈 
) |
| `categoryName` · `categoryLabel` | string | — | api.js 가 채움(큰 분류 '·' 연결 / 세부 분류 이름) |

- **보안 규칙 (2026-11-09)**
  - ⚠️ **현재 시안의 로그인 제한은 화면 표시만 가리는 것이며 파일 보호가 아니다.** 저장소·공개 사이트에 올린 파일은 주소만 알면 누구나 열 수 있다 → 실제 환자 사진은 저장소에 두지 않는다(README '환자 사진 규칙'). 기존 14건 사진은 저장소 밖에만 보관(`자료/치료사례/` 등)하고, 데이터는 2026-11-10 삭제(이관하지 않음)
  - 서버 연결 시: 전후 사진은 **로그인 확인 후에만** 내려준다 — 비공개 저장소(버킷)에 두고, 인증된 요청에만 발급되는 기한 있는 임시 주소(signed URL)로. 공개 경로(정적 사이트 폴더·공개 버킷)에 두지 않는다. 흐림 미리보기도 실제 사진에서 만든 것이면 같은 규칙
  - **`consentChecked: true` 인 사례만 일반 회원에게 제공**한다(목록·상세·메인 모두). 동의 확인 전 사례는 관리자 화면에서만
- 로그인 필요 규칙
  - 비로그인: 목록·메인 카드·상세 모두 BEFORE·AFTER 두 칸 흐림 자리 + '로그인 후 확인하실 수 있습니다' + 로그인. 카드를 누르면 `member/login.html?return=community/case-view.html?id=…` (로그인 후 그 사례로 — `pages.js loginReturnUrl`)
  - 로그인: 두 사진 표시. 사진 주소가 없으면(시안·예시) 회색 '사진 자리'
  - 서버: 사진은 비공개 저장소(버킷)에 두고, 로그인 세션을 확인한 요청에만 기한 있는 주소(signed URL)를 담는다
- 화면: 카드 = [BEFORE | AFTER] 나란히 + 진료 분류 · 치료 기간 · 발치 여부 + 아래 고지 '치료 결과는 개인의 구강 상태에 따라 다를 수 있으며 부작용이 발생할 수 있습니다.'(모든 카드·상세)
- 분류 칩: 치아교정 · 교정 7종 · 심미치료 · 심미 4종 · 보철 · 임플란트 (사례가 없어도 늘 보임). `?category=키` 로 열면 그 칩이 선택된 상태
- 시안: `?mock=N` → 예시 사례 N개(사진 없음, 교정 7종 돌아가며), `?login=1` → 로그인 상태(sessionStorage) — **서버 연결 때 둘 다 지울 것**
- 치료 전·후 사진은 환자 동의서가 있는 사진만 (의료광고 심의 기준도 확인). 기존 홈페이지 교정 상세의 전후 사진 14쌍은 저장소 밖 `자료/기존상세/orthodontics/before-after/` 보관 — 동의된 것만 등록(HOSPITAL-CHECK #18)
- 예전 데이터 필드(`originalTitle` · `afterBlur` · `afterOriginal` · `images` · `legacy`)는 쓰지 않는다 — 기존 14건 이관을 취소하면서 데이터와 가져오기 스크립트를 삭제(2026-11-10)

### 4-3-1. 치과 활동 — `getActivities({ featured, limit })` (2026-12-04) — **2단계**

- 데이터: `assets/data/activities.json`(2026-12-04 병원 자료 8개 — 자료/지역공헌/whitee-activities.zip, 대표 3개) · 화면: `community/activities.html`(사진 카드 목록 + 사진 크게 보기), 치과소개 `about/intro.html` OUR COMMUNITY(대표 3개 + 활동 더보기), 관리자 '치과 활동' 탭
- 반환: 배열 — `order` 오름차순. `featured: true` 를 주면 대표만, `limit` 이 있으면 그 개수만(치과소개 = `{ featured: true, limit: 3 }`). 사진이 0장인 활동은 빠짐

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | string | 필수 | 활동 id |
| `title` | string | 필수 | 활동명 |
| `date` | 날짜(`YYYY-MM-DD`) | 선택 | 활동 날짜 — 없으면 화면에 표시 안 함 |
| `summary` | string | 선택 | 설명 — 없으면 표시 안 함 |
| `points` | string[] | 선택 | 설명 아래 활동 목록(예: 온가족실버연합회 3줄) — 없으면 표시 안 함 |
| `images` | string[] | 필수(1장 이상) | 사진. 첫 장 = 카드 사진. 지금은 `assets/images/` 기준 파일 이름(확장자 없이 `activities/activity-02-1`, webp). 카드는 4:3 가운데 기준으로 잘라 보이고 크게 보기는 원본 비율 — 서버는 전체 URL 을 주면 됨 |
| `featured` | boolean | 필수 | 대표 활동(치과소개에 순서대로 앞 3개) |
| `order` | number | 필수 | 표시 순서(작을수록 앞) — 관리자 목록 ↑↓ 로 바꿈 |

- **공지사항과 같은 규칙**: 더미(`_dummy`)는 기본 화면에 나오지 않음 → 실제 활동이 0건이면 치과 활동 페이지 빈 상태('등록된 활동이 없습니다.'), 치과소개는 대표 3개가 안 되면 남는 칸에 자리표시 카드('활동명'). **`?mock=N`** = 예시 활동 N개 미리보기('활동 1'… 회색 자리표시 사진, 페이지 번호 확인용) — `community/activities.html?mock=9`, `about/intro.html?mock=9`, `admin/index.html?mock=9`
- 목록은 한 페이지 12개(넘으면 페이지 번호, 주소 `?page=N`)
- 관리자(시안): 등록·수정(활동명·날짜·설명·활동 목록·사진 여러 장·대표)·삭제·순서·대표 변경은 화면 안에서만. 서버에서 필요한 것: 목록/등록/수정/삭제, 순서 일괄 저장, 사진 업로드(여러 장), 관리자 권한 확인
- 사람이 나오는 사진은 게시 동의 확인 후 등록

### 4-4. FAQ — `getFaqs({ main })` — **2단계**

- 더미: `assets/data/faq.json` (66문항 — 병원 원고 50문항 + 진료과목 페이지 원고에서 옮긴 16문항, `docs/content/faq-50.md` 를 `node scripts/content/md-to-faq.js` 로 변환, 2026-12-07 · 2026-12-08) · 화면: 메인 FAQ 4개(`main: true`), `faq/index.html`(분류 탭 · `?cat=키`), 진료과목 페이지 6개 '많이 묻는 질문'(`treatment: true` — 같은 스크립트가 HTML 에도 미리 써 둠)
- 필드: `id`, `category`(분류 키 — 아래), `question`, `answer`(문단 = 빈 줄로 구분, 빈 값이면 화면이 '답변 준비 중'), `order`(순서, 작은 수 먼저), `visible`(게시 여부 — 다른 게시판과 같은 이름), `main`(메인 노출, 순서대로 앞 4개), `treatment`(진료 페이지 노출 true/false — 2026-12-08)
- `treatment`: 진료과목 페이지 '많이 묻는 질문'에 표시. 페이지 = `category` 와 같은 주소 키(`treatment/implant.html` → `implant`), 게시 중(`visible`) · `order` 순으로 **앞 6개만**. 지점 분류(`changwon` · `masan`)는 켜져 있어도 진료 페이지에 나오지 않음. 6개를 넘게 켜도 저장은 막지 않고 관리자 목록에 안내만 — 서버도 막지 말 것. 화면 호출: `getFaqs({ treatment: true, category: 'implant' })`
- 진료과목 페이지에는 FAQPage 구조화 데이터를 넣지 않음(같은 질문이 FAQ 페이지와 중복되지 않게 — FAQ 페이지에만)
- 분류 키 → 화면 이름 (`api.js` `FAQ_CATEGORIES`, 탭 순서 — 2026-12-08 진료 6개 + 지점 2개, 진료 키 = 진료과목 페이지 주소 이름): `implant` 임플란트 · `orthodontics` 치아교정 · `aesthetic` 심미치료 · `general` 일반진료 · `scaling` 스케일링 · `wisdom-tooth` 사랑니 발치 · `changwon` 창원점 · `masan` 마산점
- 돌려줄 때 화면이 `categoryName`(화면 이름)을 붙여 쓴다 — 서버가 키만 돌려줘도 됨
- 구조화 데이터(FAQPage)는 `faq/index.html` 에 정적으로 들어 있음(같은 스크립트가 생성). 서버에서 FAQ 를 바꾸면 페이지의 JSON-LD 도 같은 문장으로 다시 만들 것

### 4-4-1. 비급여 진료비용 — `getFees()`

- 더미: `assets/data/fee.json` (병원 제공 비급여 수가표 2026-12, 창원점·마산점 동일 — 19항목, 2026-12-31 임플란트 CT촬영 삭제) · 화면: `fee.html` (`pages.js` `renderFeePage`) — 분류 칩(진료)·인쇄는 화면에서 처리
- 반환 형태 (관리자에서 수정하게 만들 때도 이 모양 그대로 돌려주면 화면은 바꿀 것 없음):

```json
{
  "baseDate": "2026-12",                 // 기준일 (YYYY-MM 또는 YYYY-MM-DD)
  "baseDateLabel": "2026년 12월",         // 화면·인쇄에 보이는 기준일 문구
  "baseDateNote": "병원 제공 수가표 기준", // 기준일 옆 괄호 문구 (없으면 생략)
  "source": "병원 제공 비급여 수가표 (…)",  // 출처 메모 (화면에 안 보임)
  "categories": ["임플란트", "뼈이식", "크라운", "인레이", "레진", "교정"],  // 분류 칩 순서
  "items": [
    { "category": "임플란트", "name": "포인트 임플란트", "amount": 690000 },
    { "category": "교정", "name": "성인 교정(클리피)", "amount": 3500000, "from": true }
  ],
  "promo": { "lines": ["위 표기 진료 외 비급여 진료 일괄 20% 할인", "치아교정 정밀검사 무상지원"], "note": "*단, 엑스레이 촬영 및 보험진료비 본인부담금 발생" },
  "notes": ["임플란트 비용에는 …", "개인의 구강 상태에 따라 …"]
}
```

| 필드 | 형식 | 설명 |
|---|---|---|
| `items[].category` | string | 진료 (표 첫 칸) — `categories` 중 하나 |
| `items[].name` | string | 구분 (원본 글자 그대로) |
| `items[].amount` | number | 금액(원, 숫자). 화면은 `690,000원` |
| `items[].from` | boolean (선택) | `true` 면 금액 뒤 `~` (`3,500,000원~`) |
| `items[].hidden` | boolean (선택) | `true` 면 화면·인쇄에서 숨김 (데이터는 남김) |
| `promo` | object (선택) | 표 아래 안내 목록 맨 위 한 줄(글자색 `--color-accent`, 크기는 다른 안내와 같음) — `lines` 를 `, ` 로 잇고 `note` 는 앞 `*` 를 빼고 괄호로 붙임 (`위 … 할인, 치아교정 … 무상지원 (단, …)`). `promo` 를 지우거나 `lines` 를 비우면 그 줄만 사라짐 |
| `notes` | string[] | 그 아래 작은 글씨 안내 (한 줄 = 한 항목) |

- 관리자 화면에서 할 일(제안): 항목 추가·수정·삭제·순서 변경, 기준일·강조 문구·안내 바꾸기
- 의료법 제45조 고지 항목이라 **임의 작성 금지 — 병원 제공 수가표 기준으로만** 바꿉니다

### 4-5. 로그인·회원가입 — `isLoggedIn()`, `getCurrentUser()`, `isAdmin()`, `signInWithKakao()`, `signOut()` — **2단계**

- 화면: `member/login.html`·`member/join.html`, 헤더 로그인·회원가입 링크(로그인하면 'OOO 님 | 로그아웃') · `member/find.html`(아이디·비밀번호 찾기 입력 화면 — 서버 연결 후 동작, 예정 `POST /api/member/find-id` · `POST /api/member/reset-password`) · 회원가입 약관 동의(전체 동의 · [필수] 이용약관 · [필수] 개인정보 수집·이용 · [필수] 두 지점 간 회원정보 공동 이용 · [필수] 만 14세 이상 — 하나라도 없으면 VALIDATION, 2026-12-11). 회원 데이터에 `agreements: { termsAt, privacyAt, shareAt, ageAt }` 동의 일시 저장(관리자 회원 상세에 표시, 서버에서는 약관 버전도 함께 — 4-12), 치료사례 사진 잠금
- **지금(2026-12-07)은 시연용 이메일 가입·로그인이 동작** — `signUp`·`signIn`(4-12). 이 브라우저에만 저장되고 관리자 '회원 관리'와 같은 데이터. 실제 개인정보 저장이 아님
- **`isLoggedIn`·`getCurrentUser`·`isAdmin` 은 화면에서 동기(바로 값)로 부릅니다.** 페이지가 열릴 때 세션을 한 번 읽어 두고(쿠키·저장소) 그 값을 돌려주도록 만들고, 세션을 읽은 뒤 화면을 다시 그려야 하면 `document.dispatchEvent(new Event('auth:change'))` 같은 이벤트를 추가해 board.js·main.js 에서 받게 하세요
- `getCurrentUser()` 반환: `{ id, loginId, name, role: 'member' }` 또는 `null` (정지·탈퇴 회원은 `null`)
- 소셜 로그인(카카오·네이버 — Google 은 2026-12-11 제거함): `socialLogin(provider)` — 4-14 참고. (`signInWithKakao()` 는 예전 이름, `socialLogin('kakao')` 와 같음)
- 이메일 회원가입을 유지할지, 카카오만 쓸지 결정 필요 (회원가입 폼 필드: 아이디·이름·이메일·비밀번호 8자 이상·휴대폰(필수, 2026-12-11)·필수 동의 4개). 회원 이용약관 = `terms.html`(2026-12-11)
- `isAdmin()` 은 화면 표시용일 뿐, 관리자 권한은 서버 API 마다 다시 확인

### 4-6. 이벤트 배너 (메인 히어로)

- 지금은 **데이터 함수 없이 `index.html` 의 히어로 슬라이드 4장에 직접 적혀** 있습니다 (문구·이미지·가격 배지 — 이미지 `assets/images/hero-*.jpg`)
- 관리자가 바꾸게 하려면 `getBanners()` 를 api.js 에 추가하고 main.js `initHero` 가 그걸로 슬라이드를 그리게 바꾸는 작업이 필요합니다. 제안 형식:

```json
[{ "id": "b1", "order": 1, "title": "평일 야간진료", "subtitle": "…", "image": "hero-03-night.jpg",
   "link": "treatment/implant.html", "badge": "49만원", "startAt": "2026-11-01", "endAt": "2026-11-30", "visible": true }]
```

- 가격·이벤트 문구는 의료광고 심의 대상인지 병원 확인

### 4-6-1. 게시 여부 `visible` (2026-12-07)

- 공지·치과소식·치료사례·치과 활동·FAQ·팝업 모든 글에 `visible`(boolean, 선택 — 없으면 `true`)을 둔다. 관리자 목록의 '게시' 켜기/끄기
- 공개 함수(`getNotices` · `getNews` · `getCases` · `getActivities` · `getFaqs` · `getPopups`)는 `visible: false` 글을 빼고 돌려준다. 서버도 공개 응답에서 숨김 글을 뺄 것

### 4-7. 조회수

- 게시판 함수들은 `views` 가 없으면 0 으로 채웁니다(`withViews`). 서버에서 상세를 열 때 +1 하고 목록에 `views` 를 담아 주면 화면에 '조회 N' 과 정렬용 값이 생깁니다

---

### 4-8. 관리자 인증 — `login(id, password)`, `logout()`, `checkSession()` (2026-12-07)

> ✅ **업로드본은 서버 인증 구현 (2026-12-23)** — PHP 세션(httpOnly · SameSite=Lax · https 면 Secure), 로그인 때 세션 번호 재발급, 5회 실패 시 10분 잠금, 로그인하지 않으면 화면·API 모두 차단. 아이디·비밀번호 틀림은 오류 코드 `WRONG_LOGIN`. 2단계 인증 · 변경 기록은 없음. 아래는 github.io 시안 설명입니다.

> ⚠️ **현재 로그인은 화면 흐름만 있는 시안이며 보안 기능이 아닙니다.** 브라우저 코드는 누구나 고치거나 건너뛸 수 있고, 지금 관리자 데이터는 전부 공개 파일(`assets/data/*.json`)입니다.
> **서버 연결 시 관리자 인증·세션·모든 관리자 API 권한 검사가 필수입니다.**

- 화면: `admin/login.html`(아이디·비밀번호 · 로그인 · 실패 안내) → `admin/index.html`(들어올 때 `checkSession`, 실패하면 `login.html?return=…`) · 오른쪽 위 로그아웃(`logout` → 로그인 화면)
- 반환 형식은 상담문의와 같음(`{ ok, data }` / `{ ok: false, error }`)

| 함수 | 성공 `data` | 오류 |
|---|---|---|
| `login(id, password)` | `{ user: { id, name, role: 'admin' } }` | `VALIDATION`(field `id`·`password`) · `UNAUTHORIZED`(아이디·비밀번호 틀림 — 어느 쪽이 틀렸는지 알려 주지 않음) · `LOCKED`(`retryAfter`) · `NETWORK` |
| `logout()` | `null` | `NETWORK` |
| `checkSession()` | `{ user }` | `UNAUTHORIZED`(로그인 화면으로) |

- **시안 동작**: 주소에 `?mock=admin` 이 있으면 통과 — `admin/login.html?mock=admin` 에서 아무 아이디·비밀번호나, 또는 `admin/index.html?mock=admin` 으로 바로. 통과하면 그 탭의 sessionStorage(`witee-admin-session`)에 표시되고 탭을 닫으면 사라짐. 그 뒤에는 `?mock=4` 같은 미리보기 값을 함께 쓸 수 있음. **서버 연결 때 이 처리를 지울 것**
- 서버가 할 일
  - 관리자 계정은 병원 명의, 비밀번호 해시 저장(bcrypt·argon2), 2단계 인증 권장
  - 세션은 httpOnly·Secure·SameSite 쿠키(또는 짧은 수명 토큰 + 갱신). 로그아웃 시 서버에서 세션 폐기
  - 로그인 실패 횟수 제한(IP·아이디 기준 → `LOCKED`)
  - **모든 관리자 API**(상담 `adminListInquiries`~`deleteInquiry`, 아래 4-9 게시판 7개, 사진 업로드)에서 매번 세션·권한 확인 → 아니면 `UNAUTHORIZED`. 화면에서 숨기는 것만으로는 막히지 않음
  - `/admin/` 자체도 서버(또는 호스팅 설정)에서 로그인 전 접근을 막는 것을 권장. 정적 호스팅(GitHub Pages)은 막을 수 없으므로 **서버 인증 연결 전까지 정식 오픈 시 `admin/` 배포 제외 또는 접근 차단** (HANDOVER)
  - 관리자 변경 기록(누가·언제·무엇을) 권장

### 4-9. 관리자 게시판 공통 — `adminList` · `adminGet` · `adminSave` · `adminDelete` · `adminMove` · `adminSetVisible` (2026-12-07) — **2단계**

- 관리자 화면의 팝업·공지·치과소식·치료사례·치과 활동·FAQ 가 모두 이 함수들만 쓴다(화면 = `admin-board.js` 공통 틀 + `admin.js` 메뉴별 항목 정의). 상담문의는 2장 함수를 그대로 씀
- `board` = `'popups' | 'notice' | 'news' | 'cases' | 'activities' | 'faq'` · 반환은 `{ ok, data }` 형식 · 모두 관리자만(`UNAUTHORIZED`)

| 함수 | 입력 | 성공 `data` |
|---|---|---|
| `adminList(board)` | — | `{ items: [...숨김 포함 전체], ordered }` — 정렬: 팝업·활동·FAQ = `order`, 공지 = 고정 먼저 + 최신순, 소식·사례 = 최신순. 필터(게시/숨김·지점·검색)와 10개씩 페이지는 지금 화면에서 처리 — 글이 많아지면 서버 페이지로 바꿔도 됨 |
| `adminGet(board, id)` | 글 id | 글 하나 전체(치과소식은 `body` = 본문 HTML 포함) · `NOT_FOUND` |
| `adminSave(board, data, id?)` | 항목 객체, id 가 있으면 수정 | 저장된 글 전체. 새 글은 순서 있는 게시판이면 맨 뒤 `order`. 치료사례는 `category` 로 `categories` 를 채움 · `VALIDATION` · `NOT_FOUND` |
| `adminDelete(board, id)` | 글 id | `{ id }` — 남은 글 `order` 를 1부터 다시 |
| `adminMove(board, id, dir)` | `-1` 위로 · `1` 아래로 | `{ items, ordered }` (바뀐 전체) — 순서 있는 게시판만 |
| `adminSetVisible(board, id, visible)` | boolean | `{ id, visible }` |

- 필수 항목 검사는 화면이 먼저 하지만(빠진 항목을 모아 안내) **서버도 같은 규칙으로 다시 검사**할 것. 메뉴별 항목·필수 여부는 `assets/js/admin.js` `MENUS` 의 `fields` 가 기준
- 사진: 서버는 업로드 API(형식·용량 검사)를 두고 저장된 주소를 돌려줄 것. **치료사례 전·후 사진은 비공개 저장소**(4-3). 지금(시연)은 4-11 처럼 브라우저 IndexedDB 에 저장
- 지금 저장 위치는 **4-11 시연용 브라우저 저장소** — 서버 연결 시 위 함수들의 안쪽만 서버 호출로 교체

### 4-11. 지금의 관리자 저장 = 브라우저 저장소 (시연용, 2026-12-07)

> **현재 관리자 저장은 브라우저 저장소(시연용)이며, 서버 연결 시 `api.js` 함수만 교체하면 된다.** 화면(`admin.js`·`admin-board.js`·홈페이지 스크립트)은 그대로 둔다.

| 무엇 | 어디에 | 키 |
|---|---|---|
| 게시판 6개 수정본(글 데이터) | localStorage | `witee-admin-{board}-{mock}-{mockNews}-{mockBranch}` — 보통 주소에서는 `witee-admin-notice---` 처럼 끝이 비어 있음 |
| 관리자에서 고른 사진 | IndexedDB `witee-admin` / `photos` | 키 → 사진 파일. 글 데이터에는 `idb:키` 로 적고, 화면에 줄 때 브라우저 안 주소(`blob:`)로 바꿈 |
| 상담문의 새 글·답변·삭제 | localStorage | `witee-inquiries-demo` |
| 관리자 로그인 표시 | sessionStorage | `witee-admin-session` (탭마다 — 새 탭은 다시 로그인) |
| 회원·관리자 계정 | localStorage | `witee-admin-members-…` · `witee-admin-accounts-…` (게시판과 같은 저장소 — 4-12·4-13). 홈페이지 회원 로그인 표시 = sessionStorage `witee-member-session` |

- **홈페이지 공개 함수**(`getNotices` · `getNews`/`getNewsPost` · `getActivities` · `getCases` · `getFaqs` · `getPopups`)는 이 브라우저에 관리자 수정본이 있으면 그것을, 없으면 `assets/data/*.json` 을 읽는다(`sourceRows`) → 숨김·순서·대표·고정·게시 기간이 홈페이지에 그대로 반영. 치과소식 본문을 고쳤으면 `assets/data/news/{id}.html` 대신 고친 본문
- 같은 브라우저 + 같은 주소(origin)에서만 보인다. 로컬(`localhost`)과 develop 미리보기 주소는 서로 다른 저장소. **다른 기기·다른 사람에게는 보이지 않는다**
- 저장 실패: 사진이 커서 IndexedDB 에 못 넣으면 `PHOTO_FULL` '사진 용량이 커서 이 브라우저에 저장하지 못했습니다.' / 글 데이터가 localStorage 한도(보통 5MB)를 넘으면 `STORAGE_FULL`. 실패하면 저장 전 상태로 되돌림
- 쓰지 않게 된 사진(글 삭제·사진 교체)은 저장할 때 IndexedDB 에서 지움

**관리자 대시보드 '시연 데이터'**
- `adminDemoStatus()` → `{ boards, labels, inquiries }` — 이 브라우저에서 수정한 메뉴
- `adminExportData()` → '데이터 내보내기' 버튼이 zip 하나로 내려받음(`assets/js/admin-export.js`, 외부 라이브러리 없음). zip 안 경로 = 저장소 경로 그대로:
  - `assets/data/{popups,notice,news,cases,activities,faq}.json` — 원본과 같은 형식. 6개 모두(수정 안 한 메뉴도 지금 상태). 원본의 `_dummy`(`?mock` 미리보기용) 줄은 그대로 남김
  - `assets/data/news/{id}.html` — 관리자에서 고친 치과소식 본문
  - `assets/images/admin/{키}.{확장자}` — 새로 고른 사진. 데이터에는 `admin/{키}.webp` 처럼 `assets/images/` 기준 이름으로 적힘
  - `PHOTOS.txt`(사진 파일 ↔ 메뉴·글 목록) · `README.txt`(반영 방법)
  - 상담문의·회원·관리자 계정은 개인정보라 **내보내지 않음**. `?mock=N` 미리보기 주소에서는 내보내기 막음(예시 글이 실제 데이터로 섞이지 않게)
- `adminResetDemo()` → '시연 데이터 초기화'(확인 창 후): 위 localStorage 키와 IndexedDB 사진을 모두 지우고 원본 파일 상태로
- 서버 연결 때: 이 절의 저장소 코드(`api.js` '시연용 브라우저 저장소' 덩어리 · `sourceRows` · 내보내기·초기화)와 `admin-export.js`, 대시보드 '시연 데이터' 칸을 지운다

### 4-12. 회원 — `signUp` · `signIn` · `signOut` · `isLoggedIn` · `getCurrentUser` + 관리자 `adminList('members')` 등 (2026-12-07) — **2단계**

> ⚠️ **현재 회원·계정 기능은 브라우저 저장 시연용이며, 실제 개인정보 저장이 아닙니다.** 가입 정보는 그 브라우저의 localStorage(`witee-admin-members-…`)에만 있고 다른 기기에는 안 보입니다. 가입 화면에도 '실제 개인정보를 넣지 마세요' 안내.

- 데이터: `assets/data/members.json`(빈 배열) · 시안 `?mock=N` = 더미 회원 N명(이름·`010-0000-xxxx`·`example.com` 모두 가짜, 비밀번호 없어 로그인 안 됨)
- 흐름(같은 브라우저): 홈페이지 가입 → 바로 로그인 상태 → 관리자 '회원 관리' 목록에 바로 표시 · 관리자가 정지하면 홈페이지 로그인 안 됨(로그인 중이었으면 바로 풀림) · 탈퇴 처리하면 로그인 안 됨
- 관리자 화면: 등록 버튼 없음(가입은 홈페이지에서만) · 목록은 휴대폰 `010-****-1234`·이메일 `ab***@domain` 가림 · 상태 필터(전체/정상/정지/탈퇴) · 아이디·이름 검색 · 상세에서만 전체 표시 + 안내 '회원 개인정보는 관리 목적 외 사용·외부 반출 금지' · 상태 변경(정상↔정지) · 탈퇴 처리(확인 창, 되돌릴 수 없음) · 비밀번호 초기화(시안: '서버 연결 후 동작합니다' 안내) · 대시보드 '새 가입 회원(7일)'
- 관리자 '데이터 내보내기'에서 빠짐(개인정보)

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | string | |
| `loginId` | string | 영문 소문자·숫자·밑줄 4~20자, 중복 불가(탈퇴 회원 아이디도 재사용 막음) |
| `name` · `phone` · `email` | string | 휴대폰 **필수**(2026-12-11 — 이메일 가입·간편가입 모두. 그 전 시연 데이터엔 빈 값이 있을 수 있어 관리자 화면은 빈 값이면 목록 빈칸 · 상세 '없음').  이메일은 탈퇴하지 않은 회원끼리 중복 불가 |
| `joinedAt` · `lastLoginAt` | ISO 날짜 | 최근 로그인은 없으면 `null` |
| `joinPath` · `socialId` | `'id'`\|`'kakao'`\|`'naver'` · string | 가입 경로(없으면 `id`) · 소셜 회사가 준 사용자 고유 번호(소셜 가입만). 소셜 가입 회원은 비밀번호 없음 → 관리자 상세 '비밀번호 초기화' 숨김 · 목록·상세·필터에 가입 경로 |
| `agreements` | object | **필수 동의 4개의 동의 일시**(ISO 날짜) — `{ termsAt, privacyAt, shareAt, ageAt }`. 가입할 때 4개 모두 동의해야 만들어지므로 새 회원은 네 값이 모두 가입 일시와 같음 (2026-12-11, 아래 '회원가입 동의 항목') |
| (이전) `marketingAgree` · `agreements.marketingAt` | | 2026-12-11 뺌 — 마케팅 수신 동의는 원고(`docs/content/terms-privacy.md`)에 없음. 이전 시연 데이터에 남아 있어도 쓰지 않음 |
| `status` | `'정상'`\|`'정지'`\|`'탈퇴'` | `withdrawnAt` = 탈퇴 일시 |
| (서버만) `passwordHash` | string | 관리자 응답에도 넣지 않음 |

| 함수 | 입력 | 성공 `data` | 오류 |
|---|---|---|---|
| `signUp(input)` | `{ loginId, name, email, password, phone, agreeTerms, agreePrivacy, agreeShare, agreeAge }` — 동의 4개 모두 `true` | `{ member: { id, loginId, name } }` — 가입하면 로그인 상태 | `VALIDATION`(field `loginId`·`name`·`email`·`password`·`phone`·`agree`, 중복 포함) |
| `signIn(idOrEmail, password)` | 아이디 또는 이메일 | `{ member }` | `VALIDATION` · `UNAUTHORIZED`(없는 아이디·틀린 비밀번호·탈퇴 — 구분해 알리지 않음) · `SUSPENDED`(정지 — 비밀번호가 맞을 때만 알림) · `LOCKED`(서버) |
| `signOut()` | — | `null` | |
| `isLoggedIn()` · `getCurrentUser()` | — | 동기. 정상 회원만 로그인으로 봄 (4-5) | |
| 관리자 `adminList('members')` · `adminGet` | — | 비밀번호(해시) 뺀 회원 | `UNAUTHORIZED` |
| 관리자 `adminSave('members', { status }, id)` | `status` 만 | 바뀐 회원 | `VALIDATION` — 새 회원 만들기·상태 외 항목 변경·탈퇴 회원 되돌리기 거부 |
| 관리자 `adminDelete('members', …)` | — | — | 항상 `VALIDATION`(삭제 대신 탈퇴 처리) |
| (서버에서 추가) 비밀번호 초기화 | 회원 id | — | 임시 비밀번호 또는 재설정 메일 |

**회원가입 동의 항목 (2026-12-11 — 원고 `docs/content/terms-privacy.md` 2번, 화면 `member/join.html` 동의 묶음)**

모두 필수. 이메일 가입(`signUp`)과 처음 간편가입(`socialSignUp` — '추가 정보 입력' 화면이 같은 동의 묶음을 옮겨 씀) 둘 다 같은 4개를 받는다.

| 동의 항목 | 입력 필드 | 저장 필드(동의 일시) | '보기' 내용 |
|---|---|---|---|
| [필수] 이용약관 동의 | `agreeTerms` | `agreements.termsAt` | 이용약관 전문(원고 1번 = `terms.html`) |
| [필수] 개인정보 수집·이용 동의 | `agreePrivacy` | `agreements.privacyAt` | 수집 목적·항목·보유 기간 표 |
| [필수] 두 지점 간 회원정보 공동 이용 동의 | `agreeShare` | `agreements.shareAt` | 제공받는 자(가입한 지점 외 다른 지점)·목적·항목·기간 표 — 두 지점이 별도 사업자라 받는 동의 |
| [필수] 만 14세 이상입니다 | `agreeAge` | `agreements.ageAt` | — |

- 서버: 4개 중 하나라도 `true` 가 아니면 `VALIDATION`(field `agree`) — 화면 검사와 별개로 **서버에서 다시 검사**
- 서버에 함께 남길 것: 동의한 **약관·방침 버전**(또는 시행일) — 예 `agreements: { termsAt, privacyAt, shareAt, ageAt, termsVersion, privacyVersion }`. 약관이 바뀌어 다시 동의를 받으면 새 일시·버전으로 덮지 말고 이력으로
- 동의 철회(처리방침 제7조): 필수 동의 철회 = 회원 탈퇴로 처리
- 상담 문의 동의(원고 3번)는 회원가입과 따로 — 상담 폼마다 `agree` 1개(2-3 `createInquiry`)

### 4-13. 관리자 계정 — `adminList('accounts')` · `adminSave` · `adminDelete` (2026-12-07) — **2단계**

> ⚠️ 시안: 계정 관리 화면이 생겨도 **로그인 보안이 생기는 것은 아닙니다.** 로그인은 지금처럼 `?mock=admin` 이면 통과(4-8). 서버 연결 시 4-8의 인증과 함께 만들 것.

- 메뉴 '관리자 계정'은 **최고관리자에게만** 보임 — 시안은 로그인한 계정을 최고관리자로 간주(`checkSession` 이 `accountRole: '최고관리자'`). 서버는 실제 권한을 줄 것
- 로그인하면 그 아이디가 계정 목록에 기록(없으면 최고관리자로 추가 — 시안), 최근 로그인 갱신. **사용 중지 계정은 로그인 거부**(`FORBIDDEN` '사용 중지된 관리자 계정입니다')
- 목록 + 추가·수정(이름·권한·사용 여부 — 아이디는 만든 뒤 못 바꿈)·삭제 · '비밀번호 변경'(시안: 입력 화면만, '서버 연결 후 동작' 안내 — 입력값 저장 안 함)
- **자기 자신은 삭제·사용 중지·최고관리자 권한 빼기 불가**(화면 + api 둘 다 막음 — 서버도 같은 규칙)
- 관리자 '데이터 내보내기'에서 빠짐

| 필드 | 타입 | 설명 |
|---|---|---|
| `id` | string | |
| `loginId` | string | 영문 소문자·숫자·밑줄 4~20자, 중복 불가, 변경 불가 |
| `name` | string | |
| `role` | `'최고관리자'`\|`'일반'` | 일반 = 관리자 계정 메뉴 제외 전체 |
| `createdAt` · `lastLoginAt` | ISO 날짜 | |
| `active` | boolean | 끄면 로그인·API 모두 거부 |
| (서버만) `passwordHash` · 2단계 인증 정보 | | 응답에 넣지 않음 |

- (서버에서 추가) 비밀번호 변경(본인: 현재 비밀번호 확인 / 최고관리자: 다른 계정 재설정) · 계정 변경 기록(누가·언제·무엇을)

### 4-14. 소셜 로그인 (카카오 · 네이버) — `socialLogin` · `socialSignUp` (2026-12-07) — **2단계**

> **Google 로그인은 2026-12-11 제거함** — 이용약관·개인정보처리방침 원고(`docs/content/terms-privacy.md`)가 카카오·네이버 기준이라 맞춤. 다시 넣으려면 버튼(`member/join.html`·`login.html`, git 기록) · `api.js` `JOIN_PATHS` 의 `google` · CSS `.u402__btn--google`·`.adm-path--google` 을 되살리고, 원고(약관 제4조 · 가입 동의 · 처리방침 제2조 2)에도 Google 추가

> ⚠️ 지금은 **시연용** — 실제 연결 없이 '연결됐다'고 치고, 이 브라우저에 같은 가입 경로 회원이 있는지만 본다(경로마다 시연 계정 1개, `socialId = demo-{provider}`). 화면 안내: "시안 — 실제 카카오·네이버 연결은 서버 연결 후 동작합니다"

- 화면: `member/join.html`·`login.html` 맨 위 버튼 2개(카카오 · 네이버)(`.u402`, pages.js `initSocial`). 누르면 누른 버튼만 남아 가운데로 모임 → 스피너 → 체크 '연결됐어요'
  - 가입 화면: 처음 연결 → '추가 정보 입력'(이름·휴대폰 필수 — 서버 연결 후 회사가 휴대폰을 넘겨 주면 미리 채워도 되지만 칸은 필수로 유지 + 가입 폼의 약관 동의 묶음 그대로 — 필수 4개) → `socialSignUp` → 로그인 상태 / 이미 가입한 계정 → 로그인
  - 로그인 화면에서 처음 연결한 계정은 **바로 가입시키지 않음**(동의 없이 회원이 생기지 않게) → '회원가입으로' 안내 → 가입 화면에서 동의를 거쳐 가입. 서버 연결 때도 이 규칙 유지(콜백에서 회원이 없으면 가입 화면 + 동의로)
  - 로그인 화면: 가입한 계정 → 로그인 / 없으면 '가입되지 않은 계정입니다 — 회원가입으로'

| 함수 | 입력 | 성공 `data` | 오류 |
|---|---|---|---|
| `socialLogin(provider, { mode })` | `'kakao'`\|`'naver'`, `mode: 'join'`\|`'login'` | `{ status: 'signedIn', member }` · `{ status: 'needSignUp', provider }`(가입 화면만) | `VALIDATION` · `NOT_REGISTERED`(로그인 화면, 가입 안 된 계정) · `SUSPENDED` |
| `socialSignUp(input)` | `{ name, phone, agreeTerms, agreePrivacy, agreeShare, agreeAge }` — 동의 4개 모두 `true`(4-12 '회원가입 동의 항목') | `{ member }` — 로그인 상태 | `VALIDATION`(field `name`·`phone`·`agree`) · `EXPIRED`(연결 정보 없음 — 버튼부터 다시) |
| `JOIN_PATHS` | — | `{ id: '아이디', kakao: '카카오', naver: '네이버' }` | |

**서버 연결 시 (OAuth — 모두 서버에서)**
1. 버튼 → 서버 주소(예: `GET /api/auth/{provider}/start?mode=join|login&return=…`)로 이동 → 서버가 state(위조 방지 값)를 만들어 각 회사 로그인 화면으로 보냄
2. 회사 로그인·동의 → 등록한 **리다이렉트 주소**(서버 콜백 `/api/auth/{provider}/callback`)로 **인가 코드** 전달
3. 서버: state 확인 → 인가 코드로 **토큰** 받기 → 토큰으로 **사용자 정보**(고유 번호, 동의한 경우 이름·이메일·휴대폰) 받기
4. 서버: `(provider, socialId)` 로 회원 찾기 → 있으면 로그인(세션 쿠키) / 없으면 가입 대기 상태로 `member/join.html?social=pending` 으로 보냄 → 추가 정보 입력 → `socialSignUp` 이 서버에서 회원 생성. 같은 이메일의 아이디 회원이 이미 있으면 **자동 연결하지 말고** 안내(본인 확인 뒤 연결)
5. 화면은 돌아온 뒤 `socialLogin` 결과와 같은 모양(`signedIn` / `needSignUp` / 오류)을 받아 지금 흐름을 그대로 잇는다
- **시크릿 키(Client Secret)는 서버에만** — api.js·HTML 에 넣지 않음. 화면에 필요한 것은 없음(시작 주소만)
- 토큰은 서버에서 쓰고 버림(필요하면 서버에 암호화 보관). 탈퇴 시 각 회사 '연결 끊기' API 호출
- 버튼 문구: 각 회사 가이드 허용 문구만 — 카카오 '카카오 로그인'('카카오로 시작하기'는 카카오싱크 적용 시에만), 네이버 '네이버 로그인' (docs/HANDOVER.md '소셜 로그인')

### 4-10. 팝업 (메인 레이어 팝업) — `getPopups({ device })`, `popupState(row)` (2026-12-07) — **2단계**

- 데이터: `assets/data/popups.json`(지금 0건 → 메인에 아무것도 안 뜸) · 관리자 '팝업 관리' · 메인 표시 `assets/js/popup.js`(index.html 에서만 — 서브페이지에는 안 뜸)
- **시안 `?mockPopup=N`** = 더미 팝업 N개(모두 게시 중, 회색 자리표시 이미지 '팝업 예시 1-1', 이미지 1·2·3장 돌아가며) — `index.html?mockPopup=3`, `admin/index.html?mockPopup=3`. 서버 연결 후 지울 것
- 메인 동작: 0.5초 뒤 표시 · 딤 `rgba(0,0,0,0.5)` · 스크롤·한 화면씩 넘기기 잠금(`html.is-popup-open`) · PC 최대 3개 가로(폭 500px, 간격 24px, 화면보다 크면 비율 유지하며 줄임) · 모바일(768px 이하) 하나씩 화면 폭 90%, 닫으면 다음 · 여러 장이면 ‹ ›·밀기·4초 자동 넘김(마우스·포커스 시 멈춤) + 탭 줄 · 이미지 `link` 가 있으면 클릭 시 이동(https 는 새 창)
- '오늘 하루 보지 않기': 브라우저 localStorage `witee-popup-hide` = `{ 팝업id: 'YYYY-MM-DD' }` → 그날 자정까지 그 팝업만 숨김. 서버 없이 브라우저에서만 처리(서버 할 일 없음)
- `getPopups({ device: 'pc'|'mobile' })` 반환: 지금 보여 줄 팝업 — 켜짐 + 오늘이 기간 안 + 기기 맞음, `order` 순
- `popupState(row)` = `'hidden'`(꺼짐) · `'scheduled'`(기간 전 — 관리자 '예약') · `'live'`(게시 중) · `'ended'`(기간 끝)

| 필드 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | string | 필수 | |
| `name` | string | 필수 | 관리용 이름(방문자에게 안 보임) |
| `visible` | boolean | 필수 | 켜기 |
| `startAt` · `endAt` | `YYYY-MM-DD` | 필수 | 게시 기간 — 시작일 00:00 ~ 종료일 23:59 (한국 시간 기준으로 비교할 것) |
| `device` | `'all'`\|`'pc'`\|`'mobile'` | 필수 | 노출 기기 |
| `images` | `[{ src, alt, tab, link }]` | 필수(1~5장) | `alt` 필수(이미지 속 글자 그대로), 2장 이상이면 `tab`(탭 이름) 필수, `link` 선택(사이트 안 주소 또는 `https://` 만) |
| `order` | number | 필수 | 여러 개가 겹칠 때 순서 |
| `createdAt` · `updatedAt` | 날짜 | — | |

- 가격·할인·이벤트·치료 전후 사진·체험담이 들어간 팝업은 **의료광고 사전심의 대상**일 수 있음 — 관리자 등록 화면 위에 안내 문구가 있음

## 5. 시안 데이터 (지금)

- `assets/data/inquiries.json`: 더미 11건(창원 6 · 마산 5, 접수·답변완료 섞음). **비밀번호는 모두 `1234`**. 이름·연락처(`010-0000-xxxx`)는 가짜
- 새로 쓴 글·답변·삭제는 **이 브라우저의 localStorage(`witee-inquiries-demo`)** 에 저장 → 같은 브라우저에서는 탭을 닫아도 이어지고, 관리자 대시보드 '시연 데이터 초기화'를 누르면 더미로 돌아갑니다. 다른 사람·다른 기기에는 보이지 않습니다 (4-11)
- 비밀번호 틀린 횟수: sessionStorage `witee-inquiry-fail`
- 기존 홈페이지 상담 글 74건은 개인정보라 **옮기지 않는 것이 기본**입니다 (병원 확인 필요 — `docs/HANDOVER.md`)

---

## 부록. Supabase 를 쓸 경우 예시 (선택 사항)

다른 서버를 써도 됩니다. Supabase(PostgreSQL + Row Level Security)를 고르는 경우의 출발점 예시입니다. 그대로 쓰기 전에 보안 검토를 하세요.

```sql
-- 상담 문의
create extension if not exists pgcrypto;

create table public.inquiries (
  id bigint generated always as identity primary key,
  branch text not null check (branch in ('changwon','masan')),
  treatment text not null,
  name text not null check (char_length(name) between 1 and 20),
  phone text not null,
  content text not null default '' check (char_length(content) <= 1000),
  password_hash text not null,                  -- crypt(password, gen_salt('bf'))
  source text,
  status text not null default 'received' check (status in ('received','answered')),
  answer text not null default '',
  answered_at timestamptz,
  agreed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.inquiries (branch, created_at desc);

-- 비밀번호 실패 기록 (횟수 제한)
create table public.inquiry_attempts (
  inquiry_id bigint references public.inquiries(id) on delete cascade,
  ip inet, failed_at timestamptz not null default now()
);

alter table public.inquiries enable row level security;
alter table public.inquiry_attempts enable row level security;
-- 일반 사용자(anon)에게는 테이블 직접 select/insert 권한을 주지 않고, 아래 함수로만 접근

-- 관리자 판별 (profiles.role = 'admin')
create table public.profiles (id uuid primary key references auth.users(id), name text, role text not null default 'user');
alter table public.profiles enable row level security;
create policy "본인만 읽기" on public.profiles for select using (auth.uid() = id);
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public
  as $$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create policy "관리자 전체" on public.inquiries for all using (public.is_admin()) with check (public.is_admin());

-- 공개 목록 (가린 이름만)
create or replace function public.list_inquiries(p_branch text default null, p_page int default 1, p_per int default 15)
returns table (id bigint, branch text, treatment text, masked_name text, status text, created_at timestamptz, total bigint)
language sql stable security definer set search_path = public as $$
  select i.id, i.branch, i.treatment,
         left(i.name, 1) || repeat('○', greatest(char_length(i.name) - 1, 1)),
         i.status, i.created_at, count(*) over ()
  from inquiries i
  where p_branch is null or i.branch = p_branch
  order by i.created_at desc
  limit least(p_per, 50) offset (greatest(p_page, 1) - 1) * least(p_per, 50)
$$;

-- 본인 열람 (비밀번호 확인 + 실패 횟수 제한: 최근 10분 5회)
create or replace function public.get_inquiry(p_id bigint, p_password text)
returns json language plpgsql security definer set search_path = public as $$
declare r inquiries; fails int;
begin
  select count(*) into fails from inquiry_attempts where inquiry_id = p_id and failed_at > now() - interval '10 minutes';
  if fails >= 5 then return json_build_object('error', 'LOCKED'); end if;
  select * into r from inquiries where id = p_id;
  if not found then return json_build_object('error', 'NOT_FOUND'); end if;
  if r.password_hash <> crypt(p_password, r.password_hash) then
    insert into inquiry_attempts (inquiry_id) values (p_id);
    return json_build_object('error', 'WRONG_PASSWORD');
  end if;
  delete from inquiry_attempts where inquiry_id = p_id;
  return json_build_object('id', r.id, 'branch', r.branch, 'treatment', r.treatment,
    'maskedName', left(r.name, 1) || repeat('○', greatest(char_length(r.name) - 1, 1)),
    'maskedPhone', left(regexp_replace(r.phone, '\D', '', 'g'), 3) || '-****-' || right(regexp_replace(r.phone, '\D', '', 'g'), 4),
    'content', r.content, 'status', r.status, 'answer', r.answer, 'answeredAt', r.answered_at, 'createdAt', r.created_at);
end $$;

-- 등록 (검사 + 같은 연락처 10분 내 재등록 막기 + 비밀번호 해시)
create or replace function public.create_inquiry(p jsonb)
returns json language plpgsql security definer set search_path = public as $$
declare new_id bigint; c text := btrim(coalesce(p->>'content', ''));
begin
  if (p->>'password') !~ '^\d{4}$' then return json_build_object('error', 'VALIDATION', 'field', 'password'); end if;
  if c ~* '(https?://|www\.)' then return json_build_object('error', 'VALIDATION', 'field', 'content'); end if;
  if exists (select 1 from inquiries where phone = p->>'phone' and created_at > now() - interval '10 minutes') then
    return json_build_object('error', 'RATE_LIMITED');
  end if;
  insert into inquiries (branch, treatment, name, phone, content, password_hash, source)
  values (p->>'branch', p->>'treatment', btrim(p->>'name'), p->>'phone', c, crypt(p->>'password', gen_salt('bf')), p->>'source')
  returning id into new_id;
  return json_build_object('id', new_id, 'createdAt', now());
end $$;

grant execute on function public.list_inquiries, public.get_inquiry, public.create_inquiry to anon, authenticated;
```

- 나머지 검사(이름·연락처 형식, 내용 5자 등)도 `create_inquiry` 에 추가하세요. IP 기준 요청 제한은 DB 함수만으로 어렵기 때문에 Edge Function·프록시·WAF 에서 거는 것을 권장합니다
- 관리자 함수(`adminListInquiries` 등)는 로그인한 관리자 세션으로 `inquiries` 테이블을 직접 조회·수정하면 RLS(`is_admin()`)가 막아 줍니다. `password_hash` 는 select 목록에서 빼세요
- 게시판 예시: `notices`·`news`·`faqs` 는 `select` 누구나, 쓰기는 `is_admin()` 만. `cases` 는 목록 누구나 + 사진은 비공개 Storage 버킷 + 로그인 사용자에게만 signed URL
- 보관 기간 파기: `pg_cron` 으로 `delete from inquiries where created_at < now() - interval '…'` (기간은 개인정보처리방침과 같게)
- 메일 알림: Database Webhook 또는 Edge Function 에서 발송
