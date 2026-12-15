# Şans Spawner · Değişiklikler

## 1.1.0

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
- `config.yml` ve `spawners.yml` başına `file-version: 2`, `messages.yml` başına `file-version: 3`
  eklendi (3: çerçeveli menü metinleri; önceki 1.1.0 kurulumlarında da yenilenir).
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
