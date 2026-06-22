import pg from 'pg';
const { Pool } = pg;
let pool = null;
export function getPool() {
    if (!pool) {
        pool = new Pool({
            host: process.env.PG_HOST ?? 'localhost',
            port: parseInt(process.env.PG_PORT ?? '5432'),
            database: process.env.PG_DATABASE ?? 'mcp_learning',
            user: process.env.PG_USER ?? 'mcp_learning',
            password: process.env.PG_PASSWORD ?? 'mcp_learning_dev',
            max: 20,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 2000,
        });
    }
    return pool;
}
export async function closePool() {
    if (pool) {
        await pool.end();
        pool = null;
    }
}
//# sourceMappingURL=pool.js.map