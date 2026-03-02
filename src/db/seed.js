require("dotenv").config();
const bcrypt = require("bcryptjs");
const pool = require("./pool");

async function seed() {
  const client = await pool.connect();
  try {
    // Run migrations first
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS campaigns (
        id SERIAL PRIMARY KEY,
        owner_id INTEGER NOT NULL REFERENCES users(id),
        title VARCHAR(255) NOT NULL,
        description TEXT NOT NULL,
        goal_amount NUMERIC(14,2) NOT NULL CHECK (goal_amount > 0),
        raised_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
        status VARCHAR(20) NOT NULL DEFAULT 'draft'
          CHECK (status IN ('draft','active','funded','cancelled')),
        deadline TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS pledges (
        id SERIAL PRIMARY KEY,
        campaign_id INTEGER NOT NULL REFERENCES campaigns(id),
        backer_id INTEGER NOT NULL REFERENCES users(id),
        amount NUMERIC(14,2) NOT NULL CHECK (amount > 0),
        status VARCHAR(20) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending','confirmed','failed','refunded')),
        created_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    await client.query("DELETE FROM pledges");
    await client.query("DELETE FROM campaigns");
    await client.query("DELETE FROM users");

    const hash = await bcrypt.hash("password123", 10);

    const { rows: users } = await client.query(
      `INSERT INTO users (email, password, name) VALUES
        ('alice@example.com', $1, 'Alice Chen'),
        ('bob@example.com',   $1, 'Bob Marsh'),
        ('carol@example.com', $1, 'Carol Singh')
       RETURNING id`,
      [hash]
    );

    // Users
const [alice, bob, carol] = users;

// Campaign deadlines
const tomorrow = new Date(Date.now() + 86400000);
const nextMonth = new Date(Date.now() + 30*86400000);
const yesterday = new Date(Date.now() - 86400000);

// Campaigns
const { rows: campaigns } = await client.query(
  `INSERT INTO campaigns
    (owner_id, title, description, goal_amount, raised_amount, status, deadline)
   VALUES
    ($1, 'Solar-Powered Community Library', '...', 10000, 6200, 'active', $2),
    ($3, 'Open Source Recipe App', '...', 5000, 5000, 'funded', $4),
    ($1, 'Urban Beekeeping Starter Kit', '...', 2000, 0, 'draft', $2),
    ($5, 'Midnight Run Documentary', '...', 8000, 1500, 'active', $2),
    ($3, 'Expired Campaign', '...', 3000, 800, 'active', $6)
   RETURNING id`,
  [alice.id, nextMonth, bob.id, yesterday, carol.id, yesterday]
);

// Assign campaign IDs
const [library, recipe, beekeeping, documentary, expired] = campaigns;

// Pledges — use clear variables
await client.query(
  `INSERT INTO pledges (campaign_id, backer_id, amount, status) VALUES
    ($1, $2, 1500, 'confirmed'),
    ($1, $3, 2000, 'confirmed'),
    ($1, $2, 1200, 'pending'),
    ($1, $3, 1500, 'confirmed'),
    ($2, $2, 2500, 'confirmed'),
    ($2, $3, 2500, 'confirmed'),
    ($4, $2, 750, 'confirmed'),
    ($4, $2, 750, 'pending'),
    ($5, $3, 800, 'confirmed')`,
  [library.id, alice.id, carol.id, documentary.id, expired.id]
);

    console.log("Seed complete. Test accounts:");
    console.log("  alice@example.com / password123");
    console.log("  bob@example.com   / password123");
    console.log("  carol@example.com / password123");
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
