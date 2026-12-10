import 'dotenv/config';
import { Hono } from 'hono';
import { logger } from 'hono/logger';
import { cors } from 'hono/cors';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { login, register, logout, product, category, cart, order } from './routes';
import { Scalar } from '@scalar/hono-api-reference';
import { openAPIRouteHandler } from 'hono-openapi';
import { createBunWebSocket } from 'hono/bun';

const pool = new Pool({
    connectionString: process.env.DATABASE_URL!,
    max: 20,
});

const { upgradeWebSocket, websocket } = createBunWebSocket();

export const kitchenClients = new Set<any>();

export const db = drizzle(pool);

const app = new Hono();

app.use('*', logger());
app.use('/*', cors());

app.get(
    '/apidoc/openapi.json',
    openAPIRouteHandler(app, {
        documentation: {
            info: {
                title: 'kebap',
                version: '1.0.0',
            },
            servers: [{ url: 'http://localhost:3000', description: 'Local Server' }],
            components: {
                securitySchemes: {
                    bearerAuth: {
                        type: 'http',
                        scheme: 'bearer',
                    },
                },
            },
        },
    })
);
app.get('/apidoc/scalar', Scalar({ url: '/apidoc/openapi.json' }));

app.route('/auth/register', register);
app.route('/auth/login', login);
app.route('/auth/logout', logout);

app.route('/products', product);
app.route('/categories', category);
app.route('/carts', cart);
app.route('/orders', order);

app.get(
    '/ws',
    upgradeWebSocket((c) => {
        return {
            onOpen(event, ws) {
                console.log('device connected!');
                kitchenClients.add(ws);
            },
            onClose(event, ws) {
                console.log('device disconnected.');
                kitchenClients.delete(ws);
            },
        };
    })
);

export default {
    fetch: app.fetch,
    websocket: websocket,
};
