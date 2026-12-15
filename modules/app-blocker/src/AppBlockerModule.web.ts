import { NativeModule, registerWebModule } from "expo";
import type { InstalledApp, SelectedItemsSummary } from "./AppBlocker.types";

const EMPTY_SUMMARY: SelectedItemsSummary = {
  appCount: 0,
  categoryCount: 0,
  domainCount: 0,
};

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
  getSelectedItemsSummary(): SelectedItemsSummary {
    return EMPTY_SUMMARY;
  }
  async presentAppPicker(): Promise<SelectedItemsSummary> {
    return EMPTY_SUMMARY;
  }
}

export default registerWebModule(AppBlockerModule, "AppBlockerModule");
