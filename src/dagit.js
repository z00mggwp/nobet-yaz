/* Aylık nöbet dağıtımı. Saf hesaplama: tarayıcıda ve Node'da aynı kod çalışır. */
(function (root) {
  'use strict';

  const SABIT_TATIL = ['1-1', '4-23', '5-1', '5-19', '7-15', '8-30', '10-29']; // ay-gün

  const gunSayisi = (yil, ay) => new Date(Date.UTC(yil, ay, 0)).getUTCDate();
  const haftaGunu = (yil, ay, g) => new Date(Date.UTC(yil, ay - 1, g)).getUTCDay(); // 0 = pazar

  /* Sabit tarihli resmi tatiller. Dini bayramlar her yıl değiştiği için elle işaretlenir. */
  function sabitTatiller(yil, ay) {
    return SABIT_TATIL.map((s) => s.split('-').map(Number)).filter(([a]) => a === ay).map(([, g]) => g);
  }

  function gunTuru(yil, ay, g, tatiller) {
    if (tatiller.has(g)) return 'tatil';
    const h = haftaGunu(yil, ay, g);
    return h === 6 ? 'cumartesi' : h === 0 ? 'pazar' : h === 5 ? 'cuma' : 'hafta';
  }

  /* "3, 5, 10-14" -> [3,5,10,11,12,13,14] */
  function gunleriCoz(metin, son) {
    const gunler = new Set();
    for (const parca of String(metin || '').split(/[,;\s]+/).filter(Boolean)) {
      const m = parca.match(/^(\d+)(?:-(\d+))?$/);
      if (!m) throw new Error(`"${parca}" bir gün ya da gün aralığı değil`);
      const a = Number(m[1]);
      const b = Number(m[2] ?? a);
      if (a < 1 || b > son || a > b) throw new Error(`"${parca}" bu ayda yok`);
      for (let g = a; g <= b; g++) gunler.add(g);
    }
    return [...gunler].sort((x, y) => x - y);
  }

  /* Tekrarlanabilir rastgele sayı (mulberry32). */
  function rastgele(tohum) {
    let a = tohum >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), a | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const grupAdi = (k) => (k.grup || '').trim();

  function hazirla(girdi) {
    const { yil, ay } = girdi;
    if (!(yil >= 2000 && yil <= 2100 && ay >= 1 && ay <= 12)) throw new Error('Geçersiz ay');
    const son = gunSayisi(yil, ay);
    const adlar = new Set();
    for (const k of girdi.kisiler) {
      if (!k.ad || !k.ad.trim()) throw new Error('Adı boş bir kişi var');
      if (adlar.has(k.ad)) throw new Error(`"${k.ad}" iki kez yazılmış`);
      adlar.add(k.ad);
    }
    if (!adlar.size) throw new Error('En az bir kişi yazın');
    const tatiller = new Set(girdi.tatiller || []);
    const turler = [null];
    for (let g = 1; g <= son; g++) turler.push(gunTuru(yil, ay, g, tatiller));
    const oncekiSonGun = gunSayisi(ay === 1 ? yil - 1 : yil, ay === 1 ? 12 : ay - 1);
    return { son, turler, oncekiSonGun, bosluk: girdi.bosluk ?? 1 };
  }

  const ihtiyacSayisi = (girdi, grup, tur) => {
    const i = girdi.ihtiyac?.[grup] || { hafta: 1, tatil: 1 };
    return tur === 'hafta' || tur === 'cuma' ? i.hafta : i.tatil;
  };

  /* Bir grubun nöbetlerini dağıtır. Kural: olmaz günü, ara günü ve hedef üst sınırı asla çiğnenmez. */
  function grupDagit(girdi, bilgi, grup, kisiler, rnd) {
    const { son, turler, oncekiSonGun, bosluk } = bilgi;
    const n = kisiler.length;
    const olmaz = kisiler.map((k) => new Set(k.olmaz || []));
    const ister = kisiler.map((k) => new Set(k.ister || []));
    const onceki = kisiler.map((k) => (k.oncekiSon ? k.oncekiSon - oncekiSonGun : null));

    const yuvalar = []; // { gun, kisi: -1 | indis, sabit }
    for (let g = 1; g <= son; g++) {
      const sabitler = (girdi.kilitli?.[g] || []).map((ad) => kisiler.findIndex((k) => k.ad === ad)).filter((i) => i >= 0);
      for (const i of sabitler) yuvalar.push({ gun: g, kisi: i, sabit: true });
      for (let s = sabitler.length; s < ihtiyacSayisi(girdi, grup, turler[g]); s++) yuvalar.push({ gun: g, kisi: -1, sabit: false });
    }

    const gunleri = kisiler.map(() => new Set());
    for (const y of yuvalar) if (y.kisi >= 0) gunleri[y.kisi].add(y.gun);

    const hedefli = kisiler.map((k) => (Number.isInteger(k.hedef) ? k.hedef : null));
    const serbest = hedefli.filter((h) => h === null).length;
    const kalan = yuvalar.length - hedefli.reduce((t, h) => t + (h ?? 0), 0);
    const pay = hedefli.map((h) => h ?? Math.max(0, kalan) / Math.max(1, serbest));

    const toplamTur = (liste) => yuvalar.filter((y) => liste.includes(turler[y.gun])).length;
    const sepetler = [
      { turler: ['cumartesi', 'pazar', 'tatil'], agirlik: 8 },
      { turler: ['cuma'], agirlik: 3 },
      { turler: ['cumartesi'], agirlik: 2 },
      { turler: ['pazar'], agirlik: 2 },
      { turler: ['tatil'], agirlik: 2 },
    ].map((s) => ({ ...s, oran: toplamTur(s.turler) / Math.max(1, yuvalar.length) }));

    function uygun(i, g) {
      if (olmaz[i].has(g) || gunleri[i].has(g)) return false;
      if (hedefli[i] !== null && gunleri[i].size >= hedefli[i]) return false;
      for (let a = 1; a <= bosluk; a++) if (gunleri[i].has(g - a) || gunleri[i].has(g + a)) return false;
      return onceki[i] === null || g - onceki[i] > bosluk;
    }

    function kisiBedeli(i) {
      const gunler = [...gunleri[i]].sort((a, b) => a - b);
      const adet = gunler.length;
      let b = (hedefli[i] !== null ? 100 : 12) * (adet - pay[i]) ** 2;
      for (const s of sepetler) {
        let var_ = 0;
        for (const g of gunler) if (s.turler.includes(turler[g])) var_++;
        b += s.agirlik * (var_ - pay[i] * s.oran) ** 2;
      }
      let onc = onceki[i];
      for (const g of gunler) {
        if (onc !== null) b += 12 / (g - onc) ** 2; // nöbetler aya yayılsın
        onc = g;
        if (ister[i].has(g)) b -= 15;
      }
      return b;
    }

    const bedel = kisiler.map((_, i) => kisiBedeli(i));
    const BOS = 2000;
    const dene = (yuva, yeni) => {
      const eski = yuva.kisi;
      if (eski >= 0) gunleri[eski].delete(yuva.gun);
      yuva.kisi = yeni;
      if (yeni >= 0) gunleri[yeni].add(yuva.gun);
    };
    const serbestYuvalar = yuvalar.filter((y) => !y.sabit);
    if (!serbestYuvalar.length) return yuvalar;

    let toplam = bedel.reduce((t, x) => t + x, 0) + BOS * yuvalar.filter((y) => y.kisi < 0).length;
    let enIyi = toplam;
    let enIyiHal = yuvalar.map((y) => y.kisi);
    const ADIM = 60000;
    const sec = (m) => Math.floor(rnd() * m);

    for (let adim = 0; adim < ADIM; adim++) {
      const sicaklik = 40 * (1 - adim / ADIM) ** 3 + 0.01;
      const y = serbestYuvalar[sec(serbestYuvalar.length)];
      const degisen = []; // [yuva, eskiKisi]
      const koy = (yuva, yeni) => { degisen.push([yuva, yuva.kisi]); dene(yuva, yeni); };

      if (rnd() < 0.5 || y.kisi < 0) {
        const aday = sec(n);
        if (aday === y.kisi) continue;
        if (y.kisi < 0 && !uygun(aday, y.gun) && !olmaz[aday].has(y.gun) && !gunleri[aday].has(y.gun)) {
          // Onarım: adayın çakışan nöbetini boşalt, bu boşluğu doldur.
          const engel = serbestYuvalar.find((z) => z.kisi === aday && (Math.abs(z.gun - y.gun) <= bosluk || (hedefli[aday] !== null)));
          if (!engel) continue;
          koy(engel, -1);
        }
        if (!uygun(aday, y.gun)) { geriAl(degisen); continue; }
        koy(y, aday);
      } else { // iki günün nöbetçilerini değiştir
        const z = serbestYuvalar[sec(serbestYuvalar.length)];
        if (z.kisi < 0 || z.kisi === y.kisi || z.gun === y.gun) continue;
        const a = y.kisi;
        const b = z.kisi;
        koy(y, -1);
        koy(z, -1);
        if (!uygun(b, y.gun)) { geriAl(degisen); continue; }
        koy(y, b);
        if (!uygun(a, z.gun)) { geriAl(degisen); continue; }
        koy(z, a);
      }

      const kisilerDegisen = new Set();
      let bosFarki = 0;
      for (const [yuva, eski] of degisen) {
        if (eski >= 0) kisilerDegisen.add(eski);
        if (yuva.kisi >= 0) kisilerDegisen.add(yuva.kisi);
      }
      const ilkHal = new Map();
      for (const [yuva, eski] of degisen) if (!ilkHal.has(yuva)) ilkHal.set(yuva, eski);
      for (const [yuva, eski] of ilkHal) bosFarki += (yuva.kisi < 0) - (eski < 0);
      let fark = BOS * bosFarki;
      const yeniBedel = [];
      for (const i of kisilerDegisen) {
        const b = kisiBedeli(i);
        yeniBedel.push([i, b]);
        fark += b - bedel[i];
      }
      if (fark <= 0 || rnd() < Math.exp(-fark / sicaklik)) {
        for (const [i, b] of yeniBedel) bedel[i] = b;
        toplam += fark;
        if (toplam < enIyi - 1e-9) {
          enIyi = toplam;
          enIyiHal = yuvalar.map((x) => x.kisi);
        }
      } else geriAl(degisen);
    }

    function geriAl(degisen) {
      for (let k = degisen.length - 1; k >= 0; k--) dene(degisen[k][0], degisen[k][1]);
      degisen.length = 0;
    }

    yuvalar.forEach((y, k) => (y.kisi = enIyiHal[k]));
    return yuvalar;
  }

  function gruplar(girdi) {
    const m = new Map();
    for (const k of girdi.kisiler) {
      if (!m.has(grupAdi(k))) m.set(grupAdi(k), []);
      m.get(grupAdi(k)).push(k);
    }
    return m;
  }

  function dagit(girdi) {
    const bilgi = hazirla(girdi);
    const rnd = rastgele(girdi.tohum ?? 1);
    const gunler = {};
    for (let g = 1; g <= bilgi.son; g++) gunler[g] = [];
    for (const [grup, kisiler] of gruplar(girdi)) {
      for (const y of grupDagit(girdi, bilgi, grup, kisiler, rnd)) {
        if (y.kisi >= 0) gunler[y.gun].push(kisiler[y.kisi].ad);
      }
    }
    return gunler;
  }

  /* Elle yapılan değişiklikler dahil listeyi kurallara göre denetler. */
  function denetle(girdi, gunler) {
    const bilgi = hazirla(girdi);
    const sorunlar = [];
    for (const [grup, kisiler] of gruplar(girdi)) {
      for (let g = 1; g <= bilgi.son; g++) {
        const varOlan = (gunler[g] || []).filter((ad) => kisiler.some((k) => k.ad === ad)).length;
        const gereken = ihtiyacSayisi(girdi, grup, bilgi.turler[g]);
        if (varOlan < gereken) sorunlar.push({ gun: g, metin: `${grup ? grup + ': ' : ''}${gereken - varOlan} nöbetçi eksik` });
      }
    }
    for (const k of girdi.kisiler) {
      let onceki = k.oncekiSon ? k.oncekiSon - bilgi.oncekiSonGun : null;
      let adet = 0;
      for (let g = 1; g <= bilgi.son; g++) {
        const kac = (gunler[g] || []).filter((ad) => ad === k.ad).length;
        if (!kac) continue;
        adet += kac;
        if (kac > 1) sorunlar.push({ gun: g, metin: `${k.ad} aynı güne iki kez yazılmış` });
        if ((k.olmaz || []).includes(g)) sorunlar.push({ gun: g, metin: `${k.ad} bu gün nöbet tutamaz` });
        if (onceki !== null && g - onceki <= bilgi.bosluk) sorunlar.push({ gun: g, metin: `${k.ad} için dinlenme arası çok kısa` });
        onceki = g;
      }
      if (Number.isInteger(k.hedef) && adet !== k.hedef) sorunlar.push({ gun: 0, metin: `${k.ad}: hedef ${k.hedef} nöbet, listede ${adet}` });
    }
    return sorunlar.sort((a, b) => a.gun - b.gun);
  }

  function ozet(girdi, gunler) {
    const bilgi = hazirla(girdi);
    return girdi.kisiler.map((k) => {
      const s = { ad: k.ad, grup: grupAdi(k), toplam: 0, hafta: 0, cuma: 0, cumartesi: 0, pazar: 0, tatil: 0, istenen: (k.ister || []).length, karsilanan: 0 };
      for (let g = 1; g <= bilgi.son; g++) {
        if (!(gunler[g] || []).includes(k.ad)) continue;
        s.toplam++;
        s[bilgi.turler[g]]++;
        if ((k.ister || []).includes(g)) s.karsilanan++;
      }
      return s;
    });
  }

  /* Bir kişinin nöbet günlerini takvime eklenebilen .ics metnine çevirir (tüm gün etkinlikleri). */
  function takvim(yil, ay, ad, liste) {
    const tarih = (g) => new Date(Date.UTC(yil, ay - 1, g)).toISOString().slice(0, 10).replace(/-/g, '');
    const kacir = (m) => m.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
    // Satırlar 75 baytı geçmesin (RFC 5545); Türkçe harf ortadan bölünmez.
    const katla = (satir) => {
      let cikti = '';
      let bayt = 0;
      for (const h of satir) {
        const n = new TextEncoder().encode(h).length;
        if (bayt + n > 73) { cikti += '\r\n '; bayt = 1; }
        cikti += h;
        bayt += n;
      }
      return cikti;
    };
    const gunler = Object.keys(liste).map(Number).filter((g) => liste[g].includes(ad)).sort((a, b) => a - b);
    const satirlar = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//nobet-yaz//TR'];
    for (const g of gunler) {
      satirlar.push('BEGIN:VEVENT', `UID:${tarih(g)}-${encodeURIComponent(ad)}@nobet-yaz`, `DTSTAMP:${tarih(1)}T000000Z`,
        `DTSTART;VALUE=DATE:${tarih(g)}`, `DTEND;VALUE=DATE:${tarih(g + 1)}`, `SUMMARY:${kacir(`Nöbet: ${ad}`)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT');
    }
    satirlar.push('END:VCALENDAR');
    return gunler.length ? `${satirlar.map(katla).join('\r\n')}\r\n` : '';
  }

  const api = { dagit, denetle, ozet, gunleriCoz, gunSayisi, gunTuru, sabitTatiller, takvim };
  if (typeof module !== 'undefined') module.exports = api;
  else (root.NY = root.NY || {}).dagit = api;
})(this);
