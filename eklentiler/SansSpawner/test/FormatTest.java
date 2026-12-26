package com.grainlord.sansspawner;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.ArrayList;
import java.util.Locale;
import java.util.Random;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

/**
 * Eklenti kökünde JDK 25 ile çalıştırma
 * javac -encoding UTF-8 -cp dist/SansSpawner-1.2.1.jar -d build/format-test test/FormatTest.java
 * java -cp build/format-test:dist/SansSpawner-1.2.1.jar com.grainlord.sansspawner.FormatTest
 */
public final class FormatTest {
    private static final double[] EDGES = {0.0, -0.0, 0.05, 0.125, 0.375, 0.9999, 62.5, 99.95,
            100, 999.995, 5000, 25000.25, -1234567.891, Double.MIN_VALUE, Double.MAX_VALUE,
            Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY, Double.NaN};

    private static void check(String expected, String actual) {
        if (!expected.equals(actual)) {
            throw new AssertionError("Beklenen " + expected + ", gelen " + actual);
        }
    }

    public static void main(String[] args) throws Exception {
        check("25.000,25", Format.number(25000.25));
        check("62,5", Format.percent(62.5));
        int workers = 8;
        var start = new CountDownLatch(1);
        var jobs = new ArrayList<Future<?>>();
        try (var pool = Executors.newFixedThreadPool(workers)) {
            for (int i = 0; i < workers; i++) {
                var random = new Random(i);
                jobs.add(pool.submit(() -> {
                    var symbols = DecimalFormatSymbols.getInstance(Locale.forLanguageTag("tr-TR"));
                    start.await();
                    for (int j = 0; j < 2000; j++) {
                        double value = j % 2 == 0 ? EDGES[(j / 2) % EDGES.length]
                                : random.nextDouble(-1_000_000, 1_000_000);
                        check(new DecimalFormat("#,##0.##", symbols).format(value), Format.number(value));
                        check(new DecimalFormat("0.#", symbols).format(value), Format.percent(value));
                    }
                    return null;
                }));
            }
            start.countDown();
            for (var job : jobs) {
                job.get();
            }
        }
        System.out.println("FormatTest OK");
    }
}
