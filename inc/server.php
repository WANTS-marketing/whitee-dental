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
    public $debug = ''; // 실제 원인 — DEBUG 가 true 일 때만 화면에

    public function __construct($code, $message, $status = 400, $extra = [], $debug = '')
    {
        parent::__construct($message);
        $this->errorCode = $code;
        $this->status = $status;
        $this->extra = $extra;
        $this->debug = $debug;
    }
}

if (!function_exists('h')) {
    function h($s)
    {
        return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
    }
}

/* ---------- 오류 원인 보기 (inc/config.local.php 의 DEBUG) ---------- */

function wd_debug()
{
    wd_load_local_config();
    return defined('DEBUG') && DEBUG === true;
}

/** 비밀값 가리기 — DB 비밀번호 · 아이디 · SETUP_KEY · 방금 입력한 비밀번호 */
function wd_mask_secrets($text)
{
    if (!preg_match('//u', $text)) {
        // 서버의 오류 문구가 UTF-8 이 아닐 때(한글 EUC-KR 등) — 그대로 두면 화면에 아무것도 나오지 않는다
        $utf8 = function_exists('iconv') ? @iconv('CP949', 'UTF-8', $text) : false;
        $text = $utf8 !== false && $utf8 !== '' ? $utf8 : preg_replace('/[^\x20-\x7E]+/', '?', $text);
    }
    $secrets = [];
    foreach (['DB_PASS', 'SETUP_KEY', 'DB_USER'] as $name) {
        if (defined($name)) {
            $secrets[] = (string) constant($name);
        }
    }
    foreach (['password', 'password2', 'setup_key', 'csrf'] as $key) {
        if (isset($_POST[$key]) && is_string($_POST[$key])) {
            $secrets[] = $_POST[$key];
        }
    }
    $map = [];
    foreach ($secrets as $x) {
        if ($x !== '') {
            $map[$x] = '****';
        }
    }
    // strtr 는 긴 것부터 바꾸고, 바꾼 자리는 다시 보지 않는다
    return $map ? strtr($text, $map) : $text;
}

/** 예외 → 실제 원인 한 줄 (비밀값은 가림) */
function wd_error_detail($e)
{
    if ($e instanceof WdError) {
        return wd_mask_secrets($e->debug);
    }
    return wd_mask_secrets(get_class($e) . ' — ' . $e->getMessage() . ' (' . basename($e->getFile()) . ':' . $e->getLine() . ')');
}

/** 화면 문구 — DEBUG 가 true 면 뒤에 원인을 붙인다 */
function wd_with_detail($message, $e)
{
    $detail = wd_debug() ? wd_error_detail($e) : '';
    return $detail === '' ? $message : $message . "\n[DEBUG] " . $detail;
}

/* ---------- DB ---------- */

function wd_load_local_config()
{
    $file = __DIR__ . '/config.local.php';
    if (!is_file($file)) {
        return false;
    }
    // 파일 맨 앞의 BOM·빈 줄이 화면으로 나가면 쿠키를 보낼 수 없다 → 버림
    ob_start();
    require_once $file;
    ob_end_clean();
    return defined('DB_HOST') && defined('DB_NAME') && defined('DB_USER') && defined('DB_PASS') && DB_NAME !== '' && DB_USER !== '';
}

/** 접속 한 번 — 실패하면 PDOException */
function wd_connect()
{
    $port = defined('DB_PORT') && DB_PORT !== '' ? (int) DB_PORT : 3306;
    return new PDO('mysql:host=' . DB_HOST . ';port=' . $port . ';dbname=' . DB_NAME, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 5,
        PDO::MYSQL_ATTR_INIT_COMMAND => "SET SESSION sql_mode = 'STRICT_TRANS_TABLES,NO_ENGINE_SUBSTITUTION'",
    ]);
}

function wd_db()
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    if (!wd_load_local_config()) {
        error_log('[whitee] inc/config.local.php is missing or empty');
        throw new WdError('NOT_READY', '온라인 상담을 준비하고 있습니다. 전화로 문의해 주세요.', 503, [], 'inc/config.local.php 가 없거나 DB_NAME · DB_USER 가 비어 있음');
    }
    try {
        $conn = wd_connect();
    } catch (PDOException $e) {
        // 원래 예외에는 접속 정보가 들어 있을 수 있어 로그에는 오류 번호만 남긴다
        error_log('[whitee] DB connection failed (' . wd_db_errno($e) . ')');
        throw new WdError('NETWORK', '일시적인 오류가 발생했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.', 503, [], 'DB 접속 실패 — ' . $e->getMessage());
    }
    wd_charset(wd_set_charset($conn));
    $pdo = $conn;
    return $pdo;
}

/** 연결 문자셋 — utf8mb4, 안 되는 서버면 utf8. 접속 옵션의 문자셋은 서버가 무시할 수 있어 접속한 뒤 지정하고, 바뀌었는지 확인한다 */
function wd_set_charset($conn)
{
    $seen = [];
    foreach (['utf8mb4' => 'utf8mb4_unicode_ci', 'utf8' => 'utf8_general_ci'] as $charset => $collation) {
        try {
            $conn->exec('SET NAMES ' . $charset . ' COLLATE ' . $collation);
            $now = $conn->query('SELECT @@character_set_client AS a, @@character_set_connection AS b, @@character_set_results AS c')->fetch();
            if (array_values(array_unique(array_values($now))) === [$charset]) {
                return $charset;
            }
            $seen[] = $charset . ' → ' . implode('/', $now);
        } catch (PDOException $e) {
            $seen[] = $charset . ' → ' . $e->getMessage();
        }
    }
    error_log('[whitee] cannot set connection charset');
    throw new WdError('NETWORK', '일시적인 오류가 발생했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.', 503, [], 'DB 연결 문자셋을 utf8mb4 · utf8 로 바꿀 수 없음 — ' . implode(' / ', $seen));
}

/** 지금 연결의 문자셋 'utf8mb4' | 'utf8' */
function wd_charset($set = null)
{
    static $charset = '';
    if ($set !== null) {
        $charset = $set;
    } elseif ($charset === '') {
        wd_db();
    }
    return $charset;
}

/** 이모지까지 저장할 수 있는지 — 연결과 상담 테이블이 모두 utf8mb4 일 때만 */
function wd_can_store_emoji()
{
    static $can = null;
    if ($can === null) {
        $can = wd_charset() === 'utf8mb4' && wd_run(
            "SELECT CHARACTER_SET_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'wd_inquiries' AND COLUMN_NAME = 'content'"
        )->fetchColumn() === 'utf8mb4';
    }
    return $can;
}

/** DB 에 넣거나 찾을 글 — utf8 이면 4바이트 문자(이모지 등)를 뺀다. 그대로 넣으면 저장 오류가 난다. 한글·영문·숫자·일반 기호는 그대로 */
function wd_input_text($key)
{
    $s = wd_input($key);
    // 이모지 뒤에 붙는 보이지 않는 연결 문자도 함께
    return $s === '' || wd_can_store_emoji() ? $s : preg_replace('/[\x{10000}-\x{10FFFF}][\x{FE0F}\x{200D}]*/u', '', $s);
}

/** MySQL 오류 번호 (1045, 2002 …) */
function wd_db_errno($e)
{
    return $e instanceof PDOException && isset($e->errorInfo[1]) ? (int) $e->errorInfo[1] : (int) $e->getCode();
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
    // 예외로 잡히지 않는 PHP 오류(없는 함수 · 메모리 부족 등)도 DEBUG 때는 화면에
    register_shutdown_function(function () {
        $err = error_get_last();
        if ($err && in_array($err['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true) && wd_debug() && !headers_sent()) {
            wd_json(['ok' => false, 'error' => ['code' => 'NETWORK', 'message' => '[DEBUG] ' . wd_mask_secrets($err['message'] . ' (' . basename($err['file']) . ':' . $err['line'] . ')')]], 500);
        }
    });
    try {
        $data = $handler();
    } catch (WdError $e) {
        wd_json(['ok' => false, 'error' => array_merge(['code' => $e->errorCode, 'message' => wd_with_detail($e->getMessage(), $e)], $e->extra)], $e->status);
    } catch (Exception $e) {
        if ($e instanceof PDOException && $e->getCode() === '42S02') { // 테이블 없음 — setup/install.php 를 아직 실행하지 않음
            error_log('[whitee] tables are missing: run setup/install.php');
            wd_json(['ok' => false, 'error' => ['code' => 'NOT_READY', 'message' => wd_with_detail('온라인 상담을 준비하고 있습니다. 전화로 문의해 주세요.', $e)]], 503);
        }
        error_log('[whitee] ' . get_class($e) . ' (' . $e->getCode() . ') at ' . basename($e->getFile()) . ':' . $e->getLine());
        wd_json(['ok' => false, 'error' => ['code' => 'NETWORK', 'message' => wd_with_detail('일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.', $e)]], 500);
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

/** 폴더에 실제로 파일을 써 본다 (권한 표시만으로는 알 수 없는 서버가 있음) */
function wd_can_write($dir)
{
    if ($dir === '' || !@is_dir($dir)) {
        return false;
    }
    $file = rtrim($dir, '/\\') . '/wdtest_' . wd_random_hex(8);
    $ok = @file_put_contents($file, '1') === 1;
    if ($ok) {
        @unlink($file);
    }
    return $ok;
}

/** 세션을 저장할 곳 — 서버 기본 폴더, 쓸 수 없으면 inc/sessions/ (외부 접근 차단). ['path' => 바꿀 폴더 또는 '', 'default' => 기본 폴더] / 둘 다 안 되면 오류 */
function wd_session_store()
{
    $default = (string) session_save_path();
    if (ini_get('session.save_handler') !== 'files') {
        return ['path' => '', 'default' => ini_get('session.save_handler')]; // 파일이 아닌 저장소(redis 등)
    }
    $parts = explode(';', $default); // 'N;MODE;/폴더' 형식도 있음
    $dir = end($parts);
    if ($dir === '' || $dir === false) {
        $dir = sys_get_temp_dir();
    }
    if (wd_can_write($dir)) {
        return ['path' => '', 'default' => $dir];
    }
    $own = __DIR__ . '/sessions';
    // 차단 파일이 없으면 쓰지 않는다 — 세션 파일이 밖에서 보이면 안 됨
    if (is_file($own . '/.htaccess') && wd_can_write($own)) {
        return ['path' => $own, 'default' => $dir];
    }
    error_log('[whitee] session folder is not writable');
    throw new WdError('SESSION', '일시적인 오류가 발생했습니다. 잠시 후 다시 시도하거나 전화로 문의해 주세요.', 503, [], '세션 저장 폴더에 쓸 수 없음 — 기본 폴더 ' . $dir . ' · 대안 폴더 ' . $own . ' (.htaccess 와 함께 올리고 쓰기 권한 필요)');
}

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
    $store = wd_session_store();
    if ($store['path'] !== '') {
        session_save_path($store['path']);
        // 서버가 대신 치워 주지 않는 폴더 — 지난 세션 파일은 PHP 가 가끔 지우게
        ini_set('session.gc_probability', '1');
        ini_set('session.gc_divisor', '100');
    }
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
        throw new WdError('CSRF', '화면을 연 지 오래되었습니다. 다시 시도해 주세요.', 403, [], wd_csrf_problem($sent));
    }
}

function wd_csrf_problem($sent)
{
    if (empty($_COOKIE[session_name()])) {
        return '브라우저가 세션 쿠키(' . session_name() . ')를 보내지 않음 — 쿠키 차단, 또는 http/https 주소가 섞임';
    }
    if (empty($_SESSION['csrf'])) {
        return '세션에 토큰이 없음 — 세션이 저장되지 않았거나 만료됨';
    }
    return $sent === '' ? '폼에서 토큰이 오지 않음' : '토큰이 서로 다름 — 다른 탭에서 새로 연 화면일 수 있음';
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
