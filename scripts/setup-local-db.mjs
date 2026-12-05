import pg from 'pg';

const adminUrl = 'postgresql://postgres:postgres@localhost:5432/postgres';

const client = new pg.Client({ connectionString: adminUrl });
await client.connect();

const role = await client.query(`SELECT 1 FROM pg_roles WHERE rolname = 'pet'`);
if (!role.rowCount) {
  await client.query(`CREATE USER pet WITH PASSWORD 'pet' SUPERUSER`);
  console.log('created user pet');
} else {
  await client.query(`ALTER USER pet WITH PASSWORD 'pet'`);
  console.log('updated user pet password');
}

const db = await client.query(`SELECT 1 FROM pg_database WHERE datname = 'petmarketplace'`);
if (!db.rowCount) {
  await client.query(`CREATE DATABASE petmarketplace OWNER pet`);
  console.log('created database petmarketplace');
} else {
  console.log('database petmarketplace exists');
}

await client.end();
console.log('local db ready');
