import { NativeModule, requireNativeModule } from "expo";
import type { InstalledApp } from "./AppBlocker.types";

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
}

export default requireNativeModule<AppBlockerModule>("AppBlocker");
