package com.grainlord.sansspawner;

import net.kyori.adventure.text.Component;
import net.kyori.adventure.text.serializer.plain.PlainTextComponentSerializer;

/**
 * Varsayılan Minecraft yazı tipinde yaklaşık piksel genişliği (araclar/px.py ile aynı tablo).
 * İki satırlık sohbet mesajının ikinci satırını önek genişliği kadar içeri almak için kullanılır.
 */
public final class Pixels {

    private Pixels() {
    }

    /** Karakterin genişliği, harf aralığı (+1) dâhil. */
    static int glyph(int c) {
        int base = switch (c) {
            case 'i', 'l', '!', ':', ';', '\'', '|', '.', ',', 'ı' -> 1;
            case '`' -> 2;
            case 'I', '"', '[', ']', ' ', 'İ' -> 3;
            case 'f', 'k', 't', '(', ')', '{', '}', '<', '>' -> 4;
            case '@' -> 6;
            default -> {
                if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')
                        || "#$%^&*-_+=?/~\\çÇşŞğĞöÖüÜ".indexOf(c) >= 0) {
                    yield 5;
                }
                yield 6;
            }
        };
        return base + 1;
    }

    public static int width(String s) {
        int w = 0;
        for (int i = 0; i < s.length(); ) {
            int c = s.codePointAt(i);
            w += glyph(c);
            i += Character.charCount(c);
        }
        return w;
    }

    /** Bileşen genişliği; kalın parçalarda her karakter +1 px (boşluk hariç). */
    public static int width(Component c) {
        return width(c, false);
    }

    private static int width(Component c, boolean parentBold) {
        net.kyori.adventure.text.format.TextDecoration.State st = c.decoration(net.kyori.adventure.text.format.TextDecoration.BOLD);
        boolean bold = st == net.kyori.adventure.text.format.TextDecoration.State.NOT_SET ? parentBold
                : st == net.kyori.adventure.text.format.TextDecoration.State.TRUE;
        int w = 0;
        if (c instanceof net.kyori.adventure.text.TextComponent t) {
            String s = t.content();
            w += width(s);
            if (bold) {
                w += (int) s.codePoints().filter(cp -> cp != ' ').count();
            }
        } else if (c.children().isEmpty()) {
            w += width(PlainTextComponentSerializer.plainText().serialize(c));
        }
        for (Component child : c.children()) {
            w += width(child, bold);
        }
        return w;
    }

    /** Verilen genişliği aşmayan en uzun boşluk dizisi (boşluk 4 px; px.py pad ile aynı). */
    public static String spaces(int px) {
        return " ".repeat(Math.max(0, px / 4));
    }
}
