# Şans Spawner (Paper 26.x)

Doğal spawner'ları **Akçe** karşılığında şansa bağlı olarak almayı sağlayan eklenti.
Tasarım belgesi: *Paper 26.x Şans Spawner Sistemi Tasarım ve Teknik Dokümanı*.

- Hedef: Paper 26.1+ (Java 25, NMS'siz saf Paper API), `paper-plugin.yml`
- Ekonomi: Vault (sunucuda sağlayıcı EssentialsX)
- Hazır jar: `dist/SansSpawner-1.2.2.jar` → `plugins/` klasörüne kopyalayın
- Ayarlar ve spawner türlerini düzenleme: [AYARLAR.md](AYARLAR.md)
- Sürüm notları: [DEGISIKLIKLER.md](DEGISIKLIKLER.md)

## Kurulum

1. `dist/SansSpawner-1.2.2.jar` dosyasını `plugins/` içine koyun (Vault zorunlu).
2. Sunucuyu başlatın; `plugins/SansSpawner/config.yml`, `spawners.yml` ve `messages.yml` oluşur.
   Eski sürümden geçişte `config.yml`'deki `spawners:` bölümü kendiliğinden `spawners.yml`'e taşınır.
3. Ayarları değiştirdikten sonra: `/sansspawner reload`.

## Ani kapanışta tekrar onayı

1.2.2 ile başlayan işlemlerde eklenti, doğal spawner için ödeme almadan önce
`consumption/<dünya UUID>/<chunk X>_<chunk Z>/` altında konuma özel bir
`.pending` dosyası oluşturur. Ödeme reddinde veya spawner yerinde kalan
bekleme süresi sonucunda geçici dosya kaldırılır. Blok tüketildiğinde son
işlem kimliği `X_Y_Z.id` dosyasında ve chunk içinde saklanır. Kazanımda bu
kimlik ödülün UUID’sidir. İşlem günlüğü kapalıyken de koruma çalışır.

Dünya eski bir kayda dönerse veya işlem yarım kalırsa eklenti şüpheli konumdaki
yeni onayı ücret almadan durdurur. Geri gelen blok dünyada kalabilir. Otomatik
blok silme, ödül tamamlama veya iade yapılmaz. Dünya kaydı ve tüketim kaydı
uyumluysa aynı konumdaki yeni bir doğal spawner kullanılabilir.

Dünya ile `consumption/` dizinini birlikte yedekleyin. Uyuşmazlık uyarısında
sunucu kapalıyken yedekleri, konumu, işlem ve kimlik günlüklerini kontrol edin.
Kayıtları topluca silmek korumayı kaldırabilir. Eski sürümdeki işlemler için
geriye dönük kayıt üretilmez. Eklenti bir süreç kesintisi sonrası tekrar onayı
denetler. Donanım arızasında veya eksik yedeklerde bütünlük garantisi yoktur.

## Güncelleme

1. Sunucuyu kapatın, `plugins/` içindeki eski `SansSpawner-*.jar` dosyasını silip yenisini koyun.
2. Sunucuyu açın. Her ayar dosyasının başında `file-version` vardır; eklenti eski sürümdeki
   dosyayı önce `<dosya>.v<eski>.bak` olarak yedekler, sonra günceller:

| Dosya | Güncellemede ne olur |
| :--- | :--- |
| `config.yml` | Sizin bütün değerleriniz korunur; yalnızca yeni ayarlar (açıklamalarıyla) eklenir |
| `spawners.yml` | Türlere, fiyatlara ve şanslara dokunulmaz; yalnızca sonradan gelen alanlar (`broadcast-on-win`) eklenir, yeni tür eklenmez |
| `messages.yml` | Metinler sürümle değiştiği için dosya yenisiyle değiştirilir; kendi düzenlemeleriniz `messages.yml.v<eski>.bak` içinde kalır |

3. Konsolda her dosya için "`1 → 2 sürümüne güncellendi`" gibi bir not çıkar (şu an `config.yml` 3, `spawners.yml` 2, `messages.yml` 4). `/sansspawner version`
   eklenti ve dosya sürümlerini, yüklü tür sayısını ve ekonomi sağlayıcısını gösterir.

Sürüm aynıysa dosyalara dokunulmaz. Dosya sürümü eklentininkinden yeniyse (eski jar'a geri
dönüş) dosya değiştirilmez, yalnızca konsola uyarı düşer.

## Nasıl çalışır

| Durum | Davranış |
| :--- | :--- |
| Doğal spawner + **Shift + Sağ Tık** | 45 yuvalık onay menüsü açılır; kartlar çerçeveli (gradyanlı small caps ad, renkli çizgi, ortalı başlık): bedel, temel şans, İpeksi Dokunuş, toplam şans, rütbe, başarısızlık, bakiye, animasyonlu şans göstergesi, şᴀɴsıɴı ᴅᴇɴᴇ · ᴠᴀᴢɢᴇç |
| Doğal spawner + Shift'siz sağ tık | Aksiyon çubuğunda bedel, şans ve "Shift + sağ tıklayın" ipucu (`hint-on-right-click`) |
| Onayla | Blok yeniden doğrulanır ve kilitlenir → Akçe çekilir → `ThreadLocalRandom` ile zar |
| Başarılı | Blok kaldırılır, mob türü korunmuş spawner eşyası envantere (doluysa yere); sunucuya GRAINLORD önekli duyuru, bildirim sesi, 7 sn'lik animasyonlu sarı BossBar ve kazanana başlık; şans %25 ya da altındaysa **nadir** duyuru (mor/pembe nabızlı çubuk, ek ses) |
| Başarısız | `DESTROY`: parçalanır · `COOLDOWN`: blokta kalıcı bekleme süresi (PDC); oyuncuya başlık, bedel 10.000 ve üstündeyse sunucuya kaybetme duyurusu ve kırmızı çubuk |
| Yetkili (bypass) alım | Bedelsiz, her zaman başarılı; şans sayılmadığı için duyurulmaz, yöneticiye not düşer (`announce-bypass`) |
| Bakiye yetersiz | Hiçbir şey çekilmez, eksik miktar yazılır |
| Doğal spawner'ı kazmayla kırma | İptal edilir ve menü açılır (`natural-break-mode: NO_DROP` ile hiçbir şey düşmeden kırılır) |
| Doğal spawner'a patlama (TNT, creeper, kristal, yatak) | Spawner yerinde kalır (`protect-natural-from-explosions: false` ile vanilla) |
| Oyuncu spawner'ı + İpeksi Dokunuş kazma | Spawner eşyası düşer, Akçe istenmez |
| Spawn yumurtasıyla tür değiştirme | Engellenir (`sansspawner.admin` hariç) |

**Doğal / oyuncu ayrımı:** Bloğun PDC'sinde `sansspawner:player_placed` yoksa spawner doğaldır.
Oyuncunun koyduğu her spawner `player_placed = 1` ve `owner = <UUID>` alır. Eşyadaki mob türü
`sansspawner:mob` anahtarında da tutulur, çünkü vanilla OP olmayan oyunculara eşyadaki blok
verisini uygulamaz.

**Spawner kimliği** Her kazanımda spawner'a benzersiz bir UUID verilir. Kimliği eşya
açıklamasında veya bloğa bakıp `/sansspawner info` yazarak görebilirsiniz.
`sansspawner:spawner_id` eşya ile blok arasında taşınır. Sahibi değişse de
kimlik korunur. Farklı kimlikteki spawner'lar aynı yuvada birikmez.
Kimliksiz eski bir oyuncu spawner'ı ilk kez eşya olarak geri alındığında kimlik kazanır.
`/sansspawner unmark` bloğu doğal hâline döndürürken kimliği de kaldırır.

`audit-log.enabled` açıkken `plugins/SansSpawner/logs/spawner-identities.log`
dosyasına zaman, spawner kimliği, işlem, oyuncu UUID'si ve adı, konum ve tür yazılır.
`WIN` ve `WIN_BYPASS` kazanımı, `PLACE` yerleştirmeyi, `DROP_SILK` ve `DROP_EE`
kırılan bloktan eşya çıkmasını gösterir. Günlük kapalıyken kimlik eşyada ve blokta kalır.

**Kimlik çakışması** Günlük açıkken aynı UUID başka bir konuma yerleştirilirse
eklenti önceki konumdaki spawner'ın kalıcı kimliğine bakar. İki blok aynı UUID'yi
taşıyorsa sunucu günlüğüne `Spawner kimliği çakışması` uyarısıyla UUID ve iki konum
yazılır. Eklenti eşyayı silmez, sahipliği değiştirmez ve yerleştirmeyi engellemez.
Uyarı tek başına oyuncunun kural ihlali yaptığını göstermez.

İşlem günlüğü açıkken eklenti son 4.096 farklı spawner kimliğini ve her birinin
son konumunu izler. Her 200 tick’te (20 TPS’de 10 saniyede bir) değişiklik varsa
`plugins/SansSpawner/recent-placements.bin` dosyasını arka planda günceller.
Normal kapanışta son değişiklikleri de kaydeder. Bir sonraki açılışta son başarılı
kaydı geri yükler. Dosyada yalnızca spawner
kimliği, dünya UUID’si ve blok koordinatları bulunur. Oyuncu bilgisi tutulmaz.

Ani kapanışta son kayıttan sonraki değişiklikler kaybolabilir. Dosya bozuksa
eklenti uyarı verir, dosyayı korur ve takibi bellekte sürdürür. Önceki bölge
yüklü değilse kontrol atlanır. Eklenti bu amaçla bölge yüklemez, envanterleri
veya dünyayı taramaz.

**Şans:** `temel + İpeksi Dokunuş bonusu + rütbe bonusu`, en fazla `max-total-chance` (%85).
Rütbe bonusu `sansspawner.bonus.<değer>` yetkilerinin **en yükseği**dir (toplanmaz).
`sansspawner.bypass` ödemesiz ve %100'dür.

**Güvenlik:** aynı blok için bellek içi kilit; onay anında blok, tür ve mesafe yeniden denetlenir
(iki oyuncu aynı anda onaylarsa ikincisi "Spawner artık yerinde değil" alır); Vault çekimi
`transactionSuccess()` vermezse spawner verilmez; menü yalnızca bir kez onaylanabilir.
Onay ve Vazgeç düğmeleri yalnızca normal sol tıkla çalışır. Sağ tık, Shift ile tıklama,
sayı tuşları, Q ve Ctrl + Q menüyü kapatmaz ve ödeme başlatmaz.
Eklenti onay anında teklifi yeniden hesaplar. Bedel artmışsa ya da şans düşmüşse ödeme almaz
ve oyuncuya "Bedel ya da şans değişti" uyarısını gösterir. Bedel düşmüşse yeni bedeli uygular.
Başarısızlık ihtimali varsa ve ayarlar yenilendiğinde dinlenme süresi uzamışsa veya spawner
artık dinlenmek yerine parçalanacaksa oyuncudan ödeme almadan yeniden onay ister.
Bu kontrol hem menüde hem de çift tıkla onayda geçerlidir.
Her deneme `plugins/SansSpawner/logs/spawner-transactions.log` dosyasına yazılır:

```
2026-12-14 04:45:57 | <uuid> | Oyuncu | world 120 34 -88 | BLAZE | cost=25000.00 | chance=35.00 | roll=61.2093 | FAIL_DESTROY
```

Sonuç değerleri: `SUCCESS`, `SUCCESS_BYPASS`, `FAIL_DESTROY`, `FAIL_COOLDOWN`, `NO_MONEY`, `ECONOMY_ERROR(...)`.

**Vault yanıtı kaybolursa** eklenti ikinci kez ücret çekmez, otomatik iade yapmaz ve zar atmaz.
Blok yerinde kalır. `ECONOMY_ERROR(withdraw_unconfirmed: ...)` kaydındaki tutar talep edilen
bedeldir. Paranın çekilip çekilmediğini oyuncu kimliği ve işlem saatiyle ekonomi sağlayıcısının
kayıtlarından doğrulayın. Şans Spawner sayaçları yalnızca zar atılan işlemleri içerir.
Başarıyla tamamlanan bir ödeme sonrasında bakiye okunamazsa sonuç ve sayaçlar yine kaydedilir.

## Denge notu (değer değiştirilmedi)

Başarılı bir spawner'ın **ortalama** maliyeti `bedel ÷ şans`tır. `DESTROY` modunda her
başarısızlık bulunan bir spawner'ı da yok eder; yani ortalama `1 ÷ şans` doğal spawner bulmak
gerekir. Saat sütunları, `denge.yml`'deki medyan saatlik kazanç hedefine göre (W(e) = 1500 × 1,55^(e−1):
Çakıl 1.500, Demir 3.604, Netherit 8.658 ⛃/sa) kaç saatlik emek ettiğini gösterir.

| Tür | Bedel | Şans | Ortalama bedel | İpeksi Dokunuş ile | Çakıl | Demir | Netherit |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Zombi | 5.000 ⛃ | %65 | 7.692 ⛃ | 6.667 ⛃ (%75) | 5,1 sa | 2,1 sa | 0,9 sa |
| İskelet | 6.500 ⛃ | %60 | 10.833 ⛃ | 9.286 ⛃ (%70) | 7,2 sa | 3,0 sa | 1,3 sa |
| Örümcek | 5.000 ⛃ | %65 | 7.692 ⛃ | 6.667 ⛃ (%75) | 5,1 sa | 2,1 sa | 0,9 sa |
| Mağara Örümceği | 8.000 ⛃ | %50 | 16.000 ⛃ | 13.333 ⛃ (%60) | 10,7 sa | 4,4 sa | 1,8 sa |
| Gümüşçün | 7.500 ⛃ | %55 | 13.636 ⛃ | 11.538 ⛃ (%65) | 9,1 sa | 3,8 sa | 1,6 sa |
| Blaze | 25.000 ⛃ | %30 | 83.333 ⛃ | 71.429 ⛃ (%35) | 55,6 sa | 23,1 sa | 9,6 sa |
| Magma Küpü | 20.000 ⛃ | %35 | 57.143 ⛃ | 50.000 ⛃ (%40) | 38,1 sa | 15,9 sa | 6,6 sa |

Bedel sabit olduğu için yutak etkisi çağ ilerledikçe azalır: zombi spawner'ı Netherit'te
bir saatlik emekten ucuzdur. Gerçek erimeyi `/sansspawner stats` ile izleyip karar vermek
en sağlıklısı; çağa göre ölçekli bedel istenirse bu ayrı bir geliştirme olur.

## Komutlar ve yetkiler

| Komut | Yetki |
| :--- | :--- |
| `/sansspawner info` — bakılan spawner: köken, sahip, tür, bedel, sizin şansınız, bekleme | `sansspawner.use` |
| `/sansspawner give <oyuncu> <mob> [adet]` | `sansspawner.admin` |
| `/sansspawner reload` | `sansspawner.admin` |
| `/sansspawner version` — eklenti ve dosya sürümleri, tür sayısı, ekonomi | `sansspawner.admin` |
| `/sansspawner stats [oyuncu]` — tür başına deneme, başarı oranı ve eriyen akçe (ya da bir oyuncunun toplamı) | `sansspawner.admin` |
| `/sansspawner mark [oyuncu]` — bakılan spawner'ı oyuncu spawner'ı sayar (sahibi siz ya da verilen oyuncu); eklenti kurulmadan önce oyuncuların koyduğu spawner'lar için | `sansspawner.admin` |
| `/sansspawner unmark` — bakılan spawner'ı yeniden doğal sayar | `sansspawner.admin` |
| `/sansspawner announce [win\|rare\|fail] [mob]` — duyuruyu, çubuğu ve başlığı yalnızca size gösterir | `sansspawner.admin` |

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
(`... yok. (✘)`), cümleler noktayla biter, etiket satırları `▸ ᴇᴛɪᴋᴇᴛ › Cümle.` biçimindedir,
etiketler, menü eşya adları, başlıklar ve BossBar'ın sabit kısmı small caps yazılır (`ğ`, `x`,
`w`, `q` içeren sözcükler normal kalır; cümleler normal harfle), para `5.000 ⛃ akçe` olarak yazılır.

Metinleri `araclar/kontrol.py --tum` ile denetlerken `<newline>` etiketlerini satır sonu
olarak değerlendirin. Gösterge adları ve BossBar başlıkları cümle değildir. Durum
sembollerinin renkleri `messages.yml` başındaki proje paletini izler.

Menüdeki İpeksi Dokunuş satırı duruma göre değişir: elinde İpeksi Dokunuş'lu kazma olana
"Kazmanız +%10 ekliyor.", olmayana "Kullanırsanız +%10 eklenir." (ipucu).

Sohbet mesajlarında hedef, önek dâhil satır başına en fazla 320 pikseldir.
Ödeme sonucu doğrulanamadığında ilk satır uyarıyı, ikinci satır oyuncunun
ne yapması gerektiğini gösterir. Kazanma ve kaybetme mesajlarında ikinci
satır ödenen bedeli gösterir.
İkinci satır `<indent>` etiketiyle önek genişliği kadar içeri alınır; eklenti bu boşluğu
öneğin piksel genişliğinden kendisi hesaplar, öneği değiştirirseniz hizalama kendiliğinden
uyar. Durum sembolünün parantezi koyu gri, sembolün kendisi renklidir: `(✔)`.

Eklentiyi güncellerken eski `messages.yml` yedeklenip yenisiyle değiştirilir (bkz. Güncelleme).

## Belgeye göre eklenen ayarlar

`config.yml` belgedeki anahtarların hepsini taşır; ek olarak:

- `confirm-mode: GUI | CLICK_TWICE` ve `confirm-seconds` (belgedeki "5 saniyelik aksiyon çubuğu onayı")
- `natural-break-mode: CANCEL | NO_DROP`, `break-opens-menu`
- `max-distance`, `block-spawn-egg-change`, `hint-on-right-click`
- `protect-natural-from-explosions` — doğal spawner'ı patlamadan korur (varsayılan açık);
  aksi hâlde bir oyuncu TNT ile başkalarının satın alabileceği spawner'ı ödemesiz yok edebilir
- `cost-multipliers` — izne göre bedel çarpanı (varsayılan kapalı), ör. `hs.cag.5: 2.5`;
  oyuncunun sahip olduğu en yüksek çarpan uygulanır. Yukarıdaki denge notundaki
  "çağa göre bedel" isteği için hazır
- `player-placed.silk-touch-pickup`, `player-placed.owner-only`
- `bonuses.rank.enabled`, `audit-log.enabled`, `item.name` / `item.lore`, ek sesler

## Dikkat edilecekler

- **ExcellentEnchants 5.4.3 ile Silk Spawner** kullanıldığında `CANCEL` modunda doğal
  spawner yerinde kalır. `NO_DROP` modunda blok kırılır ve spawner eşyası düşmez.
  Oyuncunun koyduğu spawner geri alındığında tek eşya düşer. Bu eşya yeniden
  yerleştirildiğinde türünü korur ve `player_placed` etiketini alır.
- **Bölge koruması** için eklenti, etkileşim ve kırma olaylarındaki iptallere uyar.
  WorldGuard kuruluysa ödeme öncesinde hem etkileşim hem de blok kırma iznini yeniden
  kontrol eder. Menü açıkken üyeliği kaldırılan oyuncu eski onayla spawner alamaz.
  WorldGuard kurulu olduğu hâlde izin doğrulanamazsa işlem durur ve ücret alınmaz.
- Eklenti kurulmadan önce oyuncuların yere koyduğu spawner'larda etiket yoktur; bunlar **doğal sayılır**. Bunları bakarak `/sansspawner mark <oyuncu>` ile sahibine bağlayın.
- `world` ve `world_nether` dışındaki dünyalarda (ör. `dungeon1/2`) eklenti hiçbir şey yapmaz;
  dünya adlarını `worlds.enabled-worlds` altında güncelleyin.
- İpeksi Dokunuş ile geri alınan oyuncu spawner'ı, bloğun yerine (yere) düşer.

## Derleme

```bash
gradle build        # Java 25 toolchain; paper-api 26.2.build.129-stable + VaultAPI 1.7.1 + PlaceholderAPI 2.12.3 + WorldGuard 7.0.19
# çıktı: build/libs/SansSpawner-1.2.2.jar
```

Depolar: `repo.papermc.io` (Paper API), `jitpack.io` (VaultAPI), `repo.extendedclip.com` (PlaceholderAPI).
Bu betik Gradle 8.14 ile, depolar yerine aynı sürümdeki yerel jar'lar verilerek denendi: derleniyor
ve `dist/` içindeki jar ile aynı dosyaları üretiyor.

## Test durumu

Aşağıdaki liste farklı test turlarını kapsar. Son paketin ortamı ve bu paketle
çalıştırılan kontroller [sürüm notlarında](DEGISIKLIKLER.md) yer alır.
Mineflayer betikleri `test/oyun-ici/` dizinindedir.

- `suite.js` — 79/79 (çerçeveli kart: ortalı ad, çizgiler, ortalı başlık ve giriş): Shift'siz sağ tık ipucu, menü ve bilgileri, başarı, DESTROY, COOLDOWN (kalıcı), yetersiz bakiye,
  Vazgeç, kazmayla kırma (iptal + menü), yere koyma (`player_placed`, `owner`, tür), oyuncu
  spawner'ında menü açılmaması, İpeksi Dokunuş ile geri alma, yaratıcı mod, spawn yumurtası,
  desteklenmeyen tür, çift tık onayı, uzaklaşınca red, **iki oyuncunun aynı anda onaylaması
  (yalnızca biri alır, yalnızca birinden para çekilir)**, envanter dolu, menü açıkken bedel artınca ödeme alınmaması, OP bypass, `mark`/`unmark`, işlem kaydı
- `wg.js` — 11/11 · WorldGuard bölgesinde menü ve kırma reddi, onay sırasında üyelik değişimi, bölge dışında normal çalışma
- `delivery.js` — 16/16 · Dolu envanterde tek eşya teslimi, sahiplik ve yeniden başlatma sonrası işlem kayıtları
- `ee.js` varsayılan olarak `CANCEL` modunu sınar. Temiz bir test sunucusunda
  `EE_NO_DROP=1` ile doğal spawner’ın eşyasız kırıldığını da denetleyebilirsiniz.
  `EE_MODE=dual` iki büyüyü birlikte, `EE_MODE=fallback` ise Silk Spawner
  tetiklenmediğinde İpeksi Dokunuş ile geri almayı sınar.
- `stats.js` — 18/18: sayaçlar, `/sansspawner stats`, PlaceholderAPI yer tutucuları, yeniden başlatmada kalıcılık
- `announce.js` — 43/43: duyuru başka oyuncuya gidiyor; BossBar GLOBAL'de herkeste, PLAYER'da yalnız kazananda; sarı/mor renk; animasyonla çubuk azalıyor, süre bitince kalkıyor; en fazla 2 çubuk; reload temizliyor; `broadcast-on-win: false` sıradan kazanımı duyurmuyor; bypass yöneticiye not düşüyor; `/sansspawner announce` önizlemesi yalnız gönderende; nadir kazanım mor/pembe nabızlı çubukla ucuz türde de duyuruluyor; kaybetme duyurusu `min-cost` ve `fail.enabled`'a uyuyor; kazanan ve kaybedene başlık; sonradan giren oyuncu açık çubuğu görüyor
- `update.js` — 21/21: 1.0.0 dosyalarından güncelleme; üç dosya da yedekleniyor, `config.yml` değerleri ve `spawners.yml` fiyatları korunuyor, eksik ayar ve `broadcast-on-win` ekleniyor, isteğe bağlı alan eklenmiyor, `messages.yml` yenileniyor, `/sansspawner version` doğru, ikinci açılışta dokunulmuyor, yeni sürümlü dosyaya dokunulmuyor
- `migrate.js` — 14/14 · Eski `spawners:` bölümü bir kez aktarılır. Yeniden başlatmada
  dosya değişmez. Bot, Zombi ve Blaze için eski adı, bedeli ve temel şansı menüden doğrular.
- `types.js` — 14/14: 60 türün hepsi uyarısız yüklenir; Creeper, Wither İskeleti, İnek, Aksolotl, Parched ve Camel Husk spawner'larında menü açılır ve alınır
- `explode.js` — 3/3: patlamada doğal spawner yerinde kalır, oyuncu spawner'ı vanilla gibi yok olur, ayar kapanınca doğal spawner da yok olur
- `rank.js` — 9/9 (LuckPerms izni gelene dek menüyü yeniden açar; önceki ara sıra hata giderildi): LuckPerms ile rütbe bonusu (kullanıcı ve grup yetkisi, en yükseği, `false` yetki, %85 sınırı) ve izinli bedel çarpanı
- Ayrıca: PDC etiketleri ve bekleme süresi sunucu yeniden başlatıldıktan sonra korunuyor

Denenmeyen: gerçek istemcide görsel görünüm (partikül, ses, menü dokusu).
