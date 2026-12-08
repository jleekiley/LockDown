import DateTimePicker from "@expo/ui/community/datetime-picker";
import { asc, desc, eq, isNotNull, Name } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { Checkbox } from "expo-checkbox";
import * as Notifications from "expo-notifications";
import { reset } from "expo-router/build/react-navigation/routers/CommonActions";
import { useEffect, useState } from "react";
import {
  Button,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ListItem } from "@/components/list-item";
import ThemedModal from "@/components/modal";
import { cancelReminderNotifications, setNotification } from "@/components/notifications";
import { ThemedTextInput } from "@/components/text-input";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { db } from "@/db/client";
import type { NewReminder, Reminder } from "@/db/schema";
import { reminders } from "@/db/schema";
import { useTheme } from "../constants/theme";

//Key Variables
const { width, height } = Dimensions.get("window");

//current time values should be moved to a different function
async function CreateReminder(
  name: string,
  date: Date,
  weekday: number,
  time: Date,
  repeating: boolean,
  repeatList: boolean[],
) {
  //create notification id's to be stored in DB
  const idList = await setNotification(name, date, time, repeating, repeatList);
  //create reminder object
  const added_reminder: NewReminder = {
    name: name,
    date: date,
    weekday: weekday,
    time: time,
    repeating: repeating,
    repeatList: repeatList,
    idList: idList,
  };

  //add reminder object to database
  storeRem(added_reminder);
}

async function storeRem(reminder: NewReminder) {
  try {
    await db.insert(reminders).values(reminder);
  } catch (error) {
    console.error(error);
  }
  return;
}

async function clearRemList() {
  const clearList = await db.select({ idList: reminders.idList }).from(reminders);
  for (let i = 0; i < clearList.length; i++) {
    await cancelReminderNotifications(clearList[i]?.idList);
  }
  try {
    await db.delete(reminders).where(isNotNull(reminders.id));
  } catch (error) {
    console.error(error);
  }
}

function repString(rem: Reminder){
  let days = "";
  
  if (rem.repeatList[0]){
    days = "Sun";
  }
  if (rem.repeatList[1]){
    days = `${days} Mon`;
  }
  if (rem.repeatList[2]){
    days = `${days} Tue`;
  }
  if (rem.repeatList[3]){
    days = `${days} Wed`;
  }
  if (rem.repeatList[4]){
    days = `${days} Thu`;
  }
  if (rem.repeatList[5]){
    days = `${days} Fri`;
  }
  if (rem.repeatList[6]){
    days = `${days} Sat`;
  }
  
  return days;
}


async function clearRemItem(reminder: Reminder) {
  const clearList = await db
    .select({ idList: reminders.idList })
    .from(reminders)
    .where(eq(reminders.id, reminder.id));
  for (let i = 0; i < clearList.length; i++) {
    await cancelReminderNotifications(clearList[i]?.idList);
  }
  try {
    await db.delete(reminders).where(eq(reminders.id, reminder.id));
  } catch (error) {
    console.error(error);
  }
}

export default function NotificationsTab() {
  //main function output to the screen
  const { data: notifList } = useLiveQuery(
    db.select().from(reminders).orderBy(asc(reminders.date)),
  );
  const [saveMode, setSaveMode] = useState("new");
  const curr = new Date();
  const theme = useTheme();
  const [editID, setID] = useState(0);
  const [repeats, setRepeat] = useState(false);
  const [repeatList, resetList] = useState(Array(7).fill(false));
  const [name, setName] = useState("");
  const [selectedTime, setSelectedTime] = useState(curr);
  const [monthDate, setMonthDate] = useState(curr);
  const [modalVisible, setModalVisible] = useState(false);
  const [dateVisible, setDateVisible] = useState(false);
  const [clockVisible, setClockVisible] = useState(false);
  //used to get an existing reminders info from the db and store it in local variables
  async function getItemInfo(id: number) {
    const [storedInfo] = await db
      .select({
        name: reminders.name,
        date: reminders.date,
        time: reminders.time,
        repeats: reminders.repeating,
        list: reminders.repeatList,
      })
      .from(reminders)
      .where(eq(reminders.id, id));
    const info = storedInfo!;
    setName(info.name);
    setMonthDate(info.date);
    setSelectedTime(info.time);
    setRepeat(info.repeats);
    resetList(info.list);
    setID(id);
  }
  async function editItem(id: number) {
    //get current list of notification ids
    const [deleteIDs] = await db
      .select({ idList: reminders.idList })
      .from(reminders)
      .where(eq(reminders.id, id));
    //remove the scheduled notifications
    cancelReminderNotifications(deleteIDs?.idList);
    //create new ids based on the updated info
    const newIDs = await setNotification(name, monthDate, selectedTime, repeats, repeatList);
    //update the rest of the db row
    await db
      .update(reminders)
      .set({
        name: name,
        date: monthDate,
        time: selectedTime,
        repeating: repeats,
        repeatList: repeatList,
        idList: newIDs,
      })
      .where(eq(reminders.id, id));
  }

  return (
    /**button that clears all reminders from the database */
    <ThemedView style={[styles.container, { backgroundColor: theme.background }]}>
      <ThemedView style={styles.resetButton}>
        <Pressable
          //what happens when the button is pressed
          onPress={() => {
            clearRemList();
          }}
          //determines look of the button
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.primary, paddingVertical: 16 },
          ]}
        >
          {({ pressed }) => <Text style={styles.buttonText}>Clear ALL</Text>}
        </Pressable>
      </ThemedView>
      {/**button on bottom right that opens modal */}
      <ThemedView style={styles.createButton}>
        <Pressable
          //what happens when the button is pressed
          onPress={() => {
            setSaveMode("new");
            setModalVisible(true);
          }}
          //determines look of the button
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.primary, paddingVertical: 16 },
          ]}
        >
          {({ pressed }) => <Text style={styles.buttonText}>+ New Reminder</Text>}
        </Pressable>
      </ThemedView>

      {/**modal to set details for the reminder */}

      <ThemedModal
        visible={modalVisible}
        title="Create Reminder"
        onClose={() => setModalVisible(false)}
        onSave={() => {
          if (saveMode === "new") {
            // Save the new reminder to the database
            const weekday = monthDate.getDay();
            //creates a reminder class object locally, and adds reminder to the database
            CreateReminder(name, monthDate, weekday, selectedTime, repeats, repeatList);
          } else {
            editItem(editID);
          }
          setName("");
          setMonthDate(curr);
          setSelectedTime(curr);
          setRepeat(false);
          resetList(Array(7).fill(false));
          setModalVisible(false);
        }}
      >
        <ThemedText>Add Reminder</ThemedText>
        {/* Reminder Name Input */}
        <ThemedTextInput
          placeholder="Reminder Name"
          value={name || ""}
          onChangeText={(title) => {
            setName(title);
          }}
        />
        <ThemedView
          style={{
            flexDirection: "row",
            alignItems: "center",
            columnGap: 10,
          }}
        >
          {/* Button to open date selection */}
          <Pressable
            onPress={() => {
              setDateVisible(true);
            }}
            style={({ pressed }) => [styles.button, { backgroundColor: theme.primary }]}
          >
            {({ pressed }) => (
              <Text style={styles.buttonText}>
                {`Remind me on: ${monthDate.getMonth() + 1}/${monthDate.getDate()}`}
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => {
              setClockVisible(true);
            }}
            style={({ pressed }) => [styles.button, { backgroundColor: theme.primary }]}
          >
            {({ pressed }) => (
              <Text style={styles.buttonText}>
                {`AT: ${selectedTime.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}`}
              </Text>
            )}
          </Pressable>
        </ThemedView>
        <ThemedView style={styles.button}>
          <Pressable
            onPress={() => {
              setRepeat(!repeats);
              if (!repeats) {
                resetList(Array(7).fill(false));
              }
            }}
          >
            <Text
              style={[
                styles.button,
                {
                  color: theme.text,
                  backgroundColor: !repeats ? "red" : "green",
                  alignSelf: "center",
                },
              ]}
            >
              {!repeats ? "Does not repeat" : "Repeats on:"}
            </Text>
          </Pressable>
        </ThemedView>

        {repeats && (
          <ThemedView style={styles.rowContainer}>
            <Pressable
              onPress={() => (repeatList[0] = !repeatList[0])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[0] ? "green" : theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Sun</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[1] = !repeatList[1])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[1] ? "green" : theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Mon</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[2] = !repeatList[2])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[2] ? "green" : theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Tue</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[3] = !repeatList[3])}
              style={({ pressed }) => [
                styles.roundButton,

                //apply borders to all buttons
                {
                  backgroundColor: pressed || repeatList[3] ? "green" : theme.backgroundSelected,
                  borderColor: "black",
                  borderWidth: 2,
                },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Wed</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[4] = !repeatList[4])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[4] ? "green" : theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Thu</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[5] = !repeatList[5])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[5] ? "green" : theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Fri</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[6] = !repeatList[6])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[6] ? "green" : theme.backgroundSelected },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Sat</Text>
            </Pressable>
          </ThemedView>
        )}
        {/* Reminder Time Input */}
        {clockVisible && (
          <DateTimePicker
            mode="time"
            value={selectedTime}
            is24Hour={false}
            presentation="dialog"
            onValueChange={(event, date) => {
              setSelectedTime(date);
              setClockVisible(false);
            }}
            onDismiss={() => setClockVisible(false)}
            positiveButton={{ label: "Set" }}
          />
        )}
        {dateVisible && (
          <DateTimePicker
            mode="date"
            value={monthDate}
            onValueChange={(event, date) => {
              setMonthDate(date);
              setDateVisible(false);
            }}
            onDismiss={() => setDateVisible(false)}
            positiveButton={{ label: "Set" }}
          />
        )}
      </ThemedModal>

      {/* List of reminders (from db) */}
      <Animated.FlatList
        data={notifList}
        keyExtractor={(item: Reminder) => item.name}
        itemLayoutAnimation={LinearTransition.delay(50)}
        contentContainerStyle={{
          paddingTop: useSafeAreaInsets().top + 10,
          paddingBottom: useSafeAreaInsets().bottom + 10,
          paddingHorizontal: 16,
          gap: 8,
        }}
        ListEmptyComponent={<ThemedText>No Reminders Yet.</ThemedText>}
        renderItem={({ item }) => (
          <ListItem
            title={item.name}
            subtitle={`${item.date.getMonth() + 1}/${(item.date).getDate()}, ${repString(item)}\n${item.time.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}`}
            //on press of the big item should allow editing
            onPress={() => {
              getItemInfo(item.id);
              setSaveMode("edit");
              setModalVisible(true);
            }}
            //should have a trash/dismiss check
            trailing={
              <Pressable
                //what happens when the button is pressed
                onPress={() => {
                  clearRemItem(item);
                }}
                //determines look of the button
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.primary, paddingVertical: 8 },
                ]}
              >
                {({ pressed }) => <Text style={styles.buttonText}>Delete</Text>}
              </Pressable>
            }
            
          />
        )}
      ></Animated.FlatList>
    </ThemedView>
  );
}

//layouts and styling
const styles = StyleSheet.create({
  container: {
    flex: 1, // Fills the entire screen
    // Centers items vertically
  },
  popup: {
    width: width * 0.95,
    position: "relative",
    backgroundColor: "white",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    aspectRatio: 4 / 3,
    fontSize: 16,
    borderWidth: 3,
    borderColor: "green",
    borderRadius: 10,
  },
  rowPop: {
    flex: 1,
    position: "relative",
    backgroundColor: "white",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    aspectRatio: 4 / 3,
    fontSize: 16,
    minWidth: "100%",
  },
  heading: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
  },
  text: {
    fontSize: 16,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  roundButton: {
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 100,
  },
  closeButton: {
    position: "absolute",
    top: 10,
    right: 10,
    zIndex: 10,
  },
  buttonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "bold",
  },
  rowContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    columnGap: 4,
  },
  defaultText: {
    height: 40,
    padding: 10,
    marginHorizontal: 8,
    marginVertical: 10,
    borderWidth: 1,
  },
  createButton: {
    position: "absolute",
    bottom: 16,
    right: 16,
    height: 56,
    borderRadius: 8,
    zIndex: 10,
  },
  resetButton: {
    position: "absolute",
    bottom: 16,
    left: 16,
    height: 56,
    borderRadius: 8,
    zIndex: 10,
  },
});
