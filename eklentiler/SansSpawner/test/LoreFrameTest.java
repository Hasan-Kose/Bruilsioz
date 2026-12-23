package com.grainlord.sansspawner.menu;

import com.grainlord.sansspawner.Pixels;
import net.kyori.adventure.text.Component;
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

    public static void main(String[] args) {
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
        System.out.println("LoreFrameTest OK");
    }
}
