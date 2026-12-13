import type { PropsWithChildren } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaView } from "react-native-screens/experimental";
import { ThemedView } from "@/components/themed-view";

/** Constrains tab screen content above the native bottom tab bar on iOS and Android. */
export function TabScreenView({ children }: PropsWithChildren) {
  return (
    <ThemedView style={styles.container}>
      <SafeAreaView collapsable={false} edges={{ bottom: true }} style={styles.container}>
        {children}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
