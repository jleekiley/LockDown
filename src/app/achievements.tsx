import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TabScreenView } from "@/components/tab-screen-view";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { db } from "@/db/client";
import { assignments, goals, reminders } from "@/db/schema";

export default function Achievements() {
  const { data: tasksList } = useLiveQuery(
    db.select({ id: assignments.id, complete: assignments.complete }).from(assignments),
  );
  const { data: goalsList } = useLiveQuery(
    db.select({ id: goals.id, complete: goals.complete }).from(goals),
  );
  const { data: reminderList } = useLiveQuery(db.select({ id: reminders.id }).from(reminders));

  const ATotal = tasksList.length; //Total Assignments
  const GTotal = goalsList.length; //Total Goals
  const RTotal = reminderList.length; //Total Reminders
  const AComplete = tasksList.filter((tasksList) => tasksList.complete).length; //Completed Assignments
  const GComplete = goalsList.filter((goalsList) => goalsList.complete).length; //Completed Goals

  const insets = useSafeAreaInsets();

  interface AchViewProps {
    type: string
    milestones: number[]
    description: string
  }

  const default_milestones = [5,10,25,50,100];

  function AchView({type, milestones, description}: AchViewProps) {
    let g = 0;
    if(type === "tasks_set"){
      g = ATotal;
    }else if(type === "goals_set"){
      g = GTotal;
    }else if(type === "reminders_set"){
      g = RTotal;
    }else if(type === "tasks_done"){
      g = AComplete;
    }else if(type === "goals_done"){
      g = GComplete;
    }

    let bm = 0;
    for(let m = 0; m < milestones.length; m++){
      if (g < (milestones[m] ?? 0)){
        bm = milestones[m] ?? 0;
        break;
      }
    }

    return(
      <View>
        <ThemedText>{description}</ThemedText>
        <ThemedText>{g}/{bm}</ThemedText>
      </View>
    );
  }

  return (
    <TabScreenView>
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        <ThemedText>Achievements</ThemedText>
        {/* Display Achievements here */}
        <AchView type="tasks_set" milestones={default_milestones} description="Assignments Set"></AchView>
        <AchView type="goals_set" milestones={default_milestones} description="Goals Set"></AchView>
        <AchView type="reminders_set" milestones={default_milestones} description="Reminders Set"></AchView>
        <AchView type="tasks_done" milestones={default_milestones} description="Assignments Completed"></AchView>
        <AchView type="goals_set" milestones={default_milestones} description="Goals Completed"></AchView>
      </ThemedView>
    </TabScreenView>
  );
}

// basic Style pasted from assignments
const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  container2: {
    alignItems: "center",
    justifyContent: "center",
  },
  strikethrough: {
    textDecorationLine: "line-through",
    opacity: 0.5,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  bellIcon: {
    width: 24,
    height: 24,
  },
});
