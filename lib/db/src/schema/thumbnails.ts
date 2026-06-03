import { pgTable, text, serial, timestamp, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const generatedThumbnailsTable = pgTable("generated_thumbnails", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull(),
  imageUrl: text("image_url").notNull(),
  ctrPrediction: numeric("ctr_prediction", { precision: 4, scale: 2 }).notNull().default("0"),
  score: integer("score").notNull().default(0),
  feedback: text("feedback"),
  prompt: text("prompt"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertGeneratedThumbnailSchema = createInsertSchema(generatedThumbnailsTable).omit({ id: true, createdAt: true });
export type InsertGeneratedThumbnail = z.infer<typeof insertGeneratedThumbnailSchema>;
export type GeneratedThumbnail = typeof generatedThumbnailsTable.$inferSelect;
