# Şans Spawner · Ayarlar Rehberi

Bu rehber eklentinin iki ayar dosyasını anlatır:

- `plugins/SansSpawner/spawners.yml` — spawner türleri, bedeller, şanslar, duyuru (bölüm 1)
- `plugins/SansSpawner/config.yml` — diğer bütün ayarlar (bölüm 2–11)

Değişiklikten sonra sunucuyu yeniden başlatmanız gerekmez:

```
/sansspawner reload
```

Bu komut `config.yml`, `spawners.yml` ve `messages.yml` dosyalarını yeniden okur, ekrandaki
BossBar'ları kaldırır. Hatalı bir değer varsa konsola `config.yml: ...` ya da `spawners.yml: ...`
ile başlayan bir uyarı düşer ve o değer için varsayılan kullanılır.

> **Eski sürümden geçiş:** `spawners.yml` yoksa ve `config.yml` içinde eski `spawners:` bölümü
> varsa, eklenti ilk açılışta bu bölümü olduğu gibi `spawners.yml`'e taşır; fiyatlarınız korunur.
> Konsolda "spawners.yml dosyasına taşındı" notu çıkar. Sonra `config.yml`'deki eski bölümü
> silebilirsiniz, artık okunmaz.

> **`file-version`:** üç dosyanın başındaki bu satırı elle değiştirmeyin. Eklenti güncellenince
> eski dosyayı `<dosya>.v<eski>.bak` olarak yedekler; `config.yml`'de değerlerinizi koruyup yeni
> ayarları ekler, `spawners.yml`'de yalnızca yeni alanları (`broadcast-on-win`) ekler,
> `messages.yml`'i yenisiyle değiştirir. Ayrıntı: README → Güncelleme.

---

## 1. Spawner türleri (`spawners.yml`)

Hangi spawner'ın şansla alınabileceği, ne kadar tuttuğu ve şansı bu dosyada yazılır.
**Listede olmayan türdeki doğal spawner şansla alınamaz**; oyuncu "Creeper türü şansla alınamaz."
mesajını görür.

```yaml
ZOMBIE:
  display-name: "Zombi Spawnerı"
  cost: 5000.0
  chance: 65.0
  silk-bonus: 10.0
  broadcast-on-win: true
```

| Alan | Zorunlu | Açıklama |
| :--- | :--- | :--- |
| Anahtar (`ZOMBIE`) | Evet | Mob türünün Paper adı (`EntityType`), büyük harfle. Yanlış yazılırsa tür atlanır ve konsola uyarı düşer. |
| `display-name` | Hayır | Menüde, mesajlarda ve eşyada görünen ad. Yazılmazsa anahtar kullanılır. MiniMessage renkleri kullanılabilir. |
| `cost` | Evet | Bir denemenin bedeli (akçe). Başarılı da başarısız da olsa ödenir. Eksik ya da negatifse tür atlanır. `0` yazılırsa deneme bedavadır. |
| `chance` | Hayır | Temel başarı şansı (%), 0–100. Yazılmazsa 0 olur, yani hiç tutmaz. |
| `silk-bonus` | Hayır | Elinde İpeksi Dokunuş'lu kazma olana eklenen şans (%). Yazılmazsa `bonuses.silk-touch.default-bonus` kullanılır. |
| `broadcast-on-win` | Hayır | Bu tür kazanılınca sunucuya duyurulsun mu (sohbet + BossBar, bkz. bölüm 8). Yazılmazsa `true`. Hazır listede ucuz hayvan ve balıklarda `false`, düşman moblar ve 8.000 ⛃ üstü türlerde `true`. |

### Hazır gelen türler (60)

| Grup | Türler | Bedel · şans |
| :--- | :--- | :--- |
| Vanilla spawner'ları | Zombi, İskelet, Örümcek, Mağara Örümceği, Gümüşçün, Blaze, Magma Küpü | 5.000–25.000 ⛃ · %30–65 |
| Yerüstü düşmanlar | `ZOMBIE_VILLAGER`, `HUSK`, `DROWNED`, `STRAY`, `BOGGED`, `PARCHED` | 6.000–7.000 ⛃ · %55–60 |
| | `CREEPER`, `PHANTOM` · `PILLAGER` · `SLIME`, `WITCH` | 12.000 ⛃ · %45 · 10.000 ⛃ · %50 · 15.000 ⛃ · %40 |
| | `ENDERMAN`, `GUARDIAN` | 30.000 ⛃ · %25 |
| Nether | `ZOMBIFIED_PIGLIN` · `PIGLIN` · `HOGLIN` · `GHAST` · `STRIDER` | 20.000 · 15.000 · 12.000 · 30.000 · 8.000 ⛃ |
| | `WITHER_SKELETON` | 50.000 ⛃ · %15 |
| Yiyecek hayvanları | `PIG`, `COW`, `SHEEP`, `CHICKEN`, `RABBIT` · `MOOSHROOM` | 4.000 ⛃ · %70 · 8.000 ⛃ · %55 |
| Diğer hayvanlar | `HORSE`, `DONKEY`, `LLAMA`, `CAMEL`, `CAMEL_HUSK`, `WOLF`, `FOX`, `CAT`, `OCELOT`, `PANDA`, `PARROT`, `POLAR_BEAR`, `GOAT`, `BEE`, `FROG`, `ARMADILLO`, `BAT` | 6.000 ⛃ · %60 |
| Su canlıları | `COD`, `SALMON`, `PUFFERFISH`, `TROPICAL_FISH`, `SQUID` | 4.000 ⛃ · %70 |
| | `GLOW_SQUID`, `TURTLE`, `AXOLOTL`, `DOLPHIN`, `NAUTILUS`, `ZOMBIE_NAUTILUS` | 6.000 ⛃ · %60 |

20.000 ⛃ ve üstündeki türlerde İpeksi Dokunuş bonusu +%5, diğerlerinde +%10'dur.

> Vanilla dünya üretimi spawner'a yalnızca ilk 7 türü koyar: zindan, terk edilmiş maden, kale,
> Nether kalesi ve bastion. Diğer türler doğada kendiliğinden doğan moblardır. Bunlar özel
> zindan veya yapı eklentilerinin ya da yöneticilerin koyduğu spawner'lar için hazır bekler;
> böyle bir spawner yoksa oyunda hiçbir şeyi değiştirmezler.

Yeni türlerin adı `<lang:entity.minecraft.creeper> Spawnerı` biçimindedir. `<lang:...>` etiketi
yaratığın adını oyuncunun kendi dilinde yazar; Türkçe istemcide Türkçe görünür. Kendi adınızı
yazmak isterseniz düz metin kullanın: `display-name: "Creeper Spawnerı"`.

**Bilerek eklenmeyenler:** boss'lar (Ender Ejderhası, Wither, Warden, Yaşlı Gardiyan), Demir Golem
(sınırsız demir), Köylü, Shulker, Evoker (ölümsüzlük totemi), Vindicator, Ravager, Breeze ve
deneme odası mobları. Bunların spawner'ı ekonomiyi bozan çiftliklere yol açar. Yine de eklemek
isterseniz aynı biçimde yazabilirsiniz.

Fiyatlar başlangıç önerisidir. Oyuncuların harcamasını `/sansspawner stats` ile izleyip ayarlayın.

### Yeni tür eklemek

`spawners.yml`'e yeni bir anahtar eklemeniz yeterli. Örnekler:

```yaml
ENDERMAN:
  display-name: "Enderman Spawnerı"
  cost: 30000.0
  chance: 25.0
  silk-bonus: 5.0
WITCH:
  display-name: "Cadı Spawnerı"
  cost: 15000.0
  chance: 40.0
  broadcast-on-win: false
```

Sık kullanılan adlar: `ZOMBIE`, `HUSK`, `DROWNED`, `SKELETON`, `STRAY`, `SPIDER`, `CAVE_SPIDER`,
`SILVERFISH`, `BLAZE`, `MAGMA_CUBE`, `CREEPER`, `ENDERMAN`, `WITCH`, `SLIME`, `PIGLIN`,
`ZOMBIFIED_PIGLIN`, `WITHER_SKELETON`, `PIG`, `COW`, `CHICKEN`, `SHEEP`.
Tam liste Paper belgelerindeki `EntityType` sayfasındadır.

> Deneme spawner'ı (trial spawner) ayrı bir bloktur; bu eklenti yalnızca normal spawner ile çalışır.

### Bir türü kapatmak

Türün bloğunu silin ya da başına `#` koyun. O türdeki doğal spawner'lar artık şansla alınamaz.
Daha önce alınmış eşyalar ve yere konmuş oyuncu spawner'ları etkilenmez.

### Şans nasıl hesaplanır

```
toplam şans = en çok max-total-chance ( chance + İpeksi Dokunuş bonusu + rütbe bonusu )
bedel       = cost × bedel çarpanı
```

Örnek: Blaze, `chance: 30`, `silk-bonus: 5`, oyuncuda `sansspawner.bonus.10` var, elinde
İpeksi Dokunuş'lu kazma var:

```
30 + 5 + 10 = %45   (sınır %85 olduğu için kesilmez)
```

- İpeksi Dokunuş bonusu yalnızca **ana eldeki kazmada** İpeksi Dokunuş varsa eklenir.
- Sınır temel şansı da keser: `chance: 90` yazılsa bile `max-total-chance: 85` ise şans %85 olur.
- `sansspawner.bypass` yetkisi olan oyuncu bedel ödemez ve her zaman kazanır.

### Denge için ipucu

Bir spawner'ın **ortalama maliyeti** `cost ÷ (şans / 100)` olur.

| Ayar | Ortalama maliyet |
| :--- | ---: |
| `cost: 5000`, `chance: 65` | 7.692 ⛃ |
| `cost: 25000`, `chance: 30` | 83.333 ⛃ |
| `cost: 25000`, `chance: 50` | 50.000 ⛃ |
| `cost: 50000`, `chance: 100` | 50.000 ⛃ (şanssız, sabit fiyat) |

Spawner'ı zorlaştırmanın iki yolu var:

- **Bedeli artırmak** her denemeyi pahalı yapar.
- **Şansı düşürmek** şans faktörünü öne çıkarır, oyuncu daha çok dener.

`fail-mode: DESTROY` iken başarısız deneme spawner'ı yok eder. Bu yüzden düşük şans, spawner'ların
dünyadan hızla tükenmesi demektir. Nadir türlerde `COOLDOWN` daha az yıkıcıdır.

Ekonomideki gerçek etkiyi `/sansspawner stats` ile izleyin. Bu komut tür başına deneme sayısını,
başarı oranını ve eriyen akçeyi gösterir.

---

## 2. Genel ayarlar (`settings`)

| Ayar | Varsayılan | Açıklama |
| :--- | :--- | :--- |
| `currency-symbol` | `⛃` | Tutarların yanında görünen para sembolü. |
| `fail-mode` | `DESTROY` | Başarısız denemede ne olacağı. `DESTROY` spawner'ı parçalar. `COOLDOWN` spawner'ı yerinde bırakır ve `cooldown-seconds` boyunca kimse deneyemez. |
| `cooldown-seconds` | `1800` | `COOLDOWN` modunda bekleme süresi, saniye cinsinden (1800 = 30 dk). Süre blokta saklanır ve sunucu kapansa da korunur. |
| `max-total-chance` | `85.0` | Bütün bonuslarla ulaşılabilecek en yüksek şans (%). |
| `require-shift-right-click` | `true` | Menü yalnızca Shift + Sağ Tık ile açılır. `false` olursa normal sağ tık da açar. |
| `hint-on-right-click` | `true` | Shift'siz sağ tıklayana aksiyon çubuğunda bedel, şans ve "Shift + sağ tıklayın" ipucu gösterilir. Bir oyuncuya en fazla 3 sn'de bir gider. |
| `confirm-mode` | `GUI` | `GUI` 45 yuvalık onay menüsü açar (bkz. bölüm 9). `CLICK_TWICE` menü açmaz: bilgi aksiyon çubuğunda görünür ve ikinci Shift + Sağ Tık onaylar. |
| `confirm-seconds` | `5` | `CLICK_TWICE` modunda ikinci tık için süre (sn). |
| `block-normal-break-on-natural` | `true` | Doğal spawner'ı ödeme yapmadan kazmayla kırmayı engeller. |
| `natural-break-mode` | `CANCEL` | `CANCEL` kırmayı iptal eder. `NO_DROP` kırılmasına izin verir ama hiçbir şey düşmez (vanilla gibi). |
| `break-opens-menu` | `true` | Kırma iptal edildiğinde (`CANCEL`) yalnızca `GUI` modunda menüyü açar. `CLICK_TWICE` modunda kırma girişimi, o oyuncunun aynı blok için bekleyen onayını iptal eder. Ödeme için yeniden iki kez sağ tıklamak gerekir. |
| `protect-natural-from-explosions` | `true` | TNT, creeper, kristal ve yatak patlamaları doğal spawner'ı yok edemez. Oyuncu spawner'ları her durumda vanilla gibi patlar. |
| `allow-creative` | `false` | Yaratıcı moddaki oyuncu şans deneyebilir mi. Yaratıcı moddaki oyuncu doğal spawner'ı her durumda kırabilir. |
| `max-distance` | `6.0` | Onay anında oyuncu spawner'dan en fazla kaç blok uzakta olabilir. Uzaklaşan oyuncunun denemesi reddedilir. |
| `block-spawn-egg-change` | `true` | Spawn yumurtasıyla spawner türünü değiştirmeyi engeller (`sansspawner.admin` hariç). Ucuz spawner alıp Blaze'e çevirmeyi önler. |

`/sansspawner reload` ile `confirm-mode` değişirse açık Şans Spawner onay
menüleri kapanır ve bekleyen çift tık teklifleri iptal edilir. `confirm-seconds`
veya `require-shift-right-click` değişirse çift tık için yeniden teklif alınır.
Bu iki ayar açık menüleri kapatmaz. Aynı ayarları yeniden yüklemek bekleyen
teklifin süresini uzatmaz.

Ölen veya dünya değiştiren oyuncunun bekleyen onayı geçersiz olur. Oyuncu aynı
spawner'a döndüğünde yeniden teklif alır. Diğer oyuncuların onayları korunur.

## 3. Dünyalar (`worlds`)

```yaml
worlds:
  enabled-worlds:
    - "world"
    - "world_nether"
```

Eklenti yalnızca bu dünyalarda çalışır. Listede olmayan dünyada:

- doğal spawner'a dokunulmaz, menü açılmaz;
- kırma, patlama ve yumurta korumaları uygulanmaz.

Dünya adı sunucu klasöründeki adla birebir aynı olmalıdır.

## 4. Oyuncu spawner'ları (`player-placed`)

Oyuncunun yere koyduğu her spawner işaretlenir (sahibi kayıtlı olur) ve artık doğal sayılmaz.
Bu spawner'larda şans menüsü açılmaz.

| Ayar | Varsayılan | Açıklama |
| :--- | :--- | :--- |
| `silk-touch-pickup` | `true` | İpeksi Dokunuş'lu kazmayla kırılınca spawner eşyası düşer; akçe istenmez. |
| `owner-only` | `false` | Açıldığında spawner’ı yalnızca yerleştiren oyuncu veya `sansspawner.admin` yetkilisi geri alabilir. İpeksi Dokunuş veya Silk Spawner ile düşen eşyayı yerden yalnızca bloğu kıran oyuncu alabilir. |

Envanter doluysa eşya yerde kalır. Koruma açıkken huni de bu eşyayı alamaz.
Eşyayı kaybolmadan önce almak için envanterde bir yuva açın. Eşyayı aldıktan
sonra başka bir oyuncuya verebilirsiniz.

Eklenti kurulmadan önce yere konmuş spawner'larda işaret yoktur ve bunlar doğal sayılır.
Bir yönetici spawner'a bakarak şu komutlarla düzeltebilir:

- `/sansspawner mark <oyuncu>` spawner'ı o oyuncunun spawner'ı yapar.
- `/sansspawner unmark` spawner'ı yeniden doğal yapar.

## 5. Bonuslar (`bonuses`)

```yaml
bonuses:
  silk-touch:
    enabled: true
    default-bonus: 10.0
  rank:
    enabled: true
```

- **İpeksi Dokunuş:** türde `silk-bonus` yazmıyorsa `default-bonus` kullanılır. `enabled: false`
  bonusu tamamen kapatır; menüde "Bu sunucuda bonus vermiyor." yazar.
- **Rütbe:** oyuncuya `sansspawner.bonus.<sayı>` yetkisi verin. LuckPerms örneği:

  ```
  /lp group vip permission set sansspawner.bonus.5 true
  /lp group mvp permission set sansspawner.bonus.10 true
  ```

  Birden fazla varsa **en yüksek** olan geçerlidir; bonuslar toplanmaz. Ondalık da yazılabilir
  (`sansspawner.bonus.7.5`). `false` verilmiş yetki sayılmaz.

## 6. Bedel çarpanı (`cost-multipliers`)

Belirli izne sahip oyunculara bedeli katlamak için kullanılır. Varsayılan kapalıdır (`{}`).

```yaml
cost-multipliers:
  hs.cag.3: 1.5
  hs.cag.5: 2.5
```

- Oyuncunun sahip olduğu izinlerden **en yüksek çarpan** uygulanır; hiçbiri yoksa ×1.
- Örnekte `hs.cag.5` izni olan oyuncu 25.000 ⛃'lik Blaze için 62.500 ⛃ öder.
- 1'den küçük çarpan indirim yapar. Örneğin `vip.indirim: 0.8` ile %20 indirim yapılır.

## 7. Sesler (`sounds`)

Her ses `"ad"`, `"ad ses"` ya da `"ad ses perde"` biçiminde yazılır:

```yaml
sounds:
  success: "entity.player.levelup 1.0 1.0"
  hint: "block.note_block.pling 0.3 1.6"
```

- **Ad:** Minecraft ses anahtarı (`entity.player.levelup`). Bukkit adı da olur (`ENTITY_PLAYER_LEVELUP`).
- **Ses:** 0 ve üstü; 1.0 normal yükseklik. **Perde:** 0.5–2.0; 1.0 normal.
- Bir sesi kapatmak için `""` yazın. Yanlış yazılan ad konsola uyarı düşürür ve o ses çalmaz.

Varsayılanlar sunucunun ses sözlüğündendir: aynı olay her yerde aynı sesi çalar, durum sembolüyle
eşleşir.

| Anahtar | Varsayılan | Ne zaman |
| :--- | :--- | :--- |
| `menu-open` | çan (`block.bell.use`) | Onay menüsü açılınca: geri alınamaz işlem uyarısı |
| `menu-close` | düğme tıkı | Vazgeç |
| `confirm-prompt` | pling | `CLICK_TWICE` modunda ilk tıkta veya süre dolduktan sonra yeni teklif gösterildiğinde |
| `hint` | kısık pling | Shift'siz sağ tık ipucu |
| `success`, `success-extra` | seviye atlama + totem | Kazanınca |
| `fail`, `fail-extra` | örs kırılması + cam | Kaybedince |
| `no-money` | köylü "hıh" | Bakiye yetersiz |
| `deny` | köylü "hıh" | Yetki yok, uzak, desteklenmeyen tür, sahibi değil … (✘) |
| `cooldown` | bas notası | Spawner dinlenirken tekrar denendiğinde (⌛) |
| `warning` | tiz çan | Kazma engeli, meşgul, bedel/şans değişti (⚠) |
| `pickup` | tecrübe küresi | İpeksi Dokunuş ile geri alma, yönetici komutları (✔) |

`CLICK_TWICE` modunda onay süresi dolarsa bir sonraki tıklama yeni bir teklif
gösterir ve ücret alınmaz. Spawner dinlenirken ikinci tıklama reddedilirse
bekleyen teklif iptal edilir. Dinlenme bitince yeniden iki tıklama gerekir.
Her iki bildirim sesini de yalnızca tıklayan oyuncu duyar.

Kazanım duyurusunun sesi `announcements.broadcast.sound` altındadır (bölüm 8).

## 8. Duyurular, BossBar ve başlık (`announcements`)

Bir oyuncu doğal spawner'ı şansla aldığında bütün sunucuya duyurulur. Üç tür duyuru vardır:

| Tür | Ne zaman | Çubuk |
| :--- | :--- | :--- |
| Kazanım | Zar tuttu | sarı (`bossbar.color`) |
| Nadir kazanım | Zar tuttu ve şans `rare.max-chance` (varsayılan %25) ya da altında | mor, pembe ile nabız atar |
| Kaybetme | Zar tutmadı ve bedel `fail.min-cost` (varsayılan 10.000) ya da üstünde | kırmızı |

Kazanan ya da kaybeden oyuncunun ekranına ayrıca büyük bir başlık çıkar.

> **Duyuru görmüyorsanız:** OP oyuncular varsayılan olarak `sansspawner.bypass` yetkisine sahiptir.
> Bypass ile alınan spawner bedelsizdir ve şans sayılmaz, bu yüzden **duyurulmaz**; bunun yerine
> yöneticiye "Yetkili alımı şans sayılmaz, duyurulmadı." notu düşer. Denemek için:
> - `/sansspawner announce [win|rare|fail] [mob]` ile duyuruyu, çubuğu ve başlığı yalnızca kendinize
>   gösterin;
> - ya da OP olmayan bir oyuncuyla deneyin; ya da `announce-bypass: true` yapın;
> - ucuz hayvan ve balık türlerinde `spawners.yml` içinde `broadcast-on-win: false` olduğunu
>   unutmayın: bu türlerin sıradan kazanımı yalnızca başlıkla gösterilir, nadirse duyurulur.

Tür bazında kapatmak için `spawners.yml`'de `broadcast-on-win: false` yazın.

```yaml
announcements:
  broadcast:
    enabled: true
    sound: "block.note_block.pling 0.7 1.0"
  bossbar:
    enabled: true
    scope: "GLOBAL"
    duration-seconds: 7
    color: "YELLOW"
    overlay: "PROGRESS"
    animate-progress: true
    max-concurrent: 2
  rare:
    enabled: true
    max-chance: 25.0
    color: "PURPLE"
    pulse: true
    sound: "block.amethyst_block.chime 1.0 1.2"
  fail:
    enabled: true
    min-cost: 10000.0
    chat: true
    bossbar: true
    color: "RED"
    sound: "block.note_block.bass 0.6 0.8"
  title:
    enabled: true
    on-fail: true
    fade-in-ms: 300
    stay-ms: 2500
    fade-out-ms: 700
  announce-bypass: false
```

**Sohbet duyurusu** GRAINLORD sarı önekiyle başlar ve tek cümledir. En uzun ad ve türle de
320 px'e sığsın diye ikinci satır önek hizasından devam eder:

```
ɢʀᴀɪɴʟᴏʀᴅ › Hasan, %35 şansla
            Blaze Spawnerı kazandı. (✔)

ɢʀᴀɪɴʟᴏʀᴅ › ɴᴀᴅɪʀ › Hasan, %5 şansla
            Blaze Spawnerı kazandı. (✔)

ɢʀᴀɪɴʟᴏʀᴅ › Hasan, %30 şansı tutturamadı.
            Blaze Spawnerı parçalandı. (✘)
```

| Ayar | Varsayılan | Açıklama |
| :--- | :--- | :--- |
| `broadcast.enabled` | `true` | Sohbet duyurusu açık mı. |
| `broadcast.sound` | pling, 0.7 | Duyuru anında bütün çevrimiçi oyunculara çalan ses. `""` kapatır. |
| `bossbar.enabled` | `true` | BossBar açık mı. |
| `bossbar.scope` | `GLOBAL` | Kimler görür: `GLOBAL` bütün sunucu, `WORLD` kazananla aynı dünya, `PLAYER` yalnızca kazanan. |
| `bossbar.duration-seconds` | `7` | Ekranda kalma süresi. |
| `bossbar.color` | `YELLOW` | `YELLOW` (GRAINLORD sarısı), `GREEN`, `PURPLE`, `RED`, `BLUE`, `WHITE`, `PINK`. |
| `bossbar.overlay` | `PROGRESS` | Çubuk biçimi: `PROGRESS` düz, `NOTCHED_6`, `NOTCHED_10`, `NOTCHED_12`, `NOTCHED_20` bölmeli. |
| `bossbar.animate-progress` | `true` | `true` iken çubuk 2 tick'te bir 1.0'dan 0.0'a akıcı biçimde azalır; `false` iken dolu kalır ve süre bitince kalkar. |
| `bossbar.max-concurrent` | `2` | Aynı anda üst üste en fazla kaç çubuk. Aşılırsa en eski çubuk kaldırılır. |
| `rare.enabled` | `true` | Nadir kazanım duyurusu açık mı. `broadcast-on-win: false` olan türlerde de duyurulur. |
| `rare.max-chance` | `25.0` | Şans bu yüzde ya da altındaysa kazanım nadir sayılır. |
| `rare.color` | `PURPLE` | Nadir çubuğun rengi. |
| `rare.pulse` | `true` | Çubuk yarım saniyede bir pembe ile yer değiştirir. |
| `rare.sound` | ametist, 1.0 | Duyuru sesine ek olarak çalar. `""` kapatır. |
| `fail.enabled` | `true` | Kaybetme duyurusu açık mı. |
| `fail.min-cost` | `10000.0` | Bedel bundan azsa yalnızca oyuncunun başlığı çıkar, sunucuya duyurulmaz. |
| `fail.chat` / `fail.bossbar` | `true` | Kaybetmede sohbet duyurusu / çubuk. |
| `fail.color` | `RED` | Kaybetme çubuğunun rengi. |
| `fail.sound` | bas, 0.6 | Kaybetme duyurusunda çalan ses. `""` kapatır. |
| `title.enabled` | `true` | Kazanan oyuncunun ekranında başlık. |
| `title.on-fail` | `true` | Kaybeden oyuncunun ekranında başlık. |
| `title.fade-in-ms` / `stay-ms` / `fade-out-ms` | `300` / `2500` / `700` | Başlığın giriş, ekranda kalma ve çıkış süreleri. |
| `announce-bypass` | `false` | `true` iken yetkili (bypass) alımlar da duyurulur. |

`GLOBAL` çubuk ekrandayken sunucuya giren oyuncu da çubuğu görür.

`/sansspawner reload` ve sunucu kapanışı açık bütün çubukları gizler ve zamanlayıcılarını
durdurur; bellekte iz kalmaz. Metinler `messages.yml` → `announce` altındadır: `chat`, `bossbar`,
`rare-chat`, `rare-bossbar`, `fail-chat`, `fail-bossbar`, `title`, `title-sub`, `rare-title`,
`rare-title-sub`, `fail-title`, `fail-title-sub`, `result-destroy`, `result-cooldown`, `bypass-note`.
`<player>`, `<mob>`, `<chance>`, `<cost>`, `<time>` ve kaybetmede `<result>` (parçalandı ya da
dinleniyor) kullanılabilir.

## 9. Onay menüsü

45 yuvalık menü sunucu menü düzenine uyar: bilgi üst ortada, Vazgeç alt ortada. Çerçeve siyah camdır;
dört köşe ile bilgi ve Vazgeç öğelerinin iki yanı sarı camla vurgulanır.

| Yuva | Öğe | Gösterir |
| :--- | :--- | :--- |
| 4 | Spawner | Menünün amacı ve deneme adımları |
| 10 | Altın külçe | Bedel |
| 11 | Tecrübe şişesi | Türün temel şansı |
| 12 | Kitap / büyülü kitap | İpeksi Dokunuş bonusu (eldeki kazmada varsa parlar) |
| 13 | Nether yıldızı | Toplam şans ve sınır |
| 14 | İsim etiketi | Rütbe bonusu (varsa parlar) |
| 15 | TNT / saat | Başarısızlıkta ne olacağı (`DESTROY` / `COOLDOWN`) ve kaybetme payı |
| 16 | Ayçiçeği / ölü çalı | Bakiye ve denemeden sonra kalan; yetmiyorsa eksik tutar |
| 19–25 | Yeşil / kırmızı cam | Şans göstergesi: yeşil yuvalar kazanma, kırmızılar kaybetme payı; açılışta soldan sağa dolar |
| 31 | Yeşil beton / gri beton | şᴀɴsıɴı ᴅᴇɴᴇ; bakiye yetmiyorsa "ʙᴀᴋɪʏᴇ ʏᴇᴛᴇʀsɪᴢ" |
| 40 | Bariyer | Vazgeç |

Bütün metinler `messages.yml` → `menu.*` altındadır (`<ad>-name`, `<ad>-lore`).

### Çerçeveli kartlar

Bilgi kartları (4, 10–16, 31) çerçeveli düzendedir:

```
           ❖ ʙᴇᴅᴇʟ ❖                     ad: small caps, gradyan, ortalı
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━   iki renk arasında akan çizgi
   Her denemenin ücreti peşin alınır.   giriş: iki kısa cümle, ortalı
    Zar tutmasa da akçe geri dönmez.

━━━━━━━━━━━ ❖ ᴅᴇɴᴇᴍᴇ ❖ ━━━━━━━━━━━    bölüm başlığı: ortalı, yanları zeminden renge açılır
▸ ᴛᴜᴛᴀʀ › Bir deneme 25.000 ⛃ akçe tutar.     maddeler sola hizalı
▸ ɪᴀᴅᴇ › Hiçbir sonuçta geri ödeme yapılmaz.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

Lore satırlarında üç komut kullanılır:

| Komut | Ne yapar |
| :--- | :--- |
| `<cizgi:#FFC94D:#FFD84D>` | Kart genişliğinde, iki renk arasında akan üstü çizili çizgi |
| `<baslik:#FFC94D>ᴅᴇɴᴇᴍᴇ` | Ortalı, kalın bölüm başlığı; iki yanında zeminden bu renge açılan çizgi |
| `<orta>` | Satırı kart genişliğine göre ortalar |

Kart genişliği, yer tutucular oyuncunun gerçek değerleriyle (mob adı, bedel, bakiye) doldurulduktan
sonra piksel olarak ölçülür. Bu yüzden uzun bir mob adı ya da büyük bir bedel çerçeveyi bozmaz.
Kart en az 216 px genişliğindedir; böylece kartların çizgileri aynı boyda durur. Lore'da çizgi
varsa ad da kendiliğinden ortalanır. Komut kullanmayan öğeler (Vazgeç, şans camları) düz kalır.

Durum sembolü (`(✔)`, `(✘)`, `(⚠)`, `(⌛)`) ❖ çerçeveli adın içine yazılmaz; girişin son cümlesinin
sonunda durur.

## 10. İşlem kaydı (`audit-log`)

`enabled: true` iken her deneme `plugins/SansSpawner/logs/spawner-transactions.log` dosyasına bir
satır olarak yazılır. Satırda tarih, oyuncu, koordinat, tür, bedel, şans, zar ve sonuç bulunur.

## 11. Spawner eşyası (`item`)

Başarılı denemede verilen eşyanın adı ve açıklaması, MiniMessage biçiminde yazılır.

| Yer tutucu | Değer |
| :--- | :--- |
| `<mob>` | Türün `display-name` değeri |
| `<entity>` | Yaratığın oyuncunun dilindeki adı |
| `<type>` | Paper adı (`BLAZE`) |

Değişiklik yalnızca bundan sonra verilen eşyalara uygulanır.

---

## Yetkiler

| Yetki | Varsayılan | Ne verir |
| :--- | :--- | :--- |
| `sansspawner.use` | herkes | Şans denemek, `/sansspawner info` |
| `sansspawner.bypass` | OP | Bedelsiz ve her zaman başarılı deneme (duyurulmaz; bkz. bölüm 8) |
| `sansspawner.admin` | OP | `reload`, `version`, `give`, `stats`, `mark`, `unmark`, `announce`; yumurtayla tür değiştirme; `owner-only` olsa da her spawner'ı geri alma |
| `sansspawner.bonus.<sayı>` | yok | Rütbe şans bonusu |

## Komutlar

| Komut | Ne yapar |
| :--- | :--- |
| `/sansspawner reload` | `config.yml`, `spawners.yml`, `messages.yml`'i yeniden okur; BossBar'ları kaldırır |
| `/sansspawner version` | Eklenti sürümü, üç dosyanın sürümü, yüklü tür sayısı ve ekonomi sağlayıcısı |
| `/sansspawner give <oyuncu> <TÜR> [adet]` | Spawner eşyası verir (ör. `give Ali BLAZE 2`) |
| `/sansspawner info` | Bakılan spawner'ın kökenini, türünü, bedelini ve şansını gösterir |
| `/sansspawner stats [oyuncu]` | Tür başına ya da oyuncu başına istatistik |
| `/sansspawner mark [oyuncu]` / `unmark` | Spawner'ı oyuncu spawner'ı ya da doğal yapar |
| `/sansspawner announce [win\|rare\|fail] [mob]` | Duyuru, çubuk ve başlığı yalnızca size gösterir (önizleme) |

## Sık yapılan ayarlar

**Spawner'lar yok olmasın, yalnızca beklesin:**
```yaml
settings:
  fail-mode: "COOLDOWN"
  cooldown-seconds: 3600
```

**Menü olmadan, iki tıkla onay:**
```yaml
settings:
  confirm-mode: "CLICK_TWICE"
  confirm-seconds: 5
```

**Kazmayla kırınca da (ödemesiz) yok olsun, vanilla gibi:**
```yaml
settings:
  natural-break-mode: "NO_DROP"
```

**Şans sınırını kaldırmak (bonuslarla %100'e kadar):**
```yaml
settings:
  max-total-chance: 100.0
```

**Duyuruyu yalnızca kazanana göster, sohbeti kapat:**
```yaml
announcements:
  broadcast:
    enabled: false
  bossbar:
    scope: "PLAYER"
```

**Sabit fiyatlı satış (şans yok):** `spawners.yml`'de türe `chance: 100.0` yazın ve `max-total-chance: 100.0` yapın.

**Mesajları değiştirmek:** metinler `messages.yml` dosyasındadır. Etiketler, eşya adları ve
başlıklar small caps yazılır (`▸ ᴛᴜᴛᴀʀ › ...`); `s` ve `ғ` kullanın, `ꜱ`/`ꜰ` kullanmayın; `ğ`, `x`,
`w`, `q` içeren sözcükleri normal bırakın. Eklenti güncellenince `messages.yml` yenisiyle
değiştirilir; kendi metinleriniz `messages.yml.v<eski>.bak` yedeğinde kalır, oradan geri taşıyın.
