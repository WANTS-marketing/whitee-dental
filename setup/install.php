<?php
/* 처음 한 번만 — 상담 문의용 테이블(wd_ 로 시작)과 첫 관리자 계정을 만든다
   ⚠️ 설치가 끝나면 서버에서 setup 폴더를 지울 것 (docs/HANDOVER.md '서버 테스트 순서')
   이미 있는 테이블·계정은 그대로 두고 건너뛴다. 이 DB 의 다른 테이블은 읽지도 바꾸지도 않는다 */
require __DIR__ . '/../inc/config.php';
require __DIR__ . '/../inc/server.php';

header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header('X-Robots-Tag: noindex, nofollow');

$tables = [
    'wd_inquiries' => "CREATE TABLE IF NOT EXISTS wd_inquiries (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        branch VARCHAR(20) NOT NULL COMMENT '지점 changwon | masan',
        name VARCHAR(50) NOT NULL COMMENT '이름',
        phone VARCHAR(20) NOT NULL COMMENT '휴대폰',
        treatment VARCHAR(50) NOT NULL COMMENT '희망 진료과목',
        content TEXT NOT NULL COMMENT '문의 내용',
        password_hash VARCHAR(255) NOT NULL COMMENT '글 확인용 비밀번호(해시)',
        source VARCHAR(20) NOT NULL COMMENT '접수한 폼',
        status VARCHAR(20) NOT NULL DEFAULT 'received' COMMENT 'received 접수 | answered 답변완료',
        answer TEXT NULL COMMENT '답변',
        answered_at DATETIME NULL COMMENT '답변 시각',
        created_at DATETIME NOT NULL COMMENT '접수 시각',
        ip VARCHAR(45) NOT NULL COMMENT '접수 IP',
        PRIMARY KEY (id),
        KEY idx_created (created_at),
        KEY idx_answered (answered_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='홈페이지 상담 문의'",
    'wd_admins' => "CREATE TABLE IF NOT EXISTS wd_admins (
        id INT UNSIGNED NOT NULL AUTO_INCREMENT,
        login_id VARCHAR(50) NOT NULL COMMENT '아이디',
        password_hash VARCHAR(255) NOT NULL COMMENT '비밀번호(해시)',
        name VARCHAR(50) NOT NULL COMMENT '이름',
        last_login_at DATETIME NULL COMMENT '마지막 로그인',
        created_at DATETIME NOT NULL,
        PRIMARY KEY (id),
        UNIQUE KEY uq_login (login_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='홈페이지 관리자'",
    'wd_attempts' => "CREATE TABLE IF NOT EXISTS wd_attempts (
        akey CHAR(64) CHARACTER SET ascii NOT NULL COMMENT '대상(해시)',
        cnt INT UNSIGNED NOT NULL,
        expires_at DATETIME NOT NULL,
        PRIMARY KEY (akey),
        KEY idx_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='로그인·비밀번호·접수 횟수 제한'",
];

wd_session('WDSETUP');
$token = wd_csrf_token();

$checks = [
    'PHP 5.6 이상' => version_compare(PHP_VERSION, '5.6.0', '>='),
    'PDO MySQL 기능' => extension_loaded('pdo_mysql'),
    'OpenSSL 기능' => function_exists('openssl_random_pseudo_bytes'),
    'inc/config.local.php 의 DB 정보' => wd_load_local_config(),
    'SETUP_KEY (12자 이상)' => defined('SETUP_KEY') && strlen(SETUP_KEY) >= 12,
];
$ready = !in_array(false, $checks, true);
$log = [];
$error = '';
$done = false;

if ($ready && wd_is_post()) {
    try {
        wd_require_csrf();
        if (!hash_equals(SETUP_KEY, wd_input('setup_key'))) {
            sleep(2);
            throw new WdError('VALIDATION', '설치 확인 문구(SETUP_KEY)가 맞지 않습니다.');
        }
        foreach ($tables as $name => $sql) {
            $exists = (bool) wd_run('SHOW TABLES LIKE ' . wd_db()->quote(addcslashes($name, '_')))->fetch();
            if (!$exists) {
                wd_db()->exec($sql);
            }
            $log[] = $name . ' 테이블 — ' . ($exists ? '이미 있어 건너뜀' : '만들었습니다');
        }
        if ((int) wd_run('SELECT COUNT(*) FROM wd_admins')->fetchColumn() > 0) {
            $log[] = '관리자 계정 — 이미 있어 건너뜀';
        } else {
            $loginId = strtolower(wd_trim(wd_input('login_id')));
            $name = wd_trim(wd_input('name'));
            $pw = wd_input('password');
            if (!preg_match('/^[a-z0-9_]{4,20}$/D', $loginId)) {
                throw new WdError('VALIDATION', '관리자 아이디는 영문 소문자·숫자·밑줄 4~20자로 입력해 주세요.');
            }
            if ($name === '' || wd_len($name) > 20) {
                throw new WdError('VALIDATION', '관리자 이름을 20자 이내로 입력해 주세요.');
            }
            // 72바이트 뒤는 password_hash 가 버린다
            if (strlen($pw) < 10 || strlen($pw) > 72 || !preg_match('/[A-Za-z]/', $pw) || !preg_match('/[0-9]/', $pw)) {
                throw new WdError('VALIDATION', '관리자 비밀번호는 영문과 숫자를 섞어 10자 이상으로 입력해 주세요.');
            }
            if ($pw !== wd_input('password2')) {
                throw new WdError('VALIDATION', '비밀번호 확인이 서로 다릅니다.');
            }
            wd_run('INSERT INTO wd_admins (login_id, password_hash, name, created_at) VALUES (?, ?, ?, ?)', [$loginId, password_hash($pw, PASSWORD_DEFAULT), $name, wd_now()]);
            $log[] = '관리자 계정 ' . $loginId . ' — 만들었습니다';
        }
        $done = true;
    } catch (WdError $e) {
        $error = $e->getMessage();
    } catch (Exception $e) {
        error_log('[whitee] setup: ' . $e->getMessage());
        $error = '설치하지 못했습니다. DB 계정에 테이블을 만들 권한이 있는지 확인해 주세요. (오류 번호 ' . $e->getCode() . ')';
    }
}
?>
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>설치 | 화이트e치과</title>
  <style>
    body { max-width: 560px; margin: 48px auto; padding: 0 20px; font: 16px/1.6 sans-serif; color: #16233f; }
    label { display: block; margin-top: 14px; font-weight: 700; }
    input { box-sizing: border-box; width: 100%; padding: 10px; font: inherit; border: 1px solid #aab; border-radius: 6px; }
    button { margin-top: 20px; padding: 12px 24px; font: inherit; font-weight: 700; color: #fff; background: #16233f; border: 0; border-radius: 6px; cursor: pointer; }
    .box { padding: 14px 18px; border-radius: 8px; background: #eef2f8; }
    .bad { color: #b3261e; }
    .warn { background: #fff1d6; }
  </style>
</head>
<body>
  <h1>홈페이지 설치</h1>
  <ul>
<?php foreach ($checks as $label => $ok) { ?>
    <li<?= $ok ? '' : ' class="bad"' ?>><?= h($label) ?> — <?= $ok ? '확인' : '확인 필요' ?></li>
<?php } ?>
  </ul>
<?php if ($log) { ?>
  <ul class="box">
<?php foreach ($log as $line) { ?>
    <li><?= h($line) ?></li>
<?php } ?>
  </ul>
<?php } ?>
<?php if ($done) { ?>
  <div class="box warn">
    <p><strong>설치가 끝났습니다. 지금 FTP 에서 서버의 <code>setup</code> 폴더를 지워 주세요.</strong></p>
    <p>지운 뒤 <a href="../admin/login.php">관리자 로그인</a></p>
  </div>
<?php } elseif (!$ready) { ?>
  <p class="bad">'확인 필요' 항목을 해결한 뒤 새로고침해 주세요.</p>
<?php } else { ?>
<?php if ($error !== '') { ?>
  <p class="bad" role="alert"><?= h($error) ?></p>
<?php } ?>
  <form method="post" autocomplete="off">
    <input type="hidden" name="csrf" value="<?= h($token) ?>">
    <label for="k">설치 확인 문구 (config.local.php 의 SETUP_KEY)</label>
    <input id="k" name="setup_key" type="password" required>
    <label for="i">첫 관리자 아이디 (영문 소문자·숫자·밑줄 4~20자)</label>
    <input id="i" name="login_id" value="<?= h(wd_input('login_id')) ?>">
    <label for="n">관리자 이름</label>
    <input id="n" name="name" value="<?= h(wd_input('name')) ?>">
    <label for="p">관리자 비밀번호 (영문·숫자 섞어 10자 이상)</label>
    <input id="p" name="password" type="password" autocomplete="new-password">
    <label for="q">비밀번호 확인</label>
    <input id="q" name="password2" type="password" autocomplete="new-password">
    <button type="submit">설치하기</button>
  </form>
<?php } ?>
</body>
</html>
