import { Hono } from 'hono';
import * as v from 'valibot';
import { describeRoute, resolver } from 'hono-openapi';
import { db } from '..';
import { auth } from './middlewares/auth';
import { tokens } from '../db/schema';
import { eq } from 'drizzle-orm';

const logout = new Hono();

const logoutResponse = v.object({
    success: v.boolean(),
    message: v.string(),
});

const logoutErrorResponse = v.object({
    success: v.boolean(),
    message: v.string(),
});

logout.post(
    '/',
    describeRoute({
        description: 'Sign out',
        security: [
            {
                bearerAuth: [],
            },
        ],
        responses: {
            200: {
                description: 'Success',
                content: {
                    'application/json': { schema: resolver(logoutResponse) },
                },
            },
            401: {
                description: 'Unauthorized (Invalid or missing token)',
                content: {
                    'application/json': { schema: resolver(logoutErrorResponse) },
                },
            },
        },
    }),
    auth,
    async (c) => {
        await db.delete(tokens).where(eq(tokens.id, c.var.token.id));
        return c.json({ success: true, message: 'Logged out' }, 200);
    }
);

export { logout };
