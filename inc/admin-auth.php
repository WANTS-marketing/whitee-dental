<?php
/* 관리자 로그인 (wd_admins) — PHP 세션. 2시간 동안 쓰지 않거나 로그인한 지 12시간이 지나면 다시 로그인 */
defined('SITE_URL') || exit;
require_once __DIR__ . '/server.php';
require_once __DIR__ . '/inquiries.php';

define('ADMIN_MAX_FAIL', 5);
define('ADMIN_LOCK_SEC', 600);

function wd_admin_session()
{
    wd_session('WDADMIN');
}

/** 지금 로그인한 관리자 { id, login_id, name } 또는 null */
function wd_admin_user()
{
    wd_admin_session();
    if (empty($_SESSION['admin_id'])) {
        return null;
    }
    $now = time();
    if ($now - $_SESSION['last_seen'] > 7200 || $now - $_SESSION['login_at'] > 43200) {
        wd_admin_logout();
        return null;
    }
    $user = wd_run('SELECT id, login_id, name FROM wd_admins WHERE id = ?', [(int) $_SESSION['admin_id']])->fetch();
    if (!$user) {
        wd_admin_logout();
        return null;
    }
    $_SESSION['last_seen'] = $now;
    return $user;
}

function wd_admin_public($user)
{
    return ['id' => $user['login_id'], 'name' => $user['name'], 'role' => 'admin'];
}

function wd_admin_login($loginId, $password)
{
    $loginId = strtolower(wd_trim($loginId));
    if ($loginId === '') {
        throw new WdError('VALIDATION', '아이디를 입력해 주세요.', 400, ['field' => 'id']);
    }
    if ($password === '') {
        throw new WdError('VALIDATION', '비밀번호를 입력해 주세요.', 400, ['field' => 'password']);
    }
    $byId = 'login-id:' . $loginId;
    $byIp = 'login-ip:' . wd_ip();
    $a = wd_hit($byId, ADMIN_MAX_FAIL, ADMIN_LOCK_SEC, ADMIN_LOCK_SEC);
    $b = wd_hit($byIp, ADMIN_MAX_FAIL, ADMIN_LOCK_SEC, ADMIN_LOCK_SEC);
    foreach ([$a, $b] as $x) {
        if ($x['count'] > ADMIN_MAX_FAIL) {
            wd_login_locked($x['left']);
        }
    }
    $row = wd_run('SELECT id, login_id, name, password_hash FROM wd_admins WHERE login_id = ?', [$loginId])->fetch();
    // 없는 아이디도 같은 시간이 걸리게 — 아이디가 있는지 알아낼 수 없도록
    $hash = $row ? $row['password_hash'] : '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG';
    if (!password_verify($password, $hash) || !$row) {
        if ($a['count'] >= ADMIN_MAX_FAIL || $b['count'] >= ADMIN_MAX_FAIL) {
            wd_login_locked(ADMIN_LOCK_SEC);
        }
        throw new WdError('WRONG_LOGIN', '아이디 또는 비밀번호가 올바르지 않습니다. (' . max($a['count'], $b['count']) . '/' . ADMIN_MAX_FAIL . ')', 401, ['field' => 'password']);
    }
    wd_clear_hits($byId);
    wd_clear_hits($byIp);
    session_regenerate_id(true); // 로그인 전 세션 번호를 그대로 쓰지 않게
    $_SESSION = ['admin_id' => (int) $row['id'], 'login_at' => time(), 'last_seen' => time()];
    wd_run('UPDATE wd_admins SET last_login_at = ? WHERE id = ?', [wd_now(), (int) $row['id']]);
    wd_purge();
    return ['user' => wd_admin_public($row), 'token' => wd_csrf_token()];
}

function wd_login_locked($left)
{
    throw new WdError('LOCKED', '로그인을 ' . ADMIN_MAX_FAIL . '회 잘못 입력해 잠겼습니다. ' . wd_wait_text($left) . ' 후 다시 시도해 주세요.', 429, ['retryAfter' => $left]);
}

function wd_admin_logout()
{
    $_SESSION = [];
    $p = session_get_cookie_params();
    setcookie(session_name(), '', time() - 86400, $p['path'], $p['domain'], $p['secure'], true);
    session_destroy();
}

/** 관리자 화면 파일 맨 위에서 — 로그인하지 않았으면 로그인 화면으로, 로그인 화면은 이미 로그인했으면 관리자 화면으로 */
function wd_admin_page($isLoginPage)
{
    header('Cache-Control: no-store');
    header('X-Frame-Options: DENY');
    header('X-Robots-Tag: noindex, nofollow');
    try {
        $user = wd_admin_user();
    } catch (Exception $e) {
        $user = null; // DB 를 쓸 수 없으면 로그인하지 않은 것으로 (로그인 화면에서 오류 안내)
    }
    if ($isLoginPage && $user) {
        header('Location: index.php', true, 302);
        exit;
    }
    if (!$isLoginPage && !$user) {
        header('Location: login.php', true, 302);
        exit;
    }
}
