/* =====================================================================
   ACME 3D DENEYİM — "ÖZE YOLCULUK"
   Sahne 1 (0–30%)  : Makro bakır tel demetinin İÇİNDE süzülüş.
                      Mor & elektrik mavisi enerji dalgaları teller üzerinde akar.
   Sahne 2 (30–40%) : Kamera dışarı çekilir; karanlık stüdyoda asılı duran
                      zırhlı endüstriyel ana kablo görünür.
   Sahne 3 (40–80%) : Kablo uçtan geriye katman katman soyulur:
                      kauçuk dış kılıf → çelik zırh → renkli PVC yalıtım.
   Sahne 4 (80–100%): Çıplak bakır çekirdek en parlak hâline ulaşır,
                      kamera 360° sinematik tur atar.
   Kamera, main.js'in beslediği ACME_FLOW.p (0..1) ile sürülür.
   ===================================================================== */
(function(){
  if (typeof THREE === 'undefined') return;
  const canvas = document.getElementById('webgl');
  if (!canvas) return;

  const MOBILE = innerWidth < 920;
  const V = (x,y,z) => new THREE.Vector3(x,y,z);
  const ORIGIN = V(0,0,0);
  const L = 200;                       // kablo uzunluğu (x: -100 .. +100)
  const smooth = (v,a,b)=>{ const k=Math.min(1,Math.max(0,(v-a)/(b-a))); return k*k*(3-2*k); };

  /* Ağır 3D kurulumu (geometri/doku üretimi) intro'nun ilk karesinden SONRA
     çalıştırılır → sayfa açılışında ana iş parçacığı bloklanmaz, kasma/gecikme
     olmaz. Sahne zaten opak loader'ın arkasında; birkaç ms erteleme görünmez. */
  function boot(){
  const renderer = new THREE.WebGLRenderer({ canvas, alpha:true, antialias:true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, MOBILE ? 2 : 2));   // daha net
  /* GERÇEKÇİ RENK YÖNETİMİ (fotoğraf gibi): sRGB çıkış + ACES film tonlaması */
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x0a0c11, 0);     // koyu stüdyo (bloom pipeline'ında zemin buna düşer)
  const MAXANI = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x12121c, 60, 720);
  const camera = new THREE.PerspectiveCamera(55, innerWidth/innerHeight, .1, 1500);

  /* ================= STÜDYO ÇEVRE YANSIMASI (PMREM — fotogerçekçi) =================
     Metaller, çevredeki ışık kaynaklarının yansımasıyla "gerçek" görünür.
     Prosedürel bir stüdyo (koyu oda + parlak softbox'lar) çizilir ve
     PMREMGenerator ile ön-filtrelenir → pürüzlülüğe göre doğru bulanıklıkta,
     uzun specular çizgili (ürün fotoğrafı gibi) yansımalar oluşur. */
  function studioEnvTex(){
    const W=1024,H=512; const cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    const c=cv.getContext('2d');
    const g=c.createLinearGradient(0,0,0,H);
    g.addColorStop(0,'#2b2f3a'); g.addColorStop(.48,'#151824');
    g.addColorStop(.52,'#0d0f16'); g.addColorStop(1,'#050506');
    c.fillStyle=g; c.fillRect(0,0,W,H);
    function softbox(x,y,w,h,col,blur){
      c.save(); if(c.filter!==undefined) c.filter='blur('+blur+'px)';
      const grd=c.createLinearGradient(x,y,x,y+h);
      grd.addColorStop(0,'rgba(0,0,0,0)'); grd.addColorStop(.5,col); grd.addColorStop(1,'rgba(0,0,0,0)');
      c.fillStyle=grd; c.fillRect(x-blur,y,w+blur*2,h); c.restore();
    }
    softbox(150,60,760,66,'rgba(255,251,242,.98)',20);   // ana büyük softbox (uzun beyaz streak)
    softbox(120,150,300,34,'rgba(255,246,235,.7)',16);   // ikinci beyaz
    softbox(560,180,380,40,'rgba(255,210,150,.55)',22);  // sıcak dolgu
    softbox(720,120,240,110,'rgba(150,176,255,.4)',26);  // soğuk kenar ışığı
    softbox(200,370,620,46,'rgba(120,132,165,.22)',30);  // alt bounce
    const t=new THREE.CanvasTexture(cv);
    t.mapping=THREE.EquirectangularReflectionMapping; t.encoding=THREE.sRGBEncoding;
    return t;
  }
  let envMap;
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    envMap = pmrem.fromEquirectangular(studioEnvTex()).texture;
    pmrem.dispose();
  } catch(e){ envMap = studioEnvTex(); }
  scene.environment = envMap;

  /* ================= PROSEDÜREL DOKULAR (gerçekçilik) ================= */
  /* fırçalanmış metal: mikroskobik üretim izleri */
  function streakTex(light, dark, count){
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = light; c.fillRect(0,0,512,128);
    for (let i=0; i<count; i++){
      c.strokeStyle = 'rgba(' + dark + ',' + (Math.random()*.5+.08).toFixed(2) + ')';
      c.lineWidth = Math.random()*1.6 + .3;
      const y = Math.random()*128;
      c.beginPath(); c.moveTo(0, y); c.lineTo(512, y + (Math.random()-.5)*3); c.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 2);
    return t;
  }
  /* mat kauçuk: mikro pürüz */
  function noiseTex(){
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const c = cv.getContext('2d');
    const d = c.createImageData(256,256);
    for (let i=0; i<d.data.length; i+=4){
      const v = 96 + Math.random()*64;
      d.data[i]=d.data[i+1]=d.data[i+2]=v; d.data[i+3]=255;
    }
    c.putImageData(d,0,0);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6,3);
    return t;
  }
  const copperStreak = streakTex('#9a9a9a','40,40,40', 220);
  const steelStreak  = streakTex('#b5b5b5','60,60,60', 160);
  const rubberNoise  = noiseTex();

  /* ---- NORMAL HARİTALAR (ışık mikro-yüzeyde kırılsın → gerçek malzeme) ---- */
  /* yönlü fırça çizikleri (bakır/çelik uzunlamasına tel çekim izi) */
  function brushNormalTex(lines, rep){
    const W=512,H=512; const cv=document.createElement('canvas'); cv.width=W; cv.height=H;
    const c=cv.getContext('2d');
    c.fillStyle='#8080ff'; c.fillRect(0,0,W,H);                 // düz normal (0,0,1)
    for(let i=0;i<lines;i++){
      const x=Math.random()*W, lw=Math.random()*2+.4;
      const s=Math.round(128+(Math.random()*46+16)), d=Math.round(128-(Math.random()*46+16));
      const gx=c.createLinearGradient(x-lw,0,x+lw,0);
      gx.addColorStop(0,`rgb(${d},128,255)`); gx.addColorStop(.5,`rgb(${s},128,255)`); gx.addColorStop(1,'rgba(128,128,255,0)');
      c.strokeStyle=gx; c.globalAlpha=.55; c.lineWidth=lw*2;
      c.beginPath(); c.moveTo(x,0); c.lineTo(x+(Math.random()-.5)*5,H); c.stroke();
    }
    c.globalAlpha=1;
    const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rep||3,2); t.anisotropy=MAXANI;
    return t;
  }
  /* pürüzlü kauçuk (pebble) normal */
  function pebbleNormalTex(){
    const s=256; const cv=document.createElement('canvas'); cv.width=cv.height=s; const c=cv.getContext('2d');
    const img=c.createImageData(s,s);
    for(let i=0;i<img.data.length;i+=4){
      img.data[i]=128+(Math.random()-.5)*66; img.data[i+1]=128+(Math.random()-.5)*66;
      img.data[i+2]=255; img.data[i+3]=255;
    }
    c.putImageData(img,0,0);
    const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(8,4);
    return t;
  }
  const copperNormal = brushNormalTex(340, 4);
  const steelNormal  = brushNormalTex(260, 3);
  const rubberNormal = pebbleNormalTex();

  /* dış kılıf baskısı: gerçek kablolardaki gibi cins/kesit yazısı
     uzunluk boyunca tekrarlanır (rastgele örnek spesifikasyon) */
  const KABLO_SPEC = 'ACME  •  N2XH-J 3×2,5 RE  •  0,6/1 kV  •  TSE';
  function jacketTex(spec){
    const W = 512, H = 2048;                                 // net baskı + hızlı kurulum (intro akıcı)
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d');
    c.fillStyle = '#54585f'; c.fillRect(0, 0, W, H);         // gerçekçi kılıf grisi
    c.strokeStyle = 'rgba(0,0,0,.045)';                      // ince üretim dokusu
    for (let i=0; i<90; i++){ c.beginPath(); const x = Math.random()*W; c.moveTo(x,0); c.lineTo(x,H); c.stroke(); }
    c.save();
    c.translate(W/2, 0); c.rotate(Math.PI/2);                // metni uzunluk boyunca (dikey) yaz
    c.fillStyle = '#f4f1ea';
    c.font = '700 92px Montserrat, Arial, sans-serif';
    c.textBaseline = 'middle';
    const s = '    ' + spec + '     ‹ ⚡ ACME ⚡ ›    ';
    const w = c.measureText(s).width;
    for (let y = -w; y < H + w; y += w) c.fillText(s, y, 0);
    c.restore();
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;                         // renk yönetimiyle uyumlu
    t.anisotropy = MAXANI;                                   // eğik açıda net kalır
    return t;
  }

  /* ================= MALZEMELER (fiziksel PBR — fotogerçekçi) ================= */
  const N = (x,y)=> new THREE.Vector2(x,y);
  /* GERÇEK BAKIR: tam metal, PMREM ortamından net yansıma + fırça normal izi */
  const mCopper = new THREE.MeshPhysicalMaterial({
    color:0xbe7038, metalness:1, roughness:.28,
    roughnessMap:copperStreak,
    normalMap:copperNormal, normalScale:N(.4,.4),
    envMapIntensity:1.35,
    emissive:0x1c0a03, emissiveIntensity:.15
  });
  /* GALVANİZLİ ÇELİK: yüksek metal, hafif fırça izi */
  const mSteel = new THREE.MeshPhysicalMaterial({
    color:0xc2c8d0, metalness:1, roughness:.3,
    roughnessMap:steelStreak,
    normalMap:steelNormal, normalScale:N(.3,.3),
    envMapIntensity:1.15, transparent:true, opacity:1
  });
  /* KAUÇUK DIŞ KILIF: baskılı gri, ince clearcoat sheen + pebble normal */
  const mRubber = new THREE.MeshPhysicalMaterial({
    color:0xffffff, map:jacketTex(KABLO_SPEC),
    metalness:0, roughness:.62,
    normalMap:rubberNormal, normalScale:N(.28,.28),
    clearcoat:.35, clearcoatRoughness:.55,
    emissive:0x3a2168, emissiveIntensity:.03,
    envMapIntensity:.85,
    side:THREE.DoubleSide, transparent:true, opacity:1
  });
  /* FrontSide: kablonun İÇİNDEN bakınca bu renkli katmanlar görünmez
     (tünel sahnesi sakin kalır); dışarıdan soyulurken normal görünürler */
  const mPvcRed  = new THREE.MeshStandardMaterial({ color:0xb23434, metalness:.06, roughness:.42, side:THREE.FrontSide });
  const mPvcBlue = new THREE.MeshStandardMaterial({ color:0x2f55b0, metalness:.06, roughness:.42, side:THREE.FrontSide });

  /* ================= KABLO GRUBU ================= */
  const cable = new THREE.Group();
  scene.add(cable);

  const CORE_R = MOBILE ? 3.4 : 4.2;

  /* --- 3 DAMARLI ÇEKİRDEK (gerçek kablo kesiti) ---
     Kahverengi (faz) / mavi (nötr) / yeşil-sarı (toprak) yalıtımlı
     iletkenler üçgen dizilir; kesim ağzından bakır uçları görünür. */
  /* yeşil-sarı toprak damarı için çapraz çizgili doku (gerçek PE iletken) */
  function peStripeTex(){
    const s = 256; const cv = document.createElement('canvas'); cv.width = cv.height = s;
    const c = cv.getContext('2d');
    c.fillStyle = '#37a621'; c.fillRect(0,0,s,s);          // canlı yeşil
    c.strokeStyle = '#ecd814'; c.lineWidth = s*0.4; c.lineCap = 'butt';   // sarı çapraz bantlar
    for (let i=-s; i<s*2; i+=s*0.85){ c.beginPath(); c.moveTo(i,0); c.lineTo(i+s,s); c.stroke(); }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 9);
    t.encoding = THREE.sRGBEncoding; t.anisotropy = MAXANI;
    return t;
  }
  /* canlı, gerçekçi damar renkleri: kahve(faz) / mavi(nötr) / yeşil-sarı(toprak) */
  const insGeo = new THREE.CylinderGeometry(1.45, 1.45, L, 32, 1);
  insGeo.rotateZ(Math.PI/2);                          // ekseni X'e çevir
  const tipGeo = new THREE.CylinderGeometry(.82, .82, 13, 24, 1);
  tipGeo.rotateZ(Math.PI/2);
  /* Parlak PVC yalıtım: clearcoat sheen → gerçek plastik damar görünümü */
  const insMats = [
    new THREE.MeshPhysicalMaterial({ color:0x8a4a1a, metalness:0, roughness:.5, clearcoat:.9, clearcoatRoughness:.16, envMapIntensity:1 }),
    new THREE.MeshPhysicalMaterial({ color:0x1a6ad8, metalness:0, roughness:.5, clearcoat:.9, clearcoatRoughness:.16, envMapIntensity:1 }),
    new THREE.MeshPhysicalMaterial({ color:0xffffff, map:peStripeTex(), metalness:0, roughness:.5, clearcoat:.85, clearcoatRoughness:.2, envMapIntensity:.9 })
  ];
  const CORE_OFF = 1.72;                              // üçgen yerleşim yarıçapı
  const wires = [];                                  // enerji parçacıkları damarlar üstünde akacak
  const damarlar = [];                               // final sahnesinde ayrılan 3 damar
  for (let i=0; i<3; i++){
    const ang = i*(Math.PI*2/3) - Math.PI/2;
    const cy = CORE_OFF*Math.sin(ang), cz = CORE_OFF*Math.cos(ang);
    const ins = new THREE.Mesh(insGeo, insMats[i]);
    ins.position.set(0, cy, cz);
    cable.add(ins);
    const tip = new THREE.Mesh(tipGeo, mCopper);       // kesim ağzından taşan bakır uç
    tip.position.set(-L/2 - 5, cy, cz);
    cable.add(tip);
    wires.push({ y:cy, z:cz, a:ang });
    damarlar.push({ ins, tip, y:cy, z:cz });           // ayrılma yönü = merkeze göre radyal
  }

  /* --- KATMAN SOYMA MEKANİĞİ: arka uçtan menteşeli "muz kabuğu" ---
     Şerit, arka uçtaki pivot etrafında teğet eksende döndürülür;
     ucu eksene dik (radyal) yönde dışarı savrulur. */
  function makePeelStrips(radius, count, thetaLen, material){
    const strips = [];
    for (let i=0; i<count; i++){
      const a0 = i*(Math.PI*2/count);
      const geo = new THREE.CylinderGeometry(radius, radius, L, 18, 1, true, a0, thetaLen);
      geo.rotateZ(Math.PI/2);
      const mesh = new THREE.Mesh(geo, material.clone());
      mesh.position.x = L/2;                         // pivot arka uçta
      const pivot = new THREE.Group();
      pivot.position.x = -L/2;
      pivot.add(mesh);
      cable.add(pivot);
      const ac = a0 + thetaLen/2;                    // şerit merkez açısı
      strips.push({
        pivot, mesh,
        axis: V(0, Math.cos(ac), -Math.sin(ac)).normalize()  // teğet eksen
      });
    }
    return strips;
  }

  /* --- İç yalıtım artık 3 renkli damarın kendisi (PVC taç yaprakları kaldırıldı) --- */
  const petals = [];   // tick() döngüsü için boş bırakılır (no-op)

  /* --- 2. KATMAN: sarmal galvanizli çelik zırh --- */
  const steelStrands = [];
  const S_TURNS = 9, S_COUNT = MOBILE ? 8 : 10, S_R = CORE_R + 2.1;
  for (let k=0; k<S_COUNT; k++){
    const pts = [];
    for (let i=0; i<=100; i++){
      const t = i/100;
      const a = t*S_TURNS*Math.PI*2 + k*(Math.PI*2/S_COUNT);
      pts.push(V(-L/2 + t*L, S_R*Math.sin(a), S_R*Math.cos(a)));
    }
    const mesh = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, .5, 6),
      mSteel.clone());
    cable.add(mesh);
    steelStrands.push(mesh);
  }

  /* --- 1. KATMAN: mat siyah kauçuk dış kılıf (6 şerit, dar dikiş) --- */
  const sheath = makePeelStrips(CORE_R + 3.4, 6, Math.PI/3 - .006, mRubber);

  /* arka uç bilezik (kablo kesim ağzı) */
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(CORE_R + 3.4, .55, 10, 40), mSteel.clone());
  collar.rotation.y = Math.PI/2;
  collar.position.x = -L/2;
  cable.add(collar);

  /* ================= ENERJİ AKIŞI (mor + elektrik mavisi) ================= */
  function glowTex(rgb){
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.3, 'rgba(' + rgb + ',.85)');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.fillStyle = g; c.fillRect(0,0,128,128);
    return new THREE.CanvasTexture(cv);
  }
  const texPurple = glowTex('158,110,255');
  const texBlue   = glowTex('76,195,255');

  const E_COUNT = MOBILE ? 34 : 55;
  const electrons = [];
  for (let i=0; i<E_COUNT; i++){
    const w = wires[Math.floor(Math.random()*wires.length)];
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: Math.random()<.62 ? texPurple : texBlue,
      transparent:true, depthWrite:false, blending:THREE.AdditiveBlending
    }));
    sp.scale.setScalar(.45 + Math.random()*.75);
    sp.userData = {
      w, t:Math.random(),
      sp:.045 + Math.random()*.075,
      off:.62 + Math.random()*.5,
      ph:Math.random()*Math.PI*2
    };
    cable.add(sp); electrons.push(sp);
  }

  /* demet içinde yol alan enerji ışıkları */
  const pulseA = new THREE.PointLight(0x9e6eff, 1.6, 46); scene.add(pulseA);
  const pulseB = new THREE.PointLight(0x4cc3ff, 1.2, 40); scene.add(pulseB);

  /* ================= STÜDYO IŞIKLARI ================= */
  scene.add(new THREE.AmbientLight(0x4a4a56, 1.2));
  const key = new THREE.SpotLight(0xf6f1e8, 1.9, 600, .75, .5, 1.1);
  key.position.set(70, 110, 80); key.target = cable; scene.add(key);
  const key2 = new THREE.PointLight(0xcfd8ff, .55, 500);              // üst dolgu (softbox)
  key2.position.set(-20, 90, 130); scene.add(key2);
  const fill = new THREE.PointLight(0x8a7a6a, .55, 500);
  fill.position.set(-90, -40, 70); scene.add(fill);
  const rim = new THREE.SpotLight(0xdfe8ff, 1.05, 600, .85, .6, 1);   // nötr soğuk kontur ışığı
  rim.position.set(-50, 40, -110); rim.target = cable; scene.add(rim);

  /* Renkli arka plan haleleri KALDIRILDI — arka plan düz tek koyu renk kalır.
     Kablo, PMREM ortam yansıması + stüdyo ışıklarıyla zaten aydınlanır. */

  /* ================= KAMERA GÜZERGÂHI =================
     Yolculuk artık kablonun DIŞINDAN başlar: karanlık stüdyoda
     sakin bir genel plan → soyulmayı yandan izleyen ağır kayış
     → çıplak bakır etrafında 360° tur. (İç tünel sahnesi kaldırıldı.) */
  /* mobilde (dar ekran) kablo kadraja sığsın diye kamera daha geriden bakar */
  const ZS = MOBILE ? 1.4 : 1;
  const ORBIT_R = 60 * ZS;
  const OE = ORBIT_R * Math.SQRT1_2;                 // tur başlangıcı (φ=45°)
  const pathS = new THREE.CatmullRomCurve3([
    V(112, 26, 148*ZS),   // hero: uzak ve sakin genel plan
    V(58, 18, 122*ZS),
    V(-22, 12, 100*ZS),   // soyulmayı yandan izle
    V(8, 10, 74*ZS),
    V(OE, 11, OE)         // tur başlangıcına bağlan
  ]);

  window.ACME_FLOW = { p: 0, pt: 0 };   // pt: hedef (main.js), p: yumuşatılmış
  const flow = window.ACME_FLOW;
  window.__G3D = { scene, camera, renderer, cable, pathS };

  /* ================= HİKÂYE YAZILARI (DOM) ================= */
  const caps = [
    { el:document.getElementById('cap2'), a:.20,b:.24,  c:.32,d:.36 },
    { el:document.getElementById('cap3'), a:.38,b:.42,  c:.48,d:.52 },
    { el:document.getElementById('cap4'), a:.54,b:.58,  c:.64,d:.68 }
  ].filter(c=>c.el);
  /* final mesajı yüzdeye değil footer görünürlüğüne bağlı:
     "Projenizi Konuşalım" ekrandayken asla görünmez */
  const cap5   = document.getElementById('cap5');
  const footEl = document.querySelector('footer');

  /* fare paralaksı */
  let mx=0, my=0;
  addEventListener('mousemove', e=>{
    mx = (e.clientX/innerWidth  - .5) * 2;
    my = (e.clientY/innerHeight - .5) * 2;
  });

  /* Arka plan DÜZ tek koyu renk kalsın (bloom / post-processing yok) —
     gerçekçilik yalnızca kablonun PBR yüzeyinde ve PMREM yansımasında. */
  const composer = null;

  /* ================= ANA DÖNGÜ ================= */
  const clock = new THREE.Clock();
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
  const startT = performance.now();

  function tick(){
    requestAnimationFrame(tick);
    /* İntro açık (body.lock) iken 3D sahne render EDİLMEZ: ağır kare
       çizimi CSS intro animasyonuyla yarışmaz → intro akıcı açılır.
       Sahne zaten opak loader'ın arkasında, görünmüyor. */
    if (document.body.classList.contains('lock')) return;
    const t = clock.getElapsedTime();
    flow.p += (flow.pt - flow.p) * .07;      // sinematik yumuşatma
    const P = flow.p;

    /* ---- sahne katsayıları ---- */
    const finalK  = smooth(P, .68, .82);            // saf güç finali
    const ignite  = Math.min(1, (performance.now()-startT)/1800); // açılışta ışık doğar

    /* ---- kamera ---- */
    if (P < .72){
      const a = P/.72;
      camPos.copy(pathS.getPointAt(a));
      camLook.set(30*(1-a), 2*(1-a), 0);            // soyulan uca doğru bak
    } else {
      const a = (P-.72)/.28;
      const phi = Math.PI/4 + a*Math.PI*2;          // 360° sinematik tur
      camPos.set(ORBIT_R*Math.cos(phi), 11 + 5*Math.sin(a*Math.PI*2), ORBIT_R*Math.sin(phi));
      camLook.copy(ORIGIN);
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    camera.rotation.y -= mx * .012;
    camera.rotation.x += -my * .008;
    /* ---- stüdyoda kablo ağır ağır kendi ekseninde döner ---- */
    cable.rotation.x = t * .045;

    /* ---- KATMAN SOYULMALARI (yolculuğun ana bölümü) ---- */
    /* 1) kauçuk dış kılıf: kıvrılarak açılır, geriye çekilir, kaybolur */
    sheath.forEach((s, i)=>{
      const k = smooth(P, .18 + i*.016, .28 + i*.016);
      s.pivot.quaternion.setFromAxisAngle(s.axis, k * 1.25);
      s.pivot.position.x = -L/2 - k * 14;
      s.mesh.rotation.x = k * .5;                    // kabuğun kendi kıvrımı
      s.mesh.material.opacity = 1 - smooth(P, .30 + i*.012, .365 + i*.012);
      s.mesh.visible = s.mesh.material.opacity > .01;
    });
    collar.material.opacity = 1 - smooth(P, .28, .35);
    collar.material.transparent = true;
    collar.visible = collar.material.opacity > .01;

    /* 2) çelik zırh: gevşer, genişler, havada asılı dağılır */
    steelStrands.forEach((m, i)=>{
      const k = smooth(P, .36 + i*.008, .47 + i*.008);
      const s = 1 + k * 1.6;
      m.scale.set(1, s, s);
      m.rotation.x = k * (i%2 ? 1 : -1) * .9;
      m.material.opacity = 1 - smooth(P, .44 + i*.006, .52 + i*.006);
      m.visible = m.material.opacity > .01;
    });

    /* 3) PVC yalıtım: çiçek gibi dışa açılır (açık kalır) */
    petals.forEach((s, i)=>{
      const k = smooth(P, .54 + i*.012, .65 + i*.012);
      s.pivot.quaternion.setFromAxisAngle(s.axis, k * 1.05);
      s.pivot.position.x = -L/2 - k * 6;
      s.mesh.rotation.x = k * .3;
    });

    /* 4) FİNAL: 3 damar radyal olarak ayrılır (kablo parçalarına ayrılır),
       bakır uçlar öne çıkar → "tel tel ayrılma" hissi */
    const ayril = smooth(P, .7, .95);
    damarlar.forEach(d=>{
      const nz = (d.z===0 && d.y===0) ? 0 : 1;
      const len = Math.hypot(d.y, d.z) || 1;
      const uy = d.y/len, uz = d.z/len;                 // radyal birim yön
      const s = ayril * 5.5 * nz;                       // ayrılma mesafesi
      d.ins.position.set(0, d.y + uy*s, d.z + uz*s);
      d.tip.position.set(-L/2 - 5 - ayril*7, d.y + uy*s, d.z + uz*s);  // bakır uç öne
    });

    /* ---- IŞIK DENGESİ ----
       heroCalm: sayfanın en üstünde tünel loş ve dingindir (başlık rahat
       okunur); kaydırınca ışıklar yumuşakça canlanır. İçerideyken stüdyo
       ışıkları ve arka haleler kapanır — bakır parlaması göz almaz. */
    const heroCalm = 1 - smooth(P, .015, .09);
    const dim = 1 - heroCalm*.7;
    /* ışık seviyeleri ACES tonlamasını telafi edecek şekilde yükseltildi */
    mCopper.emissiveIntensity = (.22 + finalK*.6 + Math.sin(t*3)*.05*finalK) * (1 - heroCalm*.5);
    key.intensity  = 1.9*ignite * dim;
    key2.intensity = (.55*ignite + finalK*.3) * dim;
    rim.intensity  = (1.45*ignite + finalK*1.5) * (1 - heroCalm*.6);
    rim.color.setHex(0xdfe8ff);   // nötr — kabloyu gerçek stüdyo ışığı gibi aydınlatır

    /* ---- enerji parçacıkları: teller üzerinde akan mor/mavi dalgalar ---- */
    const dt = Math.min(clock.getDelta(), .05) || .016;
    const speedMul = (1 + P*1.6 + finalK*2) * dt * 3;
    /* elektronlar kılıf soyuldukça görünür olur, finalde en parlak */
    const eOpacity = (.12*ignite + smooth(P,.5,.7)*.3 + finalK*.4) * (1 - heroCalm*.35);
    electrons.forEach(sp=>{
      const u = sp.userData;
      u.t = (u.t + u.sp * speedMul) % 1;
      const x = -L/2 + u.t * L;
      sp.position.set(
        x,
        u.w.y + Math.sin(u.w.a) * u.off * .8,
        u.w.z + Math.cos(u.w.a) * u.off * .8
      );
      sp.material.opacity = eOpacity * (.7 + .3*Math.sin(t*7 + u.ph));
    });

    /* demet içinde koşan enerji ışıkları */
    const pa = ((t*.09) % 1), pb = ((t*.07 + .5) % 1);
    pulseA.position.set(-L/2 + pa*L, 1.5, 1);
    pulseB.position.set(-L/2 + pb*L, -1.2, -1.5);
    pulseA.intensity = (.7 + finalK*1.4) * ignite * (1 - heroCalm*.55);
    pulseB.intensity = (.5 + finalK*1.05) * ignite * (1 - heroCalm*.55);

    /* ---- hikâye yazıları ---- */
    caps.forEach(c=>{
      const o = smooth(P, c.a, c.b) * (1 - smooth(P, c.c, c.d));
      c.el.style.opacity = o.toFixed(3);
      c.el.style.transform = 'translateY(' + ((1-o)*24).toFixed(1) + 'px)';
    });
    /* final mesajı: footer ekrana girdikçe belirir */
    if (cap5 && footEl){
      const fr = footEl.getBoundingClientRect();
      const visK = (innerHeight - fr.top) / innerHeight;   // 0: footer altta, 1: tam ekranda
      const o5 = smooth(visK, .1, .5);
      cap5.style.opacity = o5.toFixed(3);
      cap5.style.transform = 'translateY(' + ((1-o5)*24).toFixed(1) + 'px)';
    }

    if (composer) composer.render(); else renderer.render(scene, camera);
  }
  tick();

  function resize(){
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(innerWidth, innerHeight);
  }
  addEventListener('resize', resize);
  resize();
  }  /* --- boot sonu --- */

  /* intro ilk karesi boyandıktan sonra kur: tarayıcı boştayken ya da kısa gecikmeyle */
  if ('requestIdleCallback' in window) requestIdleCallback(boot, { timeout: 300 });
  else setTimeout(boot, 60);
})();
