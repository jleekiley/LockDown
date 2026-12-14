import { NativeModule, registerWebModule } from "expo";
import type { InstalledApp } from "./AppBlocker.types";

class AppBlockerModule extends NativeModule<Record<string, never>> {
  hasUsagePermission(): boolean {
    return false;
  }
  requestUsagePermission(): void {}
  hasOverlayPermission(): boolean {
    return false;
  }
  requestOverlayPermission(): void {}
  setBlockedApps(_packageNames: string[]): void {}
  startLockdown(): void {}
  stopLockdown(): void {}
  isLockdownActive(): boolean {
    return false;
  }
  async getInstalledApps(): Promise<InstalledApp[]> {
    return [];
  }
  hasFamilyControlsPermission(): boolean {
    return false;
  }
  async requestFamilyControlsPermission(): Promise<boolean> {
    return false;
  }
}

export default registerWebModule(AppBlockerModule, "AppBlockerModule");
