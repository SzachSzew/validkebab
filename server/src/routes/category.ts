import { categories } from '../db/schema/categories';
import { Hono } from 'hono';
import * as v from 'valibot';
import { describeRoute, resolver, validator } from 'hono-openapi';
import { NAME } from '../util';
import { db } from '..';

export const category = new Hono();

const categoryRequest = v.object({
    name: NAME,
});

const categoryResponse = v.object({
    success: v.boolean(),
});

const categoryErrorResponse = v.object({
    success: v.boolean(),
    message: v.string(),
});

category.post(
    '/',
    describeRoute({
        description: 'add category',
        responses: {
            201: {
                description: 'successfully added',
                content: {
                    'application/json': { schema: resolver(categoryResponse) },
                },
            },
            400: {
                description: 'wrong data or category already exists',
                content: {
                    'application/json': { schema: resolver(categoryErrorResponse) },
                },
            },
        },
    }),
    validator('json', categoryRequest),
    async (c) => {
        const { name } = c.req.valid('json');

        const categoryData: typeof categories.$inferInsert = {
            name: name,
        };

        try {
            await db.insert(categories).values(categoryData);
            return c.json({ success: true }, 201); 
        } catch (error: any) {
            if (error.code === '23505' || error?.message?.includes('unique constraint')) {
                return c.json({ success: false, message: 'Category already exists' }, 400);
            }
            throw error;
        }
    }
);
