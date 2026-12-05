import pg from 'pg';

const client = new pg.Client({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://pet:pet@localhost:5432/petmarketplace?schema=public',
});

await client.connect();
const { rows } = await client.query(`
  SELECT table_name
  FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  ORDER BY table_name
`);
const counts = {};
for (const { table_name } of rows) {
  const r = await client.query(`SELECT COUNT(*)::int AS c FROM "${table_name}"`);
  counts[table_name] = r.rows[0].c;
}
await client.end();

console.log(`Tables: ${rows.length}`);
for (const [name, count] of Object.entries(counts)) {
  console.log(`  ${name.padEnd(28)} ${count}`);
}
