import UIKit
import WebKit

final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    #if DEBUG && INTERNAL_UNLOCKED
    private static let usesStoreKit = false
    #else
    private static let usesStoreKit = true
    #endif

    private struct GameViewport: Equatable {
        let size: CGSize
        let insets: UIEdgeInsets
    }

    private var sceneActive = false
    private var webView: WKWebView!
    private var launchArtwork: UIImageView?
    private var lastViewport: GameViewport?
    private var gameStoreReady = false
    private var pendingStoreState: [String: Any]?
    private let assets = GameAssets()
    private let store: FullVersionStore
    private let background = UIColor(red: 5 / 255, green: 8 / 255, blue: 22 / 255, alpha: 1)

    override var prefersStatusBarHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }

    init(store: FullVersionStore) {
        self.store = store
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    override func loadView() {
        let container = UIView()
        container.backgroundColor = background
        webView = makeWebView()
        container.addSubview(webView)
        pinToContainer(webView, container)

        let artwork = UIImageView(image: UIImage(named: "LaunchArtwork"))
        artwork.contentMode = .scaleAspectFit
        artwork.backgroundColor = background
        artwork.isUserInteractionEnabled = true
        container.addSubview(artwork)
        pinToContainer(artwork, container)
        launchArtwork = artwork
        view = container
    }

    private func makeWebView() -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(assets, forURLScheme: GameAssets.scheme)
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true

        let bridge = Bundle.main.url(forResource: "GameBridge", withExtension: "js")!
        let source = try! String(contentsOf: bridge, encoding: .utf8)
        let launchStoreState = Self.usesStoreKit
            ? store.launchScript : "window.swirlstarStoreState = { full: true };"
        configuration.userContentController.addUserScript(
            WKUserScript(source: launchStoreState, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
        configuration.userContentController.addUserScript(
            WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )
        let messages = GameMessageHandler(owner: self)
        configuration.userContentController.add(messages, name: "shareChallenge")
        configuration.userContentController.add(messages, name: "gameReady")
        if Self.usesStoreKit {
            configuration.userContentController.add(messages, name: "swirlstarStore")
            store.onUpdate = { [weak self] in self?.updateGameStore($0) }
            store.start()
        }
        #if DEBUG
        GameSmokeTest.configure(configuration)
        #endif
        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = background
        webView.scrollView.backgroundColor = background
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.scrollView.bounces = false
        return webView
    }

    private func pinToContainer(_ subview: UIView, _ container: UIView) {
        subview.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([
            subview.topAnchor.constraint(equalTo: container.topAnchor),
            subview.bottomAnchor.constraint(equalTo: container.bottomAnchor),
            subview.leadingAnchor.constraint(equalTo: container.leadingAnchor),
            subview.trailingAnchor.constraint(equalTo: container.trailingAnchor)
        ])
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        loadGame()
        DispatchQueue.main.asyncAfter(deadline: .now() + 6) { [weak self] in
            self?.dismissLaunchArtwork()
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        syncViewport()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        syncViewport()
    }

    func setSceneActive(_ active: Bool) {
        sceneActive = active
        syncVisibility()
        if active && Self.usesStoreKit { store.refreshWhenActive() }
    }

    private func syncVisibility() {
        webView?.evaluateJavaScript("window.setGameSceneHidden?.(\(!sceneActive))")
    }

    private func syncViewport(force: Bool = false) {
        guard let webView, !webView.bounds.isEmpty else { return }
        let viewport = GameViewport(size: webView.bounds.size, insets: webView.safeAreaInsets)
        guard force || lastViewport != viewport else { return }
        lastViewport = viewport

        let insets = viewport.insets
        webView.callAsyncJavaScript(
            "window.setGameViewportInsets?.(insets)",
            arguments: ["insets": [insets.top, insets.right, insets.bottom, insets.left]],
            in: nil,
            in: .page,
            completionHandler: nil
        )
    }

    private func loadGame() {
        webView.load(URLRequest(url: GameAssets.entry))
    }

    fileprivate func handleStoreMessage(_ body: [String: Any]) {
        guard let value = body["action"] as? String, let action = FullVersionStore.Action(rawValue: value),
              action == .query || sceneActive else { return }
        store.handle(action)
    }

    private func updateGameStore(_ state: [String: Any]) {
        guard let webView, webView.url == GameAssets.entry else { return }
        guard gameStoreReady else {
            var latest = state
            if pendingStoreState?["status"] as? String == "revoked",
               state["status"] as? String == "ready", state["full"] as? Bool == false {
                latest["status"] = "revoked"
            }
            pendingStoreState = latest
            return
        }
        webView.callAsyncJavaScript(
            "window.swirlstarStoreUpdate?.(state)",
            arguments: ["state": state],
            in: nil,
            in: .page,
            completionHandler: nil
        )
    }

    fileprivate func gameDidBecomeReady(in source: WKWebView?) {
        guard source === webView else { return }
        dismissLaunchArtwork()
        guard Self.usesStoreKit, webView.url == GameAssets.entry else { return }
        gameStoreReady = true
        // H5 renders its painting buttons before entering the menu state.
        // The first live update must arrive once that menu is ready to refresh.
        if let pendingStoreState {
            self.pendingStoreState = nil
            updateGameStore(pendingStoreState)
        } else {
            store.handle(.query)
        }
    }

    fileprivate func dismissLaunchArtwork() {
        guard let artwork = launchArtwork else { return }
        launchArtwork = nil
        artwork.isUserInteractionEnabled = false
        UIView.animate(withDuration: 0.2, animations: { artwork.alpha = 0 }) { _ in
            artwork.removeFromSuperview()
        }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        syncVisibility()
        syncViewport(force: true)
    }

    func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        gameStoreReady = false
        pendingStoreState = nil
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        syncVisibility()
        syncViewport(force: true)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        dismissLaunchArtwork()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        guard webView === self.webView else { return }
        let replacement = makeWebView()
        view.insertSubview(replacement, belowSubview: webView)
        pinToContainer(replacement, view)
        self.webView = replacement
        webView.removeFromSuperview()
        lastViewport = nil
        loadGame()
    }

    func webView(
        _ webView: WKWebView,
        decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = action.request.url else {
            decisionHandler(.cancel)
            return
        }

        if url.scheme == "mailto" {
            let source = action.sourceFrame.securityOrigin
            if action.navigationType == .linkActivated, action.sourceFrame.isMainFrame,
               source.protocol == GameAssets.scheme, source.host == GameAssets.host {
                UIApplication.shared.open(url)
            }
            decisionHandler(.cancel)
            return
        }

        if action.targetFrame?.isMainFrame == false || url.scheme == GameAssets.scheme {
            decisionHandler(.allow)
        } else if action.targetFrame == nil {
            // WKUIDelegate handles links whose target was a new window.
            decisionHandler(.allow)
        } else {
            if action.navigationType == .linkActivated { openExternal(url) }
            decisionHandler(.cancel)
        }
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for action: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        if let url = action.request.url {
            if url.scheme == GameAssets.scheme { webView.load(action.request) }
            else { openExternal(url) }
        }
        return nil
    }

    private func openExternal(_ url: URL) {
        guard url.scheme == "https" || url.scheme == "http" else { return }
        UIApplication.shared.open(url)
    }

    fileprivate func shareChallenge(_ body: [String: Any]) {
        guard presentedViewController == nil, sceneActive,
              let code = body["code"] as? String,
              code.range(of: #"^[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}$"#, options: .regularExpression) != nil,
              let url = URL(string: "https://star.wonderelian.com/?c=\(code)") else { return }

        var items: [Any] = []
        if let text = body["text"] as? String, !text.isEmpty { items.append(text) }
        items.append(url)
        if let image = body["image"] as? String, image.utf8.count <= 12_000_000,
           let data = Data(base64Encoded: image), let card = UIImage(data: data) {
            items.append(card)
        }

        let share = UIActivityViewController(activityItems: items, applicationActivities: nil)
        share.popoverPresentationController?.sourceView = view
        share.popoverPresentationController?.sourceRect = CGRect(
            x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1
        )
        present(share, animated: true)
    }
}

private final class GameMessageHandler: NSObject, WKScriptMessageHandler {
    weak var owner: GameViewController?

    init(owner: GameViewController) {
        self.owner = owner
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              message.frameInfo.securityOrigin.protocol == GameAssets.scheme,
              message.frameInfo.securityOrigin.host == GameAssets.host else { return }
        if message.name == "gameReady" {
            owner?.gameDidBecomeReady(in: message.webView)
        } else if let body = message.body as? [String: Any] {
            if message.name == "swirlstarStore" {
                guard message.frameInfo.request.url == GameAssets.entry else { return }
                owner?.handleStoreMessage(body)
            } else if message.name == "shareChallenge" {
                owner?.shareChallenge(body)
            }
        }
    }
}
