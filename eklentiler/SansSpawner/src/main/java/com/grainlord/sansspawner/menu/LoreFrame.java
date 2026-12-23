package com.grainlord.sansspawner.menu;

import com.grainlord.sansspawner.Pixels;
import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.TextComponent;
import net.kyori.adventure.text.format.TextColor;
import net.kyori.adventure.text.format.TextDecoration;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Çerçeveli lore (GRAINLORD premium görünüm). messages.yml'deki lore satırlarında üç komut tanınır:
 * <ul>
 *   <li>{@code <cizgi:#RRGGBB:#RRGGBB>}: kart genişliğinde, iki renk arasında akan üstü çizili çizgi;</li>
 *   <li>{@code <baslik:#RRGGBB>ᴛɪᴛʟᴇ}: ortalı bölüm başlığı, iki yanında zeminden renge açılan çizgi;</li>
 *   <li>{@code <orta>...}: satırı kart genişliğine göre ortalar.</li>
 * </ul>
 * Kart genişliği (Wb) yer tutucular çözüldükten sonra, oyuncunun gerçek değerleriyle ölçülür; bu yüzden
 * uzun mob adı ya da büyük bedel çerçeveyi bozmaz. Lore'da çizgi varsa ad da ortalanır.
 */
final class LoreFrame {

    private static final Pattern RULE = Pattern.compile("^<cizgi:(#[0-9A-Fa-f]{6}):(#[0-9A-Fa-f]{6})>\\s*$");
    private static final Pattern HEAD = Pattern.compile("^<baslik:(#[0-9A-Fa-f]{6})>(.*)$");
    private static final String CENTER = "<orta>";
    /** Açıklama kutusunun zemini: başlık çizgileri bu renkten tema rengine açılır. */
    private static final TextColor GROUND = TextColor.color(0x100010);
    /** En dar kart genişliği (px): menüdeki kartların çizgileri aynı boyda dursun. */
    static final int MIN_WIDTH = 216;

    // Önbellekte oyuncu metni yok, yalnızca renkli boşluklardan oluşan değişmez çizgiler var.
    private static final int MAX_STRIPS = 128;
    private static final int MAX_SPACES = 128;
    private static final LinkedHashMap<Strip, Component> STRIPS = new LinkedHashMap<>();

    private enum Style { RULE, LEFT, RIGHT }

    private record Strip(int spaces, TextColor from, TextColor to, Style style) {
    }

    private enum Kind { RULE, HEAD, CENTER, PLAIN }

    private record Line(Kind kind, Component text, TextColor a, TextColor b) {
    }

    record Result(Component name, List<Component> lore) {
    }

    private LoreFrame() {
    }

    static Result build(Component name, List<String> raw, Function<String, Component> parse) {
        List<Line> lines = new ArrayList<>();
        boolean framed = false;
        for (String r : raw) {
            Matcher m = RULE.matcher(r);
            if (m.matches()) {
                lines.add(new Line(Kind.RULE, Component.empty(), TextColor.fromHexString(m.group(1)), TextColor.fromHexString(m.group(2))));
                framed = true;
                continue;
            }
            m = HEAD.matcher(r);
            if (m.matches()) {
                TextColor c = TextColor.fromHexString(m.group(1));
                Component head = Component.text()
                        .append(Component.text(" ❖ ", c))
                        .append(parse.apply(m.group(2)).colorIfAbsent(c).decoration(TextDecoration.BOLD, true))
                        .append(Component.text(" ❖ ", c))
                        .build();
                lines.add(new Line(Kind.HEAD, head, c, c));
                continue;
            }
            if (r.startsWith(CENTER)) {
                lines.add(new Line(Kind.CENTER, parse.apply(r.substring(CENTER.length())), null, null));
                continue;
            }
            lines.add(new Line(Kind.PLAIN, parse.apply(r), null, null));
        }
        if (!framed) {
            List<Component> out = new ArrayList<>();
            for (Line l : lines) {
                out.add(l.text());
            }
            return new Result(name, out);
        }

        int nameWidth = Pixels.width(name);
        int wb = Math.max(MIN_WIDTH, nameWidth);
        int[] widths = new int[lines.size()];
        for (int i = 0; i < lines.size(); i++) {
            Line l = lines.get(i);
            if (l.kind() != Kind.RULE) {
                widths[i] = Pixels.width(l.text());
                wb = Math.max(wb, widths[i] + (l.kind() == Kind.HEAD ? 16 : 0));
            }
        }
        // En yakın tam boşluğa yuvarlanan çizgi, en uzun metinden daha geniş olabilir.
        int ruleSpaces = Math.round(wb / 4f);
        wb = Math.max(wb, ruleSpaces * 4);
        List<Component> out = new ArrayList<>(lines.size());
        for (int i = 0; i < lines.size(); i++) {
            Line l = lines.get(i);
            out.add(switch (l.kind()) {
                case RULE -> rule(ruleSpaces, l.a(), l.b());
                case HEAD -> head(l, wb, widths[i]);
                case CENTER -> center(l.text(), wb, widths[i]);
                case PLAIN -> l.text();
            });
        }
        return new Result(center(name, wb, nameWidth), out);
    }

    /** İki kenar toplam 8 px büyür. En yakın boşluğu seç, eşitlikte kısa olanı koru. */
    private static String padding(int freePixels) {
        return " ".repeat((freePixels + 3) / 8);
    }

    private static Component center(Component c, int wb, int width) {
        String pad = padding(wb - width);
        return pad.isEmpty() ? c : Component.text(pad).append(c);
    }

    private static Component head(Line l, int wb, int w) {
        int side = Math.max(2, (wb - w) / 8);
        return Component.text(padding(wb - w - 8 * side))
                .append(fade(side, GROUND, l.a(), false))
                .append(l.text())
                .append(fade(side, GROUND, l.a(), true));
    }

    /** n boşluk genişliğinde, a'dan b'ye akan üstü çizili çizgi (her 2 boşluk bir renk adımı). */
    static Component rule(int n, TextColor a, TextColor b) {
        return strip(new Strip(n, a, b, Style.RULE));
    }

    private static Component fade(int n, TextColor ground, TextColor theme, boolean reverse) {
        return strip(new Strip(n, ground, theme, reverse ? Style.RIGHT : Style.LEFT));
    }

    private static synchronized Component strip(Strip key) {
        int n = key.spaces();
        Component cached = STRIPS.get(key);
        if (cached != null) {
            return cached;
        }
        int steps = Math.max((n + 1) / 2, 1);
        TextComponent.Builder out = Component.text();
        for (int i = 0; i < n; i += 2) {
            int k = key.style() == Style.RIGHT ? steps - 1 - i / 2 : i / 2;
            float t = steps == 1 ? 0 : (float) k / (steps - 1);
            if (key.style() != Style.RULE) {
                t = steps == 1 ? 1 : 0.3f + 0.7f * t;
            }
            TextColor color = mix(key.from(), key.to(), t);
            out.append(Component.text(" ".repeat(Math.min(2, n - i)), color)
                    .decoration(TextDecoration.STRIKETHROUGH, true));
        }
        Component result = out.build();
        if (n <= MAX_SPACES) {
            if (STRIPS.size() >= MAX_STRIPS) {
                STRIPS.pollFirstEntry();
            }
            STRIPS.put(key, result);
        }
        return result;
    }

    private static TextColor mix(TextColor a, TextColor b, float t) {
        return TextColor.color(
                Math.round(a.red() + (b.red() - a.red()) * t),
                Math.round(a.green() + (b.green() - a.green()) * t),
                Math.round(a.blue() + (b.blue() - a.blue()) * t));
    }
}
