package it.hil2026.game;

import android.content.Context;
import android.os.Bundle;
import android.util.Log;
import android.webkit.JavascriptInterface;

import com.google.firebase.FirebaseApp;
import com.google.firebase.analytics.FirebaseAnalytics;
import com.google.firebase.crashlytics.FirebaseCrashlytics;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Statistiche di gioco e rapporti sugli errori per la pagina: window.HILTelemetryNative (src/analytics/Telemetry.js).
 * Eventi → Firebase Analytics; tracce, chiavi ed errori JavaScript → Firebase Crashlytics (i crash nativi li
 * raccoglie Crashlytics da solo). La raccolta parte spenta (AndroidManifest.xml) e si accende solo col consenso
 * del giocatore (setEnabled). Senza google-services.json (Firebase non configurato) tutti i metodi non fanno nulla.
 */
final class Telemetry {
    private static final String TAG = "HILTelemetry";
    private final FirebaseAnalytics analytics;
    private final FirebaseCrashlytics crashlytics;

    Telemetry(Context ctx) {
        FirebaseAnalytics a = null;
        FirebaseCrashlytics c = null;
        try {
            if (!FirebaseApp.getApps(ctx).isEmpty()) {
                a = FirebaseAnalytics.getInstance(ctx);
                c = FirebaseCrashlytics.getInstance();
            }
        } catch (Throwable t) {
            Log.w(TAG, "Firebase non disponibile", t);
        }
        analytics = a;
        crashlytics = c;
    }

    boolean available() { return analytics != null; }

    /** Consenso del giocatore: accende o spegne Analytics e Crashlytics (la scelta resta salvata dagli SDK). */
    @JavascriptInterface
    public void setEnabled(boolean on) {
        if (analytics != null) analytics.setAnalyticsCollectionEnabled(on);
        if (crashlytics != null) crashlytics.setCrashlyticsCollectionEnabled(on);
    }

    /** Evento con i parametri in JSON (numeri e testi, già ripuliti dalla pagina secondo i limiti di Firebase). */
    @JavascriptInterface
    public void event(String name, String json) {
        if (analytics == null || name == null) return;
        Bundle b = new Bundle();
        try {
            JSONObject o = new JSONObject(json == null ? "{}" : json);
            Iterator<String> keys = o.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                Object v = o.get(k);
                if (v instanceof Integer || v instanceof Long) b.putLong(k, ((Number) v).longValue());
                else if (v instanceof Number) b.putDouble(k, ((Number) v).doubleValue());
                else if (v instanceof Boolean) b.putLong(k, ((Boolean) v) ? 1 : 0);
                else b.putString(k, String.valueOf(v));
            }
        } catch (Exception e) {
            Log.w(TAG, "parametri non validi per " + name, e);
        }
        analytics.logEvent(name, b);
    }

    @JavascriptInterface
    public void setUserProperty(String name, String value) {
        if (analytics != null && name != null) analytics.setUserProperty(name, value);
    }

    @JavascriptInterface
    public void setCustomKey(String key, String value) {
        if (crashlytics != null && key != null) crashlytics.setCustomKey(key, value == null ? "" : value);
    }

    @JavascriptInterface
    public void log(String message) {
        if (crashlytics != null && message != null) crashlytics.log(message);
    }

    /** Errore JavaScript non gestito: eccezione non fatale con la pila della pagina (file, funzione, riga). */
    @JavascriptInterface
    public void recordError(String message, String stack) {
        if (crashlytics == null) return;
        crashlytics.recordException(new JsException(message, stack));
    }

    /** Eccezione che porta la pila JavaScript ("at fn (https://.../file.js:12:34)") come pila Java. */
    static final class JsException extends RuntimeException {
        private static final Pattern FRAME = Pattern.compile("(?:at\\s+)?([^\\s(@]*)\\s*[(@]?\\s*(?:\\S*/)?([^/\\s:()]+):(\\d+)(?::\\d+)?\\)?");

        JsException(String message, String stack) {
            super(message == null ? "JavaScript error" : message);
            List<StackTraceElement> frames = new ArrayList<>();
            if (stack != null) {
                for (String line : stack.split("\n")) {
                    Matcher m = FRAME.matcher(line.trim());
                    if (!m.find()) continue;
                    String fn = m.group(1) == null || m.group(1).isEmpty() ? "<anonymous>" : m.group(1);
                    try {
                        frames.add(new StackTraceElement("JS", fn, m.group(2), Integer.parseInt(m.group(3))));
                    } catch (NumberFormatException ignored) { }
                    if (frames.size() >= 40) break;
                }
            }
            if (frames.isEmpty()) frames.add(new StackTraceElement("JS", "<unknown>", "index.html", 0));
            setStackTrace(frames.toArray(new StackTraceElement[0]));
        }
    }
}
