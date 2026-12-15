import type { InstalledApp, SelectedItemsSummary } from "./src/AppBlocker.types";
import AppBlockerModule from "./src/AppBlockerModule";

export type { InstalledApp, SelectedItemsSummary };

export function hasUsagePermission(): boolean {
  return AppBlockerModule.hasUsagePermission();
}

export function requestUsagePermission(): void {
  AppBlockerModule.requestUsagePermission();
}

export function hasOverlayPermission(): boolean {
  return AppBlockerModule.hasOverlayPermission();
}

export function requestOverlayPermission(): void {
  AppBlockerModule.requestOverlayPermission();
}

export function setBlockedApps(packageNames: string[]): void {
  AppBlockerModule.setBlockedApps(packageNames);
}

export function startLockdown(): void {
  AppBlockerModule.startLockdown();
}

export function stopLockdown(): void {
  AppBlockerModule.stopLockdown();
}

export function isLockdownActive(): boolean {
  return AppBlockerModule.isLockdownActive();
}

export function getInstalledApps(): Promise<InstalledApp[]> {
  return AppBlockerModule.getInstalledApps();
}

export function hasFamilyControlsPermission(): boolean {
  return AppBlockerModule.hasFamilyControlsPermission();
}

export function requestFamilyControlsPermission(): Promise<boolean> {
  return AppBlockerModule.requestFamilyControlsPermission();
}

export function getSelectedItemsSummary(): SelectedItemsSummary {
  return AppBlockerModule.getSelectedItemsSummary();
}

export function presentAppPicker(): Promise<SelectedItemsSummary> {
  return AppBlockerModule.presentAppPicker();
}

export function formatSelectedItemsSummary(summary: SelectedItemsSummary): string {
  const parts: string[] = [];
  if (summary.appCount > 0) {
    parts.push(`${summary.appCount} app${summary.appCount === 1 ? "" : "s"}`);
  }
  if (summary.categoryCount > 0) {
    parts.push(`${summary.categoryCount} categor${summary.categoryCount === 1 ? "y" : "ies"}`);
  }
  if (summary.domainCount > 0) {
    parts.push(`${summary.domainCount} website${summary.domainCount === 1 ? "" : "s"}`);
  }
  return parts.length > 0 ? parts.join(", ") : "0 items";
}

export default AppBlockerModule;
