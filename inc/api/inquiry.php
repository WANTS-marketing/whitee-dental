<?php
/* 상담 문의 — 홈페이지 화면(assets/js/api.js)이 부르는 주소
   GET  ?action=token                         쓰기 요청에 붙일 CSRF 토큰
   GET  ?action=list&branch=&page=&perPage=   목록 (가린 이름 · 진료과목 · 상태만)
   POST action=create                         접수
   POST action=view   id · password           본인 문의 · 답변 보기 */
require __DIR__ . '/../config.php';
require __DIR__ . '/../server.php';
require __DIR__ . '/../inquiries.php';

wd_api(function () {
    if (!FEATURE_CONSULT) {
        throw new WdError('NOT_READY', '지금은 온라인 상담을 받지 않습니다. 전화로 문의해 주세요.', 503);
    }
    if (!wd_is_post()) {
        $action = wd_input('action', $_GET);
        if ($action === 'token') {
            wd_session('WDSITE');
            return ['token' => wd_csrf_token()];
        }
        if ($action === 'list') {
            $branch = wd_input('branch', $_GET);
            list($page, $perPage) = wd_page_args($_GET, 50);
            $byBranch = in_array($branch, ['changwon', 'masan'], true);
            return wd_inquiry_page($byBranch ? 'branch = ?' : '1 = 1', $byBranch ? [$branch] : [], $page, $perPage, 'wd_inquiry_public');
        }
        throw new WdError('NOT_FOUND', '없는 주소입니다.', 404);
    }

    wd_session('WDSITE');
    wd_require_csrf();
    $action = wd_input('action');
    if ($action === 'create') {
        // 숨김 칸 — 사람에게는 보이지 않으므로 값이 있으면 자동 프로그램. 접수된 것처럼만 답하고 저장하지 않는다
        if (wd_input('website') !== '') {
            return ['id' => 0, 'createdAt' => wd_iso(wd_now()), 'notified' => false];
        }
        $data = wd_inquiry_validate();
        wd_purge();
        return wd_inquiry_create($data);
    }
    if ($action === 'view') {
        return wd_inquiry_open(wd_input('id'), wd_input('password'));
    }
    throw new WdError('NOT_FOUND', '없는 주소입니다.', 404);
});
