<?php
/* =====================================================================
   ACME MÜHENDİSLİK — YÖNETİM PANELİ
   Giriş şifresi config.php içindeki ADMIN_SIFRE sabitidir.
   Buradan Yapılan İşler, Devam Eden İşler, Galeri ve Referanslar
   tablolarına kayıt ekleyebilir, düzenleyebilir ve silebilirsiniz.
   Görsel yüklemeleri img/ klasörüne kaydedilir.
   ===================================================================== */
require __DIR__ . '/config.php';
acme_guvenli_oturum();   // SameSite=Strict + HttpOnly + (HTTPS'de) Secure oturum çerezi

/* ek güvenlik başlıkları (çerçeveleme + indeksleme) */
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: same-origin');

$db = acme_db();

/* ---------- yardımcılar ---------- */
function e($s){ return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function git($url){ header("Location: $url"); exit; }
/* proje seçim açılır listesi (proje_anahtar = ana görsel dosya adı) */
function proje_secim($secili, $projeler){
    $out = '<select name="proje_anahtar" required style="min-width:200px;flex:1;padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,.12);background:#14161a;color:#f4f3ef">';
    $out .= '<option value="">— Proje seçin —</option>';
    foreach ($projeler as $anahtar => $baslik) {
        $s = ($anahtar === $secili) ? ' selected' : '';
        $out .= '<option value="' . e($anahtar) . '"' . $s . '>' . e($baslik) . '</option>';
    }
    $out .= '</select>';
    return $out;
}

/* ---------- oturum zaman aşımı (2 saat hareketsizlik) ---------- */
if (isset($_SESSION['g_admin'])) {
    $azami = 2 * 60 * 60;
    if (isset($_SESSION['giris_ts']) && (time() - $_SESSION['giris_ts']) > $azami) {
        $_SESSION = [];
        session_destroy();
        git('admin.php');
    }
    $_SESSION['giris_ts'] = time();   // her istekte yenile
}

/* ---------- çıkış ---------- */
if (isset($_GET['cikis'])) {
    session_destroy();
    git('admin.php');
}

/* ---------- giriş ---------- */
if (!isset($_SESSION['g_admin'])) {
    $hata = '';
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['sifre'])) {
        if (acme_admin_dogrula($_POST['sifre'])) {
            session_regenerate_id(true);
            $_SESSION['g_admin']  = true;
            $_SESSION['csrf']     = bin2hex(random_bytes(24));
            $_SESSION['giris_ts'] = time();
            git('admin.php');
        }
        $hata = 'Şifre hatalı.';
        usleep(400000); // kaba kuvvet yavaşlatma
    }
    ?><!DOCTYPE html>
    <html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Yönetim Girişi — ACME</title><meta name="robots" content="noindex,nofollow">
    <link rel="icon" type="image/png" href="favicon.png">
    <style>
      body{margin:0;min-height:100vh;display:grid;place-items:center;background:#15171c;font-family:system-ui,sans-serif;color:#f4f3ef}
      .kutu{background:#1e222a;border:1px solid rgba(255,255,255,.09);border-radius:14px;padding:38px;width:min(92vw,380px);text-align:center}
      img{height:64px;margin-bottom:18px}
      h1{font-size:1rem;margin:0 0 22px;letter-spacing:.14em;color:#a2a8b3;font-weight:600}
      input{width:100%;box-sizing:border-box;padding:13px;border-radius:8px;border:1px solid rgba(255,255,255,.12);background:#14161a;color:#f4f3ef;font-size:1rem;margin-bottom:14px}
      input:focus{outline:none;border-color:#ffa620}
      button{width:100%;padding:13px;border:none;border-radius:8px;background:linear-gradient(120deg,#ffcf5c,#ffa620,#ff8a00);color:#191408;font-weight:700;font-size:.95rem;cursor:pointer}
      .hata{color:#ff6b6b;font-size:.85rem;margin:0 0 12px}
    </style></head><body>
    <form class="kutu" method="post">
      <img src="img/logo.png" alt="ACME">
      <h1>YÖNETİM PANELİ</h1>
      <?php if($hata) echo '<p class="hata">'.e($hata).'</p>'; ?>
      <input type="password" name="sifre" placeholder="Şifre" autofocus required>
      <button type="submit">Giriş Yap</button>
    </form></body></html><?php
    exit;
}

/* ---------- tablo tanımları ---------- */
$TABLOLAR = [
    'isler' => [
        'ad' => 'Yapılan İşler', 'tablo' => 'isler',
        'alanlar' => ['baslik'=>'Başlık','isveren'=>'İşveren','gorsel'=>'Görsel','one_cikan'=>'Öne Çıkan','sira'=>'Sıra'],
    ],
    'devam' => [
        'ad' => 'Devam Eden İşler', 'tablo' => 'devam_isler',
        'alanlar' => ['baslik'=>'Başlık','isveren'=>'İşveren','gorsel'=>'Görsel','sira'=>'Sıra'],
    ],
    'galeri' => [
        'ad' => 'Sahadan Kareler', 'tablo' => 'galeri',
        'alanlar' => ['aciklama'=>'Açıklama','gorsel'=>'Görsel','sira'=>'Sıra'],
    ],
    'proje_galeri' => [
        'ad' => 'Proje Galerileri', 'tablo' => 'proje_galeri',
        'alanlar' => ['proje_anahtar'=>'Proje','gorsel'=>'Görsel','aciklama'=>'Açıklama','sira'=>'Sıra'],
    ],
    'referans' => [
        'ad' => 'Referanslar', 'tablo' => 'referanslar',
        'alanlar' => ['ad'=>'Ad','sira'=>'Sıra'],
    ],
];
$bolum = isset($_GET['bolum']) && isset($TABLOLAR[$_GET['bolum']]) ? $_GET['bolum'] : 'isler';

/* proje seçimi (Proje Galerileri açılır listesi): isler + devam_isler → [gorsel => baslik] */
$PROJELER = [];
if ($db) {
    try {
        foreach ($db->query("SELECT baslik, gorsel FROM isler ORDER BY sira, id") as $r) {
            if ($r['gorsel'] !== '') $PROJELER[$r['gorsel']] = $r['baslik'];
        }
        foreach ($db->query("SELECT baslik, gorsel FROM devam_isler ORDER BY sira, id") as $r) {
            if ($r['gorsel'] !== '') $PROJELER[$r['gorsel']] = $r['baslik'] . ' (Devam)';
        }
    } catch (Exception $ex) { /* tablolar yoksa boş */ }
}
$T = $TABLOLAR[$bolum];
$mesaj = ''; $hata = '';

/* ---------- görsel yükleme ---------- */
function gorsel_yukle(&$hata){
    if (empty($_FILES['gorsel_dosya']['name'])) return null;
    $f = $_FILES['gorsel_dosya'];
    if ($f['error'] !== UPLOAD_ERR_OK) { $hata = 'Dosya yüklenemedi (hata '.$f['error'].').'; return null; }
    if ($f['size'] > 10*1024*1024)     { $hata = 'Dosya 10 MB sınırını aşıyor.'; return null; }
    $uz = strtolower(pathinfo($f['name'], PATHINFO_EXTENSION));
    if (!in_array($uz, ['jpg','jpeg','png','webp','gif'])) { $hata = 'Sadece jpg, png, webp, gif yüklenebilir.'; return null; }
    // Dosyanın GERÇEKTEN resim olduğunu doğrula (uzantı sahteciliği/polyglot koruması)
    $bilgi = @getimagesize($f['tmp_name']);
    $izinliMime = ['image/jpeg','image/png','image/webp','image/gif'];
    if ($bilgi === false || !in_array($bilgi['mime'] ?? '', $izinliMime, true)) {
        $hata = 'Dosya geçerli bir resim değil.'; return null;
    }
    $tr  = ['ç'=>'c','ğ'=>'g','ı'=>'i','ö'=>'o','ş'=>'s','ü'=>'u','Ç'=>'C','Ğ'=>'G','İ'=>'I','Ö'=>'O','Ş'=>'S','Ü'=>'U',' '=>'-'];
    $ad  = strtr(pathinfo($f['name'], PATHINFO_FILENAME), $tr);
    $ad  = preg_replace('/[^A-Za-z0-9._-]/', '', $ad) ?: 'gorsel';
    $son = $ad . '.' . $uz;
    $dizin = __DIR__ . '/img/';
    if (file_exists($dizin . $son)) $son = $ad . '-' . substr(uniqid(), -5) . '.' . $uz;
    if (!move_uploaded_file($f['tmp_name'], $dizin . $son)) { $hata = 'Dosya img/ klasörüne taşınamadı.'; return null; }
    return $son;
}

/* ---------- işlemler (ekle / güncelle / sil) ---------- */
if ($db && $_SERVER['REQUEST_METHOD'] === 'POST' && isset($_POST['islem'])) {
    if (!hash_equals($_SESSION['csrf'] ?? '', $_POST['csrf'] ?? '')) {
        $hata = 'Oturum doğrulaması başarısız — sayfayı yenileyin.';
    } else {
        $tb = $T['tablo'];
        try {
            if ($_POST['islem'] === 'sil') {
                $db->prepare("DELETE FROM `$tb` WHERE id=?")->execute([(int)$_POST['id']]);
                git("admin.php?bolum=$bolum&ok=sil");
            }
            /* alan verilerini topla */
            $veri = [];
            foreach ($T['alanlar'] as $alan => $_etiket) {
                if ($alan === 'one_cikan')  $veri[$alan] = isset($_POST['one_cikan']) ? 1 : 0;
                elseif ($alan === 'sira')   $veri[$alan] = (int)($_POST['sira'] ?? 0);
                else                        $veri[$alan] = trim((string)($_POST[$alan] ?? ''));
            }
            $yeni = gorsel_yukle($hata);
            if ($hata) throw new Exception($hata);
            if ($yeni !== null && array_key_exists('gorsel', $veri)) $veri['gorsel'] = $yeni;

            if ($_POST['islem'] === 'ekle') {
                $kolonlar = implode(',', array_map(fn($k)=>"`$k`", array_keys($veri)));
                $yertutucu = implode(',', array_fill(0, count($veri), '?'));
                $db->prepare("INSERT INTO `$tb` ($kolonlar) VALUES ($yertutucu)")->execute(array_values($veri));
                git("admin.php?bolum=$bolum&ok=ekle");
            }
            if ($_POST['islem'] === 'guncelle') {
                $set = implode(',', array_map(fn($k)=>"`$k`=?", array_keys($veri)));
                $par = array_values($veri); $par[] = (int)$_POST['id'];
                $db->prepare("UPDATE `$tb` SET $set WHERE id=?")->execute($par);
                git("admin.php?bolum=$bolum&ok=guncelle");
            }
        } catch (Exception $ex) {
            $hata = $hata ?: 'İşlem başarısız: ' . $ex->getMessage();
        }
    }
}
if (isset($_GET['ok'])) $mesaj = ['ekle'=>'Kayıt eklendi.','guncelle'=>'Kayıt güncellendi.','sil'=>'Kayıt silindi.'][$_GET['ok']] ?? '';

/* ---------- kayıtları çek (tablo adı $TABLOLAR whitelist'inden; prepared) ---------- */
$kayitlar = [];
if ($db) {
    try {
        $stmt = $db->prepare("SELECT * FROM `{$T['tablo']}` ORDER BY sira, id");
        $stmt->execute();
        $kayitlar = $stmt->fetchAll();
    }
    catch (Exception $ex) {
        error_log('ACME admin liste hatasi: ' . $ex->getMessage());
        $hata = 'Tablo okunamadı — kurulum.sql dosyasını çalıştırdınız mı?';
    }
}
?><!DOCTYPE html>
<html lang="tr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?=e($T['ad'])?> — ACME Yönetim</title><meta name="robots" content="noindex,nofollow">
<link rel="icon" type="image/png" href="favicon.png">
<style>
  :root{--bg:#15171c;--panel:#1e222a;--line:rgba(255,255,255,.09);--ink:#f4f3ef;--mut:#a2a8b3;--amber:#ffa620}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:system-ui,sans-serif;font-size:14px}
  header{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:14px 3vw;background:#121419;border-bottom:1px solid var(--line);position:sticky;top:0;z-index:10}
  header img{height:38px}
  nav{display:flex;gap:6px;flex-wrap:wrap}
  nav a{padding:9px 16px;border-radius:8px;color:var(--mut);text-decoration:none;font-weight:600}
  nav a.aktif,nav a:hover{background:rgba(255,166,32,.12);color:var(--amber)}
  .cikis{color:#ff8080;text-decoration:none;font-weight:600}
  main{max-width:1200px;margin:0 auto;padding:26px 3vw 60px}
  .uyari{padding:13px 18px;border-radius:10px;margin-bottom:18px;font-weight:600}
  .uyari.iyi{background:rgba(60,200,120,.12);border:1px solid rgba(60,200,120,.4);color:#7ee2a8}
  .uyari.kotu{background:rgba(255,80,80,.1);border:1px solid rgba(255,80,80,.4);color:#ff9090}
  .kart{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:20px;margin-bottom:22px}
  .kart h2{margin:0 0 16px;font-size:1rem;color:var(--amber);letter-spacing:.04em}
  form.satir{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
  input[type=text],input[type=number]{padding:10px 12px;border-radius:8px;border:1px solid var(--line);background:#14161a;color:var(--ink)}
  input[type=text]{flex:1;min-width:160px}
  input[type=number]{width:76px}
  input[type=file]{color:var(--mut);max-width:220px}
  input:focus{outline:none;border-color:var(--amber)}
  label.oc{display:flex;align-items:center;gap:6px;color:var(--mut);white-space:nowrap}
  button{padding:10px 18px;border:none;border-radius:8px;font-weight:700;cursor:pointer}
  .btn-ekle{background:linear-gradient(120deg,#ffcf5c,#ffa620,#ff8a00);color:#191408}
  .btn-guncelle{background:#2c3442;color:#dfe4ec}
  .btn-sil{background:rgba(255,80,80,.14);color:#ff9090}
  .kayit{display:flex;gap:12px;align-items:center;border-top:1px solid var(--line);padding:12px 0;flex-wrap:wrap}
  .kayit form.satir{flex:1;min-width:260px}
  .kayit img{width:70px;height:46px;object-fit:cover;border-radius:6px;flex-shrink:0}
  .kucuk{color:var(--mut);font-size:.78rem;margin-top:6px}
</style></head><body>

<header>
  <img src="img/logo.png" alt="ACME">
  <nav>
    <?php foreach ($TABLOLAR as $anahtar => $tanim): ?>
      <a href="admin.php?bolum=<?=$anahtar?>" class="<?=$anahtar===$bolum?'aktif':''?>"><?=e($tanim['ad'])?></a>
    <?php endforeach; ?>
    <a href="index.html" target="_blank">Siteyi Gör ↗</a>
  </nav>
  <a class="cikis" href="admin.php?cikis=1">Çıkış</a>
</header>

<main>
<?php if ($mesaj): ?><div class="uyari iyi">✅ <?=e($mesaj)?></div><?php endif; ?>
<?php if ($hata):  ?><div class="uyari kotu">⚠️ <?=e($hata)?></div><?php endif; ?>

<?php if (!$db): ?>
  <div class="kart">
    <h2>Veritabanı bağlantısı yok</h2>
    <p>Panelin çalışması için sırasıyla:</p>
    <ol style="line-height:2">
      <li>Plesk &rarr; <b>Veritabanları</b> bölümünden bir MySQL veritabanı ve kullanıcısı oluşturun.</li>
      <li><b>config.php</b> dosyasını açıp <code>$DB_NAME</code>, <code>$DB_USER</code>, <code>$DB_PASS</code> alanlarını doldurun.</li>
      <li>phpMyAdmin'de <b>kurulum.sql</b> dosyasının içeriğini tek seferde çalıştırın (tablolar + mevcut tüm veriler otomatik yüklenir).</li>
    </ol>
    <p class="kucuk">Veritabanı bağlanana kadar site, js/data.js içindeki statik verilerle yayında kalmaya devam eder.</p>
  </div>
<?php else: ?>

  <!-- YENİ KAYIT -->
  <div class="kart">
    <h2>+ Yeni Kayıt — <?=e($T['ad'])?></h2>
    <form class="satir" method="post" enctype="multipart/form-data">
      <input type="hidden" name="csrf" value="<?=e($_SESSION['csrf'])?>">
      <input type="hidden" name="islem" value="ekle">
      <?php foreach ($T['alanlar'] as $alan => $etiket):
        if ($alan === 'one_cikan'): ?>
          <label class="oc"><input type="checkbox" name="one_cikan" value="1"> Öne Çıkan</label>
        <?php elseif ($alan === 'sira'): ?>
          <input type="number" name="sira" value="0" title="Sıra">
        <?php elseif ($alan === 'gorsel'): ?>
          <input type="text" name="gorsel" placeholder="Görsel dosya adı (img/ içinde)">
          <input type="file" name="gorsel_dosya" accept=".jpg,.jpeg,.png,.webp,.gif">
        <?php elseif ($alan === 'proje_anahtar'): ?>
          <?= proje_secim('', $PROJELER) ?>
        <?php else: ?>
          <input type="text" name="<?=$alan?>" placeholder="<?=e($etiket)?>" <?=$alan==='baslik'||$alan==='ad'?'required':''?>>
        <?php endif;
      endforeach; ?>
      <button class="btn-ekle" type="submit">Ekle</button>
    </form>
    <p class="kucuk">Görsel için: dosya seçerseniz img/ klasörüne yüklenir; ya da img/ içindeki mevcut bir dosyanın adını yazabilirsiniz.</p>
  </div>

  <!-- KAYIT LİSTESİ -->
  <div class="kart">
    <h2><?=e($T['ad'])?> (<?=count($kayitlar)?> kayıt)</h2>
    <?php foreach ($kayitlar as $k): ?>
      <div class="kayit">
        <?php if (isset($k['gorsel'])): ?>
          <img src="img/<?=e($k['gorsel'])?>" alt="" loading="lazy" onerror="this.style.opacity=.15">
        <?php endif; ?>
        <form class="satir" method="post" enctype="multipart/form-data">
          <input type="hidden" name="csrf" value="<?=e($_SESSION['csrf'])?>">
          <input type="hidden" name="islem" value="guncelle">
          <input type="hidden" name="id" value="<?=$k['id']?>">
          <?php foreach ($T['alanlar'] as $alan => $etiket):
            if ($alan === 'one_cikan'): ?>
              <label class="oc"><input type="checkbox" name="one_cikan" value="1" <?=$k['one_cikan']?'checked':''?>> Öne Çıkan</label>
            <?php elseif ($alan === 'sira'): ?>
              <input type="number" name="sira" value="<?=(int)$k['sira']?>" title="Sıra">
            <?php elseif ($alan === 'gorsel'): ?>
              <input type="text" name="gorsel" value="<?=e($k['gorsel'])?>" style="max-width:230px">
              <input type="file" name="gorsel_dosya" accept=".jpg,.jpeg,.png,.webp,.gif">
            <?php elseif ($alan === 'proje_anahtar'): ?>
              <?= proje_secim($k['proje_anahtar'] ?? '', $PROJELER) ?>
            <?php else: ?>
              <input type="text" name="<?=$alan?>" value="<?=e($k[$alan])?>">
            <?php endif;
          endforeach; ?>
          <button class="btn-guncelle" type="submit">Güncelle</button>
        </form>
        <form method="post" onsubmit="return confirm('Bu kaydı silmek istediğinize emin misiniz?')">
          <input type="hidden" name="csrf" value="<?=e($_SESSION['csrf'])?>">
          <input type="hidden" name="islem" value="sil">
          <input type="hidden" name="id" value="<?=$k['id']?>">
          <button class="btn-sil" type="submit">Sil</button>
        </form>
      </div>
    <?php endforeach; ?>
  </div>

<?php endif; ?>
</main>
</body></html>
