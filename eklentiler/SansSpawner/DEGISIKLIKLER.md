# Şans Spawner · Değişiklikler

## 1.1.0

### Görünüm
- Small caps: menü eşya adları (`ʙᴇᴅᴇʟ`, `şᴀɴsıɴı ᴅᴇɴᴇ`, `ᴠᴀᴢɢᴇç`...), etiketler
  (`▸ ᴛᴜᴛᴀʀ › ...`, `▸ ᴋöᴋᴇɴ › ...`), başlıklar, şans göstergesi adları, spawner eşyasının
  lore etiketleri ve BossBar'ın sabit kısmı (`şᴀɴsʟᴀ ᴋᴀᴢᴀɴᴅı`) small caps yazılır.
- Cümleler, oyuncu ve tür adları normal harfle kalır; `ğ`, `x`, `w`, `q` içeren sözcüklerin
  small caps biçimi olmadığı için normal yazılır (ör. `Vazgeç` → `ᴠᴀᴢɢᴇç`, ama `Değer` aynen).

### Güncelleme sistemi
- `config.yml`, `spawners.yml` ve `messages.yml` başına `file-version: 2` eklendi.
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
- Yeni `update.js` (21/21). Bütün oyun içi testler bu sürümle yeniden geçti.

## 1.0.0

- Doğal spawner'ı akçe karşılığında şansla alma, 45 yuvalık onay menüsü, çift tık onayı.
- 60 doğal tür (`spawners.yml`), İpeksi Dokunuş ve rütbe bonusu, bedel çarpanı.
- Ses sözlüğü (`sounds`), kazanım duyurusu ve animasyonlu BossBar (`announcements`).
- İstatistik, PlaceholderAPI, işlem kaydı, WorldGuard ve ExcellentEnchants uyumu.
