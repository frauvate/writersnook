# WritersNook

Tek kullanıcılı, lokal çalışan masaüstü yazar yardımcısı. Kullanıcıyla Türkçe konuş. Arayüz metinleri, hata iletileri ve README İngilizce; kod ve tanımlayıcılar İngilizce; yorumlar ve diğer belgeler Türkçe.

Kapsam, veri modeli ve fazlar `PLAN.md` içinde. İşe başlamadan oku, biten maddeleri işaretle, sonraki fazın işlerini kendiliğinden ekleme.

## Durum

Electron + React + TypeScript (electron-vite), `node:sqlite`, TipTap.

Komutlar: `npm run dev`, `npm run typecheck`, `npm test`, `npm run test:e2e` (derler, gerçek pencereyi açar, `SCREENSHOT_DIR` verilirse ekran görüntüsü alır). Değişiklikten sonra son üçünü çalıştır.

- Yeni bir IPC çağrısı: `src/shared/api.ts` içindeki `Stores` tipine ve `methods` listesine, sonra `src/main/db/` içine eklenir. Yeni bir store ayrıca `src/main/index.ts` içinde kaydedilir. Main `Result` döndürür, renderer `unwrap` ile açar.
- Yapı: Proje → Hikaye → Bölüm. Karakter, mekan ve wiki projeye aittir, hikayeler arasında paylaşılır.
- Karakter, mekan ve wiki tek yapıdır (`entries`, `kind`). Arayüz farkları `src/renderer/src/entries.ts` içinde, tür başına ayrı ekran yazma.
- Pencere düzeni `App.tsx` içinde: `ProjectsPane`, `Outline`, açık sayfa. Açık sayfa `nav.ts` içindeki `Place` ile belirlenir ve yalnızca `go()` ile değişir. Sayfa araçları `Topbar` ile üst çubuğa konur.
- Menüler `useLive` ile kendini yeniler. Editöre verilen içeriği `useLive` ile yükleme, yazılanın üzerine gelir.
- `design/`: salt okunur referans. Yerleşim fikirlerini al, **renkleri ve fontları alma**.

## Kurallar

**Kullanıcının yazıları her şeyden önemli**
- Okuma hatasını asla boş veri gibi ele alma. Hatayı göster ve üzerine yazma.
- Otomatik kayıt `src/renderer/src/editor/autosave.ts` içinde. Açık editörden çıkaran her yol önce `flushActive()` bekler, hata varsa çıkmaz. Uygulama kapanışı da aynı yolu kullanır.
- TipTap tanımadığı içeriği sessizce atar. İçeriği editöre vermeden önce `contentProblem()` ile kontrol et. Kayıtlı bölümlerde kullanılan bir uzantıyı kaldırma.
- Şema değişikliği `src/main/db/migrations.ts` sonuna yeni öğe ekleyerek yapılır, eskiler değiştirilmez. Yedek otomatik alınır.
- Silme onay ister ve satırı silmek yerine `deleted_at` yazar.
- Testlerde ve denemelerde gerçek kullanıcı veritabanını kullanma, geçici bir dosya aç (`WRITERSNOOK_DATA_DIR`).

**Lokal ve çevrimdışı**
- Çalışma anında ağ isteği yok: CDN, uzak font, uzak görsel, telemetri kullanma. Fontları ve ikonları uygulamayla paketle. Chromium yazım denetimi sözlük indirdiği için kapalı, açma.
- Görseller `images` klasörüne rastgele adla kopyalanır, veritabanında yalnızca dosya adı durur ve `nook-image:` şemasıyla gösterilir. Dosyalar silinmez, eski yedekler onlara ihtiyaç duyabilir.
- Kırpma dosyayı değiştirmez: `image_crop` sütununda oran olarak durur, `PictureImage` ile gösterilir. Görseli başka yolla gösterme, kırpma atlanır.

**Electron**
- `contextIsolation` açık, `nodeIntegration` kapalı.
- Veritabanı ve dosya erişimi yalnızca main process'te. Renderer, preload üzerinden dar ve tipli bir API kullanır.

**Veri**
- Bağlantılar kimlik (id) ile kurulur, isimle değil. İsim değişince bağlantı bozulmamalı.
- Metin içi bağ bir işarettir (`EntryLink`, `entryId`), ayrı bir düğüm değildir: ad düz yazı kalır ki ek alabilsin. Bahsetme tabloları metinden türetilir, elle yazılmaz.
- Kenar notu da bir işarettir (`NoteMark`, `noteId`). Not silinince işaret metinde kalır ama görünmez, geri getirince yeri hazırdır.
- Arama metinleri `findMatches()` ile tarar, SQL ile arama yapma. Notlar ve metin ayrı `Autosave` kullanır, `flushActive()` ikisini de bekler.
- Dışa aktarma `src/main/export/` içinde: `source.ts` toplar, `html.ts` (PDF) ve `word.ts` biçimler. Editöre yeni bir düğüm türü eklersen ikisine de ekle, tanımadıkları içerikte hata verirler.
- Büyük baş harf paragrafın `dropCap` özelliğidir, harf metinden ayrılmaz.
- Bölüm içeriğinin asıl kaynağı TipTap JSON'dur. Düz metin, kelime sayısı ve bahsetmeler ondan türetilir.
- Yazılan metin Türkçe de İngilizce de olabilir. Büyük harfe çevirme ve küçük büyük harf dizgisi için dili `languageOf()` ile bul, sabit dil yazma.
- Türkçe harflere dikkat: küçük harfe çevirirken `toLocaleLowerCase('tr')`, sıralarken `localeCompare(x, 'tr')` kullan. SQLite'ın kendi büyük/küçük harf dönüşümü `I/ı` ve `İ/i` için yeterli değil.

**Tasarım**
- Arayüze dokunmadan önce `DESIGN.md` dosyasını oku ve uy. Değerler `src/renderer/src/styles/tokens.css` içinde, bileşenlere sabit renk veya font yazma.
- Kural değişirse `DESIGN.md` aynı değişiklikte güncellenir.
- Değişiklikten sonra ekran görüntülerine bak.
