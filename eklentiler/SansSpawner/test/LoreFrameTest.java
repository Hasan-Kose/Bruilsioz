package com.grainlord.sansspawner.menu;

import com.grainlord.sansspawner.Pixels;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.TextComponent;
import net.kyori.adventure.text.format.TextColor;
import net.kyori.adventure.text.format.TextDecoration;

import java.util.List;

/** JDK 25, eklenti JAR'ı ve Paper kütüphaneleriyle sunucu başlatmadan çalışır. */
public final class LoreFrameTest {
    private static final TextColor BLUE = TextColor.color(0x5CC8FF);
    private static final TextColor GOLD = TextColor.color(0xFFD84D);

    private static void check(boolean ok, String message) {
        if (!ok) throw new AssertionError(message);
    }

    private static void checkCenter(Component padded, int card, int text, String label) {
        int left = Pixels.width(padded) - text;
        int right = card - left - text;
        check(left >= 0 && right >= 0 && Math.abs(left - right) <= 4,
                label + " ortalanmadı, kenarlar " + left + " ve " + right + " px");
    }

    private static void checkAlignment(Component title) {
        // Tek ve çift genişliklerde kartın gerçek sınırını bazen çizgi, bazen düz satır belirler.
        for (int px = LoreFrame.MIN_WIDTH; px <= 300; px++) {
            String suffix = px % 2 == 0 ? "" : "f";
            String row = "i".repeat((px - Pixels.width(suffix)) / 2) + suffix;
            var result = LoreFrame.build(title, List.of("<cizgi:#FFD84D:#5CC8FF>", row,
                    "<orta>Bakiye", "<baslik:#FFD84D>ÖDÜL"), Component::text);
            int card = Math.max(px, Pixels.width(result.lore().getFirst()));
            check(Pixels.width(result.lore().get(1)) == px, "Düz satır değişti");
            checkCenter(result.name(), card, Pixels.width(title), "Kalın ad");
            checkCenter(result.lore().get(2), card, Pixels.width("Bakiye"), "Açıklama");
            TextComponent header = (TextComponent) result.lore().get(3);
            int lead = Pixels.width(header.content());
            checkCenter(header, card, Pixels.width(header) - lead, "Bölüm başlığı");
        }
    }

    public static void main(String[] args) {
        // Sabit referans değerleri, hizalamanın kendi ölçüm hatasını gizlemesini önler.
        check(Pixels.width("▸ › ❖") == 23, "Ayırıcıların genişliği yanlış");
        check(Pixels.width("(⚠)") == 18 && Pixels.width("⛃") == 8, "Uyarı veya akçe genişliği yanlış");
        check(Pixels.width("sol tıklayın") == 53, "Türkçe tıklama metni yanlış ölçüldü");
        Component balance = Component.text("ʙᴀᴋɪʏᴇɴɪᴢ").decorate(TextDecoration.BOLD);
        check(Pixels.width(balance) == 59, "Kalın bakiye başlığı yanlış ölçüldü");
        Component title = Component.text("ŞANS").decorate(TextDecoration.BOLD);
        List<String> lines = List.of("<cizgi:#FFD84D:#5CC8FF>", "<baslik:#FFD84D>ÖDÜL",
                "<orta>Bakiye", "<cizgi:#5CC8FF:#FFD84D>");
        var first = LoreFrame.build(title, lines, Component::text);
        Component header = first.lore().get(1);
        var left = header.children().getFirst().children();
        var right = header.children().getLast().children();
        check(!left.isEmpty() && left.size() == right.size(), "Başlık kenarları farklı");
        for (int i = 0; i < left.size(); i++) {
            check(left.get(i).color().equals(right.get(right.size() - 1 - i).color()), "Geçiş yönü yanlış");
        }
        check(GOLD.equals(left.getLast().color()), "Başlık rengi yanlış");
        for (int n = 3; n <= 260; n++) {
            Component line = LoreFrame.rule(n, GOLD, BLUE);
            check(Pixels.width(line) == n * 4, "Çizgi genişliği yanlış: " + n);
            check(GOLD.equals(line.children().getFirst().color()), "Başlangıç rengi yanlış");
            check(BLUE.equals(line.children().getLast().color()), "Bitiş rengi yanlış");
            check(!line.equals(LoreFrame.rule(n, BLUE, GOLD)), "Renk yönleri karıştı");
        }
        var wide = LoreFrame.build(title, lines, s -> Component.text(s.equals("Bakiye") ? "9".repeat(90) : s));
        check(Pixels.width(wide.lore().getFirst()) == 540, "Uzun satıra göre çizgi genişlemedi");
        check(first.equals(LoreFrame.build(title, lines, Component::text)), "İlk kart yeniden üretilemedi");
        checkAlignment(title);
        // Çeviri istemciye bırakılır. Ardından gelen ek, yaratığın kendi genişliğini silmemeli.
        Component mob = Component.translatable("entity.minecraft.zombie_villager");
        Component suffix = Component.text(" Spawnerı").decorate(TextDecoration.BOLD);
        check(Pixels.width(mob) > 0 && Pixels.width(mob.append(suffix)) == Pixels.width(mob) + Pixels.width(suffix),
                "Çevrilebilir ad ile kalın ek birlikte ölçülmedi");
        Component boldMob = mob.decorate(TextDecoration.BOLD);
        Component plainSuffix = Component.text(" Spawnerı").decoration(TextDecoration.BOLD, false);
        check(Pixels.width(boldMob) > Pixels.width(mob)
                        && Pixels.width(boldMob.append(plainSuffix)) == Pixels.width(boldMob) + Pixels.width(" Spawnerı"),
                "Kalın çevrilebilir ad veya normal ek yanlış ölçüldü");
        var plain = LoreFrame.build(title, List.of("<orta>Bakiye"), Component::text);
        check(plain.name().equals(title) && plain.lore().equals(List.of(Component.text("Bakiye"))),
                "Çizgisiz kartın hizası değişti");
        System.out.println("LoreFrameTest OK");
    }
}
