# Oyun içi testler

`suite.js` bir test sunucusunu başlatır, iki bot oyuncu (Ali, Veli) bağlar ve eklentiyi
gerçek oyun akışıyla dener: Shift + Sağ Tık, menü, ödeme, zar, kırma, yere koyma, İpeksi
Dokunuş ile geri alma, bekleme süresi, yetersiz bakiye, yaratıcı mod, spawn yumurtası,
desteklenmeyen tür, çift tık onayı, uzaklaşma, iki oyuncunun aynı anda onaylaması,
envanter dolu ve OP bypass. Şans config'te %100 / %0 yapılarak sonuç kesinleştirilir;
test bitince config eski hâline döner.

## Test sunucusu

`SRV` klasöründe şunlar olmalı:

| Dosya | Not |
| :--- | :--- |
| `paper.jar` | Paper 26.2-129 |
| `cache/mojang_26.2.jar` | İnternetsiz ortamda paperclip bunu indirmeye çalışmasın diye |
| `eula.txt` | `eula=true` |
| `server.properties` | `online-mode=false`, `level-type=minecraft\:flat`, `server-port=25599`, `spawn-protection=0` |
| `plugins/` | `SansSpawner-*.jar`, `Vault.jar`, `EssentialsX`, `ViaVersion`, `ViaBackwards` |

ViaVersion ve ViaBackwards, 26.1 istemcisi olan mineflayer'ın 26.2 sunucusuna bağlanması için gerekir.
Her çalıştırmadan önce `world*` klasörlerini silmek en temizidir.

## Çalıştırma

```bash
npm install
SRV=/yol/test-sunucu JAVA=/yol/jdk-25/bin/java node suite.js
```

Çıktı her kontrol için `PASS | ...` ya da `FAIL | ...` ve sonda `=== N/M geçti ===` verir.
`VERBOSE=1` sunucu konsolunu ve bot sohbetini de yazdırır.
