# Şans Spawner · Geliştirme Planı (1.0.0 → 1.1.0)

## Amaç

1.1.0 sürümünün iki hedefi var:

- **Görünüş:** metinlerde sunucunun small caps üslubunu kullanmak.
- **Güncelleme:** yeni sürümü sunucuya elle dosya silmeden kurmak.

1.0.0'da her güncellemede `messages.yml` dosyasını silmek gerekiyordu. Aksi hâlde yeni metinler,
GRAINLORD öneki ve yeni menü yazıları sunucuya gelmiyordu. Bu adım unutulmaya en açık olandı.

## Kapsam

| # | İş | Neden | Doğrulama |
| :--- | :--- | :--- | :--- |
| 1 | **Small caps** | Sunucu üslubu: başlık, eşya adı ve etiket small caps; açıklama cümleleri okunur kalsın diye düz | `kontrol.py`: izinli küme, karışık kelime yok; `px.py` genişlik |
| 2 | **Dosya sürümü ve kendiliğinden güncelleme** | `config.yml`, `spawners.yml`, `messages.yml` dosyalarında `file-version` | Yeni oyun içi test `update.js` |
| 3 | **`/sansspawner version`** | Sunucuda hangi sürümün ve dosya sürümünün çalıştığını tek komutla görmek | `suite.js` |
| 4 | **Sürüm 1.1.0** ve `DEGISIKLIKLER.md` | Her sürümde neyin değiştiği ve güncelleme adımları tek yerde dursun | Jar adı `SansSpawner-1.1.0.jar` |
| 5 | **Test kararlılığı** | `rank.js` bir kez LuckPerms yetkisi uygulanmadan menü açtı | Yetki uygulanana dek bekleyen test |

## 1. Small caps kuralları

Kurallar sunucunun `kontrol.py` denetimiyle aynıdır:

- İzinli küme şudur: `ᴀʙᴄçᴅᴇғɢʜıɪᴊᴋʟᴍɴᴏöᴘʀsşᴛᴜüᴠʏᴢ`. `s` ve `ғ` kullanılır.
- `ğ` ve `x` harflerinin small caps karşılığı yoktur. Bu harfleri içeren kelime düz kalır.
- Bir kelimede small caps ile düz harf karışmaz.

| Nerede | Small caps | Düz |
| :--- | :--- | :--- |
| Menü başlığı | `şᴀɴs sᴘᴀᴡɴᴇʀ` | mob adı (oyuncunun dilinden gelir) |
| Menü öğe adları | `ʙᴇᴅᴇʟ`, `ᴛᴇᴍᴇʟ şᴀɴs`, `şᴀɴsıɴı ᴅᴇɴᴇ`, `ᴠᴀᴢɢᴇç` … | — |
| Lore ve sohbet etiketleri | `▸ ᴛᴜᴛᴀʀ ›`, `▸ ᴏʀᴀɴ ›`, `▸ ᴋöᴋᴇɴ ›` … | etiketten sonraki cümle |
| Başlıklar | `❖ şᴀɴs ʙɪʟɢɪsɪ`, `❖ şᴀɴs ɪsᴛᴀᴛɪsᴛɪɢɪ` | — |
| Spawner eşyası | eşya lore etiketleri (`▸ ᴛüʀ ›`, `▸ sᴀʜɪᴘ ›`) | mob adı |
| BossBar | `şᴀɴs sᴘᴀᴡɴᴇʀ` başlığı | oyuncu ve mob adı |

Açıklama cümleleri ve sohbet bildirimleri düz kalır. Small caps cümle, sohbet genişliğinde
yaklaşık %15 daha uzun ve daha zor okunur.

## 2. Kendiliğinden güncelleme

Her dosyanın başına `file-version: N` eklenir. Jar'daki sürüm sunucudakinden büyükse:

| Dosya | Davranış |
| :--- | :--- |
| `messages.yml` | Eski dosya `messages.yml.<eski-sürüm>.bak` adıyla yedeklenir, yerine yenisi yazılır. Metinler sunucuya özelse yedekten geri taşınabilir. |
| `config.yml` | Kullanıcının değerleri korunur. Yalnızca eksik anahtarlar jar'dan eklenir, eski dosya yedeklenir. |
| `spawners.yml` | Kullanıcının türleri ve fiyatları korunur. Yeni türler eklenmez (fiyat kararı sunucunun), yalnızca eksik alanlar (`broadcast-on-win`) eklenir. Dosya yedeklenir. |

Sürüm sunucudakiyle aynıysa hiçbir şeye dokunulmaz. Her işlem konsola bir satırla yazılır.

## 3. `/sansspawner version`

Komut şunları gösterir:

- eklenti sürümü;
- üç dosyanın sürümü;
- yüklü tür sayısı;
- ekonomi sağlayıcısı.

Yetkisi `sansspawner.admin`'dir.

## 4. Sürüm ve belgeler

- `build.gradle.kts` sürümü `1.1.0` olur, jar `dist/SansSpawner-1.1.0.jar` adını alır.
- `DEGISIKLIKLER.md` her sürümün eklenen, değişen ve güncelleme notlarını tutar.
- README'ye bir **Güncelleme** bölümü eklenir.

## 5. Test

| Test | Kapsam |
| :--- | :--- |
| `update.js` (yeni) | Eski (`file-version` yok) `messages.yml` yedeklenip yenileniyor. Eski `config.yml`'deki değer korunup eksik anahtar ekleniyor. `spawners.yml` fiyatı korunup eksik alan ekleniyor. İkinci açılışta dokunulmuyor. |
| `suite.js` | Small caps adlarla menü, `version` komutu |
| `rank.js` | LuckPerms yetkisini menü açmadan önce doğrulama |
| Hepsi | `suite`, `announce`, `migrate`, `rank`, `stats`, `types`, `explode`, `wg`, `ee` |

## Kapsam dışı

- **Güncelleme denetleyicisi** sürüm sitesine bağlanırdı. Dağıtım yeri belli değil, bu yüzden eklenmedi.
- **Yeni türlerin `spawners.yml`'e kendiliğinden eklenmesi** sunucunun fiyat kararını aşardı.
  Yeni türler `DEGISIKLIKLER.md`'de listelenir.

## Durum

Plan 1.1.0 ile uygulandı (ayrıntı: [DEGISIKLIKLER.md](DEGISIKLIKLER.md)). Tek sapma: `/sansspawner
version` komutu `suite.js` yerine `update.js` içinde, güncellenmiş dosyalarla birlikte doğrulanıyor.
