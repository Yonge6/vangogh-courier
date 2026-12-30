import Foundation
import UniformTypeIdentifiers
import WebKit

final class GameAssets: NSObject, WKURLSchemeHandler {
    static let scheme = "swirlstar"
    static let host = "localhost"
    static let origin = "\(scheme)://\(host)"
    static let entry = URL(string: origin + "/index.html")!

    private let root = Bundle.main.resourceURL!
        .appendingPathComponent("WebGame", isDirectory: true)
        .resolvingSymlinksInPath()

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let request = task.request
        guard let url = request.url,
              url.scheme == Self.scheme,
              url.host == Self.host,
              request.httpMethod == "GET" || request.httpMethod == "HEAD" else {
            task.didFailWithError(URLError(.unsupportedURL))
            return
        }

        let relativePath = url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let fileURL = root.appendingPathComponent(relativePath).resolvingSymlinksInPath()
        guard fileURL.path.hasPrefix(root.path + "/"),
              let data = try? Data(contentsOf: fileURL, options: .mappedIfSafe) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }

        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": mimeType(for: fileURL),
            "Content-Length": String(data.count),
            "Access-Control-Allow-Origin": "*"
        ])!
        task.didReceive(response)
        if request.httpMethod != "HEAD" { task.didReceive(data) }
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        // Responses are delivered synchronously, so there is no pending work to cancel.
    }

    private func mimeType(for url: URL) -> String {
        switch url.pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "glb": return "model/gltf-binary"
        case "woff2": return "font/woff2"
        default: return UTType(filenameExtension: url.pathExtension)?.preferredMIMEType
            ?? "application/octet-stream"
        }
    }
}
