# Nöbet Yaz

Aylık nöbet listesini birkaç saniyede, hafta sonlarını ve tatilleri eşit dağıtarak yazar.
Hastane asistanları, hemşire ekipleri, okullar, eczaneler, güvenlik ekipleri için.
Üyelik, kurulum ve sunucu yok: isimler yalnızca sizin tarayıcınızda kalır.

**[Hemen kullan](https://z00mggwp.github.io/nobet-yaz/)** · [örnekle dene](https://z00mggwp.github.io/nobet-yaz/#ornek)

![Örnek nöbet listesi](docs/ekran.png)

## Neler yapar

- İzinli olunan günlere nöbet yazmaz, istenen günleri gözetir
- İki nöbet arasında en az 0–3 gün bırakır; geçen ayın son nöbetini de hesaba katar
- Toplam, hafta sonu, cuma ve tatil nöbetlerini dengeler
- Kişiye özel nöbet sayısı ("bu ay 2 tutacak")
- Gruplar: ör. her gün bir asistan **ve** bir uzman
- Listeyi elle değiştirin: değiştirdiğiniz nöbet sabitlenir, kalanı yeniden dağıtılır
- Excel, yazdır/PDF, metin olarak kopyalama, yedek alma
- Herkes için telefon takvimine eklenebilen `.ics` dosyası

## Kurallar nasıl işler

"Nöbet tutamaz" günü, dinlenme arası ve kişiye verilen nöbet sayısı **asla aşılmaz**. Bunlarla bir gün
doldurulamıyorsa o gün boş bırakılır ve nedeni listenin üstünde yazar. Eşitlik ise hedeftir: kurallar
sıkıysa birkaç nöbetlik fark kalabilir; "Kim kaç nöbet tutuyor?" tablosundan kontrol edin.

Arama rastgele adımlarla ilerler; mümkün olan en iyi listeyi bulduğunu garanti etmez. Beğenmezseniz
"Listeyi oluştur" düğmesine yeniden basın.

Uzun izindeki kişiye de eşit sayıda nöbet yazılmaya çalışılır. Daha az tutacaksa "Kaç nöbet" alanını doldurun.
Arife gibi yarım günler ayrı sayılmaz.

## Çevrimdışı

Depoyu indirip `index.html` dosyasını açın.

## Geliştirme

Bağımlılık yoktur. Node 22 ve üstü ile `npm test`.

## Lisans

MIT
