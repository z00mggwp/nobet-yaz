'use strict';
(function () {
  const D = globalThis.NY.dagit;
  const $ = (id) => document.getElementById(id);
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const GUNLER = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
  const ANAHTAR = 'nobet-yaz';

  // Kullanıcı metni yalnızca metin düğümü ya da değer olarak eklenir.
  function el(etiket, ozellik = {}, ...cocuk) {
    const e = Object.assign(document.createElement(etiket), ozellik);
    e.append(...cocuk.filter((c) => c !== null && c !== undefined && c !== ''));
    return e;
  }

  function gelecekAy() {
    const t = new Date();
    const d = new Date(t.getFullYear(), t.getMonth() + 1, 1);
    return [d.getFullYear(), d.getMonth() + 1];
  }

  function yeni() {
    const [yil, ay] = gelecekAy();
    return { yil, ay, bosluk: 1, tatiller: D.sabitTatiller(yil, ay), kisiler: [], ihtiyac: {}, liste: null, sabit: [], tohum: 1 };
  }

  let s = yeni();
  try {
    const kayit = JSON.parse(localStorage.getItem(ANAHTAR));
    if (kayit) s = dogrula(kayit);
  } catch { /* bozuk kayıt: boş başla */ }

  // Yedekten ya da depodan gelen veriyi beklenen biçime sokar.
  function dogrula(v) {
    if (!v || !Array.isArray(v.kisiler) || !Number.isInteger(v.yil) || !(v.ay >= 1 && v.ay <= 12)) throw new Error('Bu bir Nöbet Yaz yedeği değil.');
    const metin = (x) => (typeof x === 'string' ? x : '');
    return {
      ...yeni(),
      yil: v.yil,
      ay: v.ay,
      bosluk: [0, 1, 2, 3].includes(v.bosluk) ? v.bosluk : 1,
      tatiller: (v.tatiller || []).filter(Number.isInteger),
      kisiler: v.kisiler.map((k) => ({ ad: metin(k.ad), grup: metin(k.grup), olmaz: metin(k.olmaz), ister: metin(k.ister), hedef: metin(k.hedef), oncekiSon: metin(k.oncekiSon) })),
      ihtiyac: v.ihtiyac && typeof v.ihtiyac === 'object' ? v.ihtiyac : {},
      liste: v.liste && typeof v.liste === 'object' ? v.liste : null,
      sabit: (v.sabit || []).filter((x) => typeof x === 'string'),
      tohum: Number.isInteger(v.tohum) ? v.tohum : 1,
    };
  }

  const kaydet = () => { try { localStorage.setItem(ANAHTAR, JSON.stringify(s)); } catch { /* depo kapalı */ } };
  const ayAdi = () => `${AYLAR[s.ay - 1]} ${s.yil}`;
  const gunAdi = (g) => GUNLER[new Date(s.yil, s.ay - 1, g).getDay()];
  const grupListesi = () => [...new Set(s.kisiler.map((k) => k.grup.trim()))];

  function girdi() {
    const son = D.gunSayisi(s.yil, s.ay);
    const oncekiSonGun = D.gunSayisi(s.ay === 1 ? s.yil - 1 : s.yil, s.ay === 1 ? 12 : s.ay - 1);
    const gunler = (ad, alan, metin) => {
      try { return D.gunleriCoz(metin, son); } catch (h) { throw new Error(`${ad}, "${alan}": ${h.message}`); }
    };
    const sayi = (ad, alan, metin, ust) => {
      if (!metin.trim()) return null;
      const n = Number(metin);
      if (!Number.isInteger(n) || n < 0 || n > ust) throw new Error(`${ad}, "${alan}": 0 ile ${ust} arasında bir sayı yazın`);
      return n;
    };
    const kilitli = {};
    for (const anahtar of s.sabit) {
      const [g, ...ad] = anahtar.split('|');
      (kilitli[g] ||= []).push(ad.join('|'));
    }
    return {
      yil: s.yil, ay: s.ay, bosluk: s.bosluk, tatiller: s.tatiller, ihtiyac: s.ihtiyac, tohum: s.tohum, kilitli,
      kisiler: s.kisiler.map((k) => ({
        ad: k.ad.trim(),
        grup: k.grup.trim(),
        olmaz: gunler(k.ad, 'Nöbet tutamaz', k.olmaz),
        ister: gunler(k.ad, 'Nöbet ister', k.ister),
        hedef: sayi(k.ad, 'Kaç nöbet', k.hedef, son),
        oncekiSon: sayi(k.ad, 'Geçen ay son nöbet', k.oncekiSon, oncekiSonGun),
      })),
    };
  }

  function hata(metin) {
    $('hata').textContent = metin;
    $('hata').hidden = !metin;
  }

  function takvimCiz() {
    const ilk = (new Date(s.yil, s.ay - 1, 1).getDay() + 6) % 7; // pazartesi = 0
    const kutu = $('takvim');
    kutu.replaceChildren(...['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((g) => el('span', {}, g)));
    for (let i = 0; i < ilk; i++) kutu.append(el('span'));
    for (let g = 1; g <= D.gunSayisi(s.yil, s.ay); g++) {
      const d = el('button', { type: 'button', textContent: g, className: (ilk + g - 1) % 7 >= 5 ? 'sonu' : '' });
      d.setAttribute('aria-pressed', s.tatiller.includes(g));
      d.addEventListener('click', () => {
        s.tatiller = s.tatiller.includes(g) ? s.tatiller.filter((x) => x !== g) : [...s.tatiller, g];
        kaydet();
        takvimCiz();
        sonucCiz();
      });
      kutu.append(d);
    }
  }

  // Ad değişince sabit nöbetler ve liste yeni ada taşınır.
  function adDegistir(eski, yeniAd) {
    s.sabit = s.sabit.map((a) => (a.slice(a.indexOf('|') + 1) === eski ? `${a.slice(0, a.indexOf('|'))}|${yeniAd}` : a));
    for (const g of Object.keys(s.liste || {})) s.liste[g] = s.liste[g].map((a) => (a === eski ? yeniAd : a));
  }

  function kisilerCiz() {
    const govde = $('kisiler').tBodies[0];
    govde.replaceChildren(...s.kisiler.map((k, i) => {
      const alan = (ad, ek = {}) => {
        const g = el('input', { value: k[ad], ...ek });
        g.setAttribute('aria-label', `${k.ad} ${ad}`);
        g.addEventListener('change', () => {
          const deger = g.value.trim();
          if (ad === 'ad') {
            if (!deger || s.kisiler.some((x, j) => j !== i && x.ad === deger)) { g.value = k.ad; return; }
            adDegistir(k.ad, deger);
          }
          k[ad] = deger;
          kaydet();
          if (ad === 'grup') ihtiyacCiz();
          sonucCiz();
        });
        return el('td', {}, g);
      };
      const sil = el('button', { type: 'button', textContent: 'Sil' });
      sil.addEventListener('click', () => {
        s.kisiler.splice(i, 1);
        adDegistir(k.ad, '');
        s.sabit = s.sabit.filter((a) => !a.endsWith('|'));
        for (const g of Object.keys(s.liste || {})) s.liste[g] = s.liste[g].filter(Boolean);
        hepsiniCiz();
      });
      return el('tr', {}, alan('ad'), alan('grup'), alan('olmaz', { inputMode: 'numeric' }), alan('ister', { inputMode: 'numeric' }), alan('hedef', { inputMode: 'numeric' }), alan('oncekiSon', { inputMode: 'numeric' }), el('td', {}, sil));
    }));
    ihtiyacCiz();
  }

  function ihtiyacCiz() {
    $('ihtiyac').replaceChildren(...grupListesi().map((grup) => {
      const i = s.ihtiyac[grup] || { hafta: 1, tatil: 1 };
      const kutu = (alan) => {
        const g = el('input', { type: 'number', min: 0, max: 20, value: i[alan] });
        g.addEventListener('change', () => {
          s.ihtiyac[grup] = { ...(s.ihtiyac[grup] || { hafta: 1, tatil: 1 }), [alan]: Math.min(20, Math.max(0, Math.round(Number(g.value) || 0))) };
          kaydet();
          sonucCiz();
        });
        return g;
      };
      return el('div', { className: 'satir' }, grup ? el('b', {}, grup) : null, el('label', {}, 'Hafta içi ', kutu('hafta')), el('label', {}, 'Hafta sonu ve tatil ', kutu('tatil')));
    }));
  }

  function nobetci(g, ad, grup) {
    const secim = el('select', {}, el('option', { value: '' }, '— boş —'), ...s.kisiler.filter((k) => k.grup.trim() === grup).map((k) => el('option', { value: k.ad }, k.ad)));
    secim.value = ad;
    secim.setAttribute('aria-label', `${g} ${AYLAR[s.ay - 1]} nöbetçisi`);
    secim.addEventListener('change', () => {
      const liste = (s.liste[g] || []).filter((a) => a !== ad);
      s.sabit = s.sabit.filter((a) => a !== `${g}|${ad}`);
      if (secim.value) {
        liste.push(secim.value);
        if (!s.sabit.includes(`${g}|${secim.value}`)) s.sabit.push(`${g}|${secim.value}`);
      }
      s.liste[g] = liste;
      kaydet();
      sonucCiz();
    });
    let pim = null;
    if (ad) {
      const kutu = el('input', { type: 'checkbox', checked: s.sabit.includes(`${g}|${ad}`), title: 'Sabitle' });
      kutu.setAttribute('aria-label', `${ad} nöbetini sabitle`);
      kutu.addEventListener('change', () => {
        s.sabit = kutu.checked ? [...s.sabit, `${g}|${ad}`] : s.sabit.filter((a) => a !== `${g}|${ad}`);
        kaydet();
      });
      pim = kutu;
    }
    return el('span', { className: 'nobetci' }, secim, pim, el('span', { className: 'yazi' }, ad || '—'));
  }

  function sonucCiz() {
    $('sonuc').hidden = !s.liste;
    if (!s.liste) return;
    let gi;
    try { gi = girdi(); hata(''); } catch (h) { hata(h.message); return; }
    $('baslik').textContent = `${ayAdi()} nöbet listesi`;
    const gruplar = grupListesi();
    const tablo = $('liste');
    tablo.replaceChildren(el('thead', {}, el('tr', {}, el('th', {}, 'Gün'), ...gruplar.map((g) => el('th', {}, g || 'Nöbetçi')))));
    const govde = el('tbody');
    for (let g = 1; g <= D.gunSayisi(s.yil, s.ay); g++) {
      const tur = D.gunTuru(s.yil, s.ay, g, new Set(s.tatiller));
      const tatil = tur === 'tatil' || tur === 'cumartesi' || tur === 'pazar';
      const hucreler = gruplar.map((grup) => {
        const adlar = (s.liste[g] || []).filter((a) => s.kisiler.some((k) => k.ad === a && k.grup.trim() === grup));
        const gereken = (s.ihtiyac[grup] || { hafta: 1, tatil: 1 })[tatil ? 'tatil' : 'hafta'];
        while (adlar.length < gereken) adlar.push('');
        return el('td', {}, ...adlar.map((a) => nobetci(g, a, grup)));
      });
      govde.append(el('tr', { className: tatil ? 'tatil-gunu' : '' }, el('td', {}, `${g} ${gunAdi(g)}${tur === 'tatil' ? ' (tatil)' : ''}`), ...hucreler));
    }
    tablo.append(govde);

    const sorunlar = D.denetle(gi, s.liste);
    $('sorunlar').replaceChildren(sorunlar.length
      ? el('ul', {}, ...sorunlar.map((x) => el('li', {}, x.gun ? `${x.gun} ${AYLAR[s.ay - 1]}: ${x.metin}` : x.metin)))
      : el('p', { className: 'yazdirma-yok' }, 'Bütün günler dolu, kurallara aykırı nöbet yok.'));

    const secili = $('takvim-kisi').value;
    $('takvim-kisi').replaceChildren(...s.kisiler.map((k) => el('option', { value: k.ad, textContent: k.ad })));
    if (s.kisiler.some((k) => k.ad === secili)) $('takvim-kisi').value = secili;

    const o = D.ozet(gi, s.liste);
    $('ozet').replaceChildren(
      el('thead', {}, el('tr', {}, ...['Ad', 'Toplam', 'Hafta içi', 'Cuma', 'Cumartesi', 'Pazar', 'Tatil', 'İstediği gün'].map((b) => el('th', {}, b)))),
      el('tbody', {}, ...o.map((x) => el('tr', {}, ...[x.ad, x.toplam, x.hafta, x.cuma, x.cumartesi, x.pazar, x.tatil, x.istenen ? `${x.karsilanan}/${x.istenen}` : '-'].map((v) => el('td', {}, String(v)))))),
    );
  }

  function hepsiniCiz() {
    $('ay').value = `${s.yil}-${String(s.ay).padStart(2, '0')}`;
    $('bosluk').value = s.bosluk;
    takvimCiz();
    kisilerCiz();
    sonucCiz();
    kaydet();
  }

  function ekle(adlar) {
    for (const ad of adlar.map((a) => a.trim().replace(/\s+/g, ' ')).filter(Boolean)) {
      if (!s.kisiler.some((k) => k.ad === ad)) s.kisiler.push({ ad, grup: '', olmaz: '', ister: '', hedef: '', oncekiSon: '' });
    }
  }

  function olustur() {
    try {
      // Aynı ayarlarla her basışta farklı ama yine dengeli bir liste gelsin.
      if (s.liste) s.tohum++;
      const gi = girdi();
      s.liste = D.dagit(gi);
      hata('');
      sonucCiz();
      kaydet();
    } catch (h) {
      hata(h.message);
    }
  }

  function ayDegistir(yil, ay) {
    s = { ...s, yil, ay, tatiller: D.sabitTatiller(yil, ay), liste: null, sabit: [] };
    s.kisiler = s.kisiler.map((k) => ({ ...k, olmaz: '', ister: '', oncekiSon: '' }));
  }

  function indir(ad, veri, tur) {
    const a = el('a', { href: URL.createObjectURL(new Blob([veri], { type: tur })), download: ad });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function satirlar() {
    const gruplar = grupListesi();
    const sira = [];
    for (let g = 1; g <= D.gunSayisi(s.yil, s.ay); g++) {
      sira.push([`${g} ${AYLAR[s.ay - 1]} ${gunAdi(g)}`, ...gruplar.map((grup) => (s.liste[g] || []).filter((a) => s.kisiler.some((k) => k.ad === a && k.grup.trim() === grup)).join(', '))]);
    }
    return { basliklar: ['Gün', ...gruplar.map((g) => g || 'Nöbetçi')], sira };
  }

  $('ekle').addEventListener('click', () => { ekle($('adlar').value.split(/\n|,/)); $('adlar').value = ''; hepsiniCiz(); });
  $('dagit').addEventListener('click', olustur);
  $('bosluk').addEventListener('change', (o) => { s.bosluk = Number(o.target.value); kaydet(); sonucCiz(); });
  $('ay').addEventListener('change', (o) => {
    const m = o.target.value.match(/^(\d{4})-(\d\d)$/);
    if (!m || Number(m[1]) < 2000 || Number(m[1]) > 2100) return;
    if (s.liste && !confirm('Ay değişince liste ve izin günleri silinir. Devam edilsin mi?')) { hepsiniCiz(); return; }
    ayDegistir(Number(m[1]), Number(m[2]));
    hepsiniCiz();
  });
  $('sonraki').addEventListener('click', () => {
    if (!confirm('Sonraki aya geçilecek; kişiler kalır, bu ayın listesi silinir. Önce Excel ya da yedek aldınız mı?')) return;
    const sonNobet = new Map();
    for (let g = 1; g <= D.gunSayisi(s.yil, s.ay); g++) for (const ad of s.liste[g] || []) sonNobet.set(ad, g);
    ayDegistir(s.ay === 12 ? s.yil + 1 : s.yil, s.ay === 12 ? 1 : s.ay + 1);
    for (const k of s.kisiler) k.oncekiSon = String(sonNobet.get(k.ad) ?? '');
    hepsiniCiz();
  });
  $('excel').addEventListener('click', () => {
    const { basliklar, sira } = satirlar();
    let o;
    // Kutulardan biri bozuksa sessizce kalmasın.
    try { o = D.ozet(girdi(), s.liste); } catch (h) { hata(h.message); return; }
    const veri = globalThis.NY.xlsx.workbook([
      { name: 'Nöbet listesi', columns: basliklar.map((b) => ({ title: b, width: 22 })), rows: sira },
      { name: 'Özet', columns: ['Ad', 'Toplam', 'Hafta içi', 'Cuma', 'Cumartesi', 'Pazar', 'Tatil'].map((b, i) => ({ title: b, type: i ? 'sayi' : undefined, width: i ? 12 : 24 })), rows: o.map((x) => [x.ad, x.toplam, x.hafta, x.cuma, x.cumartesi, x.pazar, x.tatil]) },
    ]);
    indir(`nobet-${s.yil}-${String(s.ay).padStart(2, '0')}.xlsx`, veri, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  });
  $('takvim').addEventListener('click', () => {
    const ad = $('takvim-kisi').value;
    const veri = D.takvim(s.yil, s.ay, ad, s.liste);
    if (!veri) { hata(`${ad} bu ay hiç nöbet tutmuyor.`); return; }
    hata('');
    indir(`nobet-${s.yil}-${String(s.ay).padStart(2, '0')}-${ad.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '')}.ics`, veri, 'text/calendar');
  });
  $('yazdir').addEventListener('click', () => print());
  $('kopyala').addEventListener('click', async () => {
    const { basliklar, sira } = satirlar();
    const metin = [`${ayAdi()} nöbet listesi`, ...sira.map(([gun, ...h]) => `${gun}: ${h.map((v, i) => (basliklar.length > 2 ? `${basliklar[i + 1]}: ${v || '—'}` : v || '—')).join(' | ')}`)].join('\n');
    try { await navigator.clipboard.writeText(metin); $('kopyala').textContent = 'Kopyalandı'; } catch { hata('Tarayıcı kopyalamaya izin vermedi.'); }
    setTimeout(() => ($('kopyala').textContent = 'Metin olarak kopyala'), 2000);
  });
  $('yedek').addEventListener('click', () => indir(`nobet-yaz-${s.yil}-${String(s.ay).padStart(2, '0')}.json`, JSON.stringify(s), 'application/json'));
  $('yukle').addEventListener('change', async (o) => {
    const f = o.target.files[0];
    o.target.value = '';
    if (!f) return;
    try { s = dogrula(JSON.parse(await f.text())); hata(''); hepsiniCiz(); } catch (h) { hata(h instanceof SyntaxError ? 'Bu dosya okunamadı.' : h.message); }
  });
  $('temizle').addEventListener('click', () => {
    if (!confirm('Kişiler, izinler ve liste silinsin mi?')) return;
    s = yeni();
    hata('');
    hepsiniCiz();
  });

  function ornek() {
    s = yeni();
    ekle(['Ayşe Y.', 'Bora K.', 'Ceren A.', 'Deniz T.', 'Emre S.', 'Fulya D.', 'Gökhan Ö.']);
    s.kisiler[0].olmaz = '8-14';
    s.kisiler[1].ister = '5';
    s.kisiler[3].olmaz = '1, 2, 20';
    s.liste = D.dagit(girdi());
    hepsiniCiz();
  }
  $('ornek').addEventListener('click', () => {
    if (s.kisiler.length && !confirm('Girdiğiniz bilgilerin yerine örnek gelecek. Devam edilsin mi?')) return;
    ornek();
  });
  if (location.hash === '#ornek' && !s.kisiler.length) ornek();
  else hepsiniCiz();
})();
