# WritersNook

Kişisel kullanım için, verileri tamamen bilgisayarda tutan bir masaüstü yazar yardımcısı.

> **Durum:** proje, hikaye ve bölüm yazma çalışıyor: otomatik kayıt, günlük yedek, çöp kutusu. Karakterler, mekanlar, wiki, metin içi @ bağları ve ilişkiler de hazır. Sıradaki aşama arama, sürüm geçmişi ve dışa aktarma.

## Hedeflenen özellikler

- Birden fazla proje, her projede birden fazla hikaye ve sıralanabilir bölümler
- Otomatik kaydeden, dikkat dağıtmayan bir editör
- Karakter ve mekan arşivi
- Büyü sistemi, dil, kültür ve tarih gibi konular için wiki
- Hikaye, bölüm, karakter ve mekanlar ile wiki arasında bağlantılar
- Kenar notları, arama, sürüm geçmişi, yedekleme ve dışa aktarma

Yol haritası ve teknik kararlar: [PLAN.md](PLAN.md). Tasarım kuralları: [DESIGN.md](DESIGN.md)

## Çalıştırma

Node.js 22.12 veya üstü gerekir.

| Komut | Ne yapar |
|---|---|
| `npm install` | Bağımlılıkları kurar (bir kez) |
| `npm run dev` | Uygulamayı geliştirme modunda açar |
| `npm run typecheck` | Tip kontrolü |
| `npm test` | Birim testleri |
| `npm run test:e2e` | Uygulamayı derler ve gerçek pencerede dener |

## Menüler

- En solda projeler, yanında açık projenin hikayeleri, bölümleri, karakterleri, mekanları ve wikisi durur.
- Üst çubuğun solundaki iki düğme veya `Ctrl+1` ve `Ctrl+2` menüleri açıp kapatır.

## Görseller

- Kitaplıkta projenin altındaki **Kapak**, kayıt sayfalarında görselin kendisi görsel ekler veya düzenler.
- Kırpma özgün dosyayı değiştirmez, kadrajı sonradan yeniden ayarlayabilirsin.

## Metinde bağ kurma

- `@` yaz, adın başını yaz, ok tuşları ve Enter ile seç. Ekleri hemen arkasına yazabilirsin.
- Yazılmış bir sözcüğü bağlamak için seçip **Bağ** düğmesine bas.
- Bağın üzerine gelince görselli önizlemesi, Ctrl ile tıklayınca sayfası açılır.
- Kaydın adını değiştirmek metindeki yazıyı değiştirmez, bağ korunur.

## Bölüm açılışı

- Bölüm adının üstündeki **Görsel ekle** ile yatay bir görsel koyabilirsin.
- Bir paragrafın ilk harfine çift tıklayınca harf büyür, yeniden çift tıklayınca eski haline döner. Üst çubuktaki **Baş harf** aynı işi yapar. Yeni bölümler büyük harfle başlar.

## Graf

- İkinci menünün altındaki **Graf**, karakter, mekan, wiki ve bölümlerin nasıl bağlandığını çizer.
- Tıklayınca bağları, çift tıklayınca sayfası açılır. Sürükleyerek yerlerini değiştirebilirsin, düzen hatırlanır.

## Klasörler

| Yol | İçerik |
|---|---|
| `src/main/` | Pencere, veritabanı ve dosya erişimi |
| `src/preload/` | Arayüz ile main process arasındaki köprü |
| `src/renderer/` | Arayüz |
| `src/shared/` | Ortak tipler |
| `tests/` | Testler |
| `design/` | İlk ekran taslakları (referans) |

## Veriler

Her şey tek bir SQLite dosyasında durur, hiçbir içerik internete gönderilmez.

- Geliştirme modunda: `%APPDATA%\WritersNook-dev\writersnook.db`
- Kurulu uygulamada (kurulum dosyası Faz 4'te): `%APPDATA%\WritersNook\writersnook.db`

Karakter ve mekan görselleri yanındaki `images` klasörüne kopyalanır. Günlük yedek bu klasörü **içermez**, ama uygulama oradan hiçbir görseli silmez. Bilgisayar değiştirirken iki klasörü ve veritabanını birlikte kopyala.

Yanındaki `backups` klasöründe günlük kopyalar (`gunluk-*.db`, son 14 gün) ve şema güncellemelerinden önce alınan kopyalar durur.

**Yedekten dönmek için:** uygulamayı kapat, `writersnook.db` ile varsa `writersnook.db-wal` ve `writersnook.db-shm` dosyalarını başka bir klasöre taşı, seçtiğin yedeği aynı yere kopyalayıp adını `writersnook.db` yap.
