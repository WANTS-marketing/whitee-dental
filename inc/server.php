<?php
/* 서버 공통 함수 — DB 연결 · 응답 · 세션 · CSRF 토큰 · 횟수 제한 (PHP 5.6 / MySQL 5.5)
   상담 문의(inc/api/inquiry.php) · 관리자(admin/) · 설치(setup/install.php)가 불러 쓴다. 회사 서버의 다른 테이블은 건드리지 않고 wd_ 테이블만 쓴다 */
defined('SITE_URL') || exit;

date_default_timezone_set('Asia/Seoul');
ini_set('display_errors', '0'); // 오류 내용이 화면에 나오지 않게 (서버 오류 로그에만)

/** 화면에 그대로 보여 줄 오류 — code 는 assets/js/api.js 와 같은 이름 */
class WdError extends Exception
{
    public $errorCode;
    public $extra;
    public $status;

    public function __construct($code, $message, $status = 400, $extra = [])
    {
        parent::__construct($message);
        $this->errorCode = $code;
        $this->status = $status;
        $this->extra = $extra;
    }
}

if (!function_exists('h')) {
    function h($s)
    {
        return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
    }
}

/* ---------- DB ---------- */

function wd_load_local_config()
{
    $file = __DIR__ . '/config.local.php';
    if (!is_file($file)) {
        return false;
    }
    require_once $file;
    return defined('DB_HOST') && defined('DB_NAME') && defined('DB_USER') && defined('DB_PASS') && DB_NAME !== '' && DB_USER !== '';
}

function wd_db()
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    if (!wd_load_local_config()) {
        error_log('[whitee] inc/config.local.php is missing or empty');
        throw new WdError('NOT_READY', '온라인 상담을 준비하고 있습니다. 전화로 문의해 주세요.', 503);
    }
    $port = defined('DB_PORT') && DB_PORT !== '' ? (int) DB_PORT : 3306;
    try {
        $pdo = new PDO('mysql:host=' . DB_HOST . ';port=' . $port . ';dbname=' . DB_NAME . ';charset=utf8mb4', DB_USER, DB_PASS, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION'",
        ]);
    } catch (PDOException $e) {
        // 원래 예외에는 접속 정보가 들어 있을 수 있어 오류 번호만 남긴다
        error_log('[whitee] DB connection failed (' . $e->getCode() . ')');
        throw new WdError('NETWORK', '일시적인 오류가 발생했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.', 503);
    }
    return $pdo;
}

/** prepared statement 실행 — 값은 항상 $params 로 */
function wd_run($sql, $params = [])
{
    $st = wd_db()->prepare($sql);
    foreach (array_values($params) as $i => $v) {
        $st->bindValue($i + 1, $v, is_int($v) ? PDO::PARAM_INT : ($v === null ? PDO::PARAM_NULL : PDO::PARAM_STR));
    }
    $st->execute();
    return $st;
}

function wd_now($offset = 0)
{
    return date('Y-m-d H:i:s', time() + $offset);
}

/** DB 시각 → '2026-12-23T14:10:00+09:00' */
function wd_iso($datetime)
{
    return $datetime === null ? null : date('c', strtotime($datetime));
}

/* ---------- 입력 · 응답 ---------- */

/** 보낸 값 하나 — 글자가 아니거나 UTF-8 이 아니면 빈 값, 줄바꿈 통일, 제어 문자 제거 */
function wd_input($key, $from = null)
{
    $src = $from === null ? $_POST : $from;
    if (!isset($src[$key]) || !is_string($src[$key]) || !preg_match('//u', $src[$key])) {
        return '';
    }
    $s = str_replace(["\r\n", "\r"], "\n", $src[$key]);
    return preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s);
}

/** 앞뒤 공백(전각 공백 포함) 제거 */
function wd_trim($s)
{
    return preg_replace('/^[\s\x{3000}\x{00A0}]+|[\s\x{3000}\x{00A0}]+$/u', '', $s);
}

/** 글자 수 (mbstring 없이도 되게) */
function wd_len($s)
{
    return (int) preg_match_all('/./us', $s);
}

function wd_chars($s)
{
    return preg_split('//u', $s, -1, PREG_SPLIT_NO_EMPTY);
}

function wd_json($body, $status = 200)
{
    http_response_code($status);
    header('Content-Type: application/json; charset=UTF-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
    exit;
}

/** API 한 번 실행 — $handler 가 돌려준 값을 { ok, data } 로, 오류는 { ok: false, error } 로 */
function wd_api($handler)
{
    try {
        $data = $handler();
    } catch (WdError $e) {
        wd_json(['ok' => false, 'error' => array_merge(['code' => $e->errorCode, 'message' => $e->getMessage()], $e->extra)], $e->status);
    } catch (Exception $e) {
        if ($e instanceof PDOException && $e->getCode() === '42S02') { // 테이블 없음 — setup/install.php 를 아직 실행하지 않음
            error_log('[whitee] tables are missing: run setup/install.php');
            wd_json(['ok' => false, 'error' => ['code' => 'NOT_READY', 'message' => '온라인 상담을 준비하고 있습니다. 전화로 문의해 주세요.']], 503);
        }
        error_log('[whitee] ' . get_class($e) . ' (' . $e->getCode() . ') at ' . basename($e->getFile()) . ':' . $e->getLine());
        wd_json(['ok' => false, 'error' => ['code' => 'NETWORK', 'message' => '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.']], 500);
    }
    wd_json(['ok' => true, 'data' => $data]);
}

function wd_is_post()
{
    return isset($_SERVER['REQUEST_METHOD']) && $_SERVER['REQUEST_METHOD'] === 'POST';
}

function wd_ip()
{
    return isset($_SERVER['REMOTE_ADDR']) ? substr($_SERVER['REMOTE_ADDR'], 0, 45) : '';
}

/* ---------- 세션 · CSRF ---------- */

/** 쿠키는 지금 실행한 파일의 폴더에서만 쓰이고(다른 화면으로 보내지 않음), 자바스크립트로 읽을 수 없다 */
function wd_session($name)
{
    if (session_id() !== '') {
        return;
    }
    $https = !empty($_SERVER['HTTPS']) && strtolower($_SERVER['HTTPS']) !== 'off';
    $dir = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME']));
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.gc_maxlifetime', '7200');
    session_cache_limiter('nocache');
    session_name($name);
    // PHP 5.6 에는 SameSite 설정이 없어 경로 뒤에 붙인다
    session_set_cookie_params(0, rtrim($dir, '/') . '/; samesite=Lax', '', $https, true);
    session_start();
}

function wd_random_hex($bytes)
{
    $strong = false;
    $raw = openssl_random_pseudo_bytes($bytes, $strong);
    if ($raw === false || !$strong) {
        throw new Exception('no secure random source');
    }
    return bin2hex($raw);
}

function wd_csrf_token()
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = wd_random_hex(32);
    }
    return $_SESSION['csrf'];
}

/** 쓰기 요청마다 — POST 인지, 이 화면에서 받은 토큰이 맞는지 */
function wd_require_csrf()
{
    if (!wd_is_post()) {
        throw new WdError('VALIDATION', '잘못된 요청입니다.', 405);
    }
    $sent = wd_input('csrf');
    if (empty($_SESSION['csrf']) || $sent === '' || !hash_equals($_SESSION['csrf'], $sent)) {
        throw new WdError('CSRF', '화면을 연 지 오래되었습니다. 다시 시도해 주세요.', 403);
    }
}

/* ---------- 횟수 제한 (wd_attempts) ----------
   이름($key)은 해시로만 저장. 확인 전에 먼저 1을 더해, 한꺼번에 여러 번 보내도 제한을 넘지 못하게 한다 */

function wd_attempt_key($key)
{
    return hash('sha256', $key);
}

/** 1 더하고 지금 횟수와 풀릴 때까지 남은 초를 돌려준다. $max 번째에 닿으면 그때부터 $lock 초 동안 잠김 */
function wd_hit($key, $max, $window, $lock)
{
    $k = wd_attempt_key($key);
    $now = wd_now();
    wd_run(
        'INSERT INTO wd_attempts (akey, cnt, expires_at) VALUES (?, 1, ?)
         ON DUPLICATE KEY UPDATE
           cnt = IF(expires_at <= ?, 1, cnt + 1),
           expires_at = CASE WHEN expires_at <= ? THEN ? WHEN cnt = ? THEN ? ELSE expires_at END',
        [$k, wd_now($window), $now, $now, wd_now($window), $max, wd_now($lock)]
    );
    $row = wd_run('SELECT cnt, expires_at FROM wd_attempts WHERE akey = ?', [$k])->fetch();
    return ['count' => (int) $row['cnt'], 'left' => max(1, strtotime($row['expires_at']) - time())];
}

function wd_unhit($key)
{
    wd_run('UPDATE wd_attempts SET cnt = cnt - 1 WHERE akey = ? AND cnt > 0', [wd_attempt_key($key)]);
}

function wd_clear_hits($key)
{
    wd_run('DELETE FROM wd_attempts WHERE akey = ?', [wd_attempt_key($key)]);
}

function wd_wait_text($seconds)
{
    return $seconds >= 60 ? ceil($seconds / 60) . '분' : $seconds . '초';
}
