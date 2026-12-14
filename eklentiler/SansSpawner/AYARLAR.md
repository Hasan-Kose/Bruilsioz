# Şans Spawner · Ayarlar Rehberi

Bu rehber `plugins/SansSpawner/config.yml` dosyasındaki her ayarı ve spawner türlerinin nasıl
düzenleneceğini anlatır. Değişiklikten sonra sunucuyu yeniden başlatmanız gerekmez:

```
/sansspawner reload
```

Bu komut `config.yml` ve `messages.yml` dosyalarını yeniden okur. Hatalı bir değer varsa konsola
`config.yml: ...` ile başlayan bir uyarı düşer ve o değer için varsayılan kullanılır.

---

## 1. Spawner türleri (`spawners`)

Hangi spawner'ın şansla alınabileceği, ne kadar tuttuğu ve şansı bu bölümde yazılır.
**Listede olmayan türdeki doğal spawner şansla alınamaz**; oyuncu "Creeper türü şansla alınamaz."
mesajını görür.

```yaml
spawners:
  ZOMBIE:
    display-name: "Zombi Spawnerı"
    cost: 5000.0
    chance: 65.0
    silk-bonus: 10.0
```

| Alan | Zorunlu | Açıklama |
| :--- | :--- | :--- |
| Anahtar (`ZOMBIE`) | Evet | Mob türünün Paper adı (`EntityType`), büyük harfle. Yanlış yazılırsa tür atlanır ve konsola uyarı düşer. |
| `display-name` | Hayır | Menüde, mesajlarda ve eşyada görünen ad. Yazılmazsa anahtar kullanılır. MiniMessage renkleri kullanılabilir. |
| `cost` | Evet | Bir denemenin bedeli (akçe). Başarılı da başarısız da olsa ödenir. Eksik ya da negatifse tür atlanır. `0` yazılırsa deneme bedavadır. |
| `chance` | Hayır | Temel başarı şansı (%), 0–100. Yazılmazsa 0 olur, yani hiç tutmaz. |
| `silk-bonus` | Hayır | Elinde İpeksi Dokunuş'lu kazma olana eklenen şans (%). Yazılmazsa `bonuses.silk-touch.default-bonus` kullanılır. |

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

Bölüme yeni bir anahtar eklemeniz yeterli. Örnekler:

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
  CREEPER:
    display-name: "<#55FF55>Creeper Spawnerı"
    cost: 12000.0
    chance: 45.0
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
| `confirm-mode` | `GUI` | `GUI` 27 yuvalık onay menüsü açar. `CLICK_TWICE` menü açmaz: bilgi aksiyon çubuğunda görünür ve ikinci Shift + Sağ Tık onaylar. |
| `confirm-seconds` | `5` | `CLICK_TWICE` modunda ikinci tık için süre (sn). |
| `block-normal-break-on-natural` | `true` | Doğal spawner'ı ödeme yapmadan kazmayla kırmayı engeller. |
| `natural-break-mode` | `CANCEL` | `CANCEL` kırmayı iptal eder. `NO_DROP` kırılmasına izin verir ama hiçbir şey düşmez (vanilla gibi). |
| `break-opens-menu` | `true` | `CANCEL` modunda kırma denemesi şans menüsünü de açar. |
| `protect-natural-from-explosions` | `true` | TNT, creeper, kristal ve yatak patlamaları doğal spawner'ı yok edemez. Oyuncu spawner'ları her durumda vanilla gibi patlar. |
| `allow-creative` | `false` | Yaratıcı moddaki oyuncu şans deneyebilir mi. Yaratıcı moddaki oyuncu doğal spawner'ı her durumda kırabilir. |
| `max-distance` | `6.0` | Onay anında oyuncu spawner'dan en fazla kaç blok uzakta olabilir. Uzaklaşan oyuncunun denemesi reddedilir. |
| `block-spawn-egg-change` | `true` | Spawn yumurtasıyla spawner türünü değiştirmeyi engeller (`sansspawner.admin` hariç). Ucuz spawner alıp Blaze'e çevirmeyi önler. |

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
| `owner-only` | `false` | `true` olursa yalnızca spawner'ı koyan oyuncu (ve `sansspawner.admin`) geri alabilir. |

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

Minecraft ses adları (`entity.player.levelup` gibi). Bir sesi kapatmak için `""` yazın.

| Anahtar | Ne zaman |
| :--- | :--- |
| `success`, `success-extra` | Başarılı denemede |
| `fail`, `fail-extra` | Başarısız denemede |
| `no-money` | Bakiye yetersizken |
| `menu-open` | Menü açılınca, ya da `CLICK_TWICE` modunda ilk tıkta |

## 8. İşlem kaydı (`audit-log`)

`enabled: true` iken her deneme `plugins/SansSpawner/logs/spawner-transactions.log` dosyasına bir
satır olarak yazılır. Satırda tarih, oyuncu, koordinat, tür, bedel, şans, zar ve sonuç bulunur.

## 9. Spawner eşyası (`item`)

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
| `sansspawner.bypass` | OP | Bedelsiz ve her zaman başarılı deneme |
| `sansspawner.admin` | OP | `reload`, `give`, `stats`, `mark`, `unmark`; yumurtayla tür değiştirme; `owner-only` olsa da her spawner'ı geri alma |
| `sansspawner.bonus.<sayı>` | yok | Rütbe şans bonusu |

## Komutlar

| Komut | Ne yapar |
| :--- | :--- |
| `/sansspawner reload` | Ayarları ve mesajları yeniden okur |
| `/sansspawner give <oyuncu> <TÜR> [adet]` | Spawner eşyası verir (ör. `give Ali BLAZE 2`) |
| `/sansspawner info` | Bakılan spawner'ın kökenini, türünü, bedelini ve şansını gösterir |
| `/sansspawner stats [oyuncu]` | Tür başına ya da oyuncu başına istatistik |
| `/sansspawner mark [oyuncu]` / `unmark` | Spawner'ı oyuncu spawner'ı ya da doğal yapar |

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

**Sabit fiyatlı satış (şans yok):** türde `chance: 100.0` yazın ve `max-total-chance: 100.0` yapın.

**Mesajları değiştirmek:** metinler `messages.yml` dosyasındadır. Eklentiyi güncelledikten sonra
yeni metinleri almak için eski `messages.yml` dosyasını silip `/sansspawner reload` yapın.
