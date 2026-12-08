import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useEffect, useState } from "react";
import { Button, Platform, Text, View } from "react-native";
import { db } from "@/db/client";
import type { NewReminder, Reminder } from "@/db/schema";
import { reminders } from "@/db/schema";



export async function requestNotificationPermissions() {
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  return finalStatus === 'granted'; // Returns true if alerts are allowed
}


export async function cancelReminderNotifications(notificationIds: string[] = []) {
  for (const id of notificationIds) {
    await Notifications.cancelScheduledNotificationAsync(id);
  }
}


export async function setNotification(name: string, date: Date, time: Date, repeating: boolean, repeatList: boolean[]) {
  const hasPerm = await requestNotificationPermissions();
  if (!hasPerm){
    return;
  }
  const hour = time.getHours();
  const minute = time.getMinutes();
  const notificationIds = [];

  // Case A: Repeat on specific days of the week
  if (repeating) {
    for (let i = 1; i <= 7; i++) {
      if (repeatList[i - 1]) {
        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: "LockDown",
            body: name,
            sound: true,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
            weekday: i,
            hour,
            minute,
          },
        });
        notificationIds.push(id);
      }
    }
    return notificationIds;
  }

  // Case B: One-time reminder on the selected date and time
  const triggerDate = new Date(date);
  triggerDate.setHours(hour, minute, 0, 0);

  if (triggerDate.getTime() > Date.now()) {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: "LockDown",
        body: name,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
      },
    });
    notificationIds.push(id);
  }

  return notificationIds;
}
