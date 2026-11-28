import FirebaseAnalytics
import FirebaseCore
import FirebaseCrashlytics
import WebKit

/// Statistiche di gioco e rapporti sugli errori per la pagina: window.webkit.messageHandlers.hilTelemetry
/// (src/analytics/Telemetry.js). Eventi → Firebase Analytics; tracce, chiavi ed errori JavaScript → Crashlytics
/// (i crash nativi li raccoglie Crashlytics da solo). La raccolta parte spenta (Info.plist) e si accende solo col
/// consenso del giocatore (comando "enabled"). Senza GoogleService-Info.plist non viene registrato nulla.
final class Telemetry: NSObject, WKScriptMessageHandler {
    static let shared = Telemetry()
    /// Firebase configurato all'avvio (AppDelegate)?
    static var available: Bool { FirebaseApp.app() != nil }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard Self.available, let body = message.body as? [String: Any], let cmd = body["cmd"] as? String else { return }
        let a = body["a"]
        let b = body["b"]
        switch cmd {
        case "enabled":
            let on = (a as? Bool) ?? ((a as? NSNumber)?.boolValue ?? false)
            Analytics.setAnalyticsCollectionEnabled(on)
            Crashlytics.crashlytics().setCrashlyticsCollectionEnabled(on)
        case "event":
            guard let name = a as? String else { return }
            var params: [String: Any] = [:]
            (b as? [String: Any])?.forEach { key, value in
                if let n = value as? NSNumber { params[key] = n } else { params[key] = String(describing: value) }
            }
            Analytics.logEvent(name, parameters: params)
        case "prop":
            guard let name = a as? String else { return }
            Analytics.setUserProperty(b as? String, forName: name)
        case "key":
            guard let key = a as? String else { return }
            Crashlytics.crashlytics().setCustomValue((b as? String) ?? "", forKey: key)
        case "log":
            if let msg = a as? String { Crashlytics.crashlytics().log(msg) }
        case "error":
            let msg = (a as? String) ?? "JavaScript error"
            Crashlytics.crashlytics().record(exceptionModel: Self.exception(message: msg, stack: (b as? String) ?? ""))
        default:
            break
        }
    }

    /// Errore JavaScript come eccezione di Crashlytics, con la pila della pagina ("at fn (hil://app/file.js:12:34)").
    private static func exception(message: String, stack: String) -> ExceptionModel {
        let model = ExceptionModel(name: "JavaScriptError", reason: message)
        let regex = try? NSRegularExpression(pattern: #"(?:at\s+)?([^\s(@]*)\s*[(@]?\s*(?:\S*/)?([^/\s:()]+):(\d+)"#)
        var frames: [StackFrame] = []
        for line in stack.split(separator: "\n").prefix(40) {
            let text = String(line).trimmingCharacters(in: .whitespaces)
            let range = NSRange(text.startIndex..., in: text)
            guard let m = regex?.firstMatch(in: text, range: range), m.numberOfRanges >= 4,
                  let fnR = Range(m.range(at: 1), in: text), let fileR = Range(m.range(at: 2), in: text),
                  let lineR = Range(m.range(at: 3), in: text), let ln = Int(text[lineR]) else { continue }
            let fn = text[fnR].isEmpty ? "<anonymous>" : String(text[fnR])
            frames.append(StackFrame(symbol: fn, file: String(text[fileR]), line: ln))
        }
        model.stackTrace = frames
        return model
    }
}
