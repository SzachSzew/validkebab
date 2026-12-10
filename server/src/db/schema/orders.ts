import { integer, pgEnum, pgTable, timestamp } from 'drizzle-orm/pg-core';
import { products } from './products';
import { users } from './users';

export const orderStateEnum = pgEnum('order_state', [
    'pending',   
    'preparing', 
    'ready',     
    'completed', 
    'cancelled'
]);

export const orders = pgTable('orders', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    createdAt: timestamp().defaultNow().notNull(),
    userId: integer()
        .references(() => users.id)
        .notNull(),
    state: orderStateEnum('state').default('pending').notNull(),
});

export const orderItems = pgTable('orderItems', {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    orderId: integer()
        .references(() => orders.id)
        .notNull(),
    productId: integer()
        .references(() => products.id)
        .notNull(),
    quantity: integer().default(1).notNull(),
    price: integer().notNull(),
});
