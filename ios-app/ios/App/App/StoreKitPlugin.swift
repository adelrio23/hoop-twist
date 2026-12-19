import Foundation
import Capacitor
import StoreKit

@objc(StoreKitPlugin)
public class StoreKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "StoreKitPlugin"
    public let jsName = "StoreKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProducts", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getEntitlements", returnType: CAPPluginReturnPromise),
    ]

    private var updatesTask: Task<Void, Never>?

    public override func load() {
        updatesTask = Task.detached(priority: .background) { [weak self] in
            for await result in Transaction.updates {
                if case .verified(let transaction) = result {
                    await transaction.finish()
                    self?.notifyListeners("transactionUpdate", data: [
                        "productId": transaction.productID,
                        "transactionId": String(transaction.id),
                    ])
                }
            }
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    @objc func getProducts(_ call: CAPPluginCall) {
        let ids = call.getArray("productIds", String.self) ?? []
        Task {
            do {
                let products = try await Product.products(for: ids)
                let mapped: [[String: Any]] = products.map { p in
                    [
                        "id": p.id,
                        "displayName": p.displayName,
                        "description": p.description,
                        "displayPrice": p.displayPrice,
                        "price": NSDecimalNumber(decimal: p.price).doubleValue,
                        "type": String(describing: p.type),
                    ]
                }
                call.resolve(["products": mapped])
            } catch {
                call.reject("Failed to load StoreKit products: \(error.localizedDescription)")
            }
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"), !productId.isEmpty else {
            call.reject("Missing productId")
            return
        }
        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first else {
                    call.reject("Product not found: \(productId)")
                    return
                }
                let result = try await product.purchase()
                switch result {
                case .success(let verification):
                    switch verification {
                    case .verified(let tx):
                        await tx.finish()
                        call.resolve([
                            "status": "purchased",
                            "productId": tx.productID,
                            "transactionId": String(tx.id),
                        ])
                    case .unverified:
                        call.resolve(["status": "unverified", "productId": productId])
                    }
                case .userCancelled:
                    call.resolve(["status": "cancelled", "productId": productId])
                case .pending:
                    call.resolve(["status": "pending", "productId": productId])
                @unknown default:
                    call.resolve(["status": "unknown", "productId": productId])
                }
            } catch {
                call.reject("Purchase failed: \(error.localizedDescription)")
            }
        }
    }

    @objc func restorePurchases(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                var owned: [String] = []
                for await result in Transaction.currentEntitlements {
                    if case .verified(let tx) = result, tx.revocationDate == nil {
                        owned.append(tx.productID)
                    }
                }
                call.resolve(["status": "restored", "productIds": owned])
            } catch {
                call.reject("Restore failed: \(error.localizedDescription)")
            }
        }
    }

    @objc func getEntitlements(_ call: CAPPluginCall) {
        Task {
            var owned: [String] = []
            for await result in Transaction.currentEntitlements {
                if case .verified(let tx) = result, tx.revocationDate == nil {
                    owned.append(tx.productID)
                }
            }
            call.resolve(["productIds": owned])
        }
    }
}
