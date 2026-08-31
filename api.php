<?php
/* =====================================================================
   ACME MÜHENDİSLİK — VERİ API'Sİ (yalnızca okuma)
   Site içerikleri veritabanından JSON olarak döner. Tüm sorgular
   PDO prepared statement ile çalışır. VT yoksa {ok:false} döner ve
   ön yüz otomatik olarak js/data.js statik verisine geçer.
   ===================================================================== */

require __DIR__ . '/config.php';

/* ---- güvenlik başlıkları (belt-and-suspenders; .htaccess'e ek) ---- */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header_remove('X-Powered-By');

/* Yalnızca GET/HEAD kabul et (bu uç yazma yapmaz) */
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method !== 'GET' && $method !== 'HEAD') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'yontem-izinli-degil'], JSON_UNESCAPED_UNICODE);
    exit;
}

$db = acme_db();
if (!$db) {
    echo json_encode(['ok' => false, 'error' => 'veritabani-yok'], JSON_UNESCAPED_UNICODE);
    exit;
}

/* Sabit, girdisiz sorgular; yine de prepared statement ile (savunma derinliği) */
function acme_cek($db, $sql) {
    $stmt = $db->prepare($sql);
    $stmt->execute();
    return $stmt->fetchAll();
}

try {
    $works = [];
    foreach (acme_cek($db, "SELECT baslik, isveren, gorsel, one_cikan FROM isler ORDER BY sira, id") as $r) {
        $works[] = ['t' => $r['baslik'], 'c' => $r['isveren'], 'img' => $r['gorsel'], 'featured' => (bool)$r['one_cikan']];
    }

    $ongoing = [];
    foreach (acme_cek($db, "SELECT baslik, isveren, gorsel FROM devam_isler ORDER BY sira, id") as $r) {
        $ongoing[] = ['t' => $r['baslik'], 'c' => $r['isveren'], 'img' => $r['gorsel']];
    }

    $gallery = [];
    foreach (acme_cek($db, "SELECT gorsel, aciklama FROM galeri ORDER BY sira, id") as $r) {
        $gallery[] = ['img' => $r['gorsel'], 'cap' => $r['aciklama']];
    }

    $refs = [];
    foreach (acme_cek($db, "SELECT ad FROM referanslar ORDER BY sira, id") as $r) {
        $refs[] = $r['ad'];
    }

    /* proje bazlı sahadan kareler — proje ana görseli (proje_anahtar) ile eşlenir */
    $projeGaleri = [];
    try {
        foreach (acme_cek($db, "SELECT proje_anahtar, gorsel, aciklama FROM proje_galeri ORDER BY sira, id") as $r) {
            $anahtar = $r['proje_anahtar'];
            if (!isset($projeGaleri[$anahtar])) $projeGaleri[$anahtar] = [];
            $projeGaleri[$anahtar][] = ['img' => $r['gorsel'], 'cap' => $r['aciklama']];
        }
    } catch (Throwable $e) { /* tablo yoksa boş geçilir */ }

    echo json_encode([
        'ok'          => true,
        'works'       => $works,
        'ongoing'     => $ongoing,
        'gallery'     => $gallery,
        'refs'        => $refs,
        'projeGaleri' => (object)$projeGaleri,
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    error_log('ACME api.php hata: ' . $e->getMessage());
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'sorgu-hatasi'], JSON_UNESCAPED_UNICODE); // detay sızdırılmaz
}
