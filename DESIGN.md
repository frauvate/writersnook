---
name: WritersNook
description: Karanlık, gotik ve sessiz bir yazı masası
colors:
  bg: "#000000"
  bg-sunken: "#000000"
  bg-raised: "#0a090b"
  line: "#26222b"
  line-strong: "#6c6177"
  ink: "#dcd8e0"
  ink-muted: "#9a92a3"
  violet-deep: "#241038"
  violet: "#451d6e"
  violet-bright: "#65309c"
  violet-text: "#a67fdc"
  on-violet: "#f0e8f8"
  cover: "#0f0618"
  cover-line: "#452268"
  cover-mark: "#8556b8"
  cover-ink: "#bfa3de"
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
  button-primary: { backgroundColor: "{colors.violet}", textColor: "{colors.on-violet}", rounded: "{rounded.none}", padding: "8px 16px" }
  button-primary-hover: { backgroundColor: "{colors.violet-bright}", textColor: "{colors.on-violet}" }
  volume: { backgroundColor: "{colors.cover}", textColor: "{colors.cover-ink}", rounded: "{rounded.none}" }
  input: { backgroundColor: "{colors.bg-sunken}", textColor: "{colors.ink}", rounded: "{rounded.none}", padding: "8px 12px" }
---

# Design System: WritersNook

Uygulamadaki değerlerin tek kaynağı `src/renderer/src/styles/tokens.css`. Bu dosya nerede ve neden kullanıldıklarını anlatır. İkisi çelişirse `tokens.css` geçerlidir ve bu dosya düzeltilir.

## Overview

**Creative North Star: "Gece yarısı yazı masası"**

Kapkara bir oda, tek bir sayfa, koyu mor ciltli kitaplar. Karanlık baskındır, mor az ve bilinçli kullanılır, gotik yazı yalnızca birkaç yerde görünür. Yazma sırasında arayüz geri çekilir: ekranda yazıdan daha parlak bir şey olmaz.

## Colors

Düz siyah zemin ve tek bir vurgu ailesi: gece moru. Zemin, menü ve pencereler mora veya laciverte çalmaz; mor yalnızca seçili satırda, düğmede, işarette, kapakta ve çizimlerde görünür.

- **bg / bg-sunken / bg-raised:** çalışma alanı / kenar çubuğu ve girdi alanları / pencereler.
- **ink:** ana metin (en açık zeminde 14:1). Saf beyaz kullanılmaz.
- **ink-muted:** ikincil metin ve pasif menü (6,3:1). Bundan soluk metin yok.
- **line / line-strong:** ayırıcı çizgi / girdi ve düğme kenarı (3,4:1).
- **violet-deep:** seçili satır, hata şeridi.
- **cover / cover-line / cover-mark / cover-ink:** kitap kapağının bezi, çerçevesi, tek harfi ve adı. Kapakta beyaz yazı yok.
- **violet / violet-bright:** ana düğme / üzerine gelince ve kapak süsü.
- **violet-text:** siyah üstünde mor metin (6:1): seçili menü, bölüm rakamı, hata, imleç, odak halkası.

**Tek Vurgu Kuralı.** İkinci bir vurgu rengi eklenmez. Kırmızı, pembe ve parlak neon mor yok. Hata da mordur, onu yazısı anlatır.

**Dolgu ve Metin Kuralı.** `violet` ve `violet-bright` siyah üstünde metin rengi olamaz, okunmaz. Metin için `violet-text` kullanılır.

## Typography

Arayüz metinleri İngilizce ve kısa. Yazılan metin herhangi bir dilde olabilir.

- **STIX Two Text:** Times çizgisinde serif. Arayüz dahil bütün metinler. Sans-serif ve monospace yok.
- **Grenze Gotisch:** yalnızca logo ve sayfa başındaki bölüm rakamı.
- **Italianno:** görselsiz kitap kapağındaki ad (2,375rem, uzun adda 1,75rem ve en çok 4 satır).
- **Monsieur La Doulaise:** aynı kapaktaki tek harf. Kuyrukları harf kutusundan taştığı için `Initial.tsx` harfi ölçüp sığdırır; fontta olmayan İ, Ş ve Ğ orada kurulur. İki el yazısı da arayüz metninde kullanılmaz.

**Gotik Ölçü Kuralı.** Gotik yazı 3rem altında ve cümle içinde kullanılmaz. Roma rakamı gotikte küçük harfle yazılır (i, ii, iv), büyük "I" harfi "D" gibi okunuyor. Listelerdeki rakamlar STIX ile, büyük harf (I, II, IV).

**Roman Dizgisi Kuralı.** Bölüm metninde paragraflar arasında boşluk yok, ikinci paragraftan itibaren satır başı 1,5em içeriden başlar. Satır genişliği 34rem, sola hizalı.

Etiketler normal cümle düzeninde yazılır. Tamamı büyük harf ve açık harf aralığı yok. Büyük harfe çevrilecekse dil `languageOf()` ile bulunur: "i" Türkçede "İ", İngilizcede "I" olur.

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

- **Düğme:** kenarlıklı veya mor dolgulu. Bir ekranda en fazla bir mor düğme (açık pencere hariç). Yazısı ne yapacağını söyler: "Create project", "OK" değil.
- **Bağlantı düğmesi:** satır içi ikincil işler (Edit, Delete). Soluk metin, üzerine gelince parlar.
- **Cilt:** projeyi temsil eden 5:7 kitap kapağı. Yalnızca projeler için. Kullanıcı görsel seçerse kapağı o kaplar, çerçeve ve baş harf kalkar, ad kapağın altına iner.
- **Kırpma penceresi:** her görsel seçiminden sonra açılır. Oran sabittir (`pictures.ts`, CSS ile aynı): kapak 5:7, karakter 3:4, wiki 4:3, mekan ve bölüm 16:9. Kayıtlı kırpma eski bir orandaysa pencere açılınca yeni orana uydurulur. Çerçevenin dışı %65 kararır. Sürükleme, tekerlek, kaydırıcı ve ok tuşları çalışır. Değiştirme ve kaldırma da buradadır.
- **İçindekiler satırı:** hikaye, bölüm, wiki ve çöp kutusu.
- **Geniş görsel (`Banner`):** mekan sayfasında adın, bölümde Roma rakamının üstünde, yazı sütunu genişliğinde 16:9. Görsel yokken yalnızca "Add image" bağlantısı durur, boş çerçeve çizilmez.
- **Büyük baş harf:** paragrafın özelliğidir, `STIX Two Text` ile 3.5em, metnin renginde. İlk satır küçük büyük harflerle dizilir. Baştaki tırnak veya konuşma çizgisi büyümez. Gotik yazı kullanılmaz.
- **Galeri:** karakter (3:4) ve mekan (16:9). Kutu yok: görsel, altında ad ve kısa tanım. Görsel yoksa yer tutucu çizim. Görsel kartın asıl öğesidir, yazı onu ezmez. Hikaye sayfasında aynı kartın küçüğü kullanılır. Wiki listesinde görsel varsa sağda durur.
- **Yer tutucu çizim (`Placeholder`):** görselsiz karakter, mekan ve wiki için. Siyah üstünde mor ay ışığı, silüet ve ince çizgi. Karakterde dört silüet kimliğe göre dağılır; mekanda ve wikide hazır kategorinin kendi çizimi vardır (yeni hazır kategori eklenirse çizimi de eklenir). Renkler `.art-` sınıflarında. Çizim görselin yerini tutar, süs olarak başka yerde kullanılmaz.
- **Siyah beyaz görseller:** karakter, mekan ve wiki görselleri listelerde, hikaye sayfasında ve grafta siyah beyazdır; üzerine gelince, klavyeyle odaklanınca veya grafta seçilince renklenir. Kaydın kendi sayfası, önizleme kartı, grafın sağ paneli, bölüm görselleri ve kitap kapakları hep renklidir.
- **Kayıt sayfası:** solda ad, kısa tanım ve metin, sağda 18rem bilgi sütunu, en üstünde görsel (wiki dahil). Görsele basınca kırpma penceresi açılır, görsel yoksa önce dosya seçtirir. Sayfa daralınca sütun önce 14rem olur, 42rem altında metnin altına iner.
- **Pencere (dialog):** yalnızca kısa form, kırpma ve silme onayı için. Bölüm oluşturmak pencere açmaz.
- **Menü satırı:** ad ve altında soluk tek satır bilgi. Açık sayfanın satırı `violet-deep` zeminli. Ok yalnızca açıp kapatır, ad sayfasını açar, artı yenisini ekler.
- **Yazı altlığı:** sağ alt köşede soluk kelime sayısı ve okuma süresi (dakikada 200 kelime).
- **Biçim çubuğu:** simge yerine sözcük. "Bold" kalın, "Italic" italik yazılır.
- **Simgeler:** 16px, 1,5px çizgi, `components/Icon.tsx` içinde. Emoji veya ok karakteri kullanılmaz.
- **Metin içi bağ:** noktalı, soluk alt çizgi. Metnin rengi değişmez.
- **Yüzen liste:** @ listesi. 18rem, `bg-raised`, ince kenar, gölgesiz ve hareketsiz. Seçili satır `violet` zeminli.
- **Önizleme kartı:** bağın üzerine gelince 350ms sonra açılır, bir kart açıkken diğerine beklemeden geçilir. 22rem; kenardan kenara görsel, altında ad, kısa tanım, tür ve metnin ilk 4 satırı. Fare karta geçebilir, yazmaya başlayınca kapanır. 120ms opaklık dışında hareket yok.
- **Graf:** karakter (3:4) ve mekan (16:9) görselleriyle, wiki ve bölümler küçük kare. Bölüm `violet-deep` zeminli Roma rakamı. İlişki `violet-text` düz, üst sayfa soluk düz, @ bağı soluk noktalı çizgi. Seçilince komşu olmayanlar soluklaşır, ilişki adları çizgide, ayrıntı sağ panelde görünür. Yerleşim canlı oynamaz, bir kez hesaplanır.
- **Not sütunu:** yazının sağında 17rem, `bg-raised`. Notlar metindeki sırayladır, sayfaya ait olanlar sonda. Metindeki yeri `violet-deep` zeminli, seçili notunki `violet`. Not yoksa sütun da yoktur. 1100px altında yazının üzerine açılır. Hikaye sayfasında aynı liste sayfanın altındadır.
- **Arama penceresi:** 42rem, üstten 10vh. Sonuç satırında ad, türü ve yeri, eşleşmenin çevresinden bir parça. Eşleşme `violet` zeminli. Oklarla gezilir.
- **Sayfa içi arama:** yazı altlığının solunda, yazıyı örtmez. Eşleşmeler `line-strong`, sıradaki `violet-bright` zeminli.
- **Basılı sayfa:** beyaz kağıt, siyah yazı (`print/print.css`, `export/word.ts`). Aynı fontlar ve dizgi, iki yana yaslı. Word'de Times New Roman kullanılır, çünkü dosyayı açan bilgisayarda bizim fontlarımız olmayabilir.
- **Kayıt durumu:** sessiz metin. Hata olursa üstte mor şerit çıkar, ne olduğunu ve yazının güvende olduğunu söyler.
- **Boş ekran:** ne işe yaradığını bir cümleyle anlatır ve tek bir düğme sunar.

### Hareket

| Ne | Nasıl |
|---|---|
| Düğmeye basma | `scale(0.97)`, 140ms, `--ease-out` |
| Pencere açılışı | opaklık ve `scale(0.98)`, 200ms, `--ease-out`. Ortadan açılır |
| Grafın seçilene kayması | `transform`, 200ms, `--ease-out`. Elle kaydırma ve yakınlaştırmada geçiş yok |
| Listede ve grafta görselin renklenmesi | `filter`, 200ms, `--ease-out` |
| Yazma, bölüm değiştirme, klavye işlemleri, menü | Hareket yok |

Yalnızca `transform` ve `opacity` hareket eder, tek istisna görselin renklenmesidir. `transition: all` ve `ease-in` kullanılmaz. `prefers-reduced-motion` açıksa ölçek hareketi yapılmaz.

## Do's and Don'ts

### Do
- **Do** yeni renk veya ölçü gerekirse önce `tokens.css` içine ekle.
- **Do** her ekranda boş, yükleniyor, hata ve uzun metin durumlarını dene.
- **Do** `ğ ş ı İ ö ü ç` harflerini gerçek metinle kontrol et.
- **Do** klavye odağını görünür bırak (2px `violet-text`). Tek istisna yazı alanı ve bölüm adı: orada imleç yeterli.
- **Do** sürükleyerek yapılan her işin düğmeli bir yolunu da sun.

### Don't
- **Don't** yazı alanına süs, doku veya hareket ekleme.
- **Don't** kutulu kart ızgarası, gölge, yuvarlak köşe, degrade metin veya bulanık cam kullanma.
- **Don't** başlığın üstüne küçük etiket koyma.
- **Don't** kafatası, yarasa, kan damlası gibi gotik klişeler ekleme. Hava renk, yazı ve karanlıktan gelir.
