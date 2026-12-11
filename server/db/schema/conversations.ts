import {
  index,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * default  the placeholder "New chat"
 * auto     generated from the conversation, so it may be regenerated
 * user     renamed by the user, so it is never overwritten
 */
export const titleSourceEnum = pgEnum("title_source", ["default", "auto", "user"]);

export const conversations = pgTable(
  "conversations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("New chat"),
    titleSource: titleSourceEnum("title_source").notNull().default("default"),
    /**
     * Which documents this chat answers from. Null means all of the user's
     * documents. Ids of documents deleted since are ignored when read.
     */
    documentIds: jsonb("document_ids").$type<string[] | null>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Bumped on every new message, so the sidebar sorts by recent activity.
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("conversations_user_updated_idx").on(table.userId, table.updatedAt),
  ],
);

export type Conversation = typeof conversations.$inferSelect;
export type TitleSource = (typeof titleSourceEnum.enumValues)[number];
