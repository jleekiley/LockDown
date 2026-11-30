import type { InstalledApp } from "./src/AppBlocker.types";
import AppBlockerModule from "./src/AppBlockerModule";

export function hasUsagePermission(): boolean {
  return AppBlockerModule.hasUsagePermission();
}

export function requestUsagePermission(): void {
  AppBlockerModule.requestUsagePermission();
}

export function getForegroundApp(): string {
  return AppBlockerModule.getForegroundApp();
}

export function bringToForeground(packageName: string): void {
  AppBlockerModule.bringToForeground(packageName);
}

export function getInstalledApps(): Promise<InstalledApp[]> {
  return AppBlockerModule.getInstalledApps();
}

export default AppBlockerModule;
