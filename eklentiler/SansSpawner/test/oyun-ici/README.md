# Oyun içi testler

`suite.js` bir test sunucusunu başlatır, iki bot oyuncu (Ali, Veli) bağlar ve eklentiyi
gerçek oyun akışıyla dener: Shift + Sağ Tık, menü, ödeme, zar, kırma, yere koyma, İpeksi
Dokunuş ile geri alma, bekleme süresi, yetersiz bakiye, yaratıcı mod, spawn yumurtası,
desteklenmeyen tür, çift tık onayı, uzaklaşma, iki oyuncunun aynı anda onaylaması,
envanter dolu ve OP bypass. Şans config'te %100 / %0 yapılarak sonuç kesinleştirilir;
test bitince config eski hâline döner.

`node identity.js` boş bir yerel Paper sunucusunda aynı konumdan iki yetkili
kazanımı yapar. Bot yetkisini bıraktıktan sonra birini yerleştirir. Gerçek sunucu
yeniden başlatması, bilgi komutu, İpeksi Dokunuş ve tekrar yerleştirme boyunca
iki UUID'nin ayrı kaldığını ve kimlik günlüğünün ekonomi kayıtlarına karışmadığını
denetler. Varsayılan yapılandırma ve aşağıdaki `SRV` ile `JAVA` değişkenleri gerekir.

`NO_AUDIT=1 node identity.js` için ayrı bir boş sunucu kullanın. Betik kaynak
dizindeki varsayılan `config.yml` dosyasını test sunucusuna kopyalarken yalnızca
`audit-log.enabled` ayarını kapatır. UUID'leri doğrudan eşya açıklamasından okur
ve yeniden başlatma ile geri alma sonrasında bloktaki kimlikle karşılaştırır.
Sunucu kapandığında kimlik ve işlem günlüklerinin oluşmadığını da doğrular.

`node identity-conflict.js` boş bir yerel sunucuda iki yapay UUID kullanır.
Eski konumda farklı kimlik varken uyarı çıkmamalıdır. Aynı UUID'yi taşıyan
iki blok birlikte dururken tek uyarı, doğru UUID ve iki konum beklenir.
Bot blokların değişmediğini ve ek işlem oluşmadığını denetler. Ayrı bir
boş sunucuda `NO_AUDIT=1 node identity-conflict.js` ile günlük kapalıyken
kimlik kaydı ve uyarı oluşmadığını sınayın.

`RESTART_TEST=1 node identity-conflict.js` son yerleştirmeden önce Paper’ı
kapatıp yeniden açar. Açılışta uyarı çıkmamalı, sonraki çakışma tek uyarı
üretmelidir. Ayrı bir boş sunucuda `NO_AUDIT=1 RESTART_TEST=1 node identity-conflict.js`
ile uyarı, kimlik günlüğü ve konum dosyası oluşmadığını doğrulayın.

`CRASH_TEST=1 node identity-conflict.js` yalnızca boş ve geçici bir yerel
sunucuda çalıştırılmalıdır. Test dünyayı diske kaydeder, 13 saniye bekler ve
kendi Paper alt sürecini normal kapanış yapmadan sonlandırır. Yeniden açılışta
iki blok korunmalı, üçüncü konumda aynı kimlik için tek uyarı çıkmalıdır.
Ayrı bir geçici dünyada `NO_AUDIT=1 CRASH_TEST=1 node identity-conflict.js`
ile konum dosyasının ve uyarının oluşmadığını doğrulayın.

`INTERRUPTED_WRITE_TEST=1 node identity-conflict.js` için işlem günlüğü açık,
boş ve geçici bir yerel sunucu kullanın. Test ilk konumun kaydını saklar,
aynı kimliği başka bir konuma taşıdıktan sonra yukarıdaki ani kapanışı uygular.
Paper kapalıyken eski kaydı ve son kaydın yarısını iki geçici dosya olarak
bırakır. Yeniden açılışta son sağlam kayıt korunmalı, çakışma uyarısı yalnızca
iki etkin konumu göstermeli ve sonraki yerleştirme ana kaydı güncellemelidir.

`TRANSFER_TEST=1 node identity.js` için günlük açık, ayrı bir boş sunucu kullanın.
Betik yalnızca geçici yapılandırmada `player-placed.owner-only` ayarını açar.
Ali, kazandığı iki spawner'dan birini yerleştirip geri alır ve yere bırakarak
Veli'ye verir. Veli aynı spawner'ı yerleştirir. Yeniden başlatmanın ardından
blokta ilk spawner kimliği ve Veli'nin oyuncu kimliği bulunmalıdır. Ali'nin
İpeksi Dokunuş ile geri alma isteği reddedilmeli, Veli tek eşya almalıdır.
Betik her hareketin doğru oyuncuya yazıldığını ve ek işlem oluşmadığını da sınar.
Bu seçenek `NO_AUDIT=1` ile birlikte kullanılamaz.

`TRANSFER_DISCONNECT=1 node identity.js` aynı devir testini iki ani bağlantı
kesintisiyle çalıştırır. İlkinde spawner yerdeyken Ali'nin bağlantısı kesilir.
Ali yeniden girdikten sonra Veli'nin o eşyayı aldığını bildiren paket gelir gelmez
Veli'nin bağlantısı kesilir. Botlar tekrar bağlandığında her birinde beklenen
kimliğe sahip tek spawner bulunmalı, yerde kopya kalmamalı ve devir ek bir
işlem oluşturmamalıdır. Bu seçenek devir testini kendiliğinden açar ve
`NO_AUDIT=1` ile birlikte kullanılamaz.

`EE_TOOL=1 node identity.js` devir testini Silk Spawner I, İpeksi Dokunuş I
ve Verimlilik IV ile çalıştırır. WorldGuard ve ExcellentEnchants 5.4.3 yüklü,
işlem günlüğü açık, boş bir yerel Paper sunucusu kullanın. İki botun elindeki
büyü seviyeleri sunucudan okunur. Eski sahibin isteği reddedilmeli, her
başarılı kırmada aynı kimlik için tek bir `DROP_EE` veya `DROP_SILK` kaydı
oluşmalıdır. Test hangi büyünün eşyayı düşürdüğünü sonuçta gösterir.

`EE_TOOL=stress node identity.js` sınır testinde komutla normal üst sınırın
üzerinde Silk Spawner IV verir. Varsayılan ExcellentEnchants ayarlarıyla
her iki kırma da `DROP_EE` üretmelidir. Testler büyü ve spawner şanslarını
yapılandırma dosyalarında değiştirmez. İki seçenek de `TRANSFER_DISCONNECT=1`
ile çalıştırılabilir. Her çalıştırmada ayrı bir geçici dünya kullanın.

`WG_TRANSFER=1` devir testini WorldGuard bölgesinde çalıştırır. WorldGuard,
WorldEdit ve ExcellentEnchants yüklü, işlem günlüğü açık ve boş bir yerel
Paper sunucusu kullanın. Hazırlık betiği bölge dosyasını yeniden oluşturur.
Yalnızca bu test için ayrılmış geçici sunucuda, `SRV` ve `JAVA` ayarlandıktan
sonra `test/oyun-ici` dizininden çalıştırın.

```bash
prep="$PWD/wg-hazirlik.sh"
(cd "${SRV:?}" && WG_TRANSFER=1 bash "$prep") &&
  WG_TRANSFER=1 EE_TOOL=1 TRANSFER_DISCONNECT=1 node identity.js
```

`devir` bölgesinde Ali üye olarak kalır, ancak eski sahip olduğu için
spawner’ı geri alamaz. Veli yeni sahip olsa da üyeliği kaldırıldığında ve
üyeliği geri verilip `block-break` yasaklandığında spawner’ı kıramamalıdır.
Her iki rette de blok kimliği, sahiplik, eşyalar ve işlem sayısı korunmalıdır.
Kırma izni geri geldiğinde Veli aynı kimlikli tek eşya almalıdır.
Ayrı geçici sunucularda `EE_TOOL=stress` veya yalnızca İpeksi Dokunuş
için `EE_TOOL=0` ile de çalıştırabilirsiniz.

`FULL_TRANSFER=player` ve `FULL_TRANSFER=hopper` devir testinde Veli'nin
kazma dışındaki 35 yuvasını taşla doldurur. Yukarıdaki bölge hazırlığını her
seferinde ayrı bir boş sunucuda yapın. Örneğin
`WG_TRANSFER=1 EE_TOOL=stress FULL_TRANSFER=player node identity.js` ile eski
sahibi, `WG_TRANSFER=1 EE_TOOL=0 FULL_TRANSFER=hopper node identity.js` ile
huniyi sınayın. Her iki testi de diğer kazmayla çalıştırabilirsiniz.

İzin geri geldikten sonra yerde aynı kimlikle tek spawner kalmalıdır.
Eski sahip veya huni aynı noktadaki kontrol taşını alabilmeli, spawner’ı
alamamalıdır. Veli bir yuva açınca tek spawner almalı, yerde kopya ve
günlükte fazladan işlem olmamalıdır.

`RESTART_DROP=1` seçeneğini `FULL_TRANSFER=player` veya `FULL_TRANSFER=hopper`
ile birlikte kullanın. Örneğin `WG_TRANSFER=1 EE_TOOL=stress FULL_TRANSFER=hopper RESTART_DROP=1 node identity.js`
komutu, eşya yerdeyken Veli’nin bağlantısını keser ve Paper’ı normal şekilde
yeniden başlatır. Veli geri gelmeden önce yerdeki eşyanın UUID’si ve spawner
kimliği korunmalıdır. Yeniden girişte envanter dolu kalmalı, eski sahip veya
huni spawner’ı alamamalı ve Veli bir yuva açtığında tek eşya almalıdır.

`reconnect.js` boş bir test dünyasında varsayılan Zombi Spawnerı ayarlarıyla çalışır.
Onaylamadan çıkışı, iki oyuncunun eş zamanlı onayını ve onay tıklamasının hemen
ardından bağlantının kesilmesini sınar. Botlar yeniden girince işlem kaydı, bakiye,
envanter ve blok birbiriyle tutarlı olmalıdır. Betik fiyatı ve şansı değiştirmez.
Normal çıkış için `node reconnect.js`, bağlantıyı aniden kesmek için
`ABRUPT=1 node reconnect.js` kullanın. Her iki çalıştırmada da aşağıdaki `SRV`
ve `JAVA` değişkenlerini ayarlayın ve ayrı, temiz test sunucuları kullanın.

`node menu-text.js` boş bir yerel sunucuda varsayılan ayarlarla çalışır.
İki botun bakiyelerini değiştirir, onay durumunu ve her oyuncunun kendi
bakiyesini gördüğünü doğrular. Geçici `messages.yml` dosyasında bir başlığa
ve bir açıklama satırına `<balance>` ekler. Yeniden yüklemeden sonra iki
oyuncunun değerlerini ve özgün metinlere dönünce 45 yuvanın içeriğini
karşılaştırır. Aynı oyuncunun bakiyesini 4.999 akçeden 5.000 akçeye
çıkararak eksik ve kalan tutarları kontrol eder. Her iptalden sonra
bakiyeyi yeniden okur. Ayrıca onay düğmesinin yalnızca yeterli bakiye varsa
parladığını ve vazgeçme kartının açıklaması boş bırakıldığında adının
görünmeye devam ettiğini doğrular. Test yalnızca vazgeçme düğmesini kullanır.

İlk açılışı da sınamak için kaynak ağacındaki `test/oyun-ici` dizininde
`CUSTOM_START=1 node menu-text.js` çalıştırın. Bu seçenek, boş test
sunucusu başlamadan önce `src/main/resources/messages.yml` kopyasındaki
bilgi kartına bakiye alanları ekler. İki oyuncunun ilk menülerini kontrol
ettikten sonra varsayılan metinleri yükleyip normal testlere devam eder.

`unloaded.js` açık menüyle uzaklaşıldığında boşaltılan bölgenin onay
sırasında yeniden yüklenmediğini doğrular. Aynı oyun adımında yüklenip
boşalan bölgeleri de yakalamak için yalnızca yerel test sunucusunda
`ChunkProbe` kullanır. JDK 25 araçları PATH içinde olmalı. `SRV` ve `JAVA`
değişkenlerini aşağıdaki gibi ayarlayın. Paper kütüphaneleri hazır,
henüz dünyası oluşturulmamış düz bir sunucuda varsayılan ayarları kullanın.
Dünya başlangıç noktası (0, 0) bölgesini sürekli yüklü tutmamalıdır.

```bash
bash chunk-probe/build.sh
node unloaded.js
```

Uzak onay ücret, işlem kaydı veya ödül oluşturmamalı. Bot döndüğünde
bölge yeniden yüklenmeli ve yeni onay yalnızca bir kez işlenmelidir.

`node clicks.js` için `server-ip=127.0.0.1` ayarlı, henüz dünya oluşturulmamış bir
test sunucusu ve varsayılan Zombi Spawnerı ayarlarını kullanın. Test, sağ tık,
Shift ile sol ve sağ tık, sayı tuşu, Q ve Ctrl + Q sonrasında menünün açık kaldığını,
bakiyenin, işlem kaydının, bloğun ve envanterdeki spawner sayısının değişmediğini
denetler. Kartları, göstergeyi, ücretsiz vazgeçmeyi ve aynı menüde sağ tıktan sonra
normal sol tıkla yalnızca bir kez ücret alındığını da kontrol eder.

`node break-confirm.js` için `server-ip=127.0.0.1` ayarlı, dünyası ve Şans Spawner
ayarları henüz oluşmamış bir test sunucusu kullanın. Bot, `CLICK_TWICE` modunda
ilk sağ tıktan sonra ve art arda kazmayla kırmayı dener. Blok, bakiye, eşya ve
işlem kaydı korunmalıdır. Ardından iki sağ tıkla tek ödeme alınmasını ve `GUI`
modunda kırma girişiminin menüyü açmasını kontrol eder. Betik yalnızca geçici
dünyadaki onay modunu ve süresini değiştirir, sonunda ayarları geri yükler.
Ayrı bir temiz sunucuda `EE_TOOL=1 node break-confirm.js` ile ExcellentEnchants
Silk Spawner, İpeksi Dokunuş ve Verimlilik büyülerini aynı kazmada sınayabilirsiniz.

`node pair-confirm.js` aynı temiz sunucu koşullarında iki botla çalışır.
`CLICK_TWICE` modunda bir oyuncunun kırma girişimi diğerinin teklifini iptal
etmemelidir. İlk spawner tüketildikten sonra aynı yere aynı türde yeni bir
spawner konur. Eski teklifin süresi dolmadan yapılan ilk tık ücretsiz olmalı,
ikinci tık tek ödeme başlatmalıdır. Son olarak farklı konumlardaki tekliflerin
birbirinden bağımsız kaldığı denetlenir. Betik yalnızca onay modunu ve süresini
geçici olarak değiştirir, test sonunda yapılandırmayı geri yükler.

`SESSION_TEST=1 node pair-confirm.js` için Nether açık olmalıdır. İki oyuncu
aynı spawner için teklif aldığında sunucu yeniden başlatılır. İkisi de yeni
teklif aldıktan sonra Ali'nin bağlantısı kesilir. Ali geri girip tekrar teklif
alır, Nether'a gidip döner. Yeni teklif aldıktan sonra ölür ve aynı dünyada
spawner'ın yanında yeniden doğar. Her dönüşte ilk tıklama ücretsiz olmalı,
Veli'nin bekleyen onayı geçerli kalmalıdır. Betik bu senaryoda geçici onay süresini
120 saniyeye çıkarır.

`node menu-replace.js` temiz, yalnızca 127.0.0.1 üzerinden erişilen bir Paper
sunucusunda varsayılan menü ayarlarıyla çalışır. İki bot aynı spawner için menü
açar. İlk işlem bloğu kaldırınca aynı konuma aynı türde yeni bir spawner konur.
Diğer botun eski menüsü ücret almadan reddedilmeli, yeni menü ve farklı konumdaki
menü çalışmalıdır. Son olarak bir botun bakiyesi yetersiz kaldığında diğer botun
açık menüsünden işlem yapılabildiği doğrulanır. Fiyat ve şans değiştirilmez.

**Aynı chunk içinde iki işlem ve ani kapanış.** Her komutu ayrı, boş bir yerel
Paper dizininde WorldGuard ve ExcellentEnchants birlikte açıkken çalıştırın.
Normal Vault sağlayıcısını kullanın. VaultFaults ve ödeme hatası seçenekleri
bu senaryo için gerekli değildir.

- `CHUNK_CRASH_SAVE=between node menu-replace.js` yalnızca iki işlem arasında
  `save-all flush` çalıştırır.
- `CHUNK_CRASH_SAVE=after node menu-replace.js` ikinci işlemden sonra da
  `save-all flush` çalıştırır.
- `CHUNK_CRASH_SAVE=retry node menu-replace.js` iki işlem arasında kayıt alır.
  Yeniden açılışta ikinci bloğun geri geldiğini doğrular. Önce Veli, sonra Ali
  aynı bloğu onaylar. İki bot da kayıt uyarısı almalı, bakiye, ödüller ve günlükler
  değişmemelidir. Blok geri gelmezse bu senaryo doğrulanamadığı için betik durur.
  `VAULT_LOST`, `VAULT_REJECT` veya `VAULT_CRASH_SAVE` ile birlikte kullanmayın.

Ali ilk spawner için ödeme yapar. Betik aynı konuma işaretli yeni bir zombi
spawner koyar ve dünyayı kaydeder. Veli iki blok ötedeki ikinci spawner için
ödeme yapar. Betik her iki botun çıkışını bekleyip kendi Paper sürecini
normal kapanış yapmadan sonlandırır. Yeniden açılışta ilk konumdaki yeni blok
korunmalıdır. `between` ve `after` ikinci konumun boş kaldığını denetler. Her bot yalnızca bir kez ödeme yapmalı
ve kazanmışsa kendi işlemindeki kimliği taşıyan tek ödüle sahip olmalıdır.
İşlem ve kimlik günlükleri ile sayaç dosyası ikinci açılışta değişmemelidir.

1.2.2 tekrar onayını engeller ama dünyayı geri yüklemez. Bu yüzden `between`
ve aşağıdaki `before` ile `logout` fiziksel tutarsızlığı hata olarak göstermeye
devam edebilir. Bu kontrolleri `retry` sonucundan ayrı değerlendirin.

1.2.1 ile Paper 26.2 build 129 üzerinde `between` denemesinde ikinci blok
geri geldi. Bu durum testte hata olarak raporlanır. `after` denemesinde
ikinci konum boş kaldı. Her iki denemede de ilk konumdaki yeni blok korundu.

`VAULT_REJECT=1 node menu-replace.js` ayrı bir senaryodur. Boş yerel sunucuda
önce `bash vault-faults/build.sh` ile aşağıdaki test sağlayıcısını hazırlayın.
İki botun da bakiyesi yeterliyken sağlayıcı Ali'nin ödemesini reddeder. Ali'nin
bağlantısı kesilince Veli açık menüsünden bir kez işlem yapabilmelidir. Ali
yeniden girdiğinde ücreti kesilmemiş, envanteri değişmemiş ve menüsü kapanmış
olmalıdır. Bu senaryo LuckPerms ve PlaceholderAPI gerektirmez.

`VAULT_LOST=1 node menu-replace.js` için aynı hazırlığı yeni bir geçici dünyada
yapın. Bu kez Vault, Ali'den 5.000 akçe çektikten sonra yanıtı kaybeder. Ali
uyarıyı alınca bağlantısı kesilir. Veli aynı menüden işlemini tamamlar. Ali
tekrar girdiğinde bakiyesi 95.000 akçe olmalı, ikinci çekim veya ödül olmamalıdır.
Her iki Vault senaryosunda da kapanıştan sonra yalnızca Veli kazanmışsa tek
kimlik kaydı bulunmalı ve bu kimlik eşyanın açıklamasındaki kimlikle eşleşmelidir.
`VAULT_LOST` ve `VAULT_REJECT` seçeneklerini birlikte kullanmayın.

Kayıp yanıt senaryosunda betik aynı geçici dünyayı yeniden açar ve iki botu da
bağlar. İki bakiye de 95.000 akçede kalmalıdır. `/sansspawner stats` çıktısında
Ali'nin denemesi ve harcaması sıfır olmalıdır. Veli ve sunucu toplamında yalnızca
bir doğrulanmış deneme ve 5.000 akçe görünmelidir. Veli kazandıysa eşya aynı
kimlikle geri gelmelidir. İkinci kapanışta işlem günlüğü, kimlik günlüğü ve
`stats.yml` ilk kapanıştaki içerikle karşılaştırılır.

**Kayıp yanıttan sonra ani kapanış.** Her deneme için ayrı, boş bir yerel Paper
dizini hazırlayın ve VaultFaults'ı yukarıdaki gibi kurun. WorldGuard ve
ExcellentEnchants birlikte açık olsun. Betik spawner ve kontrol taşları hazırken
`save-all flush` ile ilk kaydı alır. Ali yeniden bağlandıktan sonra yalnızca
kendi başlattığı Paper sürecini normal kapanış yapmadan sonlandırır.

| Komut | Süreç kesilmeden önce |
| --- | --- |
| `VAULT_LOST=1 VAULT_CRASH_SAVE=before node menu-replace.js` | Veli çevrimiçi kalır. İkinci kayıt istenmez. |
| `VAULT_LOST=1 VAULT_CRASH_SAVE=logout node menu-replace.js` | Veli çıkar. Betik çıkış kaydını bekler, dünyayı tekrar kaydetmez. |
| `VAULT_LOST=1 VAULT_CRASH_SAVE=after node menu-replace.js` | Veli çevrimiçiyken ikinci `save-all flush` tamamlanır. |
| `VAULT_LOST=1 VAULT_CRASH_SAVE=replace node menu-replace.js` | Aynı yere yeni bir zombi spawner konur ve ikinci `save-all flush` tamamlanır. |

İlk üç senaryoda yeniden açılışta eski bloğun yeri boş olmalıdır.
`replace` senaryosunda ise iki bot da yeni bloğu görmelidir. Betik yalnızca
yeni bloğa `paperlab:replacement` etiketi ekler. Böylece aynı tür ve konumdaki
eski blok geri gelirse test bunu yakalar. Veli yeni onay menüsünü ücret
ödemeden açıp kapatabilmeli, blok türü ve etiket korunmalıdır.

Her senaryoda Veli yalnızca kazanmışsa aynı kimlikli tek ödülü taşımalıdır. Betik
blok türünü ve gerçek/beklenen eşya sayısını yazdırır. Dünya kaydı geride
kaldığında eski blok geri gelebilir. Ödül kaybını ve hem blok hem ödülün
kalmasını ayırt etmek için bu çıktıyı işlem ve kimlik günlükleriyle karşılaştırın.
Tutarsızlık halinde test hata koduyla biter. Zar sonucu sabitlenmez.

1.2.1 ile Paper 26.2 build 129 üzerinde gözlenen açık sorun: Veli kazandığında
`before` denemesinde blok döndü ve ödül kayboldu. `logout` denemesinde blok
döndüğü halde aynı kimlikli ödül envanterde kaldı. `after` denemesinde blok
ve envanter günlükle tutarlıydı. Hiçbirinde yeniden ücret çekilmedi. Aynı
konuma yeni bir spawner konabileceği için koordinat tek başına eski bloğu
tanımlamaz.

`node no-drop-confirm.js` için her seferinde temiz bir yerel Paper sunucusu
kullanın. WorldGuard, FAWE ve ExcellentEnchants kurulu olmalı. Önce sunucu
dizininde `wg-hazirlik.sh` ile `koruma` bölgesini oluşturun. Veli, Ali'nin teklif
aldığı spawner'ı `NO_DROP` modunda kırar. Aynı yere aynı türde yeni bir spawner
konduğunda eski teklif ücret alınmadan reddedilmelidir. Ardından WorldGuard
Veli'nin kırma girişimini engeller. Ali'nin geçerli teklifi tek ödeme almalıdır.

Varsayılan çalıştırma menüyü ve normal kazmayı sınar. `TWICE=1` çift tıklamayı,
`EE_TOOL=1` Silk Spawner, İpeksi Dokunuş ve Verimlilik büyülerini etkinleştirir.
İki seçenek birlikte kullanılabilir. Çift tık testinde süre 30 saniyeye çıkarılır.
Betik sonunda Şans Spawner ayarları geri yüklenir. Fiyatlar, spawner şansları ve
büyülerin tetiklenme oranları değişmez.

`node explosion-confirm.js` temiz, yerel Paper sunucusunda iki botla çalışır.
İlk bot teklif aldıktan sonra TNT patlar. `ANCHOR=1` ile ikinci bot bunun yerine
dolu bir yeniden doğma çapası kullanır. `TWICE=1` menü yerine varsayılan beş
saniyelik çift tık onayını sınar. Dört kombinasyonu ayrı dünyalarda çalıştırın.

Patlamanın gerçekleştiğini doğrulamak için komşu camın kırılması beklenir.
Doğal spawner korunursa teklif bir kez kullanılabilmelidir. Koruma kapalıyken
patlayan bloğun yerine aynı türden yeni bir spawner konur. Eski tekliften
ücret alınmamalı, yeni onay tek işlem başlatmalıdır. Betik test bitince
yapılandırmayı geri yükler. Şansı ve fiyatı değiştirmez.

`node reload-confirm.js` temiz, yalnızca 127.0.0.1 üzerinden erişilen bir Paper
sunucusunda iki botla çalışır. Menü ile çift tık arasında geçişi, menüde vazgeçmeyi,
onay süresinin kısaltılmasını, Shift şartının kaldırılmasını ve aynı ayarların
yeniden yüklenmesini sınar. Eski teklifler yeni tıklama koşullarıyla ödeme
başlatmamalıdır. İki oyuncunun açık menüleri ve bekleyen teklifleri de denetlenir.

Betik başarısızlık sonucunu beklemeden blok kaybına çevirerek risk uyarısını
kontrol eder. Şans ve fiyat değişmez. Test bitince yapılandırma geri yüklenir.

`delivery.js` boş bir test dünyasında varsayılan ayarlarla çalışır. Ali'nin envanterini
doldurur ve ilk başarıya kadar doğal zombi spawner'larıyla en fazla 16 deneme yapar.
Şansı ve bedeli değiştirmez. Başarı gözlenmezse test sonuçsuz kalır. Veli'nin yere
düşen eşyayı alamadığını ve Ali'nin tek eşya aldığını kontrol eder. Ali spawner'ı
yerleştirdikten sonra sunucuyu durdurup yeniden başlatır. Sahip, tür, bakiye,
deneme sayısı ve işlem kayıtlarını karşılaştırır.

Her çalıştırma için ayrı, boş bir yerel sunucu kullanın. İki ek senaryo,
menü açıldıktan sonra ve onay verilmeden önce son yuvayı değiştirir.

- `INVENTORY_CHANGE=fill node delivery.js` son boş yuvayı doldurur. Botlar
  yere düşen spawner'ın kimliğiyle aynı eşyanın yanına gider. Yalnızca
  sahibi alabilmelidir.
- `INVENTORY_CHANGE=free node delivery.js` dolu envanterde bir yuva boşaltır.
  Kazanılan spawner doğrudan bu yuvaya gelmeli, yere eşya düşmemelidir.

`HOPPER_TEST=1 node delivery.js` aynı ödülü önce huninin, ardından hunili
vagonun üzerine taşır. İkisi de kontrol taşını toplamalı, spawner yerde
kalmalıdır. Sonra Veli ve Ali aynı eşyayı almayı dener. Bu testi
`INVENTORY_CHANGE=fill` ile de çalıştırabilirsiniz. `free` seçeneğinde
ödül yere düşmediği için huni testi yapılamaz.

`OWNER_TEST=1 node delivery.js` tek başına çalıştırılır. Ali ve Veli dolu
envanterle aynı türden birer ödül kazanır. İki ödül aynı noktada ayrı
kalırken kontrol taşları birleşmelidir. Sunucu eşyalar yerdeyken yeniden
başlatılır. Can yalnızca taşları alabilmeli, ardından Ali ve Veli kendi
ödüllerini alabilmelidir. Test eşya kimliklerini, iki oyuncunun bakiyelerini
ve işlem günlüğünü karşılaştırır. Her oyuncu için en fazla 16 deneme yapılır.

`node world-bars.js` için LuckPerms yüklü, Nether açık, yalnızca 127.0.0.1
üzerinden erişilen ve dünyaları henüz oluşturulmamış bir Paper sunucusu kullanın.
Betik üç botla normal dünya ve Nether arasında geçişi, yeniden girişi,
dünya başına çubuk sınırını, yönetici önizlemesini, `GLOBAL` görünürlüğünü ve
yeniden yüklemeyi sınar. `PLAYER` modunda Ali ve Veli ayrı dünyalardayken
birbirlerinin çubuğunu kapatmamalıdır. Aynı dünyaya döndüklerinde Ali'nin
yeni denemesi yalnızca kendi çubuğunu değiştirmelidir. Veli yeniden girince
eski kişisel çubuğunu görmemelidir. Betik beşinci ve yedinci Blaze işleminden
sonra iki bakiyeyi de kontrol eder. Çubuk sınırı 1, süre 20 saniyedir. Test sonunda
`config.yml` geri yüklenir. Varsayılan şans ve bedeller korunur. Geçici dünyaları
ve bot verilerini sonraki testlerde kullanmayın.

`node preview-isolation.js` için LuckPerms yüklü, yalnızca 127.0.0.1 üzerinden
erişilen temiz bir Paper sunucusu kullanın. Varsayılan Blaze ayarlarını ve
duyuru sınırını koruyun. Betik üç botla genel duyuruların özel önizlemelerden
etkilenmediğini, sonradan katılan oyuncunun yalnızca genel çubuğu gördüğünü ve
iki yöneticinin birbirinin önizlemelerini kapatamadığını denetler. Ayrıca
ekrandaki son iki çubuğu, süre bitimini, yeniden yüklemeyi ve dört ücretli
denemenin bakiyesini kontrol eder. Geçici bot ve izin verilerini tekrar kullanmayın.

`node stats-confirm.js` için LuckPerms ve PlaceholderAPI kurulu, yalnızca
127.0.0.1 üzerinden erişilen temiz bir Paper sunucusu kullanın. Betik iki botla
vazgeçmeyi, menü açıkken kullanım izninin veya rütbe bonusunun kaldırılmasını,
yetersiz bakiyeyi ve diğer botun geçersiz kalan onayını sınar. Ali’nin rütbe
bonusu kaldırılınca %70 gösteren eski teklif ücret alınmadan reddedilmeli,
yeni menüde temel şans %65 görünmelidir. Her adımda oyuncu ve sunucu için deneme sayısını,
başarı sayısını, başarı oranını, biçimli ve ham harcamayı karşılaştırır.
Yalnızca ücretli deneme sayılmalıdır. Beklenen başarı sonucu işlem kaydından
alınır. Betik sunucuyu yeniden başlatıp sayaçları, bakiyeleri ve kayıtları
tekrar denetler. Varsayılan şans ve bedel korunur. Geçici dünyayı ve bot
verilerini sonraki testlerde kullanmayın.

`node permission-confirm.js` için LuckPerms kurulu, yalnızca 127.0.0.1 üzerinden
erişilen, dünyası henüz oluşturulmamış temiz bir Paper sunucusu kullanın.
İki bot aynı spawner için teklif alır. Betik bir botun `sansspawner.use`
yetkisini geçici bir grup üzerinden ve doğrudan kaldırıp geri verir. Ayrıca
yaratıcı moda geçişi, başka bir bloktaki reddi ve açık menüde yetki kaybını
denetler. Reddedilen tekliften ücret alınmamalı, diğer oyuncunun onayı
geçerli kalmalıdır. Çift tık süresi, şans ve bedel değişmez. Test sonunda
Şans Spawner ayarları geri yüklenir. Geçici LuckPerms verilerini yeniden kullanmayın.

`node wg-confirm.js` için WorldGuard ve FAWE yüklü, henüz dünya oluşturulmamış
yerel bir Paper sunucusu kullanın. Önce sunucu dizininde `wg-hazirlik.sh` ile
`koruma` bölgesini hazırlayın. Betik iki botla `CLICK_TWICE` modunda, varsayılan
beş saniyelik süre içinde üyeliğin kaldırılmasını ve geri verilmesini sınar.
Reddedilen onaydan sonra ilk tık yeni teklif göstermeli, diğer oyuncunun ve
başka bloktaki tekliflerin geçerliliği korunmalıdır. Ayrıca üyelik değişmeden
`block-break` izni kaldırılıp geri verilir. Test fiyatı ve şansı değiştirmez.
Sonunda Şans Spawner ayarları geri yüklenir. Geçici dünyayı tekrar kullanmayın.

`wg.js` için temiz bir test bölgesi kullanın. Test Ali'yi geçici olarak `koruma`
bölgesine üye yapar. Menü açıkken üyeliğini kaldırır ve ödeme alınmadığını denetler.
Üyeliği geri verdiğinde yeni onayın tek ücretle tamamlandığını kontrol eder.

Diğer betikler: `wg.js` (WorldGuard + FAWE gerekir; `plugins/WorldGuard/worlds/world/regions.yml`
içinde `koruma` adlı 20,-64,20 – 30,0,30 bölgesi; `PREP="bash wg-hazirlik.sh"` ile kurulur), `ee.js` (ExcellentEnchants + nightcore;
test ilk açılışta `silk_spawner.yml` içindeki `Trigger_Chance.Base` değerini 100 yapıp sunucuyu yeniden başlatır), `rank.js` (LuckPerms), `stats.js` (PlaceholderAPI),
`announce.js` (üç bot: duyuru, BossBar, nadir ve kaybetme duyurusu, başlık, önizleme komutu).

### Eski ayarlardan geçiş

Her betik için ayrı bir geçici Paper dizini kullanın. `SRV` ve `JAVA` mutlak yollar olmalı.
`server-ip=127.0.0.1` ayarlayın. Hazırlık betikleri örnek dosyalar yazar.
Aşağıdaki komutları `test/oyun-ici` dizininden çalıştırın.

```bash
# Önce tek dosyalı eski yapılandırmayı sınayın.
( cd "${SRV:?SRV gerekli}" && grep -qx "server-ip=127\.0\.0\.1" server.properties && test ! -e world && test ! -e plugins/SansSpawner && bash "$OLDPWD/migrate-hazirlik.sh" ) && node migrate.js

# SRV için ikinci boş test sunucusunun yolunu seçtikten sonra çalıştırın.
( cd "${SRV:?SRV gerekli}" && grep -qx "server-ip=127\.0\.0\.1" server.properties && test ! -e world && test ! -e plugins/SansSpawner && bash "$OLDPWD/update-hazirlik.sh" ) && node update.js
```

`migrate.js` ikinci açılışta dosyayı karşılaştırır. Ali botu iki türün teklifini kontrol edip
Vazgeç'e tıklar. `update.js` ise 1.0.0 dosyalarıyla yedekleri, sürüm komutunu ve
eklentiden daha yeni bir mesaj dosyasının korunmasını denetler.


Test sunucusu başlarken zorluk barışçıla alınır: düz dünyada slime'lar botları öldürüp
sonuçları bozuyordu.

## Test sunucusu

`SRV` klasöründe şunlar olmalı:

| Dosya | Not |
| :--- | :--- |
| `paper.jar` | Paper 26.2-129 |
| `cache/mojang_26.2.jar` | İnternetsiz ortamda paperclip bunu indirmeye çalışmasın diye |
| `eula.txt` | `eula=true` |
| `server.properties` | `server-ip=127.0.0.1`, `online-mode=false`, `level-type=minecraft\:flat`, `server-port=25599`, `spawn-protection=0` |
| `plugins/` | `SansSpawner-*.jar`, `Vault.jar`, `EssentialsX`, `ViaVersion`, `ViaBackwards` |

ViaVersion ve ViaBackwards, 26.1 istemcisi olan mineflayer'ın 26.2 sunucusuna bağlanması için gerekir.
Her çalıştırma için yalnızca yerel bağlantı kabul eden yeni bir geçici dünya kullanın.

## Çalıştırma

```bash
npm install
SRV=/yol/test-sunucu JAVA=/yol/jdk-25/bin/java node suite.js
```

Çıktı her kontrol için `PASS | ...` ya da `FAIL | ...` ve sonda `=== N/M geçti ===` verir.
`VERBOSE=1` sunucu konsolunu ve bot sohbetini de yazdırır.


## Vault kesintileri ve birlikte çalışma

`vault.js` yerel bir test sunucusunda Ali botuna özel Vault hataları üretir.
Boş ve geçici bir Paper dünyası kullanın. Test sağlayıcısını canlı sunucuya kurmayın.
Yukarıdaki eklentilere ek olarak LuckPerms, PlaceholderAPI, WorldGuard, FAWE,
ExcellentEnchants, nightcore ve packetevents kurulu olmalı. İlk Paper kurulumunu
tamamlayıp sunucuyu kapatın. `server.properties` içinde `server-ip=127.0.0.1` ayarlayın.

JDK 25 araçları PATH üzerinde olacak şekilde Linux ortamında `test/oyun-ici` dizininden çalıştırın.

```bash
export SRV=/yol/bos-test-sunucusu
export JAVA=/yol/jdk-25/bin/java
bash vault-faults/build.sh
node vault.js
```

`VaultFaults` yalnızca yerel adrese bağlı sunucuda ve betiğin etkinleştirdiği
`sansspawner.vaultTest` özelliğiyle çalışır. Test, üç büyülü kazmayı ve açık menüde
yetki kaybını denetler. Ardından bakiye okuma hatasını, boş çekim yanıtını,
çekimden önce ve sonra oluşan hataları ve PlaceholderAPI sayaçlarını kontrol eder.
Son senaryoda test sağlayıcısı ücret çekildikten sonra yanıtı keser. Botun bakiyesi
bu nedenle deneme sayacındaki harcamadan bir deneme bedeli daha azdır.
