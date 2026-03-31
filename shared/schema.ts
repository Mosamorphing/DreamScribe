import { pgTable, text, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { dreamCategories, dreamStatuses, feedbackKinds } from "./dreamConfig";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type DreamStatus = (typeof dreamStatuses)[number];

export const dreams = pgTable("dreams", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(),
  content: text("content").notNull(),
  collaborators: text("collaborators").array().notNull(),
  submitterName: text("submitter_name"),
  submitterEmail: text("submitter_email"),
  status: text("status").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const createDreamSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  category: z.enum(dreamCategories),
  content: z
    .string()
    .trim()
    .min(20, "Dream content must be at least 20 characters")
    .max(5000),
  collaborators: z
    .array(z.string().trim().min(1).max(50))
    .max(10, "Please keep collaborators to 10 or fewer")
    .default([]),
  submitterName: z.string().trim().max(80).optional(),
  submitterEmail: z.string().trim().email("Enter a valid email address").max(120).optional(),
});

export type CreateDream = z.infer<typeof createDreamSchema>;
export type Dream = typeof dreams.$inferSelect;

export const updateDreamSchema = z
  .object({
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(120).optional(),
    category: z.enum(dreamCategories).optional(),
    content: z
      .string()
      .trim()
      .min(20, "Dream content must be at least 20 characters")
      .max(5000)
      .optional(),
    collaborators: z
      .array(z.string().trim().min(1).max(50))
      .max(10, "Please keep collaborators to 10 or fewer")
      .optional(),
    submitterName: z.string().trim().max(80).nullable().optional(),
    submitterEmail: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(120)
      .nullable()
      .optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Provide at least one field to update",
  });

export type UpdateDream = z.infer<typeof updateDreamSchema>;

export const feedbackEntries = pgTable("feedback_entries", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(),
  message: text("message").notNull(),
  email: text("email"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const createFeedbackSchema = z.object({
  kind: z.enum(feedbackKinds).default("general"),
  message: z
    .string()
    .trim()
    .min(5, "Feedback should be at least 5 characters")
    .max(2000),
  email: z.string().trim().email("Enter a valid email address").max(120).optional(),
});

export type CreateFeedback = z.infer<typeof createFeedbackSchema>;
export type FeedbackEntry = typeof feedbackEntries.$inferSelect;
