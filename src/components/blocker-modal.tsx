import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import Checkbox from "expo-checkbox";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import { ListItem } from "@/components/list-item";
import ThemedModal from "@/components/modal";
import { ThemedTextInput } from "@/components/text-input";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/constants/theme";
import { db } from "@/db/client";
import { blockedApps } from "@/db/schema";
import type { InstalledApp, SelectedItemsSummary } from "@/modules/app-blocker";
import {
  formatSelectedItemsSummary,
  getInstalledApps,
  getSelectedItemsSummary,
  hasFamilyControlsPermission,
  hasOverlayPermission,
  hasUsagePermission,
  isLockdownActive,
  presentAppPicker,
  requestFamilyControlsPermission,
  requestOverlayPermission,
  requestUsagePermission,
  setBlockedApps,
  startLockdown,
  stopLockdown,
} from "@/modules/app-blocker";

interface BlockerModalProps {
  visible: boolean;
  onClose: () => void;
}

export default function BlockerModal({ visible, onClose }: BlockerModalProps) {
  const theme = useTheme();
  const isAndroid = Platform.OS === "android";
  const isIOS = Platform.OS === "ios";
  const { data: blockedAppsList } = useLiveQuery(db.select().from(blockedApps));

  const [usageGranted, setUsageGranted] = useState(false);
  const [overlayGranted, setOverlayGranted] = useState(false);
  const [notificationGranted, setNotificationGranted] = useState(true);
  const [familyControlsGranted, setFamilyControlsGranted] = useState(false);
  const [iosSelection, setIosSelection] = useState<SelectedItemsSummary>({
    appCount: 0,
    categoryCount: 0,
    domainCount: 0,
  });
  const [lockdownActive, setLockdownActive] = useState(false);
  const [installedApps, setInstalledApps] = useState<InstalledApp[]>([]);
  const [loadingApps, setLoadingApps] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const enabledPackages = new Set<string>();
  for (const row of blockedAppsList ?? []) {
    if (row.enabled) {
      enabledPackages.add(row.packageName);
    }
  }
  const enabledPackageList = Array.from(enabledPackages);

  useEffect(() => {
    if ((!isAndroid && !isIOS) || !visible) {
      return;
    }

    const checkStatus = async () => {
      setLockdownActive(isLockdownActive());
      if (isAndroid) {
        setUsageGranted(hasUsagePermission());
        setOverlayGranted(hasOverlayPermission());
        const { granted } = await Notifications.getPermissionsAsync();
        setNotificationGranted(granted);
      } else if (isIOS) {
        setFamilyControlsGranted(hasFamilyControlsPermission());
        setIosSelection(getSelectedItemsSummary());
      }
    };

    checkStatus();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkStatus();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [isAndroid, isIOS, visible]);

  useEffect(() => {
    if (!isAndroid || !visible || installedApps.length > 0) {
      return;
    }

    setLoadingApps(true);
    getInstalledApps()
      .then((apps) => {
        setInstalledApps(apps);
      })
      .catch((error) => {
        console.error("Failed to load installed apps:", error);
      })
      .finally(() => {
        setLoadingApps(false);
      });
  }, [isAndroid, visible, installedApps.length]);

  useEffect(() => {
    if (!isAndroid || blockedAppsList === undefined) {
      return;
    }

    const activePackages = blockedAppsList
      .filter((row) => row.enabled)
      .map((row) => row.packageName);
    setBlockedApps(activePackages);
  }, [isAndroid, blockedAppsList]);

  const requestNotifications = async (): Promise<boolean> => {
    await Notifications.setNotificationChannelAsync("lockdown_mode_channel", {
      name: "LockDown Mode",
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
      enableVibrate: false,
    });
    const { granted } = await Notifications.requestPermissionsAsync();
    setNotificationGranted(granted);
    return granted;
  };

  const toggleApp = async (app: InstalledApp) => {
    const nextEnabled = !enabledPackages.has(app.packageName);
    try {
      await db
        .insert(blockedApps)
        .values({
          packageName: app.packageName,
          appName: app.appName,
          enabled: nextEnabled,
        })
        .onConflictDoUpdate({
          target: blockedApps.packageName,
          set: { appName: app.appName, enabled: nextEnabled },
        });
    } catch (error) {
      console.error("Failed to save blocked app:", error);
    }
  };

  const handleToggleLockdown = async () => {
    if (lockdownActive) {
      stopLockdown();
      setLockdownActive(false);
      return;
    }

    const currentUsage = hasUsagePermission();
    const currentOverlay = hasOverlayPermission();
    setUsageGranted(currentUsage);
    setOverlayGranted(currentOverlay);

    if (!currentUsage || !currentOverlay) {
      Alert.alert(
        "Permissions Required",
        "Grant Usage Access and Display Over Other Apps before starting Lockdown Mode.",
      );
      return;
    }

    if (!notificationGranted && !(await requestNotifications())) {
      Alert.alert(
        "Permission Required",
        "Enable notifications to run Lockdown Mode.",
      );
      return;
    }

    if (enabledPackageList.length === 0) {
      Alert.alert(
        "No Apps Selected",
        "Select at least one app to block first.",
      );
      return;
    }

    setBlockedApps(enabledPackageList);
    startLockdown();
    setLockdownActive(true);
  };

  const handleRequestFamilyControls = async () => {
    try {
      const granted = await requestFamilyControlsPermission();
      setFamilyControlsGranted(granted);
    } catch (error) {
      console.error("Failed to request Screen Time authorization:", error);
      Alert.alert(
        "Authorization Failed",
        "Could not enable Screen Time access. Make sure the app is signed with the Family Controls entitlement.",
      );
    }
  };

  const handleOpenIosPicker = async () => {
    if (!hasFamilyControlsPermission()) {
      Alert.alert(
        "Permission Required",
        "Grant Screen Time access before selecting apps to block.",
      );
      return;
    }

    try {
      const summary = await presentAppPicker();
      setIosSelection(summary);
      setLockdownActive(isLockdownActive());
    } catch (error) {
      console.error("Failed to present app picker:", error);
    }
  };

  const handleToggleIosLockdown = async () => {
    if (lockdownActive) {
      stopLockdown();
      setLockdownActive(false);
      return;
    }

    const currentPermission = hasFamilyControlsPermission();
    setFamilyControlsGranted(currentPermission);
    if (!currentPermission) {
      Alert.alert(
        "Permission Required",
        "Grant Screen Time access before starting Lockdown Mode.",
      );
      return;
    }

    const summary = getSelectedItemsSummary();
    setIosSelection(summary);
    const totalSelected = summary.appCount + summary.categoryCount + summary.domainCount;
    if (totalSelected === 0) {
      Alert.alert(
        "No Apps Selected",
        "Select at least one app, category, or website to block first.",
      );
      return;
    }

    startLockdown();
    setLockdownActive(isLockdownActive());
  };

  const query = searchQuery.trim().toLowerCase();
  const filteredApps = query
    ? installedApps.filter(
        (app) =>
          app.appName.toLowerCase().includes(query) ||
          app.packageName.toLowerCase().includes(query),
      )
    : installedApps;

  const sortedApps = [
    ...filteredApps.filter((app) => enabledPackages.has(app.packageName)),
    ...filteredApps.filter((app) => !enabledPackages.has(app.packageName)),
  ];

  const allPermissionsGranted =
    usageGranted && overlayGranted && notificationGranted;

  return (
    <ThemedModal visible={visible} title="Lockdown Mode" onClose={onClose}>
      {isIOS ? (
        <ThemedView style={styles.container}>
          <ThemedView type="backgroundElement" style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.textContainer}>
                <ThemedText style={styles.cardTitle}>Lockdown Status</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {lockdownActive
                    ? `Active • Blocking ${formatSelectedItemsSummary(iosSelection)}`
                    : `Inactive • ${formatSelectedItemsSummary(iosSelection)} selected`}
                </ThemedText>
              </View>
              <Pressable
                onPress={handleToggleIosLockdown}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: lockdownActive ? "#e53935" : theme.primary,
                  },
                ]}
              >
                <ThemedText type="smallBold" themeColor="onPrimary">
                  {lockdownActive ? "Stop" : "Start"}
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>

          {!familyControlsGranted && (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold">Required Permissions</ThemedText>
              <PermissionRow
                label="Screen Time Access"
                granted={familyControlsGranted}
                onGrant={handleRequestFamilyControls}
              />
            </ThemedView>
          )}

          <ThemedView type="backgroundElement" style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.textContainer}>
                <ThemedText type="smallBold">Blocked Apps & Sites</ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatSelectedItemsSummary(iosSelection)} selected
                </ThemedText>
              </View>
              <Pressable
                onPress={handleOpenIosPicker}
                style={[styles.grantButton, { backgroundColor: theme.primary }]}
              >
                <ThemedText type="smallBold" themeColor="onPrimary">
                  Select Apps
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>
        </ThemedView>
      ) : !isAndroid ? (
        <ThemedText themeColor="textSecondary">
          App blocking is only available on Android and iOS devices.
        </ThemedText>
      ) : (
        <ThemedView style={styles.container}>
          <ThemedView type="backgroundElement" style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.textContainer}>
                <ThemedText style={styles.cardTitle}>
                  Lockdown Status
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {lockdownActive
                    ? `Active • Blocking ${enabledPackageList.length} app${enabledPackageList.length === 1 ? "" : "s"}`
                    : `Inactive • ${enabledPackageList.length} app${enabledPackageList.length === 1 ? "" : "s"} selected`}
                </ThemedText>
              </View>
              <Pressable
                onPress={handleToggleLockdown}
                style={[
                  styles.actionButton,
                  {
                    backgroundColor: lockdownActive ? "#e53935" : theme.primary,
                  },
                ]}
              >
                <ThemedText type="smallBold" themeColor="onPrimary">
                  {lockdownActive ? "Stop" : "Start"}
                </ThemedText>
              </Pressable>
            </View>
          </ThemedView>

          {!allPermissionsGranted && (
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="smallBold">Required Permissions</ThemedText>
              <PermissionRow
                label="Usage Access"
                granted={usageGranted}
                onGrant={requestUsagePermission}
              />
              <PermissionRow
                label="Display Over Other Apps"
                granted={overlayGranted}
                onGrant={requestOverlayPermission}
              />
              <PermissionRow
                label="Notifications"
                granted={notificationGranted}
                onGrant={requestNotifications}
              />
            </ThemedView>
          )}

          <ThemedTextInput
            placeholder="Search installed apps"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <FlatList
            data={sortedApps}
            keyExtractor={(item) => item.packageName}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              loadingApps ? (
                <ActivityIndicator
                  style={styles.loader}
                  color={theme.primary}
                />
              ) : (
                <ThemedText themeColor="textSecondary">
                  No apps found.
                </ThemedText>
              )
            }
            renderItem={({ item }) => {
              const checked = enabledPackages.has(item.packageName);
              return (
                <ListItem
                  title={item.appName}
                  subtitle={item.packageName}
                  onPress={() => toggleApp(item)}
                  leading={
                    <Checkbox
                      value={checked}
                      onValueChange={() => toggleApp(item)}
                      color={checked ? theme.primary : undefined}
                    />
                  }
                />
              );
            }}
          />
        </ThemedView>
      )}
    </ThemedModal>
  );
}

interface PermissionRowProps {
  label: string;
  granted: boolean;
  onGrant: () => void;
}

function PermissionRow({ label, granted, onGrant }: PermissionRowProps) {
  const theme = useTheme();
  return (
    <View style={styles.rowBetween}>
      <View style={styles.textContainer}>
        <ThemedText type="small">{label}</ThemedText>
        <ThemedText
          type="small"
          style={granted ? styles.grantedText : undefined}
          themeColor={granted ? undefined : "textSecondary"}
        >
          {granted ? "Granted" : "Required"}
        </ThemedText>
      </View>
      {!granted && (
        <Pressable
          onPress={onGrant}
          style={[styles.grantButton, { backgroundColor: theme.primary }]}
        >
          <ThemedText type="smallBold" themeColor="onPrimary">
            Grant
          </ThemedText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 12,
  },
  card: {
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "bold",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  textContainer: {
    flex: 1,
  },
  actionButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 10,
  },
  grantButton: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  grantedText: {
    color: "#2e7d32",
  },
  listContent: {
    gap: 8,
    paddingBottom: 24,
  },
  loader: {
    marginTop: 24,
  },
});
