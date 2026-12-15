import { NativeTabs } from "expo-router/unstable-native-tabs";
import { useTheme } from "@/constants/theme";

export default function AppTabs() {
  const theme = useTheme();

  return (
    <NativeTabs
      labelVisibilityMode="labeled"
      backgroundColor={theme.backgroundElement}
      indicatorColor={theme.backgroundSelected}
      rippleColor={theme.tap}
      disableTransparentOnScrollEdge
      iconColor={{
        default: theme.textSecondary,
        selected: theme.primary,
      }}
      labelStyle={{
        default: { color: theme.textSecondary },
        selected: { color: theme.text },
      }}
    >
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "house", selected: "house.fill" }}
          md="home"
          selectedColor={theme.primary}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="goals" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Goals</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="target" md="target" selectedColor={theme.primary} />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="assignments" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Assignments</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "list.clipboard", selected: "list.clipboard.fill" }}
          md="assignment"
          selectedColor={theme.primary}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="reminders" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Reminders</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "bell", selected: "bell.fill" }}
          md="notifications"
          selectedColor={theme.primary}
        />
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="achievements" disableAutomaticContentInsets>
        <NativeTabs.Trigger.Label>Achievements</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon
          sf={{ default: "crown", selected: "crown.fill" }}
          md="notifications"
          selectedColor={theme.primary}
        />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
