import { integer, pgTable, varchar } from 'drizzle-orm/pg-core';
import { users } from './users';

export const tokens = pgTable('tokens', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    user_id: integer()
        .notNull()
        .references(() => users.id),
    token_hash: varchar({ length: 255 }).notNull().unique(),
});
