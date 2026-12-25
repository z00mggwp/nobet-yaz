'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { takvim } = require('../src/dagit.js');

test('takvim dosyası yalnızca o kişinin günlerini tüm gün olarak yazar', () => {
  const ics = takvim(2027, 1, 'Ayşe, Y.', { 31: ['Ayşe, Y.'], 2: ['Bora'], 5: ['Bora', 'Ayşe, Y.'] });
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(ics, /DTSTART;VALUE=DATE:20270131\r\nDTEND;VALUE=DATE:20270201\r\n/);
  assert.match(ics, /SUMMARY:Nöbet: Ayşe\\, Y\./);
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
});

test('uzun ad satırları katlanır, nöbeti olmayana dosya üretilmez', () => {
  const ad = 'Ğ'.repeat(120);
  for (const satir of takvim(2027, 1, ad, { 1: [ad] }).split('\r\n')) assert.ok(Buffer.byteLength(satir) <= 75, satir);
  assert.equal(takvim(2027, 1, 'Kimse', { 1: ['Bora'] }), '');
});
