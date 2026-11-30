import { NativeModule, requireNativeModule } from "expo";
import type { InstalledApp } from "./AppBlocker.types";

declare class AppBlockerModule extends NativeModule {
  hasUsagePermission(): boolean;
  requestUsagePermission(): void;
  getForegroundApp(): string;
  bringToForeground(packageName: string): void;
  getInstalledApps(): Promise<InstalledApp[]>;
}

export default requireNativeModule<AppBlockerModule>("AppBlocker");
