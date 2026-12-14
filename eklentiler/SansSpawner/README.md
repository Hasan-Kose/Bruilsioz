# Şans Spawner (Paper 26.x)

Doğal spawner'ları **Akçe** karşılığında şansa bağlı olarak almayı sağlayan eklenti.
Tasarım belgesi: *Paper 26.x Şans Spawner Sistemi Tasarım ve Teknik Dokümanı*.

- Hedef: Paper 26.1+ (Java 25, NMS'siz saf Paper API), `paper-plugin.yml`
- Ekonomi: Vault (sunucuda sağlayıcı EssentialsX)
- Hazır jar: `dist/SansSpawner-1.0.0.jar` → `plugins/` klasörüne kopyalayın

## Kurulum

1. `dist/SansSpawner-1.0.0.jar` dosyasını `plugins/` içine koyun (Vault zorunlu).
2. Sunucuyu başlatın; `plugins/SansSpawner/config.yml` ve `messages.yml` oluşur.
3. Ayarları değiştirdikten sonra: `/sansspawner reload`.

## Nasıl çalışır

| Durum | Davranış |
| :--- | :--- |
| Doğal spawner + **Shift + Sağ Tık** | Onay menüsü açılır (27 yuva: Onayla · bilgi · Vazgeç) |
| Onayla | Blok yeniden doğrulanır ve kilitlenir → Akçe çekilir → `ThreadLocalRandom` ile zar |
| Başarılı | Blok kaldırılır, mob türü korunmuş spawner eşyası envantere (doluysa yere) |
| Başarısız | `DESTROY`: parçalanır · `COOLDOWN`: blokta kalıcı bekleme süresi (PDC) |
| Bakiye yetersiz | Hiçbir şey çekilmez, eksik miktar yazılır |
| Doğal spawner'ı kazmayla kırma | İptal edilir ve menü açılır (`natural-break-mode: NO_DROP` ile hiçbir şey düşmeden kırılır) |
| Oyuncu spawner'ı + İpeksi Dokunuş kazma | Spawner eşyası düşer, Akçe istenmez |
| Spawn yumurtasıyla tür değiştirme | Engellenir (`sansspawner.admin` hariç) |

**Doğal / oyuncu ayrımı:** Bloğun PDC'sinde `sansspawner:player_placed` yoksa spawner doğaldır.
Oyuncunun koyduğu her spawner `player_placed = 1` ve `owner = <UUID>` alır. Eşyadaki mob türü
`sansspawner:mob` anahtarında da tutulur, çünkü vanilla OP olmayan oyunculara eşyadaki blok
verisini uygulamaz.

**Şans:** `temel + İpeksi Dokunuş bonusu + rütbe bonusu`, en fazla `max-total-chance` (%85).
Rütbe bonusu `sansspawner.bonus.<değer>` yetkilerinin **en yükseği**dir (toplanmaz).
`sansspawner.bypass` ödemesiz ve %100'dür.

**Güvenlik:** aynı blok için bellek içi kilit; onay anında blok, tür ve mesafe yeniden denetlenir
(iki oyuncu aynı anda onaylarsa ikincisi "Spawner artık yerinde değil" alır); Vault çekimi
`transactionSuccess()` vermezse spawner verilmez; menü yalnızca bir kez onaylanabilir.
Her deneme `plugins/SansSpawner/logs/spawner-transactions.log` dosyasına yazılır:

```
2026-12-14 04:45:57 | <uuid> | Oyuncu | world 120 34 -88 | BLAZE | cost=25000.00 | chance=35.00 | roll=61.2093 | FAIL_DESTROY
```

Sonuç değerleri: `SUCCESS`, `SUCCESS_BYPASS`, `FAIL_DESTROY`, `FAIL_COOLDOWN`, `NO_MONEY`, `ECONOMY_ERROR(...)`.

## Komutlar ve yetkiler

| Komut | Yetki |
| :--- | :--- |
| `/sansspawner info` — bakılan spawner: köken, sahip, tür, bedel, sizin şansınız, bekleme | `sansspawner.use` |
| `/sansspawner give <oyuncu> <mob> [adet]` | `sansspawner.admin` |
| `/sansspawner reload` | `sansspawner.admin` |
| `/sansspawner stats [oyuncu]` — tür başına deneme, başarı oranı ve eriyen akçe (ya da bir oyuncunun toplamı) | `sansspawner.admin` |

Takma ad: `/sspawner`. Yetkiler: `sansspawner.use` (herkes), `sansspawner.bypass` (OP),
`sansspawner.admin` (OP), `sansspawner.bonus.<değer>`.

## İstatistik ve PlaceholderAPI

Zarı atılan her deneme `plugins/SansSpawner/stats.yml` dosyasında sayılır (tür ve oyuncu
başına deneme, başarı, harcanan akçe); yetersiz bakiye ve ödeme hatası sayılmaz.
`/sansspawner stats` ekonomideki akçe erimesini tür türüne gösterir:

```
❖ şᴀɴs ɪsᴛᴀᴛɪsᴛɪɢɪ
▸ Zombi Spawnerı › 3 denemenin 2 tanesi tuttu (%66,7), 15.000 ⛃ akçe eridi.
▸ Toplam › 3 deneme, 2 başarı (%66,7), 15.000 ⛃ akçe eridi.
```

PlaceholderAPI kuruluysa (isteğe bağlı) şu yer tutucular kaydolur:

| Yer tutucu | Değer |
| :--- | :--- |
| `%sansspawner_attempts%` / `_successes%` / `_rate%` | Oyuncunun deneme, başarı, başarı oranı (`66,7`) |
| `%sansspawner_spent%` / `_spent_raw%` | Oyuncunun harcadığı akçe (`15.000` / `15000.00`) |
| `%sansspawner_server_attempts%` … `_server_spent_raw%` | Sunucu toplamı |
| `%sansspawner_cost_<TÜR>%` / `%sansspawner_chance_<TÜR>%` | Türün bedeli ve temel şansı (`25.000`, `30`) |

## Metinler

`messages.yml` GRAINLORD üslubundadır: durum sembolü satır sonunda ve parantez içinde
(`... yok. (✘)`), cümleler noktayla biter, etiket satırları `▸ Etiket › Cümle.` biçimindedir,
para `5.000 ⛃ akçe` olarak yazılır. Dosya `araclar/kontrol.py --tum` denetiminden 0 uyarıyla
geçer; kalan 2 "nokta yok" hatası yanlış alarmdır: `<silk_line>` ve `<rank_line>` yer
tutucuları noktalı cümleyi kendileri getirir (`menu.silk-*`, `menu.rank-*`).

Menüdeki İpeksi Dokunuş satırı duruma göre değişir: elinde İpeksi Dokunuş'lu kazma olana
"Kazmanız +%10 ekliyor.", olmayana "İpeksi Dokunuş'lu kazma +%10 ekler." (ipucu). Eklentiyi güncellerken sunucudaki eski `messages.yml` kendiliğinden
değişmez; yeni metinler için dosyayı silip `/sansspawner reload` yapın.

## Belgeye göre eklenen ayarlar

`config.yml` belgedeki anahtarların hepsini taşır; ek olarak:

- `confirm-mode: GUI | CLICK_TWICE` ve `confirm-seconds` (belgedeki "5 saniyelik aksiyon çubuğu onayı")
- `natural-break-mode: CANCEL | NO_DROP`, `break-opens-menu`
- `max-distance`, `block-spawn-egg-change`
- `player-placed.silk-touch-pickup`, `player-placed.owner-only`
- `bonuses.rank.enabled`, `audit-log.enabled`, `item.name` / `item.lore`, ek sesler

## Dikkat edilecekler

- **ExcellentEnchants "Silk Spawner"** ile çakışma yok (test edildi): doğal spawner bu büyüyle
  kırılamıyor ve hiçbir şey düşmüyor; oyuncu spawner'ında yalnızca büyünün kendi eşyası düşüyor
  (tek kopya), o eşya yere konduğunda türünü korur ve `player_placed` alır.
- **Bölge koruması** olay önceliğiyle sağlanır, ek bağlantı gerekmez (WorldGuard 7.0.19 ile test
  edildi): üye olmayan oyuncu bölgedeki spawner'da menü açamaz, kırma da reddedilir.
- Eklenti kurulmadan önce oyuncuların yere koyduğu spawner'larda etiket yoktur; bunlar **doğal sayılır**.
- `world` ve `world_nether` dışındaki dünyalarda (ör. `dungeon1/2`) eklenti hiçbir şey yapmaz;
  dünya adlarını `worlds.enabled-worlds` altında güncelleyin.
- İpeksi Dokunuş ile geri alınan oyuncu spawner'ı, bloğun yerine (yere) düşer.

## Derleme

```bash
gradle build        # Java 25 toolchain; paper-api 26.2.build.129-stable + VaultAPI 1.7.1 + PlaceholderAPI 2.12.3
# çıktı: build/libs/SansSpawner-1.0.0.jar
```

Depolar: `repo.papermc.io` (Paper API), `jitpack.io` (VaultAPI), `repo.extendedclip.com` (PlaceholderAPI).

## Test durumu

Paper 26.2-129 + EssentialsX 2.22.1 + Vault 1.7.3 test sunucusunda, mineflayer botlarıyla
(`test/oyun-ici/`):

- `suite.js` — 60/60: menü ve bilgileri, başarı, DESTROY, COOLDOWN (kalıcı), yetersiz bakiye,
  Vazgeç, kazmayla kırma (iptal + menü), yere koyma (`player_placed`, `owner`, tür), oyuncu
  spawner'ında menü açılmaması, İpeksi Dokunuş ile geri alma, yaratıcı mod, spawn yumurtası,
  desteklenmeyen tür, çift tık onayı, uzaklaşınca red, **iki oyuncunun aynı anda onaylaması
  (yalnızca biri alır, yalnızca birinden para çekilir)**, envanter dolu, OP bypass, işlem kaydı
- `wg.js` — 4/4: WorldGuard bölgesinde menü ve kırma reddi, bölge dışında normal çalışma
- `ee.js` — 6/6: ExcellentEnchants Silk Spawner ile çakışma olmaması
- `stats.js` — 16/16: sayaçlar, `/sansspawner stats`, PlaceholderAPI yer tutucuları, yeniden başlatmada kalıcılık
- `rank.js` — 6/6: LuckPerms ile rütbe bonusu (kullanıcı ve grup yetkisi, en yükseği, `false` yetki, %85 sınırı)
- Ayrıca: PDC etiketleri ve bekleme süresi sunucu yeniden başlatıldıktan sonra korunuyor

Denenmeyen: gerçek istemcide görsel görünüm (partikül, ses, menü dokusu).
