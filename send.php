<?php
/**
 * Приём заявок с формы и отправка письма через SMTP Яндекса.
 *
 * Зависимостей нет: SMTP-клиент реализован ниже вручную, потому что на обычном
 * shared-хостинге composer обычно недоступен. Нужен только включённый OpenSSL.
 * Совместимо с PHP 7.4 и новее.
 *
 * Настройки — в config.php (см. config.example.php).
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

/** Ответ клиенту и выход. */
function reply($ok, $message, $code = 200)
{
    http_response_code($code);
    echo json_encode(array('ok' => $ok, 'message' => $message), JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(false, 'Метод не поддерживается.', 405);
}

$configPath = __DIR__ . '/config.php';
if (!is_file($configPath)) {
    error_log('send.php: отсутствует config.php');
    reply(false, 'Форма пока не настроена. Позвоните нам, пожалуйста.', 500);
}
$config = require $configPath;

/* ---------- 1. Данные формы ---------- */

$name    = trim(isset($_POST['name']) ? (string)$_POST['name'] : '');
$phone   = trim(isset($_POST['phone']) ? (string)$_POST['phone'] : '');
$email   = trim(isset($_POST['email']) ? (string)$_POST['email'] : '');
$comment = trim(isset($_POST['comment']) ? (string)$_POST['comment'] : '');
$consent = isset($_POST['consent']) && $_POST['consent'] === '1';

// Ловушка для ботов: поле скрыто от людей, заполнить его может только робот.
// Отвечаем успехом, чтобы спамер не понял, что его отсеяли.
if (trim(isset($_POST['company']) ? (string)$_POST['company'] : '') !== '') {
    reply(true, 'Заявка отправлена.');
}

/* ---------- 2. Проверки (браузерным не доверяем) ---------- */

$errors = array();

if (mb_strlen($name) < 2 || mb_strlen($name) > 100) {
    $errors[] = 'имя';
}

$digits = preg_replace('/\D/', '', $phone);
if (strlen($digits) !== 11) {
    $errors[] = 'телефон';
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 150) {
    $errors[] = 'электронная почта';
}

if (mb_strlen($comment) > 3000) {
    $errors[] = 'слишком длинный комментарий';
}

if (!$consent) {
    $errors[] = 'согласие на обработку персональных данных';
}

if ($errors) {
    reply(false, 'Проверьте поля: ' . implode(', ', $errors) . '.', 422);
}

// Защита от инъекции заголовков письма
foreach (array($name, $email, $phone) as $value) {
    if (preg_match('/[\r\n]/', $value)) {
        reply(false, 'Некорректные данные.', 422);
    }
}

/* ---------- 3. Ограничение частоты ---------- */

$dataDir = __DIR__ . '/.formdata';
if (!is_dir($dataDir)) {
    @mkdir($dataDir, 0775, true);
}

$limit = isset($config['rate_limit']) ? (int)$config['rate_limit'] : 5;
if ($limit > 0) {
    $ip = isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : 'unknown';
    $rateFile = $dataDir . '/rate_' . md5($ip) . '.txt';

    $hits = array();
    if (is_file($rateFile)) {
        $raw = (string)file_get_contents($rateFile);
        foreach (explode(',', $raw) as $t) {
            $t = (int)$t;
            if ($t > time() - 3600) {
                $hits[] = $t;
            }
        }
    }

    if (count($hits) >= $limit) {
        reply(false, 'Слишком много заявок подряд. Попробуйте позже или позвоните нам.', 429);
    }

    $hits[] = time();
    @file_put_contents($rateFile, implode(',', $hits), LOCK_EX);
}

/* ---------- 4. Письмо ---------- */

$dateLocal = date('d.m.Y H:i');
try {
    $dt = new DateTime('now', new DateTimeZone('Europe/Moscow'));
    $dateLocal = $dt->format('d.m.Y H:i');
} catch (Exception $e) {
    // остаётся серверное время
}

$lines = array(
    'Новая заявка с сайта',
    '',
    'Имя:         ' . $name,
    'Телефон:     ' . $phone,
    'Почта:       ' . $email,
    'Комментарий: ' . ($comment !== '' ? "\n" . $comment : '—'),
    '',
    '—',
    'Отправлено: ' . $dateLocal . ' (МСК)',
    'Страница:   ' . (isset($_SERVER['HTTP_REFERER']) ? $_SERVER['HTTP_REFERER'] : '—'),
    'IP:         ' . (isset($_SERVER['REMOTE_ADDR']) ? $_SERVER['REMOTE_ADDR'] : '—'),
);
$body = implode("\n", $lines);
$subject = 'Заявка с сайта: ' . $name;

// Заявку записываем всегда — даже если письмо не уйдёт, обращение не потеряется
@file_put_contents(
    $dataDir . '/requests.log',
    '=== ' . $dateLocal . " ===\n" . $body . "\n\n",
    FILE_APPEND | LOCK_EX
);

try {
    sendViaSmtp($config, $subject, $body, $email, $name);
} catch (Exception $e) {
    error_log('send.php SMTP: ' . $e->getMessage());
    // Заявка уже в журнале, но обещать доставку нельзя — просим продублировать звонком
    reply(false, 'Не удалось отправить письмо. Позвоните нам, пожалуйста: +7 (499) 966-97-06.', 502);
}

reply(true, 'Заявка отправлена.');


/* ================= SMTP ================= */

/**
 * Минимальный SMTP-клиент: подключение, AUTH LOGIN, письмо.
 * Бросает Exception при любой ошибке протокола.
 */
function sendViaSmtp($config, $subject, $body, $replyTo, $replyName)
{
    $host     = (string)$config['smtp_host'];
    $port     = (int)$config['smtp_port'];
    $user     = (string)$config['smtp_user'];
    $pass     = (string)$config['smtp_pass'];
    $to       = (string)$config['mail_to'];
    $fromName = isset($config['from_name']) ? (string)$config['from_name'] : 'Сайт';

    $errno = 0;
    $errstr = '';
    $socket = @stream_socket_client($host . ':' . $port, $errno, $errstr, 20, STREAM_CLIENT_CONNECT);
    if (!$socket) {
        throw new Exception("Соединение с $host:$port не установлено: $errstr ($errno)");
    }
    stream_set_timeout($socket, 20);

    // Ответ SMTP может быть многострочным. Последняя строка — та,
    // где после трёхзначного кода стоит пробел, а не дефис.
    $read = function () use ($socket) {
        $data = '';
        while (($line = fgets($socket, 515)) !== false) {
            $data .= $line;
            if (strlen($line) >= 4 && $line[3] === ' ') {
                break;
            }
        }
        return $data;
    };

    $send = function ($command, $expect) use ($socket, $read) {
        if ($command !== '') {
            fwrite($socket, $command . "\r\n");
        }
        $response = $read();
        if (strpos(ltrim($response), $expect) !== 0) {
            $safe = preg_replace('/^(AUTH|[A-Za-z0-9+\/=]{16,}).*/', '*** скрыто ***', $command);
            throw new Exception('Неожиданный ответ на «' . $safe . '»: ' . trim($response));
        }
        return $response;
    };

    $send('', '220');
    $send('EHLO ' . (isset($_SERVER['SERVER_NAME']) ? $_SERVER['SERVER_NAME'] : 'localhost'), '250');
    $send('AUTH LOGIN', '334');
    $send(base64_encode($user), '334');
    $send(base64_encode($pass), '235');
    $send('MAIL FROM:<' . $user . '>', '250');

    foreach (array_map('trim', explode(',', $to)) as $recipient) {
        if ($recipient !== '') {
            $send('RCPT TO:<' . $recipient . '>', '250');
        }
    }

    $send('DATA', '354');

    $headers = array(
        'From: =?UTF-8?B?' . base64_encode($fromName) . '?= <' . $user . '>',
        'To: ' . $to,
        // отвечать можно прямо из почты — письмо уйдёт клиенту
        'Reply-To: =?UTF-8?B?' . base64_encode($replyName) . '?= <' . $replyTo . '>',
        'Subject: =?UTF-8?B?' . base64_encode($subject) . '?=',
        'Date: ' . date('r'),
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
    );

    // base64 не даёт строк, начинающихся с точки, поэтому dot-stuffing не нужен
    $message = implode("\r\n", $headers) . "\r\n\r\n"
        . chunk_split(base64_encode($body), 76, "\r\n");

    fwrite($socket, $message . "\r\n.\r\n");
    $send('', '250');
    $send('QUIT', '221');

    fclose($socket);
}
