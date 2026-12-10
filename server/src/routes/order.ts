import { Hono } from 'hono';
import { db } from '..';
import { cartItems, carts, categories, products } from '../db/schema';
import { asc, desc, eq, inArray, notInArray } from 'drizzle-orm';
import { describeRoute, resolver, validator } from 'hono-openapi';
import * as v from 'valibot';
import { auth } from './middlewares/auth';
import { orderItems, orders } from '../db/schema/orders';
import { kitchenClients } from '../index';

export const order = new Hono();

const patchOrderResponse = v.object({
    success: v.boolean(),
    message: v.string(),
    data: v.optional(v.any()),
});

const postOrderResponse = v.object({
    success: v.boolean(),
    orderId: v.number(),
});

const getOrderResponse = v.object({
    success: v.boolean(),
    data: v.array(v.any()),
});

const patchStateRequest = v.object({
    state: v.picklist(['pending', 'preparing', 'ready', 'completed', 'cancelled']),
});

order.post(
    '/items',
    describeRoute({
        description: 'Add order',
        responses: {
            200: {
                description: 'Product successfully added or updated in the cart.',
                content: { 'application/json': { schema: resolver(postOrderResponse) } },
            },
            404: { description: 'cart is null' },
        },
    }),
    auth,
    async (c) => {
        const userId = c.var.token.user_id;
        let generatedOrderId: number = 0;

        try {
            await db.transaction(async (tx) => {
                const [userCart] = await tx
                    .select()
                    .from(carts)
                    .where(eq(carts.userId, userId))
                    .limit(1);

                if (!userCart) throw new Error('CART_EMPTY');

                const itemsInCart = await tx
                    .select({
                        productId: cartItems.productId,
                        quantity: cartItems.quantity,
                        price: products.price,
                    })
                    .from(cartItems)
                    .innerJoin(products, eq(cartItems.productId, products.id))
                    .where(eq(cartItems.cartId, userCart.id));

                if (itemsInCart.length === 0) throw new Error('CART_EMPTY');

                const [newOrder] = await tx.insert(orders).values({ userId: userId }).returning();
                generatedOrderId = newOrder.id;

                const itemsToOrder = itemsInCart.map((item) => ({
                    orderId: newOrder.id,
                    productId: item.productId,
                    quantity: item.quantity,
                    price: item.price,
                }));

                await tx.insert(orderItems).values(itemsToOrder);
                await tx.delete(cartItems).where(eq(cartItems.cartId, userCart.id));
            });

            const [fullNewOrder] = await db
                .select({ id: orders.id,userId: orders.userId, state: orders.state })
                .from(orders)
                .where(eq(orders.id, generatedOrderId));

            const newOrderItems = await db
                .select({
                    id: orderItems.id,
                    orderId: orderItems.orderId,
                    quantity: orderItems.quantity,
                    price: orderItems.price,
                    product: {
                        id: products.id,
                        name: products.name,
                        price: products.price,
                        image: products.image,
                        categoryName: categories.name,
                    },
                })
                .from(orderItems)
                .innerJoin(products, eq(orderItems.productId, products.id))
                .innerJoin(categories, eq(products.categoryId, categories.id))
                .where(eq(orderItems.orderId, generatedOrderId));
            
            const broadcastPayload = {
                ...fullNewOrder,
                items: newOrderItems
            };
            
            kitchenClients.forEach((client) => {
                client.send(
                    JSON.stringify({
                        type: 'NEW_ORDER_PAYLOAD',
                        data: broadcastPayload,
                    })
                );
            });

            return c.json({ success: true, orderId: generatedOrderId }, 201);
        } catch (error: any) {
            if (error.message === 'CART_EMPTY') {
                return c.json({ success: false, message: 'Your cart is empty' }, 400);
            }
            throw error;
        }
    }
);

order.get(
    '/',
    describeRoute({
        description: 'Get all user orders',
        responses: {
            200: {
                description: 'successfully fetched',
                content: { 'application/json': { schema: resolver(getOrderResponse) } },
            },
        },
    }),
    auth,
    async (c) => {
        const userId = c.var.token.user_id;

        const userOrders = await db
            .select({ id: orders.id, userId: orders.userId, state: orders.state })
            .from(orders)
            .where(eq(orders.userId, userId))
            .orderBy(desc(orders.id));

        if (userOrders.length === 0) {
            return c.json({ success: true, data: [] }, 200);
        }

        const orderIds = userOrders.map((o) => o.id);

        const allItems = await db
            .select({
                id: orderItems.id,
                orderId: orderItems.orderId,
                quantity: orderItems.quantity,
                price: orderItems.price,
                product: {
                    id: products.id,
                    name: products.name,
                    price: products.price,
                    image: products.image,
                    categoryName: categories.name,
                },
            })
            .from(orderItems)
            .innerJoin(products, eq(orderItems.productId, products.id))
            .innerJoin(categories, eq(products.categoryId, categories.id))
            .where(inArray(orderItems.orderId, orderIds));

        const fullOrderHistory = userOrders.map((order) => {
            return {
                ...order,
                items: allItems.filter((item) => item.orderId === order.id),
            };
        });

        return c.json({ success: true, data: fullOrderHistory }, 200);
    }
);

order.get(
    '/kitchen/active',
    describeRoute({
        description: 'Get ALL active orders for the kitchen',
        responses: {
            200: {
                description: 'successfully fetched',
                content: { 'application/json': { schema: resolver(getOrderResponse) } },
            },
        },
    }),
    auth,
    async (c) => {
        const activeOrders = await db
            .select({ id: orders.id, userId: orders.userId, state: orders.state })
            .from(orders)
            .where(notInArray(orders.state, ['completed', 'cancelled']))
            .orderBy(asc(orders.id));

        if (activeOrders.length === 0) {
            return c.json({ success: true, data: [] }, 200);
        }

        const orderIds = activeOrders.map((o) => o.id);

        const allItems = await db
            .select({
                id: orderItems.id,
                orderId: orderItems.orderId,
                quantity: orderItems.quantity,
                price: orderItems.price,
                product: {
                    id: products.id,
                    name: products.name,
                    price: products.price,
                    image: products.image,
                    categoryName: categories.name,
                },
            })
            .from(orderItems)
            .innerJoin(products, eq(orderItems.productId, products.id))
            .innerJoin(categories, eq(products.categoryId, categories.id))
            .where(inArray(orderItems.orderId, orderIds));

        const fullActiveOrders = activeOrders.map((order) => {
            return {
                ...order,
                items: allItems.filter((item) => item.orderId === order.id),
            };
        });

        return c.json({ success: true, data: fullActiveOrders }, 200);
    }
);

order.patch(
    '/:id/state',
    describeRoute({
        description: 'Update order state',
        responses: {
            200: {
                description: 'successfully updated',
                content: { 'application/json': { schema: resolver(patchOrderResponse) } },
            },
            400: {
                description: 'bad request',
                content: { 'application/json': { schema: resolver(patchOrderResponse) } },
            },
            404: {
                description: 'order not found',
                content: { 'application/json': { schema: resolver(patchOrderResponse) } },
            },
        },
    }),
    auth,
    validator('json', patchStateRequest),
    async (c) => {
        const idString = c.req.param('id');
        const orderId = parseInt(idString, 10);

        if (isNaN(orderId)) return c.json({ success: false, message: 'Invalid order ID format' });

        const { state } = c.req.valid('json');

        const updatedOrder = await db
            .update(orders)
            .set({ state: state })
            .where(eq(orders.id, orderId))
            .returning();

        if (updatedOrder.length === 0) {
            return c.json({ success: false, message: 'Order not found' }, 404);
        }

        return c.json(
            {
                success: true,
                message: `Order #${orderId} is now ${state}!`,
                data: updatedOrder[0],
            },
            200
        );
    }
);
