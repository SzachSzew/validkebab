import { Hono } from 'hono';
import { cartItems, carts, categories, products } from '../db/schema';
import * as v from 'valibot';
import { describeRoute, resolver, validator } from 'hono-openapi';
import { eq, and, sql } from 'drizzle-orm';
import { db } from '..';
import { auth, type AuthContext } from './middlewares/auth';

export const cart = new Hono<{ Variables: AuthContext }>();

const putCartItemResponse = v.object({
    success: v.boolean(),
});

const productSchema = v.object({
    id: v.number(),
    name: v.string(),
    price: v.number(),
    image: v.nullable(v.string()),
    categoryName: v.string(),
});

const getCartResponse = v.object({
    success: v.boolean(),
    data: v.nullable(
        v.object({
            id: v.number(),
            userId: v.number(),
            items: v.array(
                v.object({
                    id: v.number(),
                    quantity: v.number(),
                    product: productSchema,
                })
            ),
        })
    ),
});

const targetCartItemRequest = v.object({
    productId: v.pipe(v.number(), v.integer(), v.minValue(1)),
});

const targetCartItemParam = v.object({
    productId: v.pipe(v.string(), v.transform(Number), v.integer(), v.minValue(1)),
});

cart.post(
    '/items',
    describeRoute({
        description: 'Add product to cart',
        responses: {
            200: {
                description: 'Product successfully added or updated in the cart.',
                content: { 'application/json': { schema: resolver(putCartItemResponse) } },
            },
            400: { description: 'Bad Request' },
            401: { description: 'Unauthorized' },
        },
    }),
    auth,
    validator('json', targetCartItemRequest),
    async (c) => {
        const { productId } = c.req.valid('json');
        const userId = c.var.token.user_id;

        const [product] = await db
            .select()
            .from(products)
            .where(eq(products.id, productId))
            .limit(1);

        if (!product) {
            return c.json({ success: false, message: 'product doesnt exist' }, 400);
        }

        await db.transaction(async (tx) => {
            let [userCart] = await tx.select().from(carts).where(eq(carts.userId, userId)).limit(1);

            if (!userCart) {
                [userCart] = await tx.insert(carts).values({ userId }).returning();
            }
            
            await tx.insert(cartItems)
                .values({
                    cartId: userCart.id,
                    productId: productId,
                    quantity: 1,
                })
                .onConflictDoUpdate({
                    target: [cartItems.cartId, cartItems.productId],
                    set: { quantity: sql`${cartItems.quantity} + 1` } 
                });
        });

        return c.json({ success: true }, 200);
    }
);

cart.get(
    '/',
    describeRoute({
        description: 'get cart',
        responses: {
            200: {
                description: 'successfully fetched',
                content: { 'application/json': { schema: resolver(getCartResponse) } },
            },
        },
    }),
    auth,
    async (c) => {
        const [userCart] = await db
            .select({ id: carts.id, userId: carts.userId })
            .from(carts)
            .where(eq(carts.userId, c.var.token.user_id))
            .limit(1);

        if (!userCart) {
            return c.json({ success: true, data: null }, 200);
        }
        const items = await db
            .select({
                id: cartItems.id,
                quantity: cartItems.quantity,
                product: {
                    id: products.id,
                    name: products.name,
                    price: products.price,
                    image: products.image,
                    categoryName: categories.name,
                },
            })
            .from(cartItems)
            .innerJoin(products, eq(cartItems.productId, products.id))
            .innerJoin(categories, eq(products.categoryId, categories.id))
            .where(eq(cartItems.cartId, userCart.id));
            
        return c.json({ success: true, data: { ...userCart, items: items } }, 200);
    }
);

cart.delete(
    '/items/:productId',
    describeRoute({
        description: 'Remove Product from Cart',
        responses: {
            200: {
                description: 'Product successfully removed',
                content: { 'application/json': { schema: resolver(putCartItemResponse) } },
            },
            404: { description: 'Cart not found' },
        },
    }),
    auth,
    validator('param', targetCartItemParam),
    async (c) => {
        const { productId } = c.req.valid('param');
        const userId = c.var.token.user_id;

        const [userCart] = await db
            .select()
            .from(carts)
            .where(eq(carts.userId, userId))
            .limit(1);

        if (!userCart) {
            return c.json({ success: false, message: 'Cart not found' }, 404);
        }
        
        await db
            .delete(cartItems)
            .where(and(eq(cartItems.cartId, userCart.id), eq(cartItems.productId, productId)));
            
        return c.json({ success: true }, 200);
    }
);

cart.patch(
    '/items/:productId/decrease',
    describeRoute({
        description: 'decrease product quantity',
        responses: {
            200: {
                description: 'quantity of product successfully decreased',
                content: { 'application/json': { schema: resolver(putCartItemResponse) } },
            },
            404: { description: 'Cart or item not found' },
        },
    }),
    auth,
    validator('param', targetCartItemParam),
    async (c) => {
        const { productId } = c.req.valid('param'); 
        const userId = c.var.token.user_id;

        const [userCart] = await db
            .select()
            .from(carts)
            .where(eq(carts.userId, userId))
            .limit(1);
            
        if (!userCart) {
            return c.json({ success: false, message: 'Cart not found' }, 404);
        }
        
        const [existingItem] = await db
            .select()
            .from(cartItems)
            .where(and(eq(cartItems.cartId, userCart.id), eq(cartItems.productId, productId)))
            .limit(1);

        if (!existingItem) {
            return c.json({ success: false, message: 'item not in cart' }, 404);
        }

        if (existingItem.quantity > 1) {
            await db
                .update(cartItems)
                .set({ quantity: existingItem.quantity - 1 })
                .where(eq(cartItems.id, existingItem.id));
        } else {
            await db.delete(cartItems).where(eq(cartItems.id, existingItem.id));
        }
        
        return c.json({ success: true }, 200);
    }
);