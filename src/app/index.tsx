import { asc, desc } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { AppState, Platform, Pressable, StyleSheet } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BlockerModal from "@/components/blocker-modal";
import { ListItem } from "@/components/list-item";
import { TabScreenView } from "@/components/tab-screen-view";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/constants/theme";
import { db } from "@/db/client";
import type { Assignment, Goal } from "@/db/schema";
import { assignments, blockedApps, goals } from "@/db/schema";
import type { SelectedItemsSummary } from "@/modules/app-blocker";
import {
  formatSelectedItemsSummary,
  getSelectedItemsSummary,
  hasFamilyControlsPermission,
  hasOverlayPermission,
  hasUsagePermission,
  isLockdownActive,
  setBlockedApps,
  startLockdown,
  stopLockdown,
} from "@/modules/app-blocker";

export default function Index() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const isAndroid = Platform.OS === "android";
  const isIOS = Platform.OS === "ios";

  const { data: goallist } = useLiveQuery(
    db.select().from(goals).orderBy(asc(goals.complete), desc(goals.title)),
  );
  const { data: assignmentlist } = useLiveQuery(
    db
      .select()
      .from(assignments)
      .orderBy(desc(assignments.dueDate), desc(assignments.title)),
  );
  const { data: blockedAppsList } = useLiveQuery(db.select().from(blockedApps));

  const [lockdownActive, setLockdownActive] = useState(false);
  const [familyControlsGranted, setFamilyControlsGranted] = useState(false);
  const [iosSelection, setIosSelection] = useState<SelectedItemsSummary>({
    appCount: 0,
    categoryCount: 0,
    domainCount: 0,
  });
  const [modalVisible, setModalVisible] = useState(false);

  const enabledPackages = (blockedAppsList ?? [])
    .filter((row) => row.enabled)
    .map((row) => row.packageName);

  useEffect(() => {
    if (!isAndroid && !isIOS) {
      return;
    }

    const syncStatus = () => {
      if (isAndroid) {
        setLockdownActive(isLockdownActive());
      } else if (isIOS) {
        setLockdownActive(isLockdownActive());
        setFamilyControlsGranted(hasFamilyControlsPermission());
        setIosSelection(getSelectedItemsSummary());
      }
    };

    syncStatus();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        syncStatus();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [isAndroid, isIOS]);

  const handleToggleLockdown = () => {
    if (isIOS) {
      if (lockdownActive) {
        stopLockdown();
        setLockdownActive(false);
        return;
      }

      const summary = getSelectedItemsSummary();
      setIosSelection(summary);
      const totalSelected = summary.appCount + summary.categoryCount + summary.domainCount;
      if (!hasFamilyControlsPermission() || totalSelected === 0) {
        setModalVisible(true);
        return;
      }

      startLockdown();
      setLockdownActive(isLockdownActive());
      return;
    }

    if (!isAndroid) {
      setModalVisible(true);
      return;
    }

    if (lockdownActive) {
      stopLockdown();
      setLockdownActive(false);
      return;
    }

    if (
      !hasUsagePermission() ||
      !hasOverlayPermission() ||
      enabledPackages.length === 0
    ) {
      setModalVisible(true);
      return;
    }

    setBlockedApps(enabledPackages);
    startLockdown();
    setLockdownActive(true);
  };

  return (
    <TabScreenView>
      <ThemedView style={[styles.container, { paddingTop: insets.top + 10 }]}>
      <ThemedText style={styles.title}>Welcome to Lockdown</ThemedText>

      <ThemedView type="backgroundElement" style={styles.lockdownCard}>
        <Pressable
          onPress={() => setModalVisible(true)}
          style={styles.lockdownInfo}
          hitSlop={4}
        >
          <ThemedText style={styles.lockdownTitle}>Lockdown Mode</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {isIOS
              ? !familyControlsGranted
                ? "Screen Time access required • Tap to grant"
                : lockdownActive
                  ? `Active • Blocking ${formatSelectedItemsSummary(iosSelection)}`
                  : `${formatSelectedItemsSummary(iosSelection)} selected • Tap to configure`
              : !isAndroid
                ? "Not functional on this platform yet."
                : lockdownActive
                  ? `Active • Blocking ${enabledPackages.length} app${enabledPackages.length === 1 ? "" : "s"}`
                  : `${enabledPackages.length} blocked app${enabledPackages.length === 1 ? "" : "s"} • Tap to configure`}
          </ThemedText>
        </Pressable>
        {(isAndroid || isIOS) && (
          <Pressable
            onPress={handleToggleLockdown}
            hitSlop={8}
            style={[
              styles.lockdownButton,
              { backgroundColor: lockdownActive ? "#e53935" : theme.primary },
            ]}
          >
            <ThemedText type="smallBold" themeColor="onPrimary">
              {lockdownActive ? "Stop" : "Start"}
            </ThemedText>
          </Pressable>
        )}
      </ThemedView>

      <ThemedView style={styles.list}>
        <Animated.FlatList
          data={assignmentlist}
          keyExtractor={(item: Assignment) => item.id.toString()}
          itemLayoutAnimation={LinearTransition.delay(50)}
          ListEmptyComponent={<ThemedText>No assignments found.</ThemedText>}
          renderItem={({ item }) => (
            <ListItem
              style={styles.bubble}
              title={item.title}
              subtitle={`Due: ${item.dueDate ? new Date(item.dueDate).toLocaleString() : "No due date"}`}
              onPress={() => {
                router.navigate("/assignments");
              }}
            />
          )}
          ListHeaderComponent={() => <ThemedText>Assignments:</ThemedText>}
        />
      </ThemedView>

      <ThemedView style={styles.list}>
        <Animated.FlatList
          data={goallist}
          keyExtractor={(item: Goal) => item.id.toString()}
          itemLayoutAnimation={LinearTransition.delay(50)}
          contentContainerStyle={styles.goalsListContent}
          ListEmptyComponent={<ThemedText>No goals found.</ThemedText>}
          renderItem={({ item }) => (
            <ListItem
              style={styles.bubble}
              title={item.title}
              subtitle={item.description}
              onPress={() => {
                router.navigate("/goals");
              }}
            />
          )}
          ListHeaderComponent={() => <ThemedText>Goals:</ThemedText>}
        />
      </ThemedView>

      <BlockerModal
        visible={modalVisible}
        onClose={() => {
          setModalVisible(false);
          if (isAndroid) {
            setLockdownActive(isLockdownActive());
          } else if (isIOS) {
            setLockdownActive(isLockdownActive());
            setFamilyControlsGranted(hasFamilyControlsPermission());
            setIosSelection(getSelectedItemsSummary());
          }
        }}
      />
      </ThemedView>
    </TabScreenView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 16,
    gap: 12,
  },
  title: {
    fontSize: 30,
    textAlign: "center",
  },
  lockdownCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  lockdownInfo: {
    flex: 1,
    gap: 2,
  },
  lockdownTitle: {
    fontSize: 16,
    fontWeight: "bold",
  },
  lockdownButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  list: {
    flex: 1,
  },
  goalsListContent: {
    paddingBottom: 16,
  },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginBottom: 5,
  },
});
