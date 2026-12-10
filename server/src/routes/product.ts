import { products } from '../db/schema/products';
import { categories } from '../db/schema/categories';
import { Hono } from 'hono';
import * as v from 'valibot';
import { describeRoute, resolver, validator } from 'hono-openapi';
import { IMAGE, NAME, PRICE } from '../util';
import { db } from '..';
import { eq } from 'drizzle-orm';

export const product = new Hono();

const productsRequest = v.object({
    name: NAME,
    price: PRICE,
    image: IMAGE,
    categoryId: v.pipe(v.number(), v.integer(), v.maxValue(10)),
});

const productsResponse = v.object({
    success: v.boolean(),
});

const productsErrorResponse = v.object({
    success: v.boolean(),
    message: v.string(),
});

const singleProductSchema = v.object({
    id: v.number(),
    name: v.string(),
    price: v.number(),
    image: v.nullable(v.string()),
    categoryName: v.string(),
});

const getProductListResponse = v.object({
    success: v.boolean(),
    data: v.array(singleProductSchema),
});

product.post(
    '/',
    describeRoute({
        description: 'add product',
        responses: {
            201: {
                description: 'successfully added',
                content: {
                    'application/json': { schema: resolver(productsResponse) },
                },
            },
            400: {
                description: 'wrong data',
                content: {
                    'application/json': { schema: resolver(productsErrorResponse) },
                },
            },
        },
    }),
    validator('json', productsRequest),
    async (c) => {
        const { name, price, image, categoryId } = c.req.valid('json');

        const productData: typeof products.$inferInsert = {
            name: name,
            price: price,
            image: image,
            categoryId: categoryId,
        };
        try {
            await db.insert(products).values(productData);
            return c.json({ success: true }, 201);
        } catch (error: any) {
            if (error.code === '23503' || error?.message?.includes('foreign key')) {
                return c.json({ success: false, message: 'Category does not exist' }, 400);
            }
            throw error;
        }
    }
);

product.get(
    '/',
    describeRoute({
        description: 'get products',
        responses: {
            200: {
                description: 'successfully fetched',
                content: {
                    'application/json': { schema: resolver(getProductListResponse) },
                },
            },
        },
    }),
    async (c) => {
        const result = await db
            .select({
                id: products.id,
                name: products.name,
                price: products.price,
                image: products.image,
                categoryName: categories.name,
            })
            .from(products)
            .innerJoin(categories, eq(products.categoryId, categories.id));

        return c.json({
            success: true,
            data: result,
        });
    }
);
