import Foundation
import StoreKit

@MainActor
final class FullVersionStore {
    static let productID = "com.wonderelian.swirlstarcourier.fullversion"
    // This is the first build shipped with the entitlement gate, even after future updates.
    static let firstPaidBuild = 13

    enum Action: String {
        case query, buy, restore
    }

    private enum Status: String {
        case ready, revoked, purchasing, purchased, restored, nothing, cancelled, pending, failed
    }

    private struct Cache: Codable {
        var grandfathered = false
        var purchased = false
        var price: String?

        var full: Bool { grandfathered || purchased }

        var payload: [String: Any] {
            var fields: [String: Any] = ["full": full]
            if let price { fields["price"] = price }
            return fields
        }
    }

    private static let cacheKey = "fullVersionStore.v1"
    private let defaults: UserDefaults
    private let originalPurchase: () async -> (build: String, environment: AppStore.Environment)?
    private var cache: Cache
    private var product: Product?
    private var operation: Action?
    private var refresh: Task<Void, Never>?
    private var updates: Task<Void, Never>?
    private var operationRevision = 0
    private var transactionRevision = 0
    var onUpdate: (([String: Any]) -> Void)?

    init(
        defaults: UserDefaults = .standard,
        originalPurchase: @escaping () async -> (String, AppStore.Environment)? = {
            guard let result = try? await AppTransaction.shared,
                  case .verified(let app) = result else { return nil }
            return (app.originalAppVersion, app.environment)
        }
    ) {
        self.defaults = defaults
        self.originalPurchase = originalPurchase
        cache = defaults.data(forKey: Self.cacheKey)
            .flatMap { try? JSONDecoder().decode(Cache.self, from: $0) } ?? Cache()
    }

    deinit {
        updates?.cancel()
        refresh?.cancel()
    }

    var launchScript: String {
        let data = try! JSONSerialization.data(withJSONObject: cache.payload)
        return "window.swirlstarStoreState = \(String(decoding: data, as: UTF8.self));"
    }

    func start() {
        guard updates == nil else { return }
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                guard !Task.isCancelled, let self else { return }
                await self.receiveUpdate(result)
            }
        }
    }

    func refreshWhenActive() {
        guard refresh == nil, operation == nil else { return }
        let revision = operationRevision
        refresh = Task { [weak self] in
            guard let self else { return }
            defer { refresh = nil }
            async let price: Void = refreshPrice()
            await refreshGrandfathering()
            await refreshPurchases()
            await price
            if operationRevision == revision { send(.ready) }
        }
    }

    func handle(_ action: Action) {
        if action == .query {
            send(.ready)
            refreshWhenActive()
            return
        }
        guard operation == nil else {
            if operation == .buy { send(.purchasing) }
            return
        }
        operationRevision += 1
        operation = action
        if action == .buy { send(.purchasing) }
        Task {
            let status = action == .buy ? await purchase() : await restore()
            operation = nil
            send(status)
        }
    }

    private func send(_ status: Status) {
        var fields = cache.payload
        fields["status"] = status.rawValue
        onUpdate?(fields)
    }

    private func save() {
        defaults.set(try? JSONEncoder().encode(cache), forKey: Self.cacheKey)
    }

    private func refreshPrice() async {
        guard let fetched = try? await Product.products(for: [Self.productID]).first,
              fetched.type == .nonConsumable else { return }
        product = fetched
        cache.price = fetched.displayPrice
        save()
    }

    static func isGrandfathered(originalBuild: String, environment: AppStore.Environment) -> Bool {
        guard environment == .production else { return false }
        let components = originalBuild.split(separator: ".", omittingEmptySubsequences: false)
        guard (1...3).contains(components.count),
              components.allSatisfy({ !$0.isEmpty && $0.utf8.allSatisfy { (48...57).contains($0) } }),
              let major = Int(components[0]), major > 0 else { return false }
        return major < firstPaidBuild
    }

    private func refreshGrandfathering() async {
        guard let purchase = await originalPurchase() else { return }
        let grandfathered = Self.isGrandfathered(
            originalBuild: purchase.build, environment: purchase.environment
        )
        let wasFull = cache.full
        cache.grandfathered = grandfathered
        save()
        if grandfathered && !wasFull && operation == nil { send(.ready) }
    }

    // An empty or unverified read can occur offline. Remove purchased access only
    // on a verified revocation, after checking for another valid entitlement.
    @discardableResult
    private func refreshPurchases(revocation: Transaction? = nil) async -> Bool {
        let revision = transactionRevision
        var verifiedRead = true
        for await result in Transaction.currentEntitlements {
            guard result.unsafePayloadValue.productID == Self.productID else { continue }
            if case .verified(let transaction) = result, transaction.revocationDate == nil,
               transaction.id != revocation?.id {
                if revision == transactionRevision { setPurchased(true) }
                return true
            }
            if case .unverified = result { verifiedRead = false }
        }
        if let revocation, revocation.revocationDate != nil {
            if revision == transactionRevision { setPurchased(false) }
        } else {
            switch await Transaction.latest(for: Self.productID) {
            case .verified(let transaction) where transaction.revocationDate != nil:
                if revision == transactionRevision { setPurchased(false) }
            case .unverified:
                verifiedRead = false
            default:
                break
            }
        }
        return verifiedRead
    }

    private func setPurchased(_ purchased: Bool) {
        let wasFull = cache.full
        cache.purchased = purchased
        save()
        if wasFull && !cache.full { send(.revoked) }
    }

    private func purchase() async -> Status {
        if cache.full { return .purchased }
        await refreshGrandfathering()
        if cache.full { return .purchased }
        if product == nil { await refreshPrice() }
        if cache.full { return .purchased }
        guard let product else { return .failed }
        do {
            switch try await product.purchase() {
            case .success(.verified(let transaction)):
                guard transaction.productID == Self.productID, transaction.revocationDate == nil else {
                    return .failed
                }
                transactionRevision += 1
                setPurchased(true)
                await transaction.finish()
                return cache.full ? .purchased : .failed
            case .pending: return .pending
            case .userCancelled: return .cancelled
            case .success(.unverified): return .failed
            @unknown default: return .failed
            }
        } catch StoreKitError.userCancelled {
            return .cancelled
        } catch {
            return .failed
        }
    }

    private func restore() async -> Status {
        do {
            try await AppStore.sync()
            await refreshGrandfathering()
            let verified = await refreshPurchases()
            if cache.full { return .restored }
            return verified ? .nothing : .failed
        } catch StoreKitError.userCancelled {
            return .cancelled
        } catch {
            return .failed
        }
    }

    private func receiveUpdate(_ result: VerificationResult<Transaction>) async {
        guard case .verified(let transaction) = result, transaction.productID == Self.productID else { return }
        transactionRevision += 1
        if transaction.revocationDate != nil {
            await refreshPurchases(revocation: transaction)
        } else {
            setPurchased(true)
        }
        await transaction.finish()
        if operation == nil, transaction.revocationDate == nil { send(.ready) }
    }
}
