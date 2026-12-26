# WritersNook: Plan

Durum: **Faz 4 (rahatlık) sürüyor.** Arama, notlar ve dışa aktarma bitti.

## Amaç

Tek kişilik, tamamen lokal çalışan bir masaüstü yazar yardımcısı. Birden fazla hikayeyi, bölümlerini, karakterlerini ve mekanlarını tek yerde tutar ve bunları birbirine bağlar.

**Kapsam dışı:** kullanıcı hesabı, bulut senkronizasyonu, ortak çalışma, mobil sürüm.

## Yapı

**Proje → Hikaye → Bölüm.** Her proje ayrı bir dünyadır. Karakterler, mekanlar ve wiki projeye aittir ve o projenin bütün hikayelerinde ortaktır. Projeler birbirinin içeriğini görmez.

`design/` klasöründeki taslaklar yerleşim ve fikir referansıdır. İlk web prototipi silindi.

## Teknik kararlar

| Konu | Öneri | Neden |
|---|---|---|
| Masaüstü | Electron | Node zaten kurulu. Tauri daha küçük olurdu ama Rust kurulumu ister |
| Arayüz | React + TypeScript + Vite | Birbirine bağlı ekranları yönetmek kolaylaşır |
| Editör | TipTap | @bahsetme ve kenar notu gibi özel öğeleri destekler |
| Veri | SQLite (`node:sqlite`) | İlişkiler ve arama için uygun, tek dosya, ayrıca derleme gerektirmez |
| Stil | CSS değişkenleri | Font ve renk tek dosyadan değişir |

## Veri modeli

- **projects**: ad, açıklama
- **stories**: proje, başlık, özet
- **chapters**: hikaye, başlık, sıra, içerik (TipTap JSON), düz metin, durum, kelime sayısı
- **entries**: karakter, mekan ve wiki sayfası aynı tablodadır (`kind`): proje, ad, kısa tanım (rol, atmosfer), kategori, görsel, üst kayıt (şehir > ev > oda), zengin metin içerik
- **notes**: bölüm, kayıt veya hikaye, bağlandığı yazı, içerik. Metindeki yeri, metnin içindeki işarettedir
- **chapter_versions**: bölümün eski sürümleri

Bağlantılar:

- **story_entries**: bir kayıt, projedeki birden fazla hikayede yer alabilir
- **chapter_mentions**, **entry_mentions**: metindeki @ bağları. Asıl kaynak metindir, her kayıtta yeniden çıkarılır
- **relations**: karakter-karakter ve karakter-mekan ilişkisi. İki tarafın etiketi ayrı tutulur (babası / kızı)

## Kararlar

- **2026-12-26:** Web uygulaması ve Supabase değerlendirildi, vazgeçildi. Uygulama masaüstünde, veriler lokal kalıyor.

## Ekranlar

Bütün ekranlar aynı pencerededir: solda projeler menüsü, yanında projenin içindekiler menüsü, sağda açık sayfa. Menüler açılıp kapanabilir.

1. **Kitaplık**: bütün projeler
2. **Hikaye**: özet, bölüm listesi, o hikayenin karakterleri ve mekanları
3. **Editör**: ortada sayfa, sağda kenar notları, odak modu, kelime sayısı
4. **Karakterler**: kart galerisi ve detay sayfası (ilişkiler, geçtiği bölümler)
5. **Mekanlar**: kart galerisi ve detay sayfası (alt mekanlar, geçtiği bölümler)
6. **Wiki**: kategorilere ayrılmış, birbirine bağlanan sayfalar
7. **Graf**: karakter, mekan, wiki ve bölümler arasındaki bağların çizimi
8. **Arama** ve **Ayarlar** (tema, yedekleme)

## Fazlar

### Faz 0: İskelet
- [x] Electron + React + TypeScript kurulumu, güvenli IPC köprüsü
- [x] SQLite bağlantısı ve şema sürümleme
- [x] Tasarım değişkenleri ve ana yerleşim

**Bitti sayılır:** pencere açılıyor, bir kayıt uygulama kapanıp açılınca duruyor.

### Faz 1: Yazma
- [x] Hikaye ekleme, düzenleme, silme
- [x] Bölüm ekleme, sıralama, silme
- [x] Editör, güvenilir otomatik kayıt, kelime sayısı
- [x] Otomatik günlük yedek (son 14 gün)
- [x] Çöp kutusu ve geri getirme (kalıcı silme yok)

**Bitti sayılır:** gerçek bir hikaye uygulamada güvenle yazılabiliyor.

### Faz 2: Karakterler, mekanlar ve wiki
- [x] Galeriler, detay sayfaları, lokal görsel yükleme
- [x] Hikayelere bağlama
- [x] Wiki sayfaları ve kategoriler

### Faz 3: Bağlantılar
- [x] Editörde @ ile karakter, mekan ve wiki sayfası ekleme
- [x] "Geçtiği bölümler" listeleri
- [x] Karakter ilişkileri, karakter-mekan bağları
- [x] Graf: ilişkiler, @ bağları ve üst sayfalar tek çizimde
- [x] Bölüm görseli, isteğe bağlı büyük baş harf, yatay mekan görselleri

### Faz 4: Rahatlık
- [x] Kenar notları: bölüm, karakter, mekan, wiki ve hikaye sayfalarında
- [x] Bütün içerikte ve açık sayfada arama
- [x] Word ve PDF olarak dışa aktarma
- [ ] Odak modu
- [ ] Sürüm geçmişi
- [ ] Markdown olarak dışa aktarma
- [ ] Windows kurulum dosyası
- [ ] Yedekten geri yükleme ekranı

**Sonraki fikirler:** zaman çizelgesi, ilişki haritası, günlük yazma hedefi.

## Tasarım

Karar ve kurallar [DESIGN.md](DESIGN.md) içinde.
