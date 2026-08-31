<?php
/* =====================================================================
   ACME MÜHENDİSLİK — İletişim Formu İşleyici (Güvenli)
   ---------------------------------------------------------------------
   Güvenlik katmanları:
     • Strict sanitization (strip_tags + kontrol karakteri temizliği)
     • E-posta doğrulama (filter_var FILTER_VALIDATE_EMAIL)
     • Email Header Injection koruması (CR/LF reddi)
     • CSRF koruması: Origin/Referer aynı-köken doğrulaması
       (ön yüz JS'e dokunulamadığı için token yerine OWASP'ın
        önerdiği Origin doğrulaması kullanıldı) + SameSite çerezler
     • IP tabanlı Rate Limiting (kaba kuvvet / spam engeli)
     • Honeypot (gizli alan) bot tuzağı
     • Hata detayları gizli; yalnızca sunucu loguna yazılır
   ===================================================================== */

require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('Cache-Control: no-store');
header_remove('X-Powered-By');

$out = function ($ok, $error = '', $code = 200) {
    if ($code !== 200) http_response_code($code);
    echo json_encode(['ok' => $ok, 'error' => $error], JSON_UNESCAPED_UNICODE);
    exit;
};

/* ---------- 1) Yalnızca POST ---------- */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    $out(false, 'Geçersiz istek.', 405);
}

/* ---------- 2) CSRF: aynı-köken doğrulaması ---------- */
$host = $_SERVER['HTTP_HOST'] ?? '';
$kaynakHost = '';
if (!empty($_SERVER['HTTP_ORIGIN'])) {
    $kaynakHost = parse_url($_SERVER['HTTP_ORIGIN'], PHP_URL_HOST) ?: '';
} elseif (!empty($_SERVER['HTTP_REFERER'])) {
    $kaynakHost = parse_url($_SERVER['HTTP_REFERER'], PHP_URL_HOST) ?: '';
}
/* Origin/Referer yoksa ya da farklı köken ise reddet (CSRF/otomasyon) */
if ($kaynakHost === '' || strcasecmp($kaynakHost, $host) !== 0) {
    error_log('ACME contact CSRF reddi: origin=' . $kaynakHost . ' host=' . $host);
    $out(false, 'Güvenlik doğrulaması başarısız.', 403);
}

/* ---------- 3) IP tabanlı Rate Limiting ---------- */
/* REMOTE_ADDR güvenilir; proxy başlıklarına körü körüne güvenilmez. */
$ip      = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
$ipHash  = hash('sha256', $ip);
$rlFile  = sys_get_temp_dir() . '/acme_rl_' . $ipHash . '.json';
$simdi   = time();
$PENCERE = 900;   // 15 dakika
$MAKS    = 5;     // pencere başına en fazla 5 gönderim
$ARALIK  = 15;    // iki gönderim arası en az 15 sn

$zaman = [];
if (is_readable($rlFile)) {
    $ham = json_decode((string)@file_get_contents($rlFile), true);
    if (is_array($ham)) $zaman = $ham;
}
/* Pencere dışını at */
$zaman = array_values(array_filter($zaman, function ($t) use ($simdi, $PENCERE) {
    return is_int($t) && ($simdi - $t) < $PENCERE;
}));
if (!empty($zaman) && ($simdi - end($zaman)) < $ARALIK) {
    $out(false, 'Çok hızlı gönderiyorsunuz, lütfen biraz bekleyin.', 429);
}
if (count($zaman) >= $MAKS) {
    $out(false, 'Çok fazla deneme. Lütfen daha sonra tekrar deneyin.', 429);
}

/* ---------- 4) Honeypot ---------- */
if (!empty($_POST['website'])) {
    // Bot: başarılıymış gibi davran ama işlem yapma
    $out(true);
}

/* ---------- 5) Girdi temizliği (strict sanitization) ---------- */
function temizle_satir($s) {
    $s = strip_tags((string)$s);
    // CR/LF ve diğer kontrol karakterlerini kaldır (header injection önlemi)
    $s = preg_replace('/[\x00-\x1F\x7F]/u', '', $s);
    return trim($s);
}
function temizle_metin($s) {
    $s = strip_tags((string)$s);
    $s = str_replace(["\r\n", "\r"], "\n", $s);          // satır sonlarını normalize et
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $s); // \n ve \t hariç kontroller
    return trim($s);
}

$name    = temizle_satir($_POST['name']  ?? '');
$phone   = temizle_satir($_POST['phone'] ?? '');
$emailRaw = trim((string)($_POST['email'] ?? ''));
$message = temizle_metin($_POST['message'] ?? '');

/* E-posta: kesin doğrulama + newline reddi (header injection) */
$email = filter_var($emailRaw, FILTER_VALIDATE_EMAIL);
$emailGecerli = $email !== false
    && strpbrk($emailRaw, "\r\n") === false
    && mb_strlen($emailRaw) <= 254;

/* ---------- 6) Doğrulama ---------- */
if ($name === '' || mb_strlen($name) > 120) {
    $out(false, 'Lütfen geçerli bir ad soyad girin.', 422);
}
if (!$emailGecerli) {
    $out(false, 'Lütfen geçerli bir e-posta adresi girin.', 422);
}
if (mb_strlen($phone) > 40) {
    $out(false, 'Telefon numarası çok uzun.', 422);
}
if ($message === '' || mb_strlen($message) < 3) {
    $out(false, 'Lütfen mesajınızı yazın.', 422);
}
if (mb_strlen($message) > 4000) {
    $out(false, 'Mesaj çok uzun (en fazla 4000 karakter).', 422);
}

/* ---------- 7) Rate limit kaydını güncelle (geçerli istek) ---------- */
$zaman[] = $simdi;
@file_put_contents($rlFile, json_encode($zaman), LOCK_EX);

/* ---------- 8) E-postayı oluştur (header injection'a kapalı) ---------- */
$to   = CONTACT_TO;
$from = CONTACT_FROM;

/* Konu ve gönderen/yanıt başlıkları: yalnızca güvenli, newline'sız değerler */
$konuMetni = 'Web Sitesi İletişim Formu — ' . $name;
$subject   = '=?UTF-8?B?' . base64_encode($konuMetni) . '?=';

$body = "Ad Soyad : $name\n"
      . "Telefon  : $phone\n"
      . "E-posta  : $email\n"
      . "IP       : $ip\n"
      . "Tarih    : " . date('d.m.Y H:i') . "\n"
      . str_repeat('-', 40) . "\n\n"
      . $message . "\n";

/* Reply-To yalnızca doğrulanmış (newline'sız) e-posta ile */
$headers  = "From: ACME Web Sitesi <$from>\r\n";
$headers .= "Reply-To: $email\r\n";
$headers .= "MIME-Version: 1.0\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
$headers .= "X-Mailer: PHP/Acme\r\n";

/* Zarf gönderen (-f) ile sahtelik/dönüş yolu güvenliği */
$gonderildi = @mail($to, $subject, $body, $headers, '-f' . $from);

if ($gonderildi) {
    $out(true);
}
error_log('ACME contact mail gonderilemedi. IP=' . $ip);
$out(false, 'E-posta gönderilemedi. Lütfen doğrudan ' . CONTACT_TO . ' adresine yazın.', 500);
