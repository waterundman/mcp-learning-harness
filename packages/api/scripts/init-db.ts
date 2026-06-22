import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function initDatabase() {
  const pool = new pg.Pool({
    host: process.env.PG_HOST ?? 'localhost',
    port: parseInt(process.env.PG_PORT ?? '5432'),
    database: process.env.PG_DATABASE ?? 'mcp_learning',
    user: process.env.PG_USER ?? 'mcp_learning',
    password: process.env.PG_PASSWORD ?? 'mcp_learning_dev',
  });

  try {
    const schemaPath = join(__dirname, '../../proxy/src/db/schema.sql');
    const schema = readFileSync(schemaPath, 'utf-8');

    console.log('Initializing database...');
    console.log(`Host: ${process.env.PG_HOST ?? 'localhost'}`);
    console.log(`Database: ${process.env.PG_DATABASE ?? 'mcp_learning'}`);

    await pool.query(schema);

    console.log('Database initialized successfully!');

    const tables = await pool.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `);

    console.log('\nTables created:');
    for (const row of tables.rows) {
      console.log(`  - ${row.table_name}`);
    }

  } catch (err) {
    console.error('Database initialization failed:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

initDatabase();
