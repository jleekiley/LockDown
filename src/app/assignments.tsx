/** biome-ignore-all lint/correctness/useParseIntRadix: error cannot occur given context */
import DateTimePicker from "@expo/ui/community/datetime-picker";
import { asc, eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { Checkbox } from "expo-checkbox";
import { useMemo, useState } from "react";
import { Button, Image, Pressable, StyleSheet, View } from "react-native";
import { SelectList } from "react-native-dropdown-select-list";
import Animated, { LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ListItem } from "@/components/list-item";
import ThemedModal from "@/components/modal";
import { TabScreenView } from "@/components/tab-screen-view";
import { ThemedTextInput } from "@/components/text-input";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { useTheme } from "@/constants/theme";
import { db } from "@/db/client";
import type { Assignment, NewAssignment } from "@/db/schema";
import { assignments } from "@/db/schema";
import { CreateReminder } from "./reminders";

export default function Assignments() {
  const INITIAL_ASSIGNMENT: NewAssignment = {
    title: "",
    description: "",
    dueDate: new Date(),
    parentTaskId: null,
  };
  const INITIAL_DT: DT = {
    date: new Date(),
    time: new Date(),
  };

  const [newTask, setNewTask] = useState<NewAssignment>(INITIAL_ASSIGNMENT);
  const [newDT, setNewDT] = useState<DT>(INITIAL_DT);

  const [modalVisible, setModalVisible] = useState(false);
  const [dateVisible, setDateVisible] = useState(false);
  const [timeVisible, setTimeVisible] = useState(false);
  // Theming
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  // Retrieving assignments from db
  const { data: tasksList } = useLiveQuery(
    db
      .select()
      .from(assignments)
      .orderBy(
        asc(assignments.complete),
        asc(assignments.dueDate),
        asc(assignments.id),
      ),
  );

  const toggleTask = async (task: Assignment) => {
    try {
      await db
        .update(assignments)
        .set({ complete: !task.complete })
        .where(eq(assignments.id, task.id));
    } catch (err) {
      console.error("Failed to toggle assignment:", err);
    }
  };

  const addTask = async (task: NewAssignment) => {
    try {
      await db
        .insert(assignments)
        .values({
          title: task.title,
          description: task.description,
          dueDate: task.dueDate,
          parentTaskId: task.parentTaskId,
        })
        .onConflictDoNothing();
    } catch (error) {
      console.error("Failed to add Assignment:", error);
      throw error;
    }
  };

  const parentByID = useMemo(
    () => new Map(tasksList?.map((t) => [t.id, t]) ?? []),
    [tasksList],
  );

  return (
    <TabScreenView>
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        {/* Modal for adding assignments */}
        <ThemedModal
          visible={modalVisible}
          title="test"
          onClose={() => setModalVisible(false)}
          onSave={() => {
            // Save the new assignment to the database
            const tempDate = newDT.date || new Date();
            tempDate.setHours(newDT.time.getHours());
            tempDate.setMinutes(newDT.time.getMinutes());
            addTask({ ...newTask, dueDate: tempDate });
            setModalVisible(false);
          }}
        >
          <ThemedText>Add Assignment</ThemedText>
          {/* Assignment Title Input */}
          <ThemedTextInput
            placeholder="Assignment Title"
            value={newTask.title || ""}
            onChangeText={(title) => {
              setNewTask((prev) => ({ ...prev, title }));
            }}
          />
          {/* Assignment Description Input */}
          <ThemedTextInput
            placeholder="Assignment Description"
            value={newTask.description || ""}
            onChangeText={(description) => {
              setNewTask((prev) => ({ ...prev, description }));
            }}
          />
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            {/* Button to pull up Assignment Date Picker */}
            <Button
              title={newDT.date ? newDT.date.toDateString() : "Set Due Date"}
              onPress={() => setDateVisible(true)}
            />
            {/* Button to pull up Assignment Time Input */}
            <Button
              title={
                newDT.time.toLocaleTimeString("en-US", {
                  second: undefined,
                  hour12: true,
                  timeZoneName: undefined,
                }) || "Set Due Time"
              }
              onPress={() => setTimeVisible(true)}
            />
          </View>
          <ThemedText>Required By:</ThemedText>
          <SelectList
            setSelected={(key: string) => {
              if (key === "") {
                key = "none";
              }
              if (key !== "none") {
                setNewTask((prev) => ({
                  ...prev,
                  parentTaskId: Number.parseInt(key, 10),
                }));
              }
            }}
            data={[
              { key: "none", value: "-- none --" },
              ...(tasksList?.map((task) => ({
                key: task.id.toString(),
                value: task.title,
              })) ?? []),
            ]}
            save="key"
            onSelect={(key?: string) => {
              if (key && key !== "none") {
                setNewTask((prev) => ({
                  ...prev,
                  parentTaskId: Number.parseInt(key, 10),
                }));
              }
            }}
          />
          {dateVisible && (
            <DateTimePicker
              mode="date"
              value={newDT.date || new Date()}
              onValueChange={(event_, date) => {
                setNewDT((prev) => ({ ...prev, date }));
                setDateVisible(false);
              }}
              onDismiss={() => setDateVisible(false)}
              positiveButton={{ label: "Set" }}
            />
          )}
          {timeVisible && (
            <DateTimePicker
              mode="time"
              value={newDT.time || new Date()}
              is24Hour={false}
              presentation="dialog"
              onValueChange={(event_, time) => {
                setNewDT((prev) => ({ ...prev, time }));
                setTimeVisible(false);
              }}
              onDismiss={() => setTimeVisible(false)}
              positiveButton={{ label: "Set" }}
            />
          )}
        </ThemedModal>
        <ThemedView style={styles.container2}>
          <ThemedText>Active Assignments</ThemedText>
          {/* Button for adding assignments (Triggers Modal Popup) */}
          <Button
            onPress={() => {
              setNewTask(INITIAL_ASSIGNMENT);
              setNewDT(INITIAL_DT);
              setModalVisible(true);
            }}
            title="add +"
            color={theme.primary}
            accessibilityLabel="add an assignment"
          />
        </ThemedView>
        {/* List of assignments (from db) */}
        <Animated.FlatList
          data={tasksList}
          keyExtractor={(item: Assignment) => item.id.toString()}
          itemLayoutAnimation={LinearTransition.delay(50)}
          contentContainerStyle={{
            paddingTop: 10,
            paddingBottom: 16,
            paddingHorizontal: 16,
            gap: 8,
          }}
          ListEmptyComponent={<ThemedText>No assignments found.</ThemedText>}
          renderItem={({ item }) => (
            <ListItem
              title={item.title}
              subtitle={`${item.description}\nDue: ${item.dueDate ? new Date(item.dueDate).toLocaleString() : "No due date"}${item.parentTaskId != null ? `\nRequired By: ${parentByID.get(item.parentTaskId)?.title}` : ``}`}
              strikethrough={item.complete}
              onPress={() => {}}
              leading={
                <Checkbox
                  value={item.complete}
                  onValueChange={() => toggleTask(item)}
                  color={item.complete ? theme.primary : undefined}
                />
              }
              trailing={
                <Pressable
                  //what happens when the button is pressed
                  onPress={() => {
                    //only adds reminders if they havent alrady passed
                    //create a reminder element for the day before at the same time
                    let dayBefore = new Date(
                      item.dueDate!.getTime() - 24 * 60 * 60 * 1000,
                    );
                    //if its not day of the reminder
                    if (dayBefore > new Date()) {
                      CreateReminder(
                        `${item.title} Due Tomorrow`,
                        dayBefore,
                        dayBefore.getDay(),
                        dayBefore,
                        false,
                        [],
                      );
                    }
                    //create a reminder for the day its due but 10 minutes before
                    dayBefore = new Date(
                      item.dueDate!.getTime() - 10 * 60 * 1000,
                    );
                    if (dayBefore > new Date()) {
                      CreateReminder(
                        `${item.title} Due Soon`,
                        dayBefore,
                        dayBefore.getDay(),
                        dayBefore,
                        false,
                        [],
                      );
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Set reminder for ${item.title}`}
                  //determines look of the button
                  style={({ pressed }) => [
                    styles.button,
                    {
                      backgroundColor: theme.primary,
                      paddingVertical: 8,
                      opacity: pressed ? 0.6 : 1,
                    },
                  ]}
                >
                  <Image
                    source={require("../../assets/images/tabIcons/bell-icon.png")}
                    style={[styles.bellIcon, { tintColor: theme.onPrimary }]}
                  />
                </Pressable>
              }
            />
          )}
        />
      </ThemedView>
    </TabScreenView>
  );
}

export type DT = {
  date: Date;
  time: Date;
};

// Awesome Styles that are not evil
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
