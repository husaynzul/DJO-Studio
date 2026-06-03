import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const videoIdeasTable = pgTable("video_ideas", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  hook: text("hook").notNull().default(""),
  rationale: text("rationale"),
  estimatedViews: integer("estimated_views").notNull().default(0),
  difficulty: text("difficulty").notNull().default("medium"),
  isSaved: boolean("is_saved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertVideoIdeaSchema = createInsertSchema(videoIdeasTable).omit({ id: true, createdAt: true });
export type InsertVideoIdea = z.infer<typeof insertVideoIdeaSchema>;
export type VideoIdea = typeof videoIdeasTable.$inferSelect;
