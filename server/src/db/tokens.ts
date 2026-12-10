import * as crypto from 'crypto';
import { tokens, users } from './schema';
import { db } from '..';
import { eq } from 'drizzle-orm';

export function hashToken(token: string) {
    const hasher = new Bun.CryptoHasher('sha256');
    hasher.update(token);
    const hashedToken = hasher.digest('base64');

    return hashedToken;
}

export async function createToken(userId: number): Promise<string> {
    const token = crypto.randomBytes(64).toString('hex');
    const hashedToken = hashToken(token);

    const tokenObject: typeof tokens.$inferInsert = {
        token_hash: hashedToken,
        user_id: userId,
    };

    await db.insert(tokens).values(tokenObject);

    return token;
}

export async function checkToken(token: string) {
    const hashedToken = hashToken(token);
    const [tokenData] = await db
        .select()
        .from(tokens)
        .where(eq(tokens.token_hash, hashedToken))
        .limit(1);

    if (!tokenData) {
        throw new Error('Invalid token');
    }

    return tokenData;
}
