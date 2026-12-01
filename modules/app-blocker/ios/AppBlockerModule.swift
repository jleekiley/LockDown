import ExpoModulesCore

public class AppBlockerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("AppBlocker")

    Function("hasUsagePermission") { false }
    Function("requestUsagePermission") {}
    Function("hasOverlayPermission") { false }
    Function("requestOverlayPermission") {}
    Function("setBlockedApps") { (_: [String]) in }
    Function("startLockdown") {}
    Function("stopLockdown") {}
    Function("isLockdownActive") { false }
    AsyncFunction("getInstalledApps") { [[String: String]]() }
  }
}
