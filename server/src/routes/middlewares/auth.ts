import { InferSelectModel } from 'drizzle-orm';
import { createMiddleware } from 'hono/factory';
import { tokens } from '../../db/schema';
import { checkToken } from '../../db/tokens';

export type AuthContext = {
    token: InferSelectModel<typeof tokens>;
};

export const auth = createMiddleware<{ Variables: AuthContext }>(async (c, next) => {
    const authHeader = c.req.header('Authorization');

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return c.json({ success: false, message: 'Invalid token' }, 401);
    }

    const token = authHeader.split(' ')[1];

    if (!token) {
        return c.json({ succes: false, message: 'Token string is missing' }, 401);
    }
    
    try {
        const tokenData = await checkToken(token);
        c.set('token', tokenData);
    } catch (e) {
        return c.json({ success: false, message: 'Invalid token' }, 401);
    }

    await next();
});
