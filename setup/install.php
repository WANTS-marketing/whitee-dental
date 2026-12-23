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

/** MySQL 오류 번호 → 확인할 것 */
function setup_hint($e)
{
    $hints = [
        1045 => 'DB 아이디 또는 비밀번호가 맞지 않습니다. DB_USER · DB_PASS 를 확인하세요. (FTP 비밀번호와 다를 수 있음)',
        1044 => '이 계정은 DB_NAME 데이터베이스를 쓸 권한이 없습니다. DB_NAME 과 DB_USER 가 서로 맞는지 확인하세요.',
        1049 => 'DB_NAME 이름의 데이터베이스가 없습니다. 철자·대소문자를 확인하세요.',
        1142 => '이 DB 계정에 필요한 권한이 없습니다. 호스팅 관리 화면에서 권한을 확인하세요.',
        2002 => 'DB 서버를 찾지 못했습니다. DB_HOST · DB_PORT 를 확인하세요. localhost 라면 127.0.0.1 로, 아니면 호스팅 안내에 적힌 DB 주소로 바꿔 보세요.',
        2003 => 'DB 서버에 연결할 수 없습니다. DB_HOST · DB_PORT 와 방화벽을 확인하세요.',
        2005 => 'DB_HOST 주소를 찾을 수 없습니다. 철자를 확인하세요.',
        2006 => 'DB 서버가 연결을 끊었습니다. DB_HOST · DB_PORT 를 확인하세요.',
        2054 => 'DB 계정의 비밀번호가 예전 방식(old_password)으로 저장돼 PHP 5.6 이 접속할 수 없습니다. 호스팅 업체에 새 방식으로 바꿔 달라고 요청하세요.',
    ];
    $no = wd_db_errno($e);
    if (isset($hints[$no])) {
        return $hints[$no] . ' (오류 ' . $no . ')';
    }
    return $e instanceof WdError ? '' : '오류 번호 ' . $e->getCode();
}

$steps = [];
$error = '';
$done = false;
$token = '';

/** 단계 하나 실행 — 성공하면 설명, 실패하면 예외. 결과를 $steps 에 남기고 성공 여부를 돌려준다 */
function setup_step(&$steps, $name, $run)
{
    try {
        $steps[] = ['name' => $name, 'state' => 'ok', 'text' => $run()];
        return true;
    } catch (Exception $e) {
        $text = $e instanceof WdError ? $e->getMessage() : setup_hint($e);
        $detail = wd_debug() ? wd_error_detail($e) : '';
        error_log('[whitee] setup failed: ' . wd_mask_secrets($e instanceof WdError ? $e->debug : $e->getMessage()));
        $steps[] = ['name' => $name, 'state' => 'fail', 'text' => $text . ($detail === '' ? '' : "\n[DEBUG] " . $detail)];
        return false;
    }
}

$checks = [
    'PHP 5.6 이상' => version_compare(PHP_VERSION, '5.6.0', '>='),
    'PDO MySQL 기능' => extension_loaded('pdo_mysql'),
    'OpenSSL 기능' => function_exists('openssl_random_pseudo_bytes'),
    'inc/config.local.php 의 DB 정보' => wd_load_local_config(),
    'SETUP_KEY (12자 이상)' => defined('SETUP_KEY') && strlen(SETUP_KEY) >= 12,
];
$ready = !in_array(false, $checks, true);

$store = null;
$sessionOk = $ready && setup_step($steps, '세션 저장', function () use (&$store) {
    try {
        $store = wd_session_store();
        wd_session('WDSETUP');
    } catch (WdError $e) {
        throw new WdError('SESSION', '세션 저장 폴더에 쓸 수 없습니다. FTP 에서 inc/sessions 폴더(안의 .htaccess 포함)를 올리고, 그 폴더의 권한을 707(안 되면 777)로 바꾼 뒤 새로고침해 주세요.', 503, [], $e->debug);
    }
    $where = $store['path'] === '' ? '서버 기본 폴더 사용' : '서버 기본 폴더에 쓸 수 없어 inc/sessions 사용';
    return $where . (wd_debug() ? "\n[DEBUG] session.save_path = " . ($store['path'] === '' ? $store['default'] : $store['path'] . ' (기본: ' . $store['default'] . ')') : '');
});
if ($sessionOk) {
    $token = wd_csrf_token();
}

if ($ready && wd_is_post()) {
    if (!hash_equals(SETUP_KEY, wd_input('setup_key'))) {
        sleep(2);
        $error = '설치 확인 문구(SETUP_KEY)가 맞지 않습니다.';
    } else {
        $csrfOk = $sessionOk && setup_step($steps, 'CSRF 토큰', function () {
            try {
                wd_require_csrf();
            } catch (WdError $e) {
                throw new WdError('CSRF', '세션이 이어지지 않았습니다. 이 화면에서 한 번 더 눌러 보고, 계속되면 브라우저 쿠키 허용과 세션 저장을 확인해 주세요.', 403, [], $e->debug);
            }
            return '확인';
        });
        // 접속과 문자셋은 읽기만 하므로 앞 단계가 실패해도 확인해 준다
        $pdo = null;
        $dbOk = setup_step($steps, 'DB 접속', function () use (&$pdo) {
            $pdo = wd_connect();
            return '확인' . (wd_debug() ? "\n[DEBUG] MySQL " . $pdo->getAttribute(PDO::ATTR_SERVER_VERSION) : '');
        });
        $dbOk = $dbOk && setup_step($steps, '문자셋 설정', function () {
            try {
                return wd_charset() === 'utf8mb4' ? '확인 (utf8mb4 사용)' : '확인 (utf8 사용 — 이모지는 저장되지 않음)';
            } catch (WdError $e) {
                throw new WdError('CHARSET', 'DB 연결의 문자셋을 utf8mb4 와 utf8 어느 쪽으로도 바꿀 수 없습니다. 호스팅 업체에 MySQL 설정을 문의해 주세요.', 500, [], $e->debug);
            }
        });
        $exists = [];
        $ok = $csrfOk && $dbOk && setup_step($steps, '테이블 생성 권한', function () use ($tables, &$exists) {
            foreach ($tables as $name => $sql) {
                // 있으면 그 테이블의 문자셋(정렬 방식 이름), 없으면 false
                $exists[$name] = wd_run('SELECT TABLE_COLLATION FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [$name])->fetchColumn();
            }
            if (!in_array(false, $exists, true)) {
                return '테이블이 모두 있어 확인하지 않음';
            }
            // 시험용 테이블을 만들었다가 바로 지운다
            $test = 'wd_setup_test_' . wd_random_hex(4);
            wd_db()->exec('CREATE TABLE ' . $test . ' (id INT NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=' . wd_charset());
            try {
                wd_db()->exec('DROP TABLE ' . $test);
            } catch (PDOException $e) {
                return '확인 (시험용 테이블 ' . $test . ' 을 지울 권한이 없어 남아 있음 — DB 관리 도구에서 지워 주세요)';
            }
            return '확인';
        });
        $ok = $ok && setup_step($steps, '테이블 생성', function () use ($tables, $exists) {
            $lines = [];
            foreach ($tables as $name => $sql) {
                if ($exists[$name] === false) {
                    wd_db()->exec(wd_charset() === 'utf8mb4' ? $sql : str_replace('CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci', 'CHARSET=utf8 COLLATE=utf8_general_ci', $sql));
                    $lines[] = $name . ' — 만들었습니다 (' . wd_charset() . ')';
                } else {
                    $lines[] = $name . ' — 이미 있어 건너뜀 (' . strtok((string) $exists[$name], '_') . ' 그대로)';
                }
            }
            return implode("\n", $lines);
        });
        $done = $ok && setup_step($steps, '관리자 계정 생성', function () {
            if ((int) wd_run('SELECT COUNT(*) FROM wd_admins')->fetchColumn() > 0) {
                return '이미 있어 건너뜀';
            }
            $loginId = strtolower(wd_trim(wd_input('login_id')));
            $name = wd_trim(wd_input_text('name'));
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
            return $loginId . ' — 만들었습니다';
        });
        if (!$done) {
            $error = '설치가 끝나지 않았습니다. 아래에서 실패한 단계를 확인해 주세요.';
            foreach (['CSRF 토큰', 'DB 접속', '문자셋 설정', '테이블 생성 권한', '테이블 생성', '관리자 계정 생성'] as $name) {
                if (!in_array($name, array_column($steps, 'name'), true)) {
                    $steps[] = ['name' => $name, 'state' => 'skip', 'text' => '앞 단계가 실패해 실행하지 않음'];
                }
            }
        }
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
    .steps li { white-space: pre-line; overflow-wrap: anywhere; }
    .skip { color: #667; }
  </style>
</head>
<body>
  <h1>홈페이지 설치</h1>
  <ul>
<?php foreach ($checks as $label => $ok) { ?>
    <li<?= $ok ? '' : ' class="bad"' ?>><?= h($label) ?> — <?= $ok ? '확인' : '확인 필요' ?></li>
<?php } ?>
  </ul>
<?php if ($ready && wd_debug()) { ?>
  <p class="box warn">DEBUG 가 켜져 있습니다. 확인이 끝나면 config.local.php 의 DEBUG 를 false 로 바꿔 다시 올려 주세요.</p>
<?php } ?>
<?php if ($error !== '') { ?>
  <p class="bad" role="alert"><strong><?= h($error) ?></strong></p>
<?php } ?>
<?php if ($steps) { ?>
  <ol class="box steps">
<?php foreach ($steps as $s) { ?>
    <li class="<?= $s['state'] === 'fail' ? 'bad' : ($s['state'] === 'skip' ? 'skip' : '') ?>"><strong><?= h($s['name']) ?></strong> — <?= $s['state'] === 'fail' ? '실패: ' : '' ?><?= h($s['text']) ?></li>
<?php } ?>
  </ol>
<?php } ?>
<?php if ($done) { ?>
  <div class="box warn">
    <p><strong>설치가 끝났습니다. 지금 FTP 에서 서버의 <code>setup</code> 폴더를 지워 주세요.</strong></p>
    <p>지운 뒤 <a href="../admin/login.php">관리자 로그인</a></p>
  </div>
<?php } elseif (!$ready) { ?>
  <p class="bad">'확인 필요' 항목을 해결한 뒤 새로고침해 주세요.</p>
<?php } else { ?>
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
