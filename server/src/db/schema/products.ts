import { integer, pgTable, varchar } from 'drizzle-orm/pg-core';
import { categories } from './categories';

export const products = pgTable('products', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    name: varchar({ length: 255 }).notNull(),
    price: integer().notNull(),
    image: varchar({ length: 1024 }),
    categoryId: integer()
        .notNull()
        .references(() => categories.id),
});
