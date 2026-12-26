# Şans Spawner · Değişiklikler

## 1.2.2 · Ani kapanış sonrası tekrar onayı · 27 Aralık 2026

Dünya kaydı geride kaldığında tüketilen doğal spawner için yeniden ödeme
ve ödül verilmesi engellenir. Konuma özel işlem kaydı chunk içindeki kimlikle
karşılaştırılır. Yeni `consumption/` dizinini dünyayla birlikte yedekleyin.
Yarım kalan işlemler yönetici incelemesi gerektirebilir. Kaybolan ödüller ve
geri gelen bloklar otomatik değiştirilmez. Şanslar ve ücretler değişmedi.
Yeni uyarı eski mesaj dosyalarında JAR içindeki varsayılandan okunur.

Sunucuyu kapatın ve önceki JAR’ı eklenti dizininden çıkarın. Yalnızca
`dist/SansSpawner-1.2.2.jar` kullanılmalıdır. Java kaynak commit’i `62b3995`.
Test paketinin SHA-256 değeri
`f36951a4c2930a5eec72e222f8e0d49fe9036c82583f0b8472bef484a616c4d7`.

## 1.2.1 · Vault ödeme reddi · 26 Aralık 2026

Vault bir ödemeyi reddettiğinde gerekçedeki satır sonları artık sohbette
boşluk olarak gösterilir. Gerekçe noktalama işaretiyle bitiyorsa şablonun
eklediği fazladan nokta kaldırılır. Özel mesaj şablonlarının satır düzeni
ve işlem günlüğündeki gerekçe korunur. Yapılandırma güncellemesi gerekmez.

`dist/SansSpawner-1.2.1.jar` dosyasının Java kaynak commit’i `dd1601e`.
Test paketinin SHA-256 değeri
`51e0002c4071bcbe4129be61fffd134d34680c2f180ee16c3a20ae420cddadc5`.

## 1.2.0 · 23 Aralık 2026

Kalıcı kimlik, devir takibi ve kimlik çakışması uyarılarını içeren test paketi
1.2.0 sürümünü gösterir. Yapılandırma dosyalarının sürümleri değişmedi.

`player-placed.owner-only` açıkken İpeksi Dokunuş veya ExcellentEnchants
Silk Spawner ile geri alınan spawner’ı yerden yalnızca bloğu yetkili olarak
kıran oyuncu toplayabilir. Envanter doluyken başka bir oyuncunun veya huninin
eşyayı almasına yol açan hata düzeltildi. Oyuncu eşyayı aldıktan sonra normal
şekilde devredebilir. Varsayılan ayar kapalıdır.

İşlem günlüğü açıkken son 4.096 kimliğin konumu artık normal yeniden
başlatmalarda korunur. Eklenti değişen konumları ayrıca 200 tick arayla
arka planda kaydeder. Ani kapanışta son başarılı kayıttan sonraki değişiklikler
kaybolabilir. Eklenti yalnızca yeni bir yerleştirme sırasında
aynı kimliği önceki yüklü blokta doğrularsa çakışma uyarısı verir.

Çerçeveli menülerde kart adı, bölüm başlığı ve ortalı açıklamalar artık
ayırıcı çizginin gerçek genişliğini de hesaba katıyor. Boşlukları en yakın
konuma yuvarlayarak metnin sola kaymasını önledik. Eklentinin piksel hesabında
hedef merkezden sapma en fazla 2 pikseldir. Özel yazı tiplerinde görünüm değişebilir.

Özel menü kartlarında çeviri etiketinden sonra gelen “Spawnerı” eki artık
yaratık adının ölçümünü engellemiyor. Çerçeve, sunucunun çözümlediği ad ile
eki ayrı ayrı hesaba katıyor. İstemcinin dili farklıysa metnin genişliği
değişebilir. Oyuncunun kendi dilinde görebilmesi için çeviri etiketi korunuyor.

### Menü ve mesaj renkleri · 26 Aralık 2026

Olumsuz durumlar ve sağ tıklama ipuçları artık `#F35F67`, uyarılar
`#FFAA00` renginde. Vazgeç kartının oku turkuaz (`#33EEBB`).
Onay süresi dolunca yenilenen teklif ile spawner dinlenirken verilen
uyarının seslerini `config.yml` yorumlarında ayırdık.

Mevcut `messages.yml` v4 dosyaları korunur. Yeni renkleri kullanmak
için özel metinlerinizi koruyarak ilgili renk etiketlerini paketteki
varsayılanlarla karşılaştırın. Fiyatlar ve şans oranları değişmedi.

`dist/SansSpawner-1.2.0.jar` içindeki kaynaklar `e52f8e7` sürümünden
alındı. Java sınıfları önceki paketle aynı. O paketin SHA-256 değeri
`26fdf063ea249283294d1c0bdeac114d363c8210e863c98394a7193a8d2fa733`.

### Menü hizalaması · 26 Aralık 2026

Kalın küçük başlıklarda, Türkçe metinlerde ve durum simgelerinde karakter
genişliklerini güncelledik. Dört farklı bakiyeyle alınan menü verilerinde
vanilla 1.21.4 yazı tipi tablosuna göre en büyük merkez sapması 7 pikselden
2 piksele düştü. En geniş bakiye kartı 268 pikseldi. Özel kaynak paketlerinde
ve farklı istemci sürümlerinde sonuç değişebilir. Aynı ölçüm, iki satırlı
sohbet mesajlarının önek girintisini de belirler.

### Teslim ve başarısızlık bilgileri · 26 Aralık 2026

Bilgi kartı artık envanter doluysa ödülün yere bırakılacağını belirtiyor.
İki farklı renkte gösterilebilen Başarısızlık kartına adıyla yönlendiriyor.
Kaybedildiğinde spawner’ın yok olacağı veya bekleme süresinin ardından
yeniden denenebileceği ilgili kartta açıklanıyor. Rütbe bonusunun otomatik
eklendiğini belirten satır da sadeleştirildi.

Yeni kurulumlar bu metinleri JAR’dan alır. Mevcut 4. sürüm `messages.yml`
dosyaları korunur. Bu kurulumlarda yeni metinleri kullanmak için `menu`
altındaki `info-lore`, `rank-lore`, `risk-destroy-lore` ve `risk-cooldown-lore`
listelerini kendi düzenlemelerinizi koruyarak karşılaştırın.

Test paketi `d5a10bc` kaynaklarındaki `messages.yml` ile güncellendi.
Önceki paketin Java sınıfları korundu. JAR içindeki
`META-INF/MANIFEST.MF` dosyasının `Build-Revision` alanı kaynak commit’inin
tam kimliğini gösterir.

Önceki `dist/SansSpawner-1.2.0.jar` paketinin SHA-256 değeri
`aaaff0c4588bc90102f068ca95138cd3253e1c2bb8093410288bd181175cb8bf`.

## 1.1.0

### Aynı kimliğe sahip spawner'lar · 23 Aralık 2026

İşlem günlüğü açıkken yeni yerleştirmede aynı kimlik önceki yüklü blokta da
doğrulanırsa sunucu günlüğüne iki konumu içeren bir uyarı yazılır. Kontrol
son 4.096 farklı kimlikle sınırlıdır ve yeniden başlatıldığında sıfırlanır.
Kimlik ve ekonomi günlüklerinin biçimi korunur.

### Kalıcı spawner kimliği · 23 Aralık 2026

Kazanılan spawner'ın kimliği eşya açıklamasında ve `/sansspawner info` çıktısında
görünür. Yerleştirme, yeniden başlatma ve İpeksi Dokunuş veya ExcellentEnchants
ile geri alma sırasında aynı kimlik korunur. Hareketler ekonomi günlüğünden ayrı
olarak `spawner-identities.log` dosyasına kaydedilir.

### Şans göstergesi · 23 Aralık 2026

Onay menüsündeki gösterge, yedinci yuvayı doldurduğu anda animasyon
görevini durdurur. Görevi kapatmak için iki oyun adımı sonra yapılan
sekizinci çağrı kaldırıldı. Yuvaların dolma sırası ve hızı değişmedi.

### Menü çizgileri ve piksel ölçümü · 23 Aralık 2026

Kartı boyutlandırırken ve yazıyı ortalarken her satırın piksel genişliği
bir kez hesaplanır. Aynı uzunluk, renk ve yöndeki çizgiler yeniden
kullanılır. En fazla 128 çizgi saklanır. Oyuncuya özel metinler ve
128 boşluktan uzun çizgiler bu önbelleğe alınmaz.

### Menü metinlerinin hazırlanması · 23 Aralık 2026

Onay menüsü, sabit başlık ve açıklama satırlarını her açılışta yeniden
ayrıştırmak yerine ilk açılışta hazırlanan metinleri kullanır. Bakiye,
bedel, şans ve diğer yer tutucular her açılışta güncel değerlerle
çözülür. Mesajlar yeniden yüklendiğinde eski metinler temizlenir.

### Uzaktan onay ve bölge yükleme · 23 Aralık 2026

Oyuncu menü açıkken uzaklaşırsa eski onay, ücret alınmadan reddediliyordu.
Ancak blok türü okunurken boşaltılmış bölge kısa süreliğine yüklenebiliyordu.
Artık dünya ve mesafe, blok türünden önce kontrol edilir. Oyuncu geri
döndüğünde yeni bir menü açarak tekrar deneyebilir.

### Dolu envanterde ödül koruması · 22 Aralık 2026

Envanter doluyken yere bırakılan spawner'ı sahibi almadan huni toplayabiliyordu.
Artık huniler ve hunili vagonlar sahibi olan Şans Spawner ödüllerini alamaz.
Sahipsiz eşyalar ve eklentinin tür işaretini taşımayan spawner'lar bu
korumadan etkilenmez.

### Yeniden doğduktan sonra onay · 22 Aralık 2026

Oyuncu aynı dünyada yeniden doğup teklif süresi dolmadan spawner'a
tıkladığında eski teklif üzerinden ücret alınabiliyordu. Ölüm artık yalnızca
ölen oyuncunun bekleyen onaylarını temizler. İptal edilen ölüm olaylarında
teklif korunur.

### Dünya değişiminde onay · 22 Aralık 2026

Oyuncu teklif süresi içinde başka bir dünyaya gidip geri döndüğünde ilk
Shift + sağ tıklamada ücret alınabiliyordu. Dünya değişimi artık yalnızca
o oyuncunun bekleyen teklifini ve açık menü onayını geçersiz kılar.
Geri döndüğünde ilk tıklama yeni teklif gösterir.

### Çift tıkla onay · 22 Aralık 2026

`CLICK_TWICE` modunda bir kırma girişimi, bekleyen teklifi onaylayıp ücret
çekebiliyordu. Art arda iki kırma girişimi de aynı soruna yol açıyordu.
`CANCEL` modunda kırma artık aynı oyuncunun o bloktaki bekleyen teklifini iptal eder.
Oyuncu yeniden Shift + sağ tıklayarak teklifi görür ve ikinci Shift + sağ tıkla
onaylar. `GUI` modundaki kırma menüsü değişmedi.

İki oyuncu aynı spawner için teklif aldığında birinin işlemi bloğu kaldırsa bile
diğerinin teklifi geçerli kalıyordu. Aynı konuma aynı türde yeni bir spawner
geldiğinde ilk tıklamada ücret alınabiliyordu. Şans Spawner artık başarı veya
`FAIL_DESTROY` sonucunda kaldırdığı bloğun bekleyen çift tık tekliflerini siler.
Başka konumlardaki teklifler geçerliliğini korur.

### Açık menüden onay · 22 Aralık 2026

Şans Spawner bir işlem sonunda bloğu kaldırdığında artık aynı konum için açık
kalan menülerden ödeme alınmaz. Aynı yere aynı türde yeni bir spawner konursa
oyuncu yeni bir menü açmalıdır. Farklı konumlardaki menüler geçerli kalır.
Yetersiz bakiye nedeniyle işlem reddedilirse diğer oyuncunun onayı iptal edilmez.

### Eşyasız kırma ve bekleyen onaylar · 22 Aralık 2026

Bir oyuncu spawner'ı kırdığında o konum için bekleyen menü ve çift tık
onayları geçersiz olur. Böylece `NO_DROP` modunda kırılan spawner'ın yerine
aynı türden bir yenisi konduğunda eski tekliften ücret alınmaz. WorldGuard
kırmayı engellerse diğer oyuncunun geçerli teklifi korunur.

### Patlama sırasında bekleyen onaylar · 22 Aralık 2026

TNT veya yeniden doğma çapası bir spawner'ı yok ettiğinde o konumdaki eski
menü ve çift tık teklifleri geçersiz olur. Aynı yere yeni bir spawner konursa
oyuncu yeniden onay verir. Patlama koruması sayesinde yerinde kalan blokların
teklifleri korunur.

### Onay ayarlarını yeniden yükleme · 22 Aralık 2026

Onay modu değiştiğinde eklenti açık onay menülerini kapatır ve bekleyen çift
tık tekliflerini siler. Böylece menüde vazgeçen oyuncu çift tık moduna dönünce
ilk tıklamada ücret ödemez. Süre veya Shift şartı değişirse çift tık için yeni
teklif gerekir. Aynı ayarları yeniden yüklemek geçerli teklifi iptal etmez.

### Bölge koruması ve çift tık · 22 Aralık 2026

WorldGuard ana elle sağ tıklamayı reddettiğinde o oyuncunun aynı spawner için
bekleyen çift tık teklifi iptal edilir. İzin geri geldiğinde ilk tıklama ücret
almadan yeni teklif gösterir. Diğer oyuncuların ve farklı konumlardaki
spawner'ların teklifleri korunur.

### Kullanım yetkisi ve çift tık · 22 Aralık 2026

İkinci tıklama yetki kaybı veya oyun modu nedeniyle reddedildiğinde eski teklif
iptal edilir. Oyuncu yeniden işlem yapabildiğinde ilk tıklama ücret almadan yeni
teklif gösterir. Diğer oyuncuların ve farklı bloklardaki tekliflerin geçerliliği
korunur.

### Türkçe sayı ve yüzde gösterimi · 22 Aralık 2026

Menüler ve PlaceholderAPI sorguları sayı ve yüzde biçimlendiricilerini aynı
iş parçacığında yeniden kullanır. Türkçe ayraçlar ve yuvarlama kuralları korundu.

Yerel Paper 26.2-129 testinde WorldGuard 7.0.19 ve ExcellentEnchants 5.4.3
birlikte çalıştı. Sekiz bot menüleri açıp kapatırken her oyun adımında bot
başına 12 alan sorgulandı. İki ölçümde de 96 alan için PlaceholderAPI
çağrıları sırasında ana iş parçacığında ayrılan bellek 66,45 KiB'den
37,07 KiB'ye indi. Birlikte yük altında her iki sürüm de yaklaşık 20 TPS verdi.
JVM'in en yüksek heap kullanımı 728 MiB'den 877 MiB'ye çıktı. Test sonunda
çöp toplama sonrası kullanılan bellek sırasıyla 427 ve 426 MiB oldu. Bu kısa
test toplam bellek tüketiminde bir azalma göstermedi.

### Duyuru önizlemesi · 22 Aralık 2026

Yönetici art arda önizleme açtığında diğer oyuncuların duyuru çubukları
erkenden kayboluyordu. Artık önizleme yalnızca komutu kullanan yöneticinin
ekranında yer açar. Her oyuncu en fazla `max-concurrent` kadar çubuk görür.
Sonradan katılanlar süresi dolmamış genel duyuruları görmeye devam eder.
Yönetici ayrıldığında kendi önizleme görevleri iptal edilir.

### Dünyaya özel duyuru çubukları · 22 Aralık 2026

`WORLD` kapsamındaki çubuklar işlemin gerçekleştiği dünyaya bağlıdır.
Dünya değiştirince önceki dünyanın çubukları kapanır. Yeni dünyaya giren veya
yeniden bağlanan oyuncu o dünyanın süresi dolmamış çubuklarını görür.
`max-concurrent` sınırı her dünyada ayrı uygulanır. Bir dünyadaki duyuru
başka bir dünyanın çubuğunu kapatmaz. Özel önizlemeler oyuncuya ait kalır.
Sohbet, ses ve başlık ayarları değişmedi.

### Oyuncuya özel duyuru çubukları · 22 Aralık 2026

`PLAYER` modunda bir oyuncunun denemesi başka bir oyuncunun duyurusunu
süresi dolmadan kapatabiliyordu. Artık `max-concurrent` her oyuncunun
kendi ekranına uygulanır. Oyuncu dünya değiştirdiğinde kişisel çubuğu
görünmeye devam eder. Sunucudan ayrıldığında çubuğu ve zamanlanmış
görevi kaldırılır. Tekrar girdiğinde eski kişisel duyurusu gösterilmez.

Önceki test paketi `dist/SansSpawner-1.1.0.jar` için SHA-256 değeri
`b3f7974477459edcdb3d4503b971faff2638725c627cd6b50c3e55269baf21e7`.

### Çalışma dalındaki düzeltmeler · 21 Aralık 2026

- Onay ve Vazgeç yalnızca normal sol tıkla çalışır. Sağ tık, Shift ile tıklama, sayı tuşları,
  Q ve Ctrl + Q ödeme başlatmaz.
- Onay sırasında teklif ve WorldGuard izinleri yeniden kontrol edilir. Bölge üyeliğini
  kaybeden oyuncunun açık menüsünden ücret alınmaz.
- Dolu envanterde teslim edilen spawner yalnızca sahibine verilir. ExcellentEnchants ile
  doğal spawner kırılırken ikinci eşya oluşmasını önleyen düzeltmeler pakete dâhildir.
- Vault çekiminin sonucu belirsizse işlem tekrar denenmez ve zar atılmaz.
  Varsayılan uyarı iki satıra ayrıldı. Mevcut `messages.yml` v4 içindeki özel metinler korunur.

**Önceki test paketi** · `dist/SansSpawner-1.1.0.jar` dosyası `dd13998` kaynaklarından Java 25 ile
derlendi. Sürüm numarası değişmedi. Önceki paketten ayırt etmek için SHA-256 değeri
`850e6844c693136c5360dc8c12854878f1e7c2f4701088a25d8a7d398eed81fb`.

Paper 26.2-129 üzerinde WorldGuard 7.0.19 ve ExcellentEnchants 5.4.3 birlikte açıkken
güncelleme (21/21), eski türleri taşıma (14/14), bölge koruması (11/11) ve dolu envanter
ile yeniden başlatma (16/16) kontrolleri geçti. Vault 1.7.3, EssentialsX 2.22.0 ile çalıştı.
EssentialsX 2.22.0 bu Paper sürümü için destek uyarısı verdi.

[EssentialsX 2.22.1](https://github.com/EssentialsX/Essentials/releases/tag/2.22.1)
ile aynı Paper sürümünde destek uyarısı kalktı. WorldGuard ve ExcellentEnchants birlikte
etkinken Vault hata senaryoları (30/30) ve dolu envanter ile yeniden başlatma
kontrolleri (16/16) geçti. Şans Spawner JAR’ı değişmedi.

Vault testinde bot artık kazmanın envantere gelmesini ve onay kartının yüklenmesini
bekliyor. Bot, geciken kazmayı envantere gelmeden kuşanmaya çalışmıyor.

### Duyurular ve BossBar
- Neden duyuru görünmüyordu: OP oyuncular varsayılan olarak `sansspawner.bypass` yetkisine sahip.
  Yetkili alım şans sayılmadığı için duyurulmuyordu ve hiçbir not düşmüyordu. Artık yöneticiye
  "Yetkili alımı şans sayılmaz, duyurulmadı." notu ve önizleme komutu gösteriliyor.
  İstenirse `announcements.announce-bypass: true` ile bu alımlar da duyurulur.
- Yeni `/sansspawner announce [win|rare|fail] [mob]`: duyuruyu, çubuğu ve başlığı yalnızca komutu
  yazan yöneticiye gösterir. Ayarları sunucuya duyurmadan denemek için kullanılır.
- **Nadir kazanım**: şans `rare.max-chance` (%25) ya da altındaysa `ɴᴀᴅɪʀ` önekli duyuru, mor
  ve pembe arasında nabız atan çubuk ve ek ametist sesi. `broadcast-on-win: false` olan ucuz
  türlerde de duyurulur.
- **Kaybetme duyurusu**: bedel `fail.min-cost` (10.000) ya da üstündeyse sunucuya kaybetme
  duyurusu ve kırmızı çubuk; spawner'ın parçalandığı ya da dinlendiği yazılır.
- **Başlık**: kazanan ya da kaybeden oyuncunun ekranında büyük başlık ve alt başlık.
- `GLOBAL` çubuk ekrandayken sunucuya giren oyuncu da çubuğu görüyor; çıkan oyuncu listeden düşüyor.
- `config.yml` sürüm 3 (`rare`, `fail`, `title`, `announce-bypass`), `messages.yml` sürüm 4.
  Güncellemede config değerleriniz korunur, yeni bölümler eklenir.

### Görünüm
- Small caps: menü eşya adları (`ʙᴇᴅᴇʟ`, `şᴀɴsıɴı ᴅᴇɴᴇ`, `ᴠᴀᴢɢᴇç`...), etiketler
  (`▸ ᴛᴜᴛᴀʀ › ...`, `▸ ᴋöᴋᴇɴ › ...`), başlıklar, şans göstergesi adları, spawner eşyasının
  lore etiketleri ve BossBar'ın sabit kısmı (`şᴀɴsʟᴀ ᴋᴀᴢᴀɴᴅı`) small caps yazılır.
- Cümleler, oyuncu ve tür adları normal harfle kalır; `ğ`, `x`, `w`, `q` içeren sözcüklerin
  small caps biçimi olmadığı için normal yazılır (ör. `Vazgeç` → `ᴠᴀᴢɢᴇç`, ama `Değer` aynen).

### Onay menüsü
- Bilgi kartları çerçeveli düzene geçti. Kartta gradyanlı small caps ad yer alıyor; iki yanında ❖ var.
  Kartın üstünde ve altında iki renk arasında akan çizgi, ortada ortalı iki cümlelik giriş ve iki
  yanından renge açılan ortalı bölüm başlıkları bulunuyor.
- Kart genişliği oyunda, gerçek değerlerle piksel olarak ölçülüyor; ad, giriş ve başlıklar buna göre
  ortalanıyor. Kartlar 216–233 px arasında; kardeş kartlar arasındaki fark en fazla 17 px.
- Metinler zenginleştirildi: her kart bir amaç cümlesi, bir sonuç cümlesi ve iki bilgi satırı taşıyor.
- Durum sembolleri ❖ çerçeveli addan girişin son cümlesinin sonuna taşındı.
- Çerçeve camları siyah oldu; köşeler ile bilgi ve Vazgeç öğelerinin iki yanı sarı.
- Menü başlığı `şᴀɴs ᴅᴇɴᴇᴍᴇsɪ › <mob>` oldu: "spawner" sözcüğündeki `w` small caps yazılamaz.
- BossBar'daki kaldırılmış ✦ sembolü ✶ ile değiştirildi.

### Güncelleme sistemi
- Bu pakette `file-version` değerleri `config.yml` için 3, `spawners.yml` için 2 ve
  `messages.yml` için 4'tür.
- Eski sürümdeki dosya açılışta `<dosya>.v<eski>.bak` olarak yedeklenir, sonra:
  - `config.yml`: değerleriniz korunur, yeni ayarlar açıklamalarıyla eklenir;
  - `spawners.yml`: tür, fiyat ve şansa dokunulmaz, yalnızca `broadcast-on-win` eklenir;
  - `messages.yml`: yeni metinlerle değiştirilir, sizinkiler yedekte kalır.
- Dosya sürümü eklentininkinden yeniyse dosyaya dokunulmaz, konsola uyarı yazılır.
- `/sansspawner version` (yönetici): eklenti sürümü, üç dosyanın sürümü, tür sayısı, ekonomi.

### Düzeltmeler
- `config.yml` açıklaması "27 yuvalık onay menüsü" yerine "45 yuvalık" diyor.
- `rank.js` testi LuckPerms izninin gelmesini bekliyor; ara sıra görülen hata giderildi.

### Testler
- Yeni `update.js` (21/21); `suite.js` çerçeveli kart kontrolleriyle 79 kontrole çıktı. Bütün oyun içi testler bu sürümle yeniden geçti.

## 1.0.0

- Doğal spawner'ı akçe karşılığında şansla alma, 45 yuvalık onay menüsü, çift tık onayı.
- 60 doğal tür (`spawners.yml`), İpeksi Dokunuş ve rütbe bonusu, bedel çarpanı.
- Ses sözlüğü (`sounds`), kazanım duyurusu ve animasyonlu BossBar (`announcements`).
- İstatistik, PlaceholderAPI, işlem kaydı, WorldGuard ve ExcellentEnchants uyumu.
