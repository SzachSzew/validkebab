import { Hono } from 'hono';
import * as v from 'valibot';
import { describeRoute, resolver, validator } from 'hono-openapi';
import { EMAIL } from '../util';
import { users } from '../db/schema';
import { db } from '..';
import { eq } from 'drizzle-orm';
import { createToken } from '../db/tokens';

const login = new Hono();

const loginRequest = v.object({
    email: EMAIL,
    password: v.string(),
});

const loginResponse = v.object({
    success: v.boolean(),
    token: v.string(),
});

const loginErrorResponse = v.object({
    success: v.boolean(),
    message: v.string(),
});

login.post( 
    '/',
    describeRoute({
        description: 'sign in',
        responses: {
            200: {
                description: 'success',
                content: {
                    'application/json': { schema: resolver(loginResponse) },
                },
            },
            401: {
                description: 'unauthorized',
                content: {
                    'application/json': { schema: resolver(loginErrorResponse) },
                },
            },
        },
    }),
    validator('json', loginRequest),
    async (c) => {
        const { email, password: plainPassword } = c.req.valid('json');

        const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
        if (!user) {
            return c.json({ success: false, message: 'Invalid email or password' }, 401);
        }

        const isMatch = await Bun.password.verify(plainPassword, user.password);
        if (!isMatch) {
            return c.json({ success: false, message: 'Invalid email or password' }, 401);
        }

        const token = await createToken(user.id);

        return c.json({ success: true, token }, 200);
    }
);

export { login };
