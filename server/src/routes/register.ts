import { Hono } from 'hono';
import * as v from 'valibot';
import { describeRoute, resolver, validator } from 'hono-openapi';
import { EMAIL, PASSWORD, NAME } from '../util';
import { users } from '../db/schema';
import { db } from '..';

const register = new Hono();

const registerRequest = v.object({
    name: NAME,
    email: EMAIL,
    password: PASSWORD,
    repeat_password: PASSWORD,
});

const registerResponse = v.object({
    success: v.boolean(),
});

const errorResponse = v.object({
    error: v.string(),
});

register.post(
    '/',
    describeRoute({
        description: 'Register a new account',
        responses: {
            201: { 
                description: 'User successfully registered',
                content: { 'application/json': { schema: resolver(registerResponse) } },
            },
            400: {
                description: 'Validation Error or Passwords do not match',
                content: { 'application/json': { schema: resolver(errorResponse) } },
            },
            409: {
                description: 'Email already exists',
                content: { 'application/json': { schema: resolver(errorResponse) } },
            }
        },
    }),
    validator('json', registerRequest),
    async (c) => {
        const data = c.req.valid('json');

        const passwordsMatch = data.password === data.repeat_password;
        if (!passwordsMatch) {
            return c.json({ error: 'Passwords do not match' }, 400); 
        }

        const hashedPassword = await Bun.password.hash(data.password, {
            algorithm: 'argon2id',
            memoryCost: 65536,
            timeCost: 3,
        });

        const user: typeof users.$inferInsert = {
            name: data.name,
            email: data.email,
            password: hashedPassword,
        };

        try {
            await db.insert(users).values(user);
            return c.json({ success: true }, 201); 
            
        } catch (error: any) {
            if (error.code === '23505' || error?.message?.includes('unique constraint')) {
                return c.json({ error: 'An account with this email already exists' }, 409);
            }
            throw error;
        }
    }
);

export { register };