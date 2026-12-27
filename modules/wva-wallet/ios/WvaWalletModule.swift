import ExpoModulesCore
import PassKit

private final class MembershipPassDelegate: NSObject, PKAddPassesViewControllerDelegate {
  let pass: PKPass
  let completion: (Bool) -> Void

  init(pass: PKPass, completion: @escaping (Bool) -> Void) {
    self.pass = pass
    self.completion = completion
  }

  func addPassesViewControllerDidFinish(_ controller: PKAddPassesViewController) {
    let added = PKPassLibrary().containsPass(pass)
    controller.dismiss(animated: true) { self.completion(added) }
  }
}

public final class WvaWalletModule: Module {
  private var passDelegate: MembershipPassDelegate?

  public func definition() -> ModuleDefinition {
    Name("WvaWallet")

    AsyncFunction("addPass") { (base64: String, promise: Promise) in
      guard self.passDelegate == nil else {
        promise.reject("WALLET_BUSY", "The Wallet screen is already open.")
        return
      }
      guard PKAddPassesViewController.canAddPasses() else {
        promise.reject("WALLET_UNAVAILABLE", "Apple Wallet is not available on this device.")
        return
      }
      guard base64.utf8.count < 3_000_000, let data = Data(base64Encoded: base64) else {
        promise.reject("WALLET_INVALID", "The membership card could not be read.")
        return
      }
      do {
        let pass = try PKPass(data: data)
        guard pass.passTypeIdentifier == "pass.org.wartimevessels.membership",
              let controller = PKAddPassesViewController(pass: pass),
              let presenter = self.appContext?.utilities?.currentViewController(),
              presenter.viewIfLoaded?.window != nil else {
          promise.reject("WALLET_INVALID", "The membership card could not be opened.")
          return
        }
        let delegate = MembershipPassDelegate(pass: pass) { [weak self] added in
          self?.passDelegate = nil
          promise.resolve(added)
        }
        self.passDelegate = delegate
        controller.delegate = delegate
        presenter.present(controller, animated: true)
      } catch {
        promise.reject("WALLET_INVALID", "The signed membership card could not be opened. Please try again.")
      }
    }.runOnQueue(.main)
  }
}
