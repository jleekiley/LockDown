import { NativeModule, requireNativeModule } from "expo";
import type { InstalledApp, SelectedItemsSummary } from "./AppBlocker.types";

declare class AppBlockerModule extends NativeModule {
  hasUsagePermission(): boolean;
  requestUsagePermission(): void;
  hasOverlayPermission(): boolean;
  requestOverlayPermission(): void;
  setBlockedApps(packageNames: string[]): void;
  startLockdown(): void;
  stopLockdown(): void;
  isLockdownActive(): boolean;
  getInstalledApps(): Promise<InstalledApp[]>;
  hasFamilyControlsPermission(): boolean;
  requestFamilyControlsPermission(): Promise<boolean>;
  getSelectedItemsSummary(): SelectedItemsSummary;
  presentAppPicker(): Promise<SelectedItemsSummary>;
}

export default requireNativeModule<AppBlockerModule>("AppBlocker");
