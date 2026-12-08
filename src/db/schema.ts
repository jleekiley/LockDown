import { type AnySQLiteColumn, int, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const goals = sqliteTable("goals", {
  id: int().primaryKey({ autoIncrement: true }),
  title: text().notNull(),
  description: text(),
  complete: int({ mode: "boolean" }).notNull().default(false),
});

export const assignments = sqliteTable("assignments", {
  id: int().primaryKey({ autoIncrement: true }),
  title: text().notNull(),
  description: text(),
  dueDate: int({ mode: "timestamp_ms" }),
  parentTaskId: int().references((): AnySQLiteColumn => assignments.id, {
    onDelete: "set null",
  }),
  complete: int({ mode: "boolean" }).notNull().default(false),
});

export const reminders = sqliteTable("reminders", {
  id: int().primaryKey({ autoIncrement: true }),
  name: text().notNull(),
  date: int({ mode: "timestamp_ms" }).notNull(),
  weekday: int().notNull(),
  time: int({ mode: "timestamp_ms" }).notNull(),
  repeating: int({ mode: "boolean" }).notNull().default(false),
  repeatList: text({ mode: "json" }).$type<boolean[]>().notNull().default([]),
  idList: text({ mode: "json" }).$type<string[]>().notNull().default([]),
});

export const blockedApps = sqliteTable("blocked_apps", {
  packageName: text().primaryKey(),
  appName: text().notNull(),
  enabled: int({ mode: "boolean" }).notNull().default(true),
});

export type Goal = typeof goals.$inferSelect;
export type NewGoal = typeof goals.$inferInsert;
export type Assignment = typeof assignments.$inferSelect;
export type NewAssignment = typeof assignments.$inferInsert;
export type Reminder = typeof reminders.$inferSelect;
export type NewReminder = typeof reminders.$inferInsert;
export type BlockedApp = typeof blockedApps.$inferSelect;
export type NewBlockedApp = typeof blockedApps.$inferInsert;
