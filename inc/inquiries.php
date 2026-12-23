<?php
/* 상담 문의 (wd_inquiries) — 홈페이지(inc/api/inquiry.php)와 관리자(admin/api.php)가 같이 쓴다
   입력 규칙 · 응답 항목은 docs/API-SPEC.md 2장과 같게 유지할 것 */
defined('SITE_URL') || exit;

/** 보관 기간이 지난 글 파기 — 답변한 글은 답변 시각부터 1년, 답변 없는 글은 접수 시각부터 1년. 상담 접수 · 관리자 접속 때 실행 */
function wd_purge()
{
    $limit = date('Y-m-d H:i:s', strtotime('-1 year'));
    wd_run('DELETE FROM wd_inquiries WHERE (answered_at IS NOT NULL AND answered_at < ?) OR (answered_at IS NULL AND created_at < ?)', [$limit, $limit]);
    wd_run('DELETE FROM wd_attempts WHERE expires_at < ?', [wd_now()]);
}

/** 가운데 글자 가림 — 홍길동 → 홍*동, 이정 → 이*, 남궁민수 → 남**수 */
function wd_mask_name($name)
{
    $c = wd_chars($name);
    $n = count($c);
    if ($n < 2) {
        return '*';
    }
    return $n === 2 ? $c[0] . '*' : $c[0] . str_repeat('*', $n - 2) . $c[$n - 1];
}

function wd_mask_phone($phone)
{
    $d = preg_replace('/\D/', '', $phone);
    return strlen($d) >= 10 ? substr($d, 0, 3) . '-****-' . substr($d, -4) : '****';
}

/** 누구나 볼 수 있는 항목만 */
function wd_inquiry_public($r)
{
    return [
        'id' => (int) $r['id'],
        'branch' => $r['branch'],
        'treatment' => $r['treatment'],
        'title' => $r['treatment'] . ' 상담 문의입니다',
        'maskedName' => wd_mask_name($r['name']),
        'status' => $r['status'],
        'createdAt' => wd_iso($r['created_at']),
    ];
}

/** 비밀번호를 맞힌 본인 — 연락처는 일부만 */
function wd_inquiry_owner($r)
{
    return array_merge(wd_inquiry_public($r), [
        'maskedPhone' => wd_mask_phone($r['phone']),
        'content' => $r['content'],
        'answer' => (string) $r['answer'],
        'answeredAt' => wd_iso($r['answered_at']),
    ]);
}

/** 관리자 — 비밀번호(해시)와 IP 는 빼고 */
function wd_inquiry_admin($r)
{
    return [
        'id' => (int) $r['id'],
        'branch' => $r['branch'],
        'treatment' => $r['treatment'],
        'title' => $r['treatment'] . ' 상담 문의입니다',
        'name' => $r['name'],
        'phone' => $r['phone'],
        'content' => $r['content'],
        'source' => $r['source'],
        'status' => $r['status'],
        'answer' => (string) $r['answer'],
        'answeredAt' => wd_iso($r['answered_at']),
        'createdAt' => wd_iso($r['created_at']),
    ];
}

function wd_invalid($message, $field)
{
    throw new WdError('VALIDATION', $message, 400, ['field' => $field]);
}

/** 보낸 값 검사 → 저장할 값. 화면(assets/js/common.js)과 같은 규칙을 서버에서 다시 본다 */
function wd_inquiry_validate()
{
    $branch = wd_input('branch');
    $treatment = wd_trim(wd_input('treatment'));
    $name = wd_trim(wd_input_text('name'));
    $phone = preg_replace('/\D/', '', wd_input('phone'));
    $password = wd_input('password');
    $content = wd_trim(wd_input_text('content'));
    $source = wd_input('source');

    if (!in_array($branch, ['changwon', 'masan'], true)) {
        wd_invalid('상담 지점을 선택해 주세요.', 'branch');
    }
    if (!in_array($treatment, ['임플란트', '치아교정', '일반치료', '사랑니·스케일링', '심미치료', '기타'], true)) {
        wd_invalid('진료과목을 선택해 주세요.', 'treatment');
    }
    if ($name === '' || wd_len($name) > 20 || strpos($name, "\n") !== false) {
        wd_invalid('이름을 20자 이내로 입력해 주세요.', 'name');
    }
    if (!preg_match('/^01[016789]\d{7,8}$/', $phone)) {
        wd_invalid('연락처를 정확히 입력해 주세요. (예: 010-1234-5678)', 'phone');
    }
    if (!preg_match('/^[0-9]{4}$/D', $password)) {
        wd_invalid('비밀번호는 숫자 4자리로 입력해 주세요.', 'password');
    }
    if (wd_len($content) < 5) {
        wd_invalid('문의 내용을 5자 이상 입력해 주세요.', 'content');
    }
    if (wd_len($content) > 1000) {
        wd_invalid('문의 내용은 1000자 이내로 입력해 주세요.', 'content');
    }
    if (preg_match('/https?:\/\/|www\./i', $content . ' ' . $name)) {
        wd_invalid('링크(http, www)가 들어간 글은 등록할 수 없습니다. 주소를 빼고 다시 적어 주세요.', 'content');
    }
    if (wd_input('agree') !== '1') {
        wd_invalid('개인정보 수집·이용에 동의해 주세요.', 'agree');
    }
    return [
        'branch' => $branch,
        'treatment' => $treatment,
        'name' => $name,
        'phone' => substr($phone, 0, 3) . '-' . substr($phone, 3, -4) . '-' . substr($phone, -4),
        'password' => $password,
        'content' => $content,
        'source' => in_array($source, ['상담문의', '빠른상담', '빠른 질문'], true) ? $source : '상담문의',
    ];
}

/** 접수 — 같은 연락처 10분에 1번, 같은 IP 10분에 5번까지 */
function wd_inquiry_create($d)
{
    $hash = password_hash($d['password'], PASSWORD_DEFAULT);
    $now = wd_now();
    $db = wd_db();
    $db->beginTransaction();
    try {
        $phone = wd_hit('create-phone:' . $d['phone'], 1, 600, 600);
        $ip = wd_hit('create-ip:' . wd_ip(), 5, 600, 600);
        if ($phone['count'] > 1 || $ip['count'] > 5) {
            $left = $phone['count'] > 1 ? $phone['left'] : $ip['left'];
            throw new WdError('RATE_LIMITED', '방금 접수된 문의가 있습니다. ' . wd_wait_text($left) . ' 후 다시 시도하거나 전화로 문의해 주세요.', 429, ['retryAfter' => $left]);
        }
        wd_run(
            'INSERT INTO wd_inquiries (branch, name, phone, treatment, content, password_hash, source, status, created_at, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [$d['branch'], $d['name'], $d['phone'], $d['treatment'], $d['content'], $hash, $d['source'], 'received', $now, wd_ip()]
        );
        $id = (int) $db->lastInsertId();
        $db->commit();
    } catch (Exception $e) {
        $db->rollBack();
        throw $e;
    }
    return ['id' => $id, 'createdAt' => wd_iso($now), 'notified' => false];
}

function wd_page_args($from, $maxPerPage)
{
    $page = max(1, (int) wd_input('page', $from));
    $perPage = (int) wd_input('perPage', $from);
    return [$page, $perPage >= 1 ? min($perPage, $maxPerPage) : 15];
}

/** 목록 공통 — $where 는 이 파일 안에서 만든 조건문(값은 모두 ? 로) */
function wd_inquiry_page($where, $params, $page, $perPage, $mapper)
{
    $total = (int) wd_run('SELECT COUNT(*) FROM wd_inquiries WHERE ' . $where, $params)->fetchColumn();
    $pages = max(1, (int) ceil($total / $perPage));
    $page = min($page, $pages);
    $rows = wd_run(
        'SELECT * FROM wd_inquiries WHERE ' . $where . ' ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?',
        array_merge($params, [$perPage, ($page - 1) * $perPage])
    )->fetchAll();
    return ['items' => array_map($mapper, $rows), 'total' => $total, 'page' => $page, 'perPage' => $perPage, 'totalPages' => $pages];
}

function wd_inquiry_find($id)
{
    $r = wd_run('SELECT * FROM wd_inquiries WHERE id = ?', [(int) $id])->fetch();
    if (!$r) {
        throw new WdError('NOT_FOUND', '삭제되었거나 없는 문의입니다.', 404);
    }
    return $r;
}

/** 비밀번호 확인 — 같은 글을 같은 IP 에서 5회 틀리면 10분 잠금. 여러 글·여러 IP 로 나눠 맞혀 보는 것도 막는다(1시간에 IP 당 30회 · 글 당 30회) */
function wd_inquiry_open($id, $password)
{
    $id = (int) $id;
    $r = wd_inquiry_find($id);
    $mine = 'view:' . $id . ':' . wd_ip();
    $byIp = 'view-ip:' . wd_ip();
    $byPost = 'view-post:' . $id;
    $hits = [[wd_hit($mine, 5, 600, 600), 5], [wd_hit($byIp, 30, 3600, 3600), 30], [wd_hit($byPost, 30, 3600, 3600), 30]];
    foreach ($hits as $x) {
        if ($x[0]['count'] > $x[1]) {
            wd_view_locked($x[0]['left']);
        }
    }
    if (!password_verify($password, $r['password_hash'])) {
        if ($hits[0][0]['count'] >= 5) {
            wd_view_locked(600);
        }
        throw new WdError('WRONG_PASSWORD', '비밀번호가 일치하지 않습니다.', 403);
    }
    wd_clear_hits($mine);
    wd_unhit($byIp);
    wd_unhit($byPost);
    return wd_inquiry_owner($r);
}

function wd_view_locked($left)
{
    throw new WdError('LOCKED', '비밀번호를 여러 번 잘못 입력했습니다. ' . wd_wait_text($left) . ' 후 다시 시도해 주세요.', 429, ['retryAfter' => $left]);
}
