import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const pipelineCardsTable = pgTable("pipeline_cards", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  title: text("title").notNull(),
  stage: text("stage").notNull().default("ideas"),
  description: text("description"),
  thumbnailUrl: text("thumbnail_url"),
  scriptId: integer("script_id"),
  dueDate: text("due_date"),
  tags: text("tags").array().default([]),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertPipelineCardSchema = createInsertSchema(pipelineCardsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPipelineCard = z.infer<typeof insertPipelineCardSchema>;
export type PipelineCard = typeof pipelineCardsTable.$inferSelect;
