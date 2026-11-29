import UIKit
import WebKit

/// Foto della modalità replay (src/graphics/PhotoMode.js) salvate nel rullino:
/// window.webkit.messageHandlers.hilPhoto.postMessage({ data: '<png in base64>' }).
/// Serve NSPhotoLibraryAddUsageDescription nell'Info.plist (solo aggiunta, nessun accesso alle foto esistenti).
/// L'esito torna alla pagina con window.HIL_PHOTO.onNativeSaved(true|false).
final class PhotoSaver: NSObject, WKScriptMessageHandler {

    static let shared = PhotoSaver()
    private weak var webView: WKWebView?

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        webView = message.webView
        guard let body = message.body as? [String: Any], let b64 = body["data"] as? String,
              let data = Data(base64Encoded: b64), let image = UIImage(data: data) else {
            reply(false)
            return
        }
        UIImageWriteToSavedPhotosAlbum(image, self, #selector(saved(_:didFinishSavingWithError:contextInfo:)), nil)
    }

    @objc private func saved(_ image: UIImage, didFinishSavingWithError error: Error?, contextInfo: UnsafeRawPointer) {
        reply(error == nil)
    }

    private func reply(_ ok: Bool) {
        DispatchQueue.main.async { [weak self] in
            self?.webView?.evaluateJavaScript("window.HIL_PHOTO && window.HIL_PHOTO.onNativeSaved(\(ok ? "true" : "false"))", completionHandler: nil)
        }
    }
}
