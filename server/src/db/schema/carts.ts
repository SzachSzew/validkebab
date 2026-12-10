import { integer, pgTable, timestamp, serial, unique} from 'drizzle-orm/pg-core';
import { users } from './users';
import { products } from './products';

export const carts = pgTable('carts', {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
        .unique()
        .references(() => users.id)
        .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cartItems = pgTable(
    'cartItems',
    {
        id: integer().primaryKey().generatedAlwaysAsIdentity(),
        cartId: integer()
            .references(() => carts.id)
            .notNull(),
        productId: integer()
            .references(() => products.id)
            .notNull(),
        quantity: integer().default(1).notNull(),
    },
    (table) => [unique('cart_product_unique_idx').on(table.cartId, table.productId)]
);
