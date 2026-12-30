import StoreKit
import StoreKitTest
import UIKit
import WebKit
import XCTest
@testable import VanGoghCourier

@MainActor
final class FullVersionTests: XCTestCase {
    private enum Timeout: Error { case condition(String) }

    func testGrandfatheredBuildBoundary() {
        XCTAssertTrue(FullVersionStore.isGrandfathered(originalBuild: "11", environment: .production))
        XCTAssertTrue(FullVersionStore.isGrandfathered(originalBuild: "12.99.99", environment: .production))
        XCTAssertFalse(FullVersionStore.isGrandfathered(originalBuild: "13", environment: .production))
        XCTAssertFalse(FullVersionStore.isGrandfathered(originalBuild: "14", environment: .production))
        XCTAssertFalse(FullVersionStore.isGrandfathered(originalBuild: "invalid", environment: .production))
        XCTAssertFalse(FullVersionStore.isGrandfathered(originalBuild: "1.0", environment: .sandbox))
        XCTAssertFalse(FullVersionStore.isGrandfathered(originalBuild: "1.0", environment: .xcode))
    }

    func testReviewCardRenders() async throws {
        let (defaults, name) = try newDefaults()
        defer { defaults.removePersistentDomain(forName: name) }
        let web = try await openGame(store: FullVersionStore(defaults: defaults))
        try await js(web, "swirlstarStoreUpdate({ full: false, price: '$2.99', status: 'ready' });")
        try await click(web, "#levels .lv.paid")
        try await captureReviewCard(web)
    }

    func testPurchaseLifecycleInGame() async throws {
        let configuration = try XCTUnwrap(Bundle(for: Self.self).url(
            forResource: "FullVersion", withExtension: "storekit"
        ))
        let session = try SKTestSession(contentsOf: configuration)
        session.resetToDefaultState()
        session.clearTransactions()
        session.disableDialogs = true
        defer {
            session.clearTransactions()
            session.resetToDefaultState()
        }
        let products = try await Product.products(for: [FullVersionStore.productID])
        let testProduct = try XCTUnwrap(products.first, "StoreKit Test didn't return the configured product")
        XCTAssertEqual(testProduct.type, .nonConsumable)

        let (cache, cacheName) = try newDefaults()
        let (reinstalledCache, reinstalledName) = try newDefaults()
        let (migrationCache, migrationName) = try newDefaults()
        defer {
            cache.removePersistentDomain(forName: cacheName)
            reinstalledCache.removePersistentDomain(forName: reinstalledName)
            migrationCache.removePersistentDomain(forName: migrationName)
        }

        var web = try await openGame(store: FullVersionStore(defaults: cache))
        try await wait(web, "#levels .lv.paid", "document.querySelectorAll('#levels .lv.paid').length === 4")
        try await click(web, "#levels .lv.paid")
        try await wait(web, "localized price", "document.querySelector('#payBuy').textContent.includes('2.99')")
        try await wait(web, "native-only purchase", """
            shown('#pay') && shown('#payRestore') && !shown('#payApp') &&
            document.querySelectorAll('#payArt figure').length === 4
            """)
        try await captureReviewCard(web)

        try await click(web, "#payRestore")
        try await wait(web, "restore without a purchase", "lastStore('nothing') && shown('#payMsg')")
        try await js(web, "swirlstarStoreUpdate({ full: false, status: 'purchasing' });")
        try await wait(web, "purchase in progress disables controls", "document.querySelector('#payBuy').disabled")
        try await js(web, "swirlstarStoreUpdate({ full: false, status: 'cancelled' });")
        try await wait(web, "cancellation resets controls without an error", """
            !document.querySelector('#payBuy').disabled && !shown('#payMsg')
            """)
        try await click(web, "#paySkip")

        try await click(web, "#btnGalleryWalk")
        try await wait(web, "gallery", "__swc.state === 'gallery'")
        try await js(web, """
            __swc.gal.near = __swc.gal.spots.find(paint => paint.i === 2);
            document.querySelector('#galPrompt').click();
            """)
        try await wait(web, "gallery paywall", "shown('#pay')")
        try await click(web, "#paySkip")
        try await click(web, "#galBack")

        try await click(web, "#btnStart")
        try await wait(web, "Starry Night ride", "__swc.state === 'play' && __swc.W.i === 0")
        try await js(web, "__swc.completeWorld(); __swc.enterPortal();")
        try await wait(web, "Wheatfield is free to enter", "__swc.state === 'play' && __swc.W.i === 1")
        try await js(web, "__swc.completeWorld(); __swc.enterPortal();")
        try await wait(web, "portal paywall", "__swc.state === 'pay' && shown('#pay')")
        try await click(web, "#payBuy")
        try await wait(web, "purchase continues into Sunflowers", """
            lastStore('purchased') && !shown('#pay') && __swc.state === 'play' && __swc.W.i === 2
            """)
        let purchase = try XCTUnwrap(session.allTransactions().last)
        XCTAssertEqual(purchase.productIdentifier, FullVersionStore.productID)

        web = try await openGame(store: FullVersionStore(defaults: cache))
        try await wait(web, "relaunch from cached purchase", """
            window.swirlstarStoreState.full === true && document.querySelectorAll('#levels .lv.paid').length === 0
            """)
        let offline = StoreKitError.networkError(URLError(.notConnectedToInternet))
        try await session.setSimulatedError(.generic(offline), forAPI: .appTransaction)
        try await session.setSimulatedError(.generic(offline), forAPI: .loadProducts)
        web = try await openGame(store: FullVersionStore(defaults: cache))
        try await wait(web, "cached access with unreachable StoreKit", """
            window.swirlstarStoreState.full === true && document.querySelectorAll('#levels .lv.paid').length === 0
            """)
        try await session.setSimulatedError(nil, forAPI: .appTransaction)
        try await session.setSimulatedError(nil, forAPI: .loadProducts)

        web = try await openGame(store: FullVersionStore(defaults: reinstalledCache))
        try await wait(web, "fresh cache", "window.swirlstarStoreState.full === false")
        try await js(web, "webkit.messageHandlers.swirlstarStore.postMessage({ action: 'restore' });")
        try await wait(web, "restore with a previous purchase", """
            lastStore('restored') && document.querySelectorAll('#levels .lv.paid').length === 0
            """)

        try session.refundTransaction(identifier: purchase.identifier)
        try await wait(web, "refund re-locks paid paintings", """
            lastStore('revoked') && document.querySelectorAll('#levels .lv.paid').length === 4
            """)
        session.clearTransactions()
        session.askToBuyEnabled = true
        try await click(web, "#levels .lv.paid")
        try await click(web, "#payBuy")
        try await wait(web, "Ask to Buy pending", "lastStore('pending') && shown('#payMsg')")
        let pending = try XCTUnwrap(session.allTransactions().last)
        try session.approveAskToBuyTransaction(identifier: pending.identifier)
        try await wait(web, "Ask to Buy approval unlocks the requested painting", """
            window.storeReplies.some(reply => reply.status === 'ready' && reply.full) &&
            !shown('#pay') && __swc.W.i === 2
            """)

        session.clearTransactions()
        web = try await openGame(store: FullVersionStore(
            defaults: migrationCache, originalPurchase: { ("11", .production) }
        ))
        try await wait(web, "migrated App Store user has all paintings", """
            document.querySelectorAll('#levels .lv.paid').length === 0 && !shown('#pay')
            """)
        web = try await openGame(store: FullVersionStore(
            defaults: migrationCache, originalPurchase: { nil }
        ))
        try await wait(web, "migrated user retains offline access", "window.swirlstarStoreState.full === true")

        let (inspectorCache, inspectorName) = try newDefaults()
        defer { inspectorCache.removePersistentDomain(forName: inspectorName) }
        web = try await openGame(store: FullVersionStore(defaults: inspectorCache))
        try await wait(web, "locked before JavaScript integration check", """
            document.querySelectorAll('#levels .lv.paid').length === 4
            """)
        try await js(web, "swirlstarStoreUpdate({ full: true, status: 'ready' });")
        try await wait(web, "JavaScript integration unlocks immediately", """
            document.querySelectorAll('#levels .lv.paid').length === 0
            """)
        try await js(web, "swirlstarStoreUpdate({ full: false, status: 'ready' });")
        try await wait(web, "late query preserves access", "document.querySelectorAll('#levels .lv.paid').length === 0")
    }

    private func newDefaults() throws -> (UserDefaults, String) {
        let name = "VanGoghCourierTests.\(UUID().uuidString)"
        return (try XCTUnwrap(UserDefaults(suiteName: name)), name)
    }

    private func captureReviewCard(_ web: WKWebView) async throws {
        try await wait(web, "purchase card fully rendered", """
            Number(getComputedStyle(document.querySelector('#pay')).opacity) === 1 &&
            Number(getComputedStyle(document.querySelector('#pay .card')).opacity) === 1 &&
            Array.from(document.querySelectorAll('#payArt img')).every(image => image.naturalWidth > 0)
            """)
        try await wait(web, "purchase card fits the screen", """
            (() => {
                const card = document.querySelector('#pay .pay-card').getBoundingClientRect();
                return card.left >= 8 && card.right <= innerWidth - 8;
            })()
            """)
        let snapshot = try await web.takeSnapshot(configuration: nil)
        let screenshot = XCTAttachment(image: snapshot)
        screenshot.name = "App Review - Full Version"
        screenshot.lifetime = .keepAlways
        add(screenshot)
    }

    private func openGame(store: FullVersionStore) async throws -> WKWebView {
        let scene = try XCTUnwrap(UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first)
        let window = try XCTUnwrap(scene.windows.first(where: \.isKeyWindow))
        let controller = GameViewController(store: store)
        window.rootViewController = controller
        controller.setSceneActive(true)
        let web = try XCTUnwrap(controller.view.subviews.compactMap { $0 as? WKWebView }.first)
        try await wait(web, "game menu", "window.__swc?.state === 'menu' && document.querySelectorAll('#levels .lv').length === 7")
        try await js(web, """
            window.shown = selector => !document.querySelector(selector).classList.contains('hidden');
            window.storeReplies = [];
            window.lastStore = status => window.storeReplies.at(-1)?.status === status;
            const update = window.swirlstarStoreUpdate;
            window.swirlstarStoreUpdate = state => {
                window.storeReplies.push(state);
                try { update(state); }
                catch (error) { window.storeCallbackError = String(error); throw error; }
            };
            """)
        return web
    }

    private func click(_ web: WKWebView, _ selector: String) async throws {
        _ = try await web.callAsyncJavaScript(
            "document.querySelector(selector).click(); return true;",
            arguments: ["selector": selector], in: nil, contentWorld: .page
        )
    }

    private func js(_ web: WKWebView, _ source: String) async throws {
        _ = try await web.evaluateJavaScript("\(source)\n; true")
    }

    private func wait(_ web: WKWebView, _ label: String, _ predicate: String) async throws {
        for _ in 0..<90 {
            if (try? await web.evaluateJavaScript(predicate)) as? Bool == true {
                print("FullVersionTests passed: \(label)")
                return
            }
            try await Task.sleep(for: .milliseconds(200))
        }
        let state = try? await web.evaluateJavaScript("""
            JSON.stringify({ state: window.__swc?.state, world: window.__swc?.W?.i, replies: window.storeReplies,
                paid: document.querySelectorAll('#levels .lv.paid').length, error: window.storeCallbackError,
                buy: document.querySelector('#payBuy')?.textContent })
            """)
        print("FullVersionTests timed out: \(label); \(String(describing: state))")
        throw Timeout.condition(label)
    }
}
