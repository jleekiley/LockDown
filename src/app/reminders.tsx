import DateTimePicker from "@expo/ui/community/datetime-picker";
import { asc, eq, isNotNull} from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import {useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
} from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ListItem } from "@/components/list-item";
import ThemedModal from "@/components/modal";
import { cancelReminderNotifications, setNotification } from "@/components/notifications";
import { TabScreenView } from "@/components/tab-screen-view";
import { ThemedTextInput } from "@/components/text-input";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { db } from "@/db/client";
import type { NewReminder, Reminder } from "@/db/schema";
import { reminders } from "@/db/schema";
import { useTheme } from "../constants/theme";

//function to add notifications for and store newly created reminders to the db
export async function CreateReminder(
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

//clears the entire database of reminders, as well as all their queued notifications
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
//creates the string displaying what days a reminder will repeat on 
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

//removes one specified reminder from the database and clears its queued notifications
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
//main function for displaying screen elements and performing main tasks of the page
export default function NotificationsTab() {
  //main function output to the screen
  const { data: notifList } = useLiveQuery(
    db.select().from(reminders).orderBy(asc(reminders.date)),
  );
  const [saveMode, setSaveMode] = useState("new");
  const curr = new Date();
  const insets = useSafeAreaInsets();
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
  //used to get an existing reminders info from the db and store it in local variables, allowing it to be edited
  //used when tapping on a reminder in the flatlist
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
  
  //updates the db with new info at the specified id, used when editing an existing reminder and pressing save to close the modal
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
    <TabScreenView>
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
            { backgroundColor: theme.primary, paddingVertical: 16, opacity: pressed ? 0.6 : 1 },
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
            { backgroundColor: theme.primary, paddingVertical: 16, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          {({ pressed }) => <Text style={styles.buttonText}>+ New Reminder</Text>}
        </Pressable>
      </ThemedView>

      {/**modal to set details for the reminder */}
      <ThemedModal
        visible={modalVisible}
        title="Create Reminder"
        onClose={() => {
          //reset variables and mark modal as closed when 
          //pressing x to close and not save
          setModalVisible(false);
          setName("");
          setMonthDate(curr);
          setSelectedTime(curr);
          setRepeat(false);
          resetList(Array(7).fill(false));
          setModalVisible(false);
        }}
        onSave={() => {
          if (saveMode === "new") {
            //creates a new reminder element to add to the database
            const weekday = monthDate.getDay();
            CreateReminder(name, monthDate, weekday, selectedTime, repeats, repeatList);
          } else {
            //edit the existing item instead of making a new one
            editItem(editID);
          }
          //reset variables to defaults when 'save' is tapped and the modal closes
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
            style={({ pressed }) => [styles.button, { backgroundColor: theme.primary, opacity: pressed ? 0.6 : 1, }]}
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
            style={({ pressed }) => [styles.button, { backgroundColor: theme.primary, opacity: pressed ? 0.6 : 1, }]}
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
                { backgroundColor: pressed || repeatList[0] ? "green" : theme.backgroundSelected, borderColor: "black",
                  borderWidth: 2,
                  opacity: pressed ? 0.6 : 1, },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Sun</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[1] = !repeatList[1])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[1] ? "green" : theme.backgroundSelected, borderColor: "black",
                  borderWidth: 2,
                  opacity: pressed ? 0.6 : 1, },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Mon</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[2] = !repeatList[2])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[2] ? "green" : theme.backgroundSelected, borderColor: "black",
                  borderWidth: 2,
                  opacity: pressed ? 0.6 : 1, },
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
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Wed</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[4] = !repeatList[4])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[4] ? "green" : theme.backgroundSelected, borderColor: "black",
                  borderWidth: 2, opacity: pressed ? 0.6 : 1, },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Thu</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[5] = !repeatList[5])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[5] ? "green" : theme.backgroundSelected, borderColor: "black",
                  borderWidth: 2, opacity: pressed ? 0.6 : 1, },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Fri</Text>
            </Pressable>

            <Pressable
              onPress={() => (repeatList[6] = !repeatList[6])}
              style={({ pressed }) => [
                styles.roundButton,
                { backgroundColor: pressed || repeatList[6] ? "green" : theme.backgroundSelected, borderColor: "black",
                  borderWidth: 2, opacity: pressed ? 0.6 : 1, },
              ]}
            >
              <Text style={[styles.roundButton, { color: theme.text }]}>Sat</Text>
            </Pressable>
          </ThemedView>
        )}

        {/* Reminder Time Setting Input */}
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
        {/* Reminder Date Setting Input */}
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

      {/* Shown List of reminders (from db) */}
      <Animated.FlatList
        data={notifList}
        keyExtractor={(item: Reminder) => item.id.toString()}
        itemLayoutAnimation={LinearTransition.delay(50)}
        contentContainerStyle={{
          paddingTop: insets.top + 10,
          paddingBottom: 88,
          paddingHorizontal: 16,
          gap: 8,
        }}
        ListEmptyComponent={<ThemedText>No Reminders Yet.</ThemedText>}
        renderItem={({ item }) => (
          <ListItem
            title={item.name}
            subtitle={`${item.date.getMonth() + 1}/${(item.date).getDate()} ${repString(item)}\n${item.time.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })}`}
            //on press of the big item should allow editing
            onPress={() => {
              getItemInfo(item.id);
              setSaveMode("edit");
              setModalVisible(true);
            }}
            //should have a trash/dismiss button
            trailing={
              <Pressable
                //what happens when the button is pressed
                onPress={() => {
                  clearRemItem(item);
                }}
                //determines look of the button
                style={({ pressed }) => [
                  styles.button,
                  { backgroundColor: theme.primary, paddingVertical: 8 ,opacity: pressed ? 0.6 : 1,},
                ]}
              >
                {({ pressed }) => <Text style={styles.buttonText}>Delete</Text>}
              </Pressable>
            }
            
          />
        )}
      ></Animated.FlatList>
      </ThemedView>
    </TabScreenView>
  );
}

//layouts and styling
const styles = StyleSheet.create({
  container: {
    flex: 1, // Fills the entire screen
    // Centers items vertically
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
