import ExpoModulesCore
#if os(iOS)
import FamilyControls
import ManagedSettings
import SwiftUI
import UIKit
#endif

public class AppBlockerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppBlocker")

    // Android-specific stubs
    Function("hasUsagePermission") { false }
    Function("requestUsagePermission") {}
    Function("hasOverlayPermission") { false }
    Function("requestOverlayPermission") {}
    Function("setBlockedApps") { (_: [String]) in }
    AsyncFunction("getInstalledApps") { [[String: String]]() }

    // Shared + iOS Screen Time (FamilyControls / ManagedSettings)
    Function("hasFamilyControlsPermission") { () -> Bool in
      #if os(iOS)
      return AuthorizationCenter.shared.authorizationStatus == .approved
      #else
      return false
      #endif
    }

    AsyncFunction("requestFamilyControlsPermission") { () async throws -> Bool in
      #if os(iOS)
      try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
      return AuthorizationCenter.shared.authorizationStatus == .approved
      #else
      return false
      #endif
    }

    Function("getSelectedItemsSummary") { () -> [String: Int] in
      #if os(iOS)
      return ScreenTimeManager.summary(for: ScreenTimeManager.loadSelection())
      #else
      return ["appCount": 0, "categoryCount": 0, "domainCount": 0]
      #endif
    }

    AsyncFunction("presentAppPicker") { () async -> [String: Int] in
      #if os(iOS)
      return await ScreenTimeManager.presentPickerSheet()
      #else
      return ["appCount": 0, "categoryCount": 0, "domainCount": 0]
      #endif
    }

    Function("startLockdown") {
      #if os(iOS)
      ScreenTimeManager.startLockdown()
      #endif
    }

    Function("stopLockdown") {
      #if os(iOS)
      ScreenTimeManager.stopLockdown()
      #endif
    }

    Function("isLockdownActive") { () -> Bool in
      #if os(iOS)
      return ScreenTimeManager.isLockdownActive()
      #else
      return false
      #endif
    }
  }
}

#if os(iOS)
private enum ScreenTimeManager {
  private static let selectionDefaultsKey = "lockdown.ios.familyActivitySelection"

  static func loadSelection() -> FamilyActivitySelection {
    guard let data = UserDefaults.standard.data(forKey: selectionDefaultsKey),
          let selection = try? PropertyListDecoder().decode(FamilyActivitySelection.self, from: data)
    else {
      return FamilyActivitySelection()
    }
    return selection
  }

  static func saveSelection(_ selection: FamilyActivitySelection) {
    if let data = try? PropertyListEncoder().encode(selection) {
      UserDefaults.standard.set(data, forKey: selectionDefaultsKey)
    }
  }

  static func summary(for selection: FamilyActivitySelection) -> [String: Int] {
    [
      "appCount": selection.applicationTokens.count,
      "categoryCount": selection.categoryTokens.count,
      "domainCount": selection.webDomainTokens.count
    ]
  }

  static func startLockdown() {
    guard AuthorizationCenter.shared.authorizationStatus == .approved else {
      return
    }
    let selection = loadSelection()
    applyShield(for: selection)
  }

  static func stopLockdown() {
    let store = ManagedSettingsStore()
    store.shield.applications = nil
    store.shield.applicationCategories = nil
    store.shield.webDomains = nil
  }

  static func isLockdownActive() -> Bool {
    let store = ManagedSettingsStore()
    let hasApps = !(store.shield.applications?.isEmpty ?? true)
    let hasCategories = store.shield.applicationCategories != nil
    let hasDomains = !(store.shield.webDomains?.isEmpty ?? true)
    return hasApps || hasCategories || hasDomains
  }

  static func applyShield(for selection: FamilyActivitySelection) {
    let store = ManagedSettingsStore()
    store.shield.applications = selection.applicationTokens.isEmpty ? nil : selection.applicationTokens
    store.shield.applicationCategories = selection.categoryTokens.isEmpty ? nil : .specific(selection.categoryTokens)
    store.shield.webDomains = selection.webDomainTokens.isEmpty ? nil : selection.webDomainTokens
  }

  @MainActor
  private static func topViewController() -> UIViewController? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let activeScene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
    let root = activeScene?.windows.first { $0.isKeyWindow }?.rootViewController
      ?? activeScene?.windows.last { !$0.isHidden && $0.rootViewController != nil }?.rootViewController

    var controller = root
    while let presented = controller?.presentedViewController, !presented.isBeingDismissed {
      controller = presented
    }
    return controller
  }

  @MainActor
  static func presentPickerSheet() async -> [String: Int] {
    let initialSelection = loadSelection()
    guard let presenter = topViewController() else {
      return summary(for: initialSelection)
    }

    return await withCheckedContinuation { continuation in
      var resumed = false
      func resumeOnce(with result: [String: Int]) {
        guard !resumed else { return }
        resumed = true
        continuation.resume(returning: result)
      }

      weak var weakHostingController: AppPickerHostingController?
      let delegate = PickerPresentationDelegate {
        resumeOnce(with: summary(for: loadSelection()))
      }

      let pickerView = AppPickerSheet(
        selection: initialSelection,
        onCancel: {
          delegate.finish()
          weakHostingController?.dismiss(animated: true) {
            resumeOnce(with: summary(for: loadSelection()))
          }
        },
        onDone: { updatedSelection in
          delegate.finish()
          saveSelection(updatedSelection)
          if isLockdownActive() {
            applyShield(for: updatedSelection)
          }
          weakHostingController?.dismiss(animated: true) {
            resumeOnce(with: summary(for: updatedSelection))
          }
        }
      )

      let controller = AppPickerHostingController(rootView: pickerView)
      controller.presentationDelegate = delegate
      controller.presentationController?.delegate = delegate
      weakHostingController = controller

      presenter.present(controller, animated: true)
    }
  }
}

@MainActor
private final class AppPickerHostingController: UIHostingController<AppPickerSheet> {
  var presentationDelegate: PickerPresentationDelegate?
}

@MainActor
private final class PickerPresentationDelegate: NSObject, UIAdaptivePresentationControllerDelegate {
  private var onDismiss: (@MainActor () -> Void)?

  init(onDismiss: @escaping @MainActor () -> Void) {
    self.onDismiss = onDismiss
  }

  func finish() {
    onDismiss = nil
  }

  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    let callback = onDismiss
    onDismiss = nil
    callback?()
  }
}

private struct AppPickerSheet: View {
  @State var selection: FamilyActivitySelection
  let onCancel: @MainActor () -> Void
  let onDone: @MainActor (FamilyActivitySelection) -> Void

  var body: some View {
    NavigationStack {
      FamilyActivityPicker(selection: $selection)
        .navigationTitle("Select Apps")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
          ToolbarItem(placement: .cancellationAction) {
            Button("Cancel", action: onCancel)
          }
          ToolbarItem(placement: .confirmationAction) {
            Button("Done") {
              onDone(selection)
            }
          }
        }
    }
  }
}
#endif
