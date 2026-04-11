/**
 * backend/db/update_jobs_table.js
 * Run this script to add new columns to the jobs table:
 *   node db/update_jobs_table.js
 */

const pool = require('./pool');

async function updateTable() {
  const client = await pool.connect();
  try {
    console.log('Updating jobs table...');

    await client.query(`
      ALTER TABLE jobs 
      ADD COLUMN IF NOT EXISTS company_logo_url VARCHAR(500),
      ADD COLUMN IF NOT EXISTS salary_currency VARCHAR(10) DEFAULT 'INR',
      ADD COLUMN IF NOT EXISTS responsibilities TEXT[] DEFAULT '{}',
      ADD COLUMN IF NOT EXISTS qualifications TEXT[] DEFAULT '{}';
    `);

    console.log('✓ Jobs table updated successfully with new columns.');
  } catch (err) {
    console.error('Error updating table:', err.message);
  } finally {
    client.release();
    await pool.end();
  }
}

updateTable();
