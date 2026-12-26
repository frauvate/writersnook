---
name: WritersNook
description: Karanlık, gotik ve sessiz bir yazı masası
colors:
  bg: "#0b0909"
  bg-sunken: "#060505"
  bg-raised: "#151010"
  line: "#33211f"
  line-strong: "#7d5a56"
  ink: "#ddd3c7"
  ink-muted: "#a3958a"
  blood-deep: "#3a090c"
  blood: "#7a1116"
  blood-bright: "#a81c22"
  blood-text: "#e04444"
  on-blood: "#f3e7dc"
typography:
  wordmark: { fontFamily: "Grenze Gotisch", fontSize: "3rem", fontWeight: 500, lineHeight: 1 }
  headline: { fontFamily: "STIX Two Text", fontSize: "2.25rem", fontWeight: 500, lineHeight: 1.2 }
  title: { fontFamily: "STIX Two Text", fontSize: "1.375rem", fontWeight: 500, lineHeight: 1.25 }
  prose: { fontFamily: "STIX Two Text", fontSize: "1.1875rem", fontWeight: 400, lineHeight: 1.7 }
  body: { fontFamily: "STIX Two Text", fontSize: "1.0625rem", fontWeight: 400, lineHeight: 1.55 }
  label: { fontFamily: "STIX Two Text", fontSize: "0.9375rem", fontWeight: 400, lineHeight: 1.55 }
rounded:
  none: "0px"
spacing: { "1": "4px", "2": "8px", "3": "12px", "4": "16px", "6": "24px", "8": "32px", "12": "48px", "16": "64px" }
components:
  button: { textColor: "{colors.ink}", rounded: "{rounded.none}", padding: "8px 16px" }
  button-primary: { backgroundColor: "{colors.blood}", textColor: "{colors.on-blood}", rounded: "{rounded.none}", padding: "8px 16px" }
  button-primary-hover: { backgroundColor: "{colors.blood-bright}", textColor: "{colors.on-blood}" }
  volume: { backgroundColor: "{colors.blood-deep}", textColor: "{colors.on-blood}", rounded: "{rounded.none}" }
  input: { backgroundColor: "{colors.bg-sunken}", textColor: "{colors.ink}", rounded: "{rounded.none}", padding: "8px 12px" }
---

# Design System: WritersNook

Uygulamadaki değerlerin tek kaynağı `src/renderer/src/styles/tokens.css`. Bu dosya nerede ve neden kullanıldıklarını anlatır. İkisi çelişirse `tokens.css` geçerlidir ve bu dosya düzeltilir.

## Overview

**Creative North Star: "Gece yarısı yazı masası"**

Kapkara bir oda, tek bir sayfa, koyu kırmızı ciltli kitaplar. Karanlık baskındır, kırmızı az ve bilinçli kullanılır, gotik yazı yalnızca birkaç yerde görünür. Yazma sırasında arayüz geri çekilir: ekranda yazıdan daha parlak bir şey olmaz.

## Colors

Siyaha yakın, hafif kırmızıya çalan zeminler ve tek bir vurgu ailesi: kan kırmızısı.

- **bg / bg-sunken / bg-raised:** çalışma alanı / kenar çubuğu ve girdi alanları / pencereler.
- **ink:** ana metin (zeminde 13,4:1). Saf beyaz kullanılmaz.
- **ink-muted:** ikincil metin ve pasif menü (6,8:1). Bundan soluk metin yok.
- **line / line-strong:** ayırıcı çizgi / girdi ve düğme kenarı (3,3:1).
- **blood-deep:** kitap kapağı, hata şeridi.
- **blood / blood-bright:** ana düğme / üzerine gelince ve kapak süsü.
- **blood-text:** siyah üstünde kırmızı metin (4,8:1): seçili menü, bölüm rakamı, hata, imleç, odak halkası.

**Tek Vurgu Kuralı.** İkinci bir vurgu rengi eklenmez. Pembe, bordo-pembe ve mor yok.

**Dolgu ve Metin Kuralı.** `blood` ve `blood-bright` siyah üstünde metin rengi olamaz, okunmaz. Metin için `blood-text` kullanılır.

## Typography

- **STIX Two Text:** Times çizgisinde serif. Arayüz dahil bütün metinler. Sans-serif ve monospace yok.
- **Grenze Gotisch:** yalnızca logo, kitap kapağındaki ve görseli olmayan karakter veya mekandaki baş harf, sayfa başındaki bölüm rakamı.

**Gotik Ölçü Kuralı.** Gotik yazı 3rem altında ve cümle içinde kullanılmaz. Roma rakamı gotikte küçük harfle yazılır (i, ii, iv), büyük "I" harfi "D" gibi okunuyor. Baş harflerde yalnızca "I" STIX ile yazılır (`components/Initial.tsx`). Listelerdeki rakamlar STIX ile, büyük harf (I, II, IV).

**Roman Dizgisi Kuralı.** Bölüm metninde paragraflar arasında boşluk yok, ikinci paragraftan itibaren satır başı 1,5em içeriden başlar. Satır genişliği 34rem, sola hizalı.

Etiketler normal cümle düzeninde yazılır. Tamamı büyük harf ve açık harf aralığı yok. Büyük harfe çevrilecekse `toLocaleUpperCase('tr')`.

## Layout

- Üstte pencere boyunca çubuk, altında üç sütun: projeler (13rem, `bg-sunken`), içindekiler (17rem, `bg-raised`), açık sayfa (`bg`).
- İki menü de üst çubuktaki düğmelerle veya Ctrl+1 ve Ctrl+2 ile açılıp kapanır, tercih hatırlanır. 1100px altında aynı anda tek menü görünür.
- Biçim araçları her zaman üst çubukta durur, menüler açılıp kapanınca yerleri değişmez.
- Sayfa içi kırılmalar pencereye göre değil sayfanın enine göre yapılır (`@container`), çünkü menüler o eni değiştirir.
- Kitaplık en fazla 76rem, listeler 60rem, yazı 34rem.
- Boşluklar 4px katları. Başlığın üstündeki boşluk altındakinden fazladır.
- Hikaye ve bölüm listeleri kart değil, kitaptaki "içindekiler" sayfası gibi çizgilerle ayrılmış satırlardır.
- En küçük pencere 860×600.

## Elevation & Depth

Gölge yok. Derinlik üç zemin tonu ve ince çizgilerle verilir. Pencerelerin arkası %75 siyahla kararır.

## Shapes

Bütün köşeler keskin. Kitap kapağında çift çizgili iç çerçeve, sahne arasında üç küçük baklava. Başka süs eklenmez.

## Components

- **Düğme:** kenarlıklı veya kırmızı dolgulu. Bir ekranda en fazla bir kırmızı düğme (açık pencere hariç). Yazısı ne yapacağını söyler: "Projeyi oluştur", "Tamam" değil.
- **Bağlantı düğmesi:** satır içi ikincil işler (Düzenle, Sil). Soluk metin, üzerine gelince parlar.
- **Cilt:** projeyi temsil eden 5:7 kitap kapağı. Yalnızca projeler için. Kullanıcı görsel seçerse kapağı o kaplar, çerçeve ve baş harf kalkar, ad kapağın altına iner.
- **Kırpma penceresi:** her görsel seçiminden sonra açılır. Oran sabittir (`pictures.ts`, CSS ile aynı): kapak 5:7, karakter 3:4, wiki 4:3, mekan ve bölüm 16:9. Kayıtlı kırpma eski bir orandaysa pencere açılınca yeni orana uydurulur. Çerçevenin dışı %65 kararır. Sürükleme, tekerlek, kaydırıcı ve ok tuşları çalışır. Değiştirme ve kaldırma da buradadır.
- **İçindekiler satırı:** hikaye, bölüm, wiki ve çöp kutusu.
- **Geniş görsel (`Banner`):** mekan sayfasında adın, bölümde Roma rakamının üstünde, yazı sütunu genişliğinde 16:9. Görsel yokken yalnızca "Görsel ekle" bağlantısı durur, boş çerçeve çizilmez.
- **Büyük baş harf:** paragrafın özelliğidir, `STIX Two Text` ile 3.5em, metnin renginde. İlk satır küçük büyük harflerle dizilir. Baştaki tırnak veya konuşma çizgisi büyümez. Gotik yazı kullanılmaz.
- **Galeri:** karakter (3:4) ve mekan (16:9). Kutu yok: görsel, altında ad ve kısa tanım. Görsel yoksa `blood` renginde gotik baş harf. Görsel kartın asıl öğesidir, yazı onu ezmez. Hikaye sayfasında aynı kartın küçüğü kullanılır. Wiki listesinde görsel varsa sağda durur.
- **Kayıt sayfası:** solda ad, kısa tanım ve metin, sağda 18rem bilgi sütunu, en üstünde görsel (wiki dahil). Görsele basınca kırpma penceresi açılır, görsel yoksa önce dosya seçtirir. Sayfa daralınca sütun önce 14rem olur, 42rem altında metnin altına iner.
- **Pencere (dialog):** yalnızca kısa form, kırpma ve silme onayı için. Bölüm oluşturmak pencere açmaz.
- **Menü satırı:** ad ve altında soluk tek satır bilgi. Açık sayfanın satırı `blood-deep` zeminli. Ok yalnızca açıp kapatır, ad sayfasını açar, artı yenisini ekler.
- **Yazı altlığı:** sağ alt köşede soluk kelime sayısı ve okuma süresi (dakikada 200 kelime).
- **Biçim çubuğu:** simge yerine sözcük. "Kalın" kalın, "İtalik" italik yazılır.
- **Simgeler:** 16px, 1,5px çizgi, `components/Icon.tsx` içinde. Emoji veya ok karakteri kullanılmaz.
- **Metin içi bağ:** noktalı, soluk alt çizgi. Metnin rengi değişmez.
- **Yüzen liste:** @ listesi. 18rem, `bg-raised`, ince kenar, gölgesiz ve hareketsiz. Seçili satır `blood` zeminli.
- **Önizleme kartı:** bağın üzerine gelince 350ms sonra açılır, bir kart açıkken diğerine beklemeden geçilir. 22rem; kenardan kenara görsel, altında ad, kısa tanım, tür ve metnin ilk 4 satırı. Fare karta geçebilir, yazmaya başlayınca kapanır. 120ms opaklık dışında hareket yok.
- **Graf:** karakter (3:4) ve mekan (16:9) görselleriyle, wiki ve bölümler küçük kare. Bölüm `blood-deep` zeminli Roma rakamı. İlişki `blood-text` düz, üst sayfa soluk düz, @ bağı soluk noktalı çizgi. Seçilince komşu olmayanlar soluklaşır, ilişki adları çizgide, ayrıntı sağ panelde görünür. Yerleşim canlı oynamaz, bir kez hesaplanır.
- **Kayıt durumu:** sessiz metin. Hata olursa üstte kırmızı şerit çıkar, ne olduğunu ve yazının güvende olduğunu söyler.
- **Boş ekran:** ne işe yaradığını bir cümleyle anlatır ve tek bir düğme sunar.

### Hareket

| Ne | Nasıl |
|---|---|
| Düğmeye basma | `scale(0.97)`, 140ms, `--ease-out` |
| Pencere açılışı | opaklık ve `scale(0.98)`, 200ms, `--ease-out`. Ortadan açılır |
| Grafın seçilene kayması | `transform`, 200ms, `--ease-out`. Elle kaydırma ve yakınlaştırmada geçiş yok |
| Yazma, bölüm değiştirme, klavye işlemleri, menü | Hareket yok |

Yalnızca `transform` ve `opacity` hareket eder. `transition: all` ve `ease-in` kullanılmaz. `prefers-reduced-motion` açıksa ölçek hareketi yapılmaz.

## Do's and Don'ts

### Do
- **Do** yeni renk veya ölçü gerekirse önce `tokens.css` içine ekle.
- **Do** her ekranda boş, yükleniyor, hata ve uzun metin durumlarını dene.
- **Do** `ğ ş ı İ ö ü ç` harflerini gerçek metinle kontrol et.
- **Do** klavye odağını görünür bırak (2px `blood-text`). Tek istisna yazı alanı ve bölüm adı: orada imleç yeterli.
- **Do** sürükleyerek yapılan her işin düğmeli bir yolunu da sun.

### Don't
- **Don't** yazı alanına süs, doku veya hareket ekleme.
- **Don't** kutulu kart ızgarası, gölge, yuvarlak köşe, degrade metin veya bulanık cam kullanma.
- **Don't** başlığın üstüne küçük etiket koyma.
- **Don't** kafatası, yarasa, kan damlası gibi gotik klişeler ekleme. Hava renk, yazı ve karanlıktan gelir.
