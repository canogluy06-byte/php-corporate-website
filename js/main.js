/* =====================================================================
   ACME MÜHENDİSLİK — ARAYÜZ MANTIĞI
   Veri kaynağı: önce api.php (veritabanı) denenir; ulaşılamazsa
   js/data.js içindeki statik veri kullanılır. Yani veritabanı
   bağlandığı an site otomatik olarak VT'den beslenmeye başlar.
   ===================================================================== */
const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];

/* F5 / yeniden yükleme HER ZAMAN en baştan başlasın (kaldığı yerden değil) */
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.scrollTo(0, 0);

/* =========================================================
   DİL DEĞİŞTİRİCİ (TR / EN) — sayfayı anında çevirir
   TR metinleri DOM'da; yalnızca EN sözlüğü tutulur. Seçim
   localStorage'da saklanır. data-i18n=metin, data-i18n-html=içerik.
========================================================= */
const I18N_EN = {
  // nav
  'nav.home':'Home',
  'nav.about':'About Us','nav.services':'Services','nav.fields':'Fields of Activity',
  'nav.refs':'References','nav.works':'Completed Works','nav.field':'Field Shots',
  'nav.contact':'Contact','nav.cta':'Get a Quote',
  // hero
  'hero.over':'Acme Engineering',
  'hero.l1':'The Name of Trust and Quality',
  'hero.l2':'in Electrical Contracting',
  'hero.sub':'From homes to hospitals, from military facilities to industrial plants — we build high-standard electrical infrastructure across Türkiye.',
  'hero.btn1':'Our Projects ↗','hero.btn2':'Get a Quote',
  // about
  'about.tag':'About Us','about.title':'Who <span class="gd">We Are</span>',
  'about.note1':'From low-current to high-current systems, from reactive power compensation to high-voltage transformer operation, we serve across a wide range. In every project we don’t just meet the technical requirements; we make it our principle to build long-lasting, safe and energy-efficient systems.',
  'about.note2':'With our experienced engineering and technical staff, we manage the entire process single-handedly and with engineering discipline — from design to implementation, from commissioning to periodic maintenance — producing efficient, safe and sustainable solutions with modern technology.',
  // stats
  'stat.exp':'Years of Experience','stat.proj':'Completed Projects','stat.partner':'Corporate Partners','stat.support':'Technical Support',
  // fields
  'fields.tag':'Fields of Activity','fields.title':'From High Voltage to <span class="gd">Low Current</span>',
  'fields.lead':'We provide end-to-end solutions across all electrical systems, from high voltage to low current.',
  'fields.weak':'Low-Current Systems','fields.strong':'High-Current Systems','fields.maint':'Operation & Maintenance',
  // refs
  'refs.tag':'References','refs.title':'Those Who <span class="gd">Trust Us</span>',
  'refs.lead':'From public institutions to the private sector, over 30 organizations and companies have chosen Acme Engineering.',
  // works
  'works.tag':'Completed Works','works.title':'Featured <span class="gd">Projects</span>',
  'works.lead':'From stadiums to hospitals, from transformer centers to mass housing — swipe to explore →',
  'works.all':'View All Projects (34 Projects) ↗',
  // ongoing
  'ongoing.tag':'Ongoing Works','ongoing.title':'Currently <span class="gd">On Site</span>',
  'ongoing.lead':'Projects we run simultaneously across Türkiye.',
  // field shots
  'field.tag':'Field Shots','field.title':'Field <span class="gd">Shots</span>',
  'field.lead':'Real photographs taken on site by our engineers; commissioned panels, cable runs and completed facilities.',
  'field.btn':'Open Gallery ⤢','field.modalTitle':'Field Shots',
  'field.empty':'No shots added yet. You can add photos from the admin panel (admin.php → Field Shots).',
  // contact
  'contact.tag':'Contact','contact.t1':'Let’s Discuss','contact.t2':'Your Project',
  'contact.phone':'Phone','contact.email':'E-mail','contact.addr':'Address','contact.hours':'Working Hours','contact.days':'Monday – Saturday',
  // form
  'form.name':'Full Name','form.phone':'Phone','form.email':'E-mail','form.msg':'Briefly about your project...',
  'form.send':'Send Message ⚡','form.call':'Call Us 📞',
  // footer
  'foot.slogan':'"The name of trust and quality in electrical contracting"',
  'foot.pages':'Pages','foot.contact':'Contact Info',
  // modal
  'modal.gallery':'Field Shots','modal.quote':'Get a Quote for a Similar Project','modal.all':'All Projects ↗'
};
function uygulaDil(lang){
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el=>{
    if (el.dataset.i18nOrig === undefined) el.dataset.i18nOrig = el.textContent;
    const k = el.dataset.i18n;
    el.textContent = (lang === 'en' && I18N_EN[k]) ? I18N_EN[k] : el.dataset.i18nOrig;
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el=>{
    if (el.dataset.i18nOrigh === undefined) el.dataset.i18nOrigh = el.innerHTML;
    const k = el.dataset.i18nHtml;
    el.innerHTML = (lang === 'en' && I18N_EN[k]) ? I18N_EN[k] : el.dataset.i18nOrigh;
  });
  document.querySelectorAll('.lang-btn').forEach(b=>{
    const on = b.dataset.lang === lang;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  try { localStorage.setItem('acme_lang', lang); } catch(e){}
}
document.addEventListener('click', e=>{
  const btn = e.target.closest('.lang-btn');
  if (btn) uygulaDil(btn.dataset.lang);
});
(function(){
  let saved = 'tr';
  try { saved = localStorage.getItem('acme_lang') || 'tr'; } catch(e){}
  if (saved === 'en') uygulaDil('en');
  else document.querySelectorAll('.lang-btn').forEach(b=>{
    const on = b.dataset.lang === 'tr'; b.classList.toggle('is-on', on);
  });
})();

const hasGSAP  = typeof gsap !== 'undefined';
const hasST    = typeof ScrollTrigger !== 'undefined';
if (hasGSAP && hasST) gsap.registerPlugin(ScrollTrigger);

/* =========================================================
   0) VERİ KAYNAĞI: api.php (VT) → yoksa js/data.js
========================================================= */
async function getData(){
  try {
    const r = await fetch('api.php', { cache:'no-store' });
    const j = await r.json();
    if (j && j.ok && Array.isArray(j.works) && j.works.length) return j;
  } catch (e) { /* PHP/VT yok: statik veriye düş */ }
  return window.ACME;
}

/* =========================================================
   1) İÇERİK RENDER
========================================================= */
function renderContent(D){
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  /* öne çıkan işler — yatay vitrin (ilk 6) */
  const track = $('#hTrack');
  if (track){
    track.innerHTML = '';
    D.works.filter(w=>w.featured).slice(0,6).forEach((w,i)=>{
      track.insertAdjacentHTML('beforeend', `
        <button class="pcard" type="button" data-proj data-t="${esc(w.t)}" data-c="${esc(w.c)}" data-img="${esc(w.img)}" aria-label="${esc(w.t)} — detay">
          <img src="img/${esc(w.img)}" alt="${esc(w.t)}" loading="lazy" decoding="async">
          <span class="pcard-num">${String(i+1).padStart(2,'0')}</span>
          <div class="pcard-info"><small>${esc(w.c)}</small><h3>${esc(w.t)}</h3><span class="pcard-more">Detayları Gör →</span></div>
        </button>`);
    });
  }

  /* devam eden işler */
  const dg = $('#devamGrid');
  if (dg){
    dg.innerHTML = '';
    D.ongoing.forEach(o=>{
      dg.insertAdjacentHTML('beforeend', `
        <button class="dcard" type="button" data-reveal data-proj data-ongoing data-t="${esc(o.t)}" data-c="${esc(o.c)}" data-img="${esc(o.img)}" aria-label="${esc(o.t)} — detay">
          <img src="img/${esc(o.img)}" alt="${esc(o.t)}" loading="lazy" decoding="async">
          <span class="live"><i></i> Devam Ediyor</span>
          <div class="dcard-info"><small>${esc(o.c)}</small><h3>${esc(o.t)}</h3><span class="pcard-more">Detayları Gör →</span></div>
        </button>`);
    });
  }

  /* referans duvarı — logo (varsa) + monogram fallback + ad */
  const rw = $('#refsWall');
  if (rw){
    const monogram = ad => {
      const kel = String(ad).replace(/[^\p{L}\p{N}\s]/gu,' ').split(/\s+/).filter(Boolean);
      const bas = kel.filter(k => k.length > 1 || /\d/.test(k));
      const kaynak = bas.length ? bas : kel;
      return kaynak.slice(0,2).map(k => k[0].toLocaleUpperCase('tr')).join('') || '★';
    };
    const slug = ad => String(ad).toLocaleLowerCase('tr')
      .replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i')
      .replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u')
      .replace(/î/g,'i').replace(/â/g,'a').replace(/û/g,'u')
      .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
    rw.innerHTML = '';
    D.refs.forEach(r=>{
      rw.insertAdjacentHTML('beforeend',
        `<div class="ref-cell" data-reveal><span class="ref-mono" aria-hidden="true">${esc(monogram(r))}</span><span class="ref-name">${esc(r)}</span></div>`);
    });
    /* logo dosyası img/ref/<slug>.png varsa monogramı otomatik değiştirir
       (yoksa monogram kalır). Inline handler yok → CSP güvenli. */
    [...rw.querySelectorAll('.ref-cell')].forEach((cell, idx)=>{
      const ad = D.refs[idx];
      const probe = new Image();
      probe.onload = ()=>{
        const mono = cell.querySelector('.ref-mono');
        const img = document.createElement('img');
        img.className = 'ref-logo'; img.src = probe.src; img.alt = ad; img.loading = 'lazy';
        if (mono) mono.replaceWith(img); else cell.prepend(img);
        cell.classList.add('has-logo');
      };
      probe.src = 'img/ref/' + slug(ad) + '.png';
    });
  }

  /* galeri */
  const gg = $('#galGrid');
  if (gg){
    gg.innerHTML = '';
    D.gallery.forEach((g,i)=>{
      gg.insertAdjacentHTML('beforeend', `
        <div class="gal" data-reveal data-lb="${i}">
          <img src="img/${esc(g.img)}" alt="${esc(g.cap)}" loading="lazy" decoding="async">
          <span>${esc(g.cap)}</span>
        </div>`);
    });
  }
}

/* =========================================================
   2) METİN BÖLME (başlık harf animasyonları)
========================================================= */
function splitChars(el){
  const text = el.textContent.trim();
  el.textContent = '';
  const frag = document.createDocumentFragment();
  text.split(/(\s+)/).forEach(part=>{
    if (!part) return;
    if (/^\s+$/.test(part)){ frag.appendChild(document.createTextNode(' ')); return; }
    const word = document.createElement('span'); word.className = 'word';
    [...part].forEach(ch=>{
      const w = document.createElement('span'); w.className = 'ch-wrap';
      const s = document.createElement('span'); s.className = 'ch';
      s.textContent = ch;
      w.appendChild(s); word.appendChild(w);
    });
    frag.appendChild(word);
  });
  el.appendChild(frag);
}
$$('.split-chars').forEach(splitChars);

(function(){
  const p = $('#stmtTxt');
  if (!p) return;
  [...p.childNodes].forEach(n=>{
    if (n.nodeType === 3){
      const frag = document.createDocumentFragment();
      n.textContent.split(/\s+/).filter(Boolean).forEach(word=>{
        const s = document.createElement('span');
        s.className = 'w'; s.textContent = word;
        frag.appendChild(s);
      });
      n.replaceWith(frag);
    } else if (n.nodeType === 1){
      n.classList.add('w');
    }
  });
})();

/* =========================================================
   3) LENIS SMOOTH SCROLL
========================================================= */
let lenis = null;
if (typeof Lenis !== 'undefined'){
  lenis = new Lenis({ duration: 1.05, smoothWheel: true, wheelMultiplier: 1.25 });
  window.lenis = lenis;
  if (hasGSAP && hasST){
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    const raf = t => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  lenis.stop();
}
$$('a[href^="#"]').forEach(a=>{
  a.addEventListener('click', e=>{
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    $('#mMenu').classList.remove('open');
    $('#burger').classList.remove('x');
    $('#burger').setAttribute('aria-expanded', 'false');
    if (lenis) lenis.scrollTo(target, { offset: -76, duration: 1.5 });
    else target.scrollIntoView({ behavior:'smooth' });
  });
});

/* =========================================================
   4) 3D SAHNE SCROLL BAĞLANTISI
========================================================= */
function updateFlowTarget(){
  if (!window.ACME_FLOW) return;
  const h = document.documentElement.scrollHeight - innerHeight;
  window.ACME_FLOW.pt = h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0;
}
addEventListener('scroll', updateFlowTarget, { passive:true });
addEventListener('resize', updateFlowTarget);
if (lenis) lenis.on('scroll', updateFlowTarget);
updateFlowTarget();

/* =========================================================
   5) INTRO — logoya yıldırım çarpması
========================================================= */
(function(){
  const loader = $('#loader');
  if (!loader) return;
  if (hasGSAP){
    gsap.set('.hero-title .ch', { yPercent:115 });
    gsap.set('[data-hero-fade]', { opacity:0, y:40 });
  }
  setTimeout(()=>loader.classList.add('s1'), 250);
  setTimeout(()=>{ loader.classList.add('s2'); burstSparks(); }, 1050);
  setTimeout(()=>loader.classList.add('s3'), 1750);
  setTimeout(finish, 3200);

  function burstSparks(){
    const box = $('#ldSparks');
    if (!box) return;
    setTimeout(()=>{
      for (let i=0; i<26; i++){
        const s = document.createElement('i');
        const sz = 2 + Math.random()*4;
        s.style.width = s.style.height = sz + 'px';
        if (Math.random() < .4) s.style.background = '#ff8a00';
        box.appendChild(s);
        const ang  = Math.random()*Math.PI*2;
        const dist = 55 + Math.random()*130;
        const dx = Math.cos(ang)*dist, dy = Math.sin(ang)*dist - 20;
        s.style.transition = `transform ${.55+Math.random()*.5}s cubic-bezier(.1,.6,.3,1), opacity .8s ease .1s`;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          s.style.transform = `translate(${dx}px,${dy}px)`;
          s.style.opacity = '0';
        }));
      }
      setTimeout(()=>{ box.innerHTML=''; }, 1400);
    }, 240);
  }

  function finish(){
    loader.classList.add('hide');
    document.body.classList.remove('lock');
    window.scrollTo(0, 0);
    if (lenis){ lenis.start(); lenis.scrollTo(0, { immediate:true }); lenis.resize(); }
    if (hasST) ScrollTrigger.refresh();
    updateFlowTarget();
    if (hasGSAP){
      gsap.timeline({ delay:.3 })
        .to('.hero-title .ch', {
          yPercent:0, duration:1.1, ease:'power4.out',
          stagger:{ each:.022, from:'start' }
        })
        .to('[data-hero-fade]', {
          opacity:1, y:0, duration:.9, ease:'power3.out', stagger:.12
        }, '-=.65');
    }
    setTimeout(()=>loader.remove(), 1700);
  }
})();

/* =========================================================
   6) SCROLL ANİMASYONLARI (içerik render edildikten sonra)
========================================================= */
function initScrollAnims(){
  if (!(hasGSAP && hasST)) return;

  /* erişilebilirlik: hareket azaltma tercihinde animasyonlar atlanır */
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =====================================================
     GRUP ELEMANLARI — sıralı (staggered) giriş
     Aynı anda ekrana giren kutular ScrollTrigger.batch ile
     toplanır ve birbiri ardına, hafif gecikmeyle belirir.
     clearProps: animasyon bitince satır içi transform silinir,
     böylece kartların CSS hover efektleri bozulmaz.
  ===================================================== */
  const GRUPLAR = [
    { sel:'.rows .rowitem',      y:48, each:.12 },             // hizmet satırları
    { sel:'#devamGrid .dcard',   y:44, each:.10, scale:.97 },  // devam eden işler
    { sel:'#refsWall .ref-cell', y:30, each:.06 },             // referans duvarı
    { sel:'#galGrid .gal',       y:40, each:.08, scale:.97 },  // galeri
    { sel:'.stats .stat',        y:36, each:.12 },             // istatistikler
    { sel:'.c-grid .c-cell',     y:36, each:.12 },             // iletişim kutuları
    { sel:'.values .chip',       y:18, each:.05 }              // değer rozetleri
  ];
  const gruplu = new Set();

  GRUPLAR.forEach(g=>{
    const items = gsap.utils.toArray(g.sel);
    if (!items.length) return;
    items.forEach(el=>gruplu.add(el));
    if (azHareket) return;

    gsap.set(items, { y:g.y, opacity:0, scale:g.scale || 1 });

    const gir = (batch, aralik) => gsap.to(batch, {
      y:0, opacity:1, scale:1,
      duration:.85, ease:'power3.out',
      stagger:{ each:aralik, from:'start' },
      overwrite:true,
      clearProps:'transform'
    });

    ScrollTrigger.batch(items, {
      start:'top 92%',
      once:true,
      onEnter:     b => gir(b, g.each),
      onEnterBack: b => gir(b, Math.max(.05, g.each*.6))
    });
  });

  /* ---- tekil elemanlar (başlıklar, form, harita vb.) ---- */
  gsap.utils.toArray('[data-reveal]').forEach(el=>{
    if (gruplu.has(el) || azHareket) return;
    gsap.from(el, {
      y:44, opacity:0, duration:.95, ease:'power3.out',
      clearProps:'transform',
      scrollTrigger:{ trigger:el, start:'top 90%', once:true }
    });
  });

  if ($('#stmtTxt')){
    gsap.fromTo('#stmtTxt .w',
      { opacity:.1 },
      { opacity:1, stagger:.04, ease:'none',
        scrollTrigger:{ trigger:'#stmtTxt', start:'top 80%', end:'top 30%', scrub:1 } }
    );
  }

  if ($('.c-big')){
    gsap.from('.c-big .ch', {
      yPercent:115, duration:1, ease:'power4.out', stagger:.02,
      scrollTrigger:{ trigger:'.c-big', start:'top 82%' }
    });
  }

  /* yatay "öne çıkan işler" vitrini */
  const track = $('#hTrack'), hview = $('#hView');
  if (track && hview){
    hview.style.overflow = 'hidden';
    const dist = () => track.scrollWidth - innerWidth;
    gsap.to(track, {
      x: () => -dist(), ease:'none',
      scrollTrigger:{
        trigger:'#isler', start:'top top',
        end: () => '+=' + dist(),
        scrub:1, pin:true, anticipatePin:1, invalidateOnRefresh:true
      }
    });
  }

  /* pin, sayfa yüksekliğini değiştirir: Lenis limitini taze tut */
  if (lenis){
    ScrollTrigger.addEventListener('refresh', ()=>lenis.resize());
  }
  ScrollTrigger.refresh();
  if (lenis) lenis.resize();
  updateFlowTarget();
}
addEventListener('load', ()=>{
  if (hasST) ScrollTrigger.refresh();
  if (lenis) lenis.resize();
  updateFlowTarget();
});

/* =========================================================
   7) SAYAÇLAR
========================================================= */
const cio = new IntersectionObserver(es=>{
  es.forEach(e=>{
    if (!e.isIntersecting) return;
    cio.unobserve(e.target);
    const target = +e.target.dataset.count, t0 = performance.now(), DUR = 1700;
    (function step(now){
      const k = Math.min(1, (now-t0)/DUR);
      e.target.textContent = Math.round(target*(1-Math.pow(1-k,3))) + (k===1?'+':'');
      if (k<1) requestAnimationFrame(step);
    })(t0);
  });
},{ threshold:.6 });
$$('[data-count]').forEach(el=>cio.observe(el));

/* =========================================================
   8) NAV + PROGRESS + MENÜ + MARQUEE
========================================================= */
let lastY = 0;
addEventListener('scroll', ()=>{
  const yv = scrollY;
  $('#header').classList.toggle('hidden', yv > 550 && yv > lastY);
  $('#header').classList.toggle('solid', yv > 60);
  lastY = yv;
  const h = document.documentElement.scrollHeight - innerHeight;
  $('#progress').style.width = (yv/h*100) + '%';
},{ passive:true });

$('#burger').addEventListener('click', function(){
  const acik = this.classList.toggle('x');
  $('#mMenu').classList.toggle('open', acik);
  this.setAttribute('aria-expanded', acik ? 'true' : 'false');
});

/* =========================================================
   8a) KAYAN ŞERİT — kesintisiz döngü (boşluk hatası düzeltildi)
   Sorun: tek içerik seti ekrandan darsa -%50 döngüsünün sonunda
   boş bir bölge görünüyordu. Çözüm: set, ekranı dolduracak kadar
   çoğaltılır; -%50 için eşit iki yarı garanti edilir; hız piksel/sn
   olarak sabitlenir; font yüklenince ve pencere değişince yeniden kurulur.
========================================================= */
function marqueeKur(){
  const track = $('#mqTrack');
  if (!track) return;
  if (!track.dataset.base) track.dataset.base = track.innerHTML;  // orijinal tek set
  track.innerHTML = track.dataset.base;
  let emniyet = 0;
  while (track.scrollWidth < innerWidth && emniyet++ < 8){
    track.innerHTML += track.dataset.base;      // yarı, ekranı dolduracak kadar büyüsün
  }
  track.innerHTML += track.innerHTML;           // eşit iki yarı → dikişsiz -%50 döngüsü
  const yarim = track.scrollWidth / 2;
  track.style.animationDuration = Math.max(20, Math.round(yarim / 55)) + 's'; // ~55 px/sn
}
marqueeKur();
let mqZamanlayici;
function mqYenidenKur(){
  clearTimeout(mqZamanlayici);
  mqZamanlayici = setTimeout(marqueeKur, 200);
}
addEventListener('resize', mqYenidenKur);
if (typeof ResizeObserver !== 'undefined'){
  new ResizeObserver(mqYenidenKur).observe(document.documentElement);
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(marqueeKur);

/* =========================================================
   8b) HİZMET AKORDEONU — satıra tıklayınca detay açılır
========================================================= */
(function(){
  const rows = $$('.rowitem');
  if (!rows.length) return;
  function kapat(r){ r.classList.remove('open'); r.setAttribute('aria-expanded','false'); }
  function ac(r){ r.classList.add('open'); r.setAttribute('aria-expanded','true'); }
  function boyutTazele(){
    /* panel yüksekliği sayfayı değiştirdi: pin ve limitleri güncelle */
    setTimeout(()=>{
      if (hasST) ScrollTrigger.refresh();
      if (lenis) lenis.resize();
      updateFlowTarget();
    }, 650);
  }
  rows.forEach(row=>{
    row.addEventListener('click', e=>{
      if (e.target.closest('a')) return;        // panel içi linkler serbest
      const acikti = row.classList.contains('open');
      rows.forEach(kapat);
      if (!acikti) ac(row);
      boyutTazele();
    });
    row.addEventListener('keydown', e=>{
      if (e.key === 'Enter' || e.key === ' '){
        e.preventDefault();
        row.click();
      }
    });
  });
})();

/* =========================================================
   9) GENEL LIGHTBOX — herhangi bir görsel listesini gösterir
   window.acLightbox(list, index) ile açılır. list: [{img,cap}]
========================================================= */
(function(){
  const lb = $('#lightbox');
  if (!lb) return;
  const img = lb.querySelector('img'), cap = lb.querySelector('.lb-cap');
  let cur = 0, L = [];
  function show(i){
    if (!L.length) return;
    cur = (i + L.length) % L.length;
    img.src = 'img/' + L[cur].img;
    cap.textContent = L[cur].cap || '';
  }
  window.acLightbox = (list, index)=>{
    L = Array.isArray(list) ? list : [];
    show(index || 0);
    lb.classList.add('open');
  };
  /* eski data-lb desteği (ayrı galeri sayfaları için aktif veriden okur) */
  document.addEventListener('click', e=>{
    const g = e.target.closest('#galGrid [data-lb]');
    if (g){ window.acLightbox((window.ACME_ACTIVE||window.ACME||{gallery:[]}).gallery, +g.dataset.lb); }
  });
  lb.querySelector('.lb-x').addEventListener('click', ()=>lb.classList.remove('open'));
  lb.querySelector('.lb-prev').addEventListener('click', ()=>show(cur-1));
  lb.querySelector('.lb-next').addEventListener('click', ()=>show(cur+1));
  lb.addEventListener('click', e=>{ if (e.target === lb) lb.classList.remove('open'); });
  addEventListener('keydown', e=>{
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') lb.classList.remove('open');
    if (e.key === 'ArrowLeft') show(cur-1);
    if (e.key === 'ArrowRight') show(cur+1);
  });
})();

/* =========================================================
   9a) SAHADAN KARELER GALERİ POPUP'I (kaydırılabilir)
   Butona/nav linkine tıklayınca açılır; kareler admin.php'den yönetilir.
========================================================= */
(function(){
  const modal = $('#galModal');
  if (!modal) return;
  const grid = $('#galModalGrid'), bos = $('#galModalBos');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function doldur(){
    const G = (window.ACME_ACTIVE || window.ACME || { gallery:[] }).gallery || [];
    if (!G.length){ grid.innerHTML=''; bos.hidden=false; return; }
    bos.hidden = true;
    grid.innerHTML = G.map((g,i)=>`
      <div class="gal" data-galidx="${i}">
        <img src="img/${esc(g.img)}" alt="${esc(g.cap)}" loading="lazy" decoding="async">
        <span>${esc(g.cap)}</span>
      </div>`).join('');
  }
  function ac(){ doldur(); modal.classList.add('open'); modal.setAttribute('aria-hidden','false'); if(lenis) lenis.stop(); }
  function kapat(){ modal.classList.remove('open'); modal.setAttribute('aria-hidden','true'); if(lenis) lenis.start(); }
  document.addEventListener('click', e=>{
    if (e.target.closest('[data-galeri]')){
      e.preventDefault();
      $('#mMenu') && $('#mMenu').classList.remove('open');
      $('#burger') && ($('#burger').classList.remove('x'), $('#burger').setAttribute('aria-expanded','false'));
      ac(); return;
    }
    const cell = e.target.closest('#galModalGrid [data-galidx]');
    if (cell){ const G=(window.ACME_ACTIVE||window.ACME||{gallery:[]}).gallery; window.acLightbox(G, +cell.dataset.galidx); }
  });
  modal.querySelector('.pm-x').addEventListener('click', kapat);
  modal.addEventListener('click', e=>{ if (e.target === modal) kapat(); });
  addEventListener('keydown', e=>{ if (e.key==='Escape' && modal.classList.contains('open')) kapat(); });
})();

/* =========================================================
   9b) PROJE DETAY PENCERESİ — kartlara tıklayınca temel bilgi
   Açıklama, proje adı + işveren + türü + konumundan üretilir
   (2-3 cümle). Yıl verisi elde olmadığından uydurulmaz.
========================================================= */
(function(){
  const modal = $('#projModal');
  if (!modal) return;
  const imgEl   = $('#pmImg');
  const clientEl= $('#pmClient');
  const titleEl = $('#pmTitle');
  const descEl  = $('#pmDesc');
  const metaEl  = $('#pmMeta');
  let sonOdak = null;

  /* Türkiye illeri — başlıktan konum çıkarımı için */
  const ILLER = ['Adana','Adıyaman','Afyon','Afyonkarahisar','Ağrı','Aksaray','Amasya','Ankara','Antalya','Ardahan','Artvin','Aydın','Balıkesir','Bartın','Batman','Bayburt','Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli','Diyarbakır','Düzce','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkari','Hatay','Iğdır','Isparta','İstanbul','İzmir','Kahramanmaraş','Karabük','Karaman','Kars','Kastamonu','Kayseri','Kırıkkale','Kırklareli','Kırşehir','Kilis','Kocaeli','Konya','Kütahya','Malatya','Manisa','Mardin','Mersin','Muğla','Muş','Nevşehir','Niğde','Ordu','Osmaniye','Rize','Sakarya','Samsun','Siirt','Sinop','Sivas','Şanlıurfa','Şırnak','Tekirdağ','Tokat','Trabzon','Tunceli','Uşak','Van','Yalova','Yozgat','Zonguldak','Elmadağ','Eryaman','Etlik','Şereflikoçhisar','Yenimahalle','Türkoğlu','Elbistan','Nazilli','Seferihisar','Kemer','Manavgat','Ceyhan','Taşkent','Bağcılar','Edincik'];

  function konumBul(t){
    for (const il of ILLER){ if (t.includes(il)) return il; }
    return '';
  }
  /* Türkçe bulunma hâli eki (-da/-de/-ta/-te) ünlü+ünsüz uyumuyla */
  function ekLoc(kelime){
    const harfler = kelime.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü]/g,'');
    const artUnlu = 'aıouâ';
    let sonUnlu = '';
    for (let i = harfler.length - 1; i >= 0; i--){
      if ('aeıioöuüâ'.includes(harfler[i])){ sonUnlu = harfler[i]; break; }
    }
    const kalin = artUnlu.includes(sonUnlu);
    const sonHarf = harfler[harfler.length - 1] || '';
    const sert = 'pçtksşhf'.includes(sonHarf);
    const ek = (sert ? 't' : 'd') + (kalin ? 'a' : 'e');
    return kelime + "'" + ek;
  }
  /* proje türünü anahtar kelimeden sapta */
  function turBul(t){
    const s = t.toLocaleLowerCase('tr');
    const k = [
      [/hastane|sağlık|yatakl/,   'sağlık yapısı',             'yüksek güvenlikli elektrik altyapısı, jeneratör ve kesintisiz güç sistemleri'],
      [/stadyum|spor|havuz/,      'spor tesisi',               'saha aydınlatması ve kuvvetli-zayıf akım tesisatı'],
      [/trafo|jeneratör|ag-og|og/,'enerji altyapısı',          'trafo, orta-alçak gerilim dağıtımı ve devreye alma'],
      [/roketsan|kışla|askeri|savunma|karargâh|karargah/, 'savunma / askeri tesis', 'yüksek standartlı elektrik taahhüt ve altyapı'],
      [/villa/,                   'villa projesi',             'konut elektrik tesisatı ve akıllı ev altyapısı'],
      [/konut|daire|etap|kentsel|blok/, 'toplu konut projesi', 'bina içi elektrik tesisatı, pano ve ortak alan altyapısı'],
      [/okul|derslik|eğitim|bilgehane|kamp/, 'eğitim yapısı',  'aydınlatma, pano ve zayıf akım sistemleri'],
      [/ticaret|dükkan|market|mağaza|plaza|iş merkezi/, 'ticari yapı', 'kuvvetli-zayıf akım tesisatı ve kompanzasyon'],
      [/cami/,                    'ibadet yapısı',             'aydınlatma ve elektrik tesisatı'],
      [/park|bahçe|lokal|tesis/,  'kamusal tesis',             'aydınlatma ve elektrik altyapısı'],
    ];
    for (const [re, tur, kapsam] of k){ if (re.test(s)) return { tur, kapsam }; }
    return { tur:'mühendislik projesi', kapsam:'elektrik taahhüt ve altyapı işleri' };
  }

  function aciklamaUret(t, c, ongoing){
    const konum = konumBul(t);
    const { tur, kapsam } = turBul(t);
    const durum = ongoing ? 'hâlen sahada sürdürdüğümüz' : 'başarıyla tamamladığımız';
    const yer = konum ? `${ekLoc(konum)} ` : '';
    const isv = c ? `<strong>${c}</strong> için ` : '';
    return `<b>${t}</b>, ${isv}${yer}${durum} bir ${tur}dır. ` +
           `ACME Mühendislik bu projede ${kapsam} işlerini üstlenmiştir. ` +
           `Tasarımdan devreye almaya kadar tüm süreç, mühendislik disipliniyle tek elden yürütülmüştür.`;
  }

  function metaKur(t, c, ongoing){
    const konum = konumBul(t);
    const { tur } = turBul(t);
    const satir = (etiket, deger) => deger
      ? `<div class="pm-row"><dt>${etiket}</dt><dd>${deger}</dd></div>` : '';
    metaEl.innerHTML =
      satir('Proje', t) +
      satir('İşveren', c) +
      satir('Konum', konum ? konum + ' / Türkiye' : 'Türkiye') +
      satir('Kapsam', tur.charAt(0).toLocaleUpperCase('tr') + tur.slice(1)) +
      satir('Durum', ongoing ? 'Devam ediyor' : 'Tamamlandı');
  }

  const galWrap = $('#pmGallery'), gStrip = $('#pmGstrip');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

  /* projeye ait sahadan kareler (admin.php'den, ana görsel anahtarıyla) */
  function projeKareleri(imgKey){
    const map = (window.ACME_ACTIVE || {}).projeGaleri || {};
    const arr = map[imgKey];
    return Array.isArray(arr) ? arr : [];
  }
  function galeriKur(imgKey){
    if (!galWrap) return;
    const kareler = projeKareleri(imgKey);
    if (!kareler.length){ galWrap.hidden = true; gStrip.innerHTML=''; return; }
    galWrap.hidden = false;
    gStrip.innerHTML = kareler.map((k,i)=>
      `<img src="img/${esc(k.img)}" alt="${esc(k.cap||'')}" loading="lazy" data-pgidx="${i}">`).join('');
    gStrip.onclick = e=>{ const im=e.target.closest('[data-pgidx]'); if(im) window.acLightbox(kareler, +im.dataset.pgidx); };
  }

  function ac(kart){
    const t = kart.dataset.t || '', c = kart.dataset.c || '';
    const img = kart.dataset.img || '', ongoing = kart.hasAttribute('data-ongoing');
    titleEl.textContent = t;
    clientEl.textContent = c;
    imgEl.src = 'img/' + img; imgEl.alt = t;
    descEl.innerHTML = aciklamaUret(t, c, ongoing);
    metaKur(t, c, ongoing);
    galeriKur(img);
    sonOdak = kart;
    modal.classList.add('open');
    modal.setAttribute('aria-hidden','false');
    if (lenis) lenis.stop();
    modal.querySelector('.pm-x').focus();
  }
  function kapat(){
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden','true');
    if (lenis) lenis.start();
    if (sonOdak) sonOdak.focus();
  }

  document.addEventListener('click', e=>{
    const kart = e.target.closest('[data-proj]');
    if (kart){ e.preventDefault(); ac(kart); return; }
    const closer = e.target.closest('[data-pm-close]');
    if (closer){
      e.preventDefault();
      const gotoId = closer.dataset.goto;
      kapat();                                   // önce kapat (lenis.start burada)
      if (gotoId){                               // sonra ilgili bölüme kaydır
        const hedef = document.getElementById(gotoId);
        if (hedef){
          if (lenis) setTimeout(()=>lenis.scrollTo(hedef, { offset:-76, duration:1.2 }), 60);
          else hedef.scrollIntoView({ behavior:'smooth' });
        }
      }
    }
  });
  modal.querySelector('.pm-x').addEventListener('click', kapat);
  modal.addEventListener('click', e=>{ if (e.target === modal) kapat(); });
  addEventListener('keydown', e=>{
    if (e.key === 'Escape' && modal.classList.contains('open')) kapat();
  });
})();

/* =========================================================
   10) İLETİŞİM FORMU — contact.php'ye gönderir
========================================================= */
$('#contactForm').addEventListener('submit', async function(e){
  e.preventDefault();
  const f = this;
  const data = new FormData(f);
  const toast = $('#toast');
  const say = msg => {
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(()=>toast.classList.remove('show'), 5000);
  };
  try {
    const res = await fetch('contact.php', { method:'POST', body:data });
    const j = await res.json();
    if (j.ok){
      say('✅ Mesajınız iletildi! En kısa sürede dönüş yapacağız.');
      f.reset();
      return;
    }
    throw new Error(j.error || 'gonderilemedi');
  } catch (err) {
    const body = encodeURIComponent(
      `Ad Soyad: ${data.get('name')}\nTelefon: ${data.get('phone')}\nE-posta: ${data.get('email')}\n\n${data.get('message')}`
    );
    location.href = `mailto:mail@example.com?subject=${encodeURIComponent('Web Sitesi İletişim Formu')}&body=${body}`;
    say('E-posta uygulamanız açılıyor — mesajınızı oradan iletebilirsiniz.');
  }
});

/* =========================================================
   BAŞLAT: veriyi çek → render → animasyonları kur
========================================================= */
(async ()=>{
  const D = await getData();
  window.ACME_ACTIVE = D;
  renderContent(D);
  initScrollAnims();
})();
