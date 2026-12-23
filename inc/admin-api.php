<?php
/* 관리자 화면(assets/js/api.js)이 부르는 기능 — admin/api.php 가 불러온다. 로그인 · 토큰 받기 말고는 모두 로그인 확인이 먼저
   GET  ?action=token · session
   POST action=login · logout · list · get · answer · status · delete   (모두 CSRF 토큰 필요)
   목록·보기도 POST — 검색한 이름·연락처가 주소에 실려 서버 접속 기록에 남지 않게 */
defined('SITE_URL') || exit;
require_once __DIR__ . '/admin-auth.php';

function wd_require_admin()
{
    $user = wd_admin_user();
    if (!$user) {
        throw new WdError('UNAUTHORIZED', '로그인이 만료되었습니다. 새 탭에서 다시 로그인한 뒤 이 화면에서 다시 시도해 주세요.', 401);
    }
    return $user;
}

function wd_admin_list()
{
    $where = '1 = 1';
    $params = [];
    $branch = wd_input('branch');
    if (in_array($branch, ['changwon', 'masan'], true)) {
        $where .= ' AND branch = ?';
        $params[] = $branch;
    }
    $q = wd_trim(wd_input_text('q'));
    if ($q !== '') {
        $like = function ($s) {
            return '%' . addcslashes($s, '\\%_') . '%';
        };
        $digits = preg_replace('/\D/', '', $q);
        if (strlen($digits) >= 2) {
            $where .= " AND (name LIKE ? OR REPLACE(phone, '-', '') LIKE ?)";
            $params[] = $like($q);
            $params[] = $like($digits);
        } else {
            $where .= ' AND name LIKE ?';
            $params[] = $like($q);
        }
    }
    $counts = ['all' => 0, 'received' => 0, 'answered' => 0];
    foreach (wd_run('SELECT status, COUNT(*) AS n FROM wd_inquiries WHERE ' . $where . ' GROUP BY status', $params) as $r) {
        $counts[$r['status']] = (int) $r['n'];
        $counts['all'] += (int) $r['n'];
    }
    $status = wd_input('status');
    if (in_array($status, ['received', 'answered'], true)) {
        $where .= ' AND status = ?';
        $params[] = $status;
    }
    list($page, $perPage) = wd_page_args($_POST, 500);
    return array_merge(wd_inquiry_page($where, $params, $page, $perPage, 'wd_inquiry_admin'), ['counts' => $counts]);
}

function wd_admin_answer($id, $answer)
{
    $answer = wd_trim($answer);
    if ($answer === '') {
        wd_invalid('답변 내용을 입력해 주세요.', 'answer');
    }
    if (wd_len($answer) > 2000) {
        wd_invalid('답변은 2000자 이내로 입력해 주세요.', 'answer');
    }
    $r = wd_inquiry_find($id);
    $now = wd_now();
    wd_run('UPDATE wd_inquiries SET answer = ?, answered_at = ?, status = ? WHERE id = ?', [$answer, $now, 'answered', (int) $r['id']]);
    return ['id' => (int) $r['id'], 'status' => 'answered', 'answer' => $answer, 'answeredAt' => wd_iso($now)];
}

function wd_admin_handle()
{
    wd_admin_session();
    if (!wd_is_post()) {
        $action = wd_input('action', $_GET);
        if ($action === 'token') {
            return ['token' => wd_csrf_token()];
        }
        $user = wd_require_admin();
        if ($action === 'session') {
            wd_purge();
            return ['user' => wd_admin_public($user), 'token' => wd_csrf_token()];
        }
        throw new WdError('NOT_FOUND', '없는 주소입니다.', 404);
    }

    wd_require_csrf();
    $action = wd_input('action');
    if ($action === 'login') {
        return wd_admin_login(wd_input_text('id'), wd_input('password'));
    }
    wd_require_admin();
    if ($action === 'logout') {
        wd_admin_logout();
        return null;
    }
    if ($action === 'list') {
        return wd_admin_list();
    }
    if ($action === 'get') {
        return wd_inquiry_admin(wd_inquiry_find(wd_input('id')));
    }
    if ($action === 'answer') {
        return wd_admin_answer(wd_input('id'), wd_input_text('answer'));
    }
    if ($action === 'status') {
        $status = wd_input('status');
        if (!in_array($status, ['received', 'answered'], true)) {
            wd_invalid('상태 값이 올바르지 않습니다.', 'status');
        }
        $r = wd_inquiry_find(wd_input('id'));
        wd_run('UPDATE wd_inquiries SET status = ? WHERE id = ?', [$status, (int) $r['id']]);
        return ['id' => (int) $r['id'], 'status' => $status];
    }
    if ($action === 'delete') {
        $r = wd_inquiry_find(wd_input('id'));
        wd_run('DELETE FROM wd_inquiries WHERE id = ?', [(int) $r['id']]);
        return ['id' => (int) $r['id']];
    }
    throw new WdError('NOT_FOUND', '없는 주소입니다.', 404);
}
