// db.ts
import { Pool } from "pg";

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
});
console.log("[db] pool created", typeof pool.query);

const SCHEMA = `
    CREATE TABLE IF NOT EXISTS messages (
        id          BIGSERIAL PRIMARY KEY,
        room        TEXT        NOT NULL,
        sender      TEXT        NOT NULL,
        date        TIMESTAMPTZ NOT NULL,
        message     TEXT        NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_messages_room_id ON messages (room, id);
`;

export async function initDb(): Promise<void> {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        // Arbitrary constant. Prevents two instances racing on CREATE ... IF NOT EXISTS
        // (which can still throw duplicate-key errors on pg_type/pg_class).
        await client.query("SELECT pg_advisory_xact_lock(742731)");
        await client.query(SCHEMA);
        await client.query("COMMIT");
    } catch (err) {
        await client.query("ROLLBACK");
        throw err;
    } finally {
        client.release();
    }
}

export async function shutdownDb(): Promise<void> {
    await pool.end();
}