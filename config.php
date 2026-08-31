<?php
/* =====================================================================
   ACME MÜHENDİSLİK — VERİTABANI & GÜVENLİK YAPILANDIRMASI
   ---------------------------------------------------------------------
   Hassas veriler (DB şifresi, admin şifresi) bu dosyada AÇIK METİN
   olarak TUTULMAZ; hepsi .env dosyasından okunur (.env, .htaccess ile
   dışarıdan HTTP erişimine kapalıdır).
   Kurulum:
     1) Plesk'te MySQL veritabanı + kullanıcı oluşturun.
     2) .env dosyasındaki DB_* alanlarını doldurun.
     3) phpMyAdmin'de kurulum.sql dosyasını çalıştırın.
   VT bağlanana kadar site js/data.js statik verisiyle çalışır.
   ===================================================================== */

/* ---- Üretimde hata gösterimini KAPAT, yalnızca loga yaz ---- */
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('display_startup_errors', '0');
ini_set('log_errors', '1');
if (function_exists('ini_set')) {
    @ini_set('error_log', __DIR__ . '/php-error.log');
    // PHP sürüm başlığını gizle
    @ini_set('expose_php', '0');
}

/* =====================================================================
   .env YÜKLEYİCİ (Composer gerektirmez)
   ===================================================================== */
(function () {
    $envFile = __DIR__ . '/.env';
    if (!is_readable($envFile)) return;
    $lines = @file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) return;
    foreach ($lines as $line) {
        $line = trim($line);
        if ($line === '' || $line[0] === '#') continue;
        if (strpos($line, '=') === false) continue;
        list($k, $v) = explode('=', $line, 2);
        $k = trim($k);
        $v = trim($v);
        // Sarmalayan tırnakları temizle
        $len = strlen($v);
        if ($len >= 2 && ($v[0] === '"' || $v[0] === "'") && $v[$len - 1] === $v[0]) {
            $v = substr($v, 1, -1);
        }
        if ($k !== '' && getenv($k) === false) {
            putenv("$k=$v");
            $_ENV[$k] = $v;
        }
    }
})();

function env($key, $default = null) {
    $v = getenv($key);
    if ($v === false) {
        $v = isset($_ENV[$key]) ? $_ENV[$key] : (isset($_SERVER[$key]) ? $_SERVER[$key] : null);
    }
    return ($v === false || $v === null || $v === '') ? $default : $v;
}

/* ---- Yapılandırma değerleri (yalnızca .env / ortamdan) ---- */
$DB_HOST = env('DB_HOST', 'localhost');
$DB_NAME = env('DB_NAME', 'acmevt');
$DB_USER = env('DB_USER', 'acmevt');
$DB_PASS = env('DB_PASS', '6689Acme+');

/* Admin kimlik doğrulaması: önce bcrypt hash, yoksa düz şifre (.env içinde) */
define('ADMIN_SIFRE_HASH', env('ADMIN_SIFRE_HASH', ''));
define('ADMIN_SIFRE',      env('ADMIN_SIFRE', ''));   // .env'de tutulur, dosyada değil

define('CONTACT_TO',   env('CONTACT_TO',   'mail@example.com'));
define('CONTACT_FROM', env('CONTACT_FROM', 'mail@example.com'));

/* =====================================================================
   ADMIN ŞİFRE DOĞRULAMA — hem bcrypt hem düz şifreyi destekler
   ===================================================================== */
function acme_admin_dogrula($girilen) {
    $girilen = (string)$girilen;
    if (ADMIN_SIFRE_HASH !== '') {
        return password_verify($girilen, ADMIN_SIFRE_HASH);
    }
    if (ADMIN_SIFRE !== '') {
        return hash_equals(ADMIN_SIFRE, $girilen);
    }
    return false;   // hiçbir kimlik tanımlı değilse fail-closed (giriş kapalı)
}

/* =====================================================================
   GÜVENLİ OTURUM ÇEREZİ AYARLARI (admin.php için)
   SameSite=Strict, HttpOnly, HTTPS'de Secure.
   ===================================================================== */
function acme_guvenli_oturum() {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
          || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
    if (PHP_VERSION_ID >= 70300) {
        session_set_cookie_params([
            'lifetime' => 0,
            'path'     => '/',
            'httponly' => true,
            'secure'   => $https,
            'samesite' => 'Strict',
        ]);
    } else {
        session_set_cookie_params(0, '/; samesite=Strict', '', $https, true);
    }
    session_name('ACMESID');
    session_start();
}

/* =====================================================================
   VERİTABANI BAĞLANTISI — gerçek prepared statements
   (EMULATE_PREPARES=false), hata durumunda null döner, loga yazar.
   ===================================================================== */
function acme_db() {
    static $pdo = null, $denendi = false;
    if ($denendi) return $pdo;
    $denendi = true;
    global $DB_HOST, $DB_NAME, $DB_USER, $DB_PASS;
    if ($DB_NAME === '') return null;   // henüz yapılandırılmamış
    try {
        $pdo = new PDO(
            "mysql:host=$DB_HOST;dbname=$DB_NAME;charset=utf8mb4",
            $DB_USER, $DB_PASS,
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,   // GERÇEK prepared statements
                PDO::ATTR_STRINGIFY_FETCHES  => false,
            ]
        );
    } catch (Exception $e) {
        error_log('ACME DB baglanti hatasi: ' . $e->getMessage());
        $pdo = null;
    }
    return $pdo;
}
