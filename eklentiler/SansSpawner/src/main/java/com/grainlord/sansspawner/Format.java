package com.grainlord.sansspawner;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;

/** Türkçe sayı, para ve süre biçimi: 25.000 ⛃ Akçe · %62,5 · 29 dk 30 sn */
public final class Format {

    private static final Locale TR = Locale.forLanguageTag("tr-TR");

    private Format() {
    }

    private static DecimalFormat df(String pattern) {
        return new DecimalFormat(pattern, DecimalFormatSymbols.getInstance(TR));
    }

    public static String number(double v) {
        return df("#,##0.##").format(v);
    }

    public static String money(double v, Settings s) {
        return number(v) + " " + s.currencySymbol + " " + s.currencyName;
    }

    public static String percent(double v) {
        return df("0.#").format(v);
    }

    public static String duration(long totalSeconds) {
        long s = Math.max(0, totalSeconds);
        long h = s / 3600;
        long m = (s % 3600) / 60;
        long sec = s % 60;
        StringBuilder b = new StringBuilder();
        if (h > 0) {
            b.append(h).append(" sa ");
        }
        if (m > 0) {
            b.append(m).append(" dk ");
        }
        if (sec > 0 || b.isEmpty()) {
            b.append(sec).append(" sn");
        }
        return b.toString().trim();
    }
}
