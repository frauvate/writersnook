# WritersNook

Kişisel kullanım için, verileri tamamen bilgisayarda tutan bir masaüstü yazar yardımcısı.

> **Durum:** proje, hikaye ve bölüm yazma çalışıyor: otomatik kayıt, günlük yedek, çöp kutusu. Karakterler, mekanlar ve wiki de hazır. Sıradaki aşama metin içi @ bağlantıları.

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
