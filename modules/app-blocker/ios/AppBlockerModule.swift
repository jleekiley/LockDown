import ExpoModulesCore
#if os(iOS)
import FamilyControls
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
    Function("startLockdown") {}
    Function("stopLockdown") {}
    Function("isLockdownActive") { false }
    AsyncFunction("getInstalledApps") { [[String: String]]() }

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
  }
}
