'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const D = require('../src/dagit.js');

const adlar = ['Ayşe', 'Bora', 'Ceren', 'Deniz', 'Emre', 'Fulya'];
const girdi = (ek = {}) => ({ yil: 2027, ay: 1, tatiller: [1], kisiler: adlar.map((ad) => ({ ad })), ...ek });
const fark = (o, a) => Math.max(...o.map((x) => x[a])) - Math.min(...o.map((x) => x[a]));
const haftaSonu = (o) => o.map((x) => ({ n: x.cumartesi + x.pazar + x.tatil }));

test('her gün dolar, arka arkaya nöbet olmaz', () => {
  const g = girdi();
  const l = D.dagit(g);
  assert.equal(Object.keys(l).length, 31);
  assert.deepEqual(D.denetle(g, l), []);
});

test('toplam ve hafta sonu nöbetleri dengeli', () => {
  const g = girdi();
  const o = D.ozet(g, D.dagit(g));
  assert.ok(fark(o, 'toplam') <= 1, JSON.stringify(o));
  assert.ok(fark(haftaSonu(o), 'n') <= 1, JSON.stringify(o));
  assert.ok(fark(o, 'cuma') <= 1);
});

test('tutamayacağı güne yazılmaz, istediği güne yazılmaya çalışılır', () => {
  const g = girdi();
  g.kisiler[0].olmaz = D.gunleriCoz('1-15', 31);
  g.kisiler[1].ister = [9, 23];
  const l = D.dagit(g);
  for (let i = 1; i <= 15; i++) assert.ok(!l[i].includes('Ayşe'));
  assert.ok(l[9].includes('Bora') && l[23].includes('Bora'));
  assert.deepEqual(D.denetle(g, l), []);
});

test('hedef sayı tutulur', () => {
  const g = girdi();
  g.kisiler[0].hedef = 2;
  g.kisiler[1].hedef = 0;
  const o = D.ozet(g, D.dagit(g));
  assert.equal(o[0].toplam, 2);
  assert.equal(o[1].toplam, 0);
});

test('gruplar ayrı ayrı doldurulur', () => {
  const g = girdi({
    kisiler: [...adlar.map((ad) => ({ ad, grup: 'Asistan' })), ...['Gül', 'Hakan', 'Irmak'].map((ad) => ({ ad, grup: 'Uzman' }))],
    ihtiyac: { Asistan: { hafta: 1, tatil: 2 }, Uzman: { hafta: 1, tatil: 1 } },
  });
  const l = D.dagit(g);
  assert.deepEqual(D.denetle(g, l), []);
  assert.equal(l[2].length, 3); // 2 Ocak 2027 cumartesi
  assert.equal(l[4].length, 2); // pazartesi
});

test('iki gün ara ve geçen ayın son nöbeti', () => {
  const g = girdi({ bosluk: 2 });
  g.kisiler[2].oncekiSon = 31;
  const l = D.dagit(g);
  assert.ok(!l[1].includes('Ceren') && !l[2].includes('Ceren'));
  assert.deepEqual(D.denetle(g, l), []);
});

test('imkânsız kural çiğnenmez, boş gün bildirilir', () => {
  const g = girdi({ kisiler: [{ ad: 'Ayşe' }, { ad: 'Bora', olmaz: [5] }] });
  g.kisiler[0].olmaz = [5];
  const l = D.dagit(g);
  assert.deepEqual(l[5], []);
  const s = D.denetle(g, l);
  assert.ok(s.some((x) => x.gun === 5 && /eksik/.test(x.metin)));
  assert.ok(s.every((x) => /eksik/.test(x.metin)), JSON.stringify(s));
});

test('tam sığan sıkı kurallarda boş gün kalmaz', () => {
  const g = girdi({ kisiler: [{ ad: 'Ayşe' }, { ad: 'Bora' }] });
  assert.deepEqual(D.denetle(g, D.dagit(g)), []);
});

test('sabitlenen nöbet yerinde kalır ve aynı tohum aynı listeyi verir', () => {
  const g = girdi({ kilitli: { 10: ['Emre'], 11: ['Fulya'] }, tohum: 7 });
  const l = D.dagit(g);
  assert.deepEqual(l[10], ['Emre']);
  assert.deepEqual(l[11], ['Fulya']);
  assert.deepEqual(D.dagit(g), l);
  assert.notDeepEqual(D.dagit({ ...g, tohum: 8 }), l);
});

test('gün aralığı ve hatalar', () => {
  assert.deepEqual(D.gunleriCoz('3, 5 10-12', 31), [3, 5, 10, 11, 12]);
  assert.throws(() => D.gunleriCoz('40', 31), /yok/);
  assert.throws(() => D.gunleriCoz('pazar', 31), /değil/);
  assert.throws(() => D.dagit(girdi({ kisiler: [{ ad: 'A' }, { ad: 'A' }] })), /iki kez/);
  assert.equal(D.gunSayisi(2028, 2), 29);
  assert.deepEqual(D.sabitTatiller(2027, 10), [29]);
});
