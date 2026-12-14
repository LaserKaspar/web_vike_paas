import { Pool } from "pg";

export const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
});

const SCHEMA = `
    CREATE TABLE IF NOT EXISTS observations (
        id          BIGSERIAL PRIMARY KEY,
        kind        TEXT        NOT NULL CHECK (kind IN ('land', 'sea')),
        animal      TEXT        NOT NULL,
        stream_url  TEXT        NOT NULL,
        observed_at TIMESTAMPTZ NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_observations_kind_time
        ON observations (kind, observed_at DESC, id DESC);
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
        await client.query("ROLLBACK").catch((rollbackError: unknown) => {
            console.error("[db] schema rollback failed", rollbackError);
        });
        throw err;
    } finally {
        client.release();
    }
}

export async function shutdownDb(): Promise<void> {
    await pool.end();
}