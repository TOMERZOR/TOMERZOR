import Foundation
import Capacitor
import StoreKit

/// Diamonds for real money: StoreKit 2 for the game's consumable gem packs.
/// The page (native.js → game.js) adds the gems for a transaction once, then calls finish().
/// A purchase that was interrupted before finish() comes back through pending() on the next launch,
/// and purchases approved later (Ask to Buy, bank checks) arrive as a "transaction" event.
@objc(StorePlugin)
public class StorePlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StorePlugin"
    public let jsName = "Store"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "products", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "buy", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pending", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "finish", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "env", returnType: CAPPluginReturnPromise)
    ]

    /// Where this copy of the app came from. sandbox = TestFlight or a build from Xcode (receipt "sandboxReceipt"
    /// or no receipt at all); false only for an App Store download. native.js shows Google's test ads in the sandbox.
    @objc func env(_ call: CAPPluginCall) {
        let receipt = Bundle.main.appStoreReceiptURL
        let fromStore = receipt?.lastPathComponent == "receipt" && FileManager.default.fileExists(atPath: receipt!.path)
        call.resolve(["sandbox": !fromStore])
    }

    private var cache: [String: Product] = [:]
    private var updates: Task<Void, Never>?

    override public func load() {
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let t) = result {
                    await MainActor.run { self?.notifyListeners("transaction", data: StorePlugin.info(t)) }
                }
            }
        }
    }

    deinit { updates?.cancel() }

    static func info(_ t: Transaction) -> [String: Any] {
        return ["productId": t.productID, "transactionId": String(t.id)]
    }

    @objc func products(_ call: CAPPluginCall) {
        let ids = call.getArray("ids", String.self) ?? []
        Task { @MainActor in
            do {
                let list = try await Product.products(for: ids)
                for p in list { self.cache[p.id] = p }
                call.resolve(["products": list.map { ["id": $0.id, "price": $0.displayPrice, "title": $0.displayName] }])
            } catch {
                call.reject("products_failed", nil, error)
            }
        }
    }

    @objc func buy(_ call: CAPPluginCall) {
        guard let id = call.getString("id") else { call.reject("no_id"); return }
        Task { @MainActor in
            do {
                var product = self.cache[id]
                if product == nil { product = try await Product.products(for: [id]).first }
                guard let p = product else { call.reject("unknown_product"); return }
                let result = try await p.purchase()
                switch result {
                case .success(let verification):
                    guard case .verified(let t) = verification else { call.reject("unverified"); return }
                    var out = StorePlugin.info(t)
                    out["status"] = "ok"
                    call.resolve(out)
                case .userCancelled:
                    call.resolve(["status": "cancelled"])
                case .pending:
                    call.resolve(["status": "pending"])
                @unknown default:
                    call.resolve(["status": "unknown"])
                }
            } catch {
                call.reject("buy_failed", nil, error)
            }
        }
    }

    @objc func pending(_ call: CAPPluginCall) {
        Task { @MainActor in
            var items: [[String: Any]] = []
            for await result in Transaction.unfinished {
                if case .verified(let t) = result { items.append(StorePlugin.info(t)) }
            }
            call.resolve(["items": items])
        }
    }

    @objc func finish(_ call: CAPPluginCall) {
        guard let s = call.getString("transactionId"), let id = UInt64(s) else { call.reject("no_id"); return }
        Task { @MainActor in
            for await result in Transaction.unfinished {
                if case .verified(let t) = result, t.id == id { await t.finish() }
            }
            call.resolve()
        }
    }
}

/// The app's web view, with the store plugin registered (local plugins are not found automatically).
class GameViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(StorePlugin())
    }
}
