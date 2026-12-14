import type { InstalledApp } from "./src/AppBlocker.types";
import AppBlockerModule from "./src/AppBlockerModule";

export type { InstalledApp };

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

export default AppBlockerModule;
