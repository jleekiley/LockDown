import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { db } from "@/db/client";
import { assignments, goals, reminders } from "@/db/schema";

export default function Achievements() {
  const { data: tasksList } = useLiveQuery(db.select({ id: assignments.id, complete: assignments.complete }).from(assignments));
  const { data: goalsList } = useLiveQuery(db.select({ id: goals.id, complete: goals.complete }).from(goals));
  const { data: reminderList } = useLiveQuery(db.select({ id: reminders.id }).from(reminders));
  
  const ATotal = tasksList.length; //Total Assignments
  const GTotal = goalsList.length; //Total Goals
  const RTotal = reminderList.length; //Total Reminders
  const AComplete = tasksList.filter(tasksList => tasksList.complete).length; //Completed Assignments
  const GComplete = goalsList.filter(goalsList => goalsList.complete).length; //Completed Goals


  
}
