import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable, type StyleProp, StyleSheet, type ViewStyle } from "react-native";
import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/constants/theme";

const DEFAULT_ICON: SymbolViewProps["name"] = {
  ios: "plus",
  android: "add",
  web: "add",
};

export interface FabProps {
  label: string;
  onPress: () => void;
  icon?: SymbolViewProps["name"];
  position?: "right" | "left";
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Fab({
  label,
  onPress,
  icon = DEFAULT_ICON,
  position = "right",
  accessibilityLabel,
  style,
}: FabProps) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.fab,
        position === "left" ? styles.left : styles.right,
        { backgroundColor: theme.primary, opacity: pressed ? 0.8 : 1 },
        style,
      ]}
    >
      <SymbolView name={icon} size={24} tintColor={theme.onPrimary} />
      <ThemedText type="smallBold" style={{ color: theme.onPrimary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: "absolute",
    bottom: 16,
    height: 56,
    borderRadius: 16,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    zIndex: 10,
  },
  right: {
    right: 16,
  },
  left: {
    left: 16,
  },
});
