/**
 * db/init.js
 * Run once to create all tables and seed demo data:
 *   node db/init.js
 */

require('dotenv').config();
const pool = require('./pool');

async function init() {
  const client = await pool.connect();
  try {
    console.log('Resetting and creating tables...');

    await client.query(`
      DROP TABLE IF EXISTS applications CASCADE;
      DROP TABLE IF EXISTS seekers CASCADE;
      DROP TABLE IF EXISTS jobs CASCADE;
      DROP TABLE IF EXISTS users CASCADE;
      DROP TABLE IF EXISTS skills CASCADE;
      DROP TABLE IF EXISTS user_skills CASCADE;
      DROP TABLE IF EXISTS job_skills CASCADE;

      -- ── Users ──────────────────────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS users (
        id         SERIAL PRIMARY KEY,
        email      VARCHAR(255) NOT NULL,
        password   VARCHAR(255) NOT NULL,
        role       VARCHAR(20)  NOT NULL CHECK (role IN ('seeker','provider')),
        name       VARCHAR(255),
        created_at TIMESTAMPTZ  DEFAULT NOW(),
        UNIQUE (email, role)
      );

      -- ── Seekers ─────────────────────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS seekers (
        id          SERIAL PRIMARY KEY,
        user_id     INT REFERENCES users(id) ON DELETE CASCADE,
        email       VARCHAR(255),
        name        VARCHAR(255),
        age         INT,
        experience  VARCHAR(50),
        roles       TEXT[]       DEFAULT '{}',
        skills      TEXT[]       DEFAULT '{}',
        resume_path VARCHAR(500),
        resume_text TEXT         DEFAULT '',
        created_at  TIMESTAMPTZ  DEFAULT NOW()
      );

      -- ── Jobs ────────────────────────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS jobs (
        id                SERIAL PRIMARY KEY,
        title             VARCHAR(255) NOT NULL,
        company           VARCHAR(255),
        company_logo_url  VARCHAR(500),
        location          VARCHAR(255) DEFAULT 'Remote',
        type              VARCHAR(50)  DEFAULT 'Full time',
        level             VARCHAR(50)  DEFAULT 'Mid Level',
        salary_min        INT          DEFAULT 0,
        salary_max        INT          DEFAULT 0,
        salary_currency   VARCHAR(10)  DEFAULT 'INR',
        skills            TEXT[]       DEFAULT '{}',
        responsibilities  TEXT[]       DEFAULT '{}',
        qualifications    TEXT[]       DEFAULT '{}',
        roles             TEXT[]       DEFAULT '{}',
        description       TEXT         DEFAULT '',
        posted_at         TIMESTAMPTZ  DEFAULT NOW()
      );

      -- ── Skills (Optional tables for more complex matching) ─────────────────
      CREATE TABLE IF NOT EXISTS skills (
        id         SERIAL PRIMARY KEY,
        name       VARCHAR(100) UNIQUE NOT NULL
      );

      CREATE TABLE IF NOT EXISTS user_skills (
        user_id    INT REFERENCES users(id) ON DELETE CASCADE,
        skill_id   INT REFERENCES skills(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, skill_id)
      );

      CREATE TABLE IF NOT EXISTS job_skills (
        job_id     INT REFERENCES jobs(id) ON DELETE CASCADE,
        skill_id   INT REFERENCES skills(id) ON DELETE CASCADE,
        PRIMARY KEY (job_id, skill_id)
      );

      -- ── Applications ────────────────────────────────────────────────────────
      CREATE TABLE IF NOT EXISTS applications (
        id         SERIAL PRIMARY KEY,
        seeker_id  INT REFERENCES seekers(id) ON DELETE CASCADE,
        job_id     INT REFERENCES jobs(id)    ON DELETE CASCADE,
        status     VARCHAR(50)  DEFAULT 'pending',
        applied_at TIMESTAMPTZ  DEFAULT NOW(),
        UNIQUE (seeker_id, job_id)
      );
    `);

    console.log('Tables created ✓');

    // ── Seed demo users ──────────────────────────────────────────────────────
    console.log('Seeding demo data...');

    const seekerUser = await client.query(`
      INSERT INTO users (email, role, name, password)
      VALUES ('seeker@demo.com', 'seeker', 'Demo Seeker', 'password123')
      ON CONFLICT (email, role) DO UPDATE SET name = EXCLUDED.name
      RETURNING id
    `);

    await client.query(`
      INSERT INTO users (email, role, name, password)
      VALUES ('provider@demo.com', 'provider', 'Demo Provider', 'password123')
      ON CONFLICT (email, role) DO NOTHING
    `);

    const userId = seekerUser.rows[0].id;

    await client.query(`
      INSERT INTO seekers (user_id, email, name, age, experience, roles, skills)
      VALUES ($1, 'seeker@demo.com', 'Demo Seeker', 25, '1-2',
              ARRAY['frontend','backend'],
              ARRAY['JavaScript','React','Node.js'])
      ON CONFLICT DO NOTHING
    `, [userId]);

    // ── Seed jobs ────────────────────────────────────────────────────────────
    const jobs = [
      {
        title: 'Frontend Developer',
        company: 'TechCorp',
        location: 'Remote',
        type: 'Full time',
        level: 'Mid Level',
        salary_min: 80000,
        salary_max: 120000,
        skills: ['JavaScript', 'React', 'CSS'],
        roles: ['frontend'],
        description: 'Build beautiful UIs with React and modern CSS.'
      },
      {
        title: 'Backend Engineer',
        company: 'DataWorks',
        location: 'San Francisco, CA',
        type: 'Full time',
        level: 'Senior Level',
        salary_min: 120000,
        salary_max: 160000,
        skills: ['Node.js', 'PostgreSQL', 'Docker'],
        roles: ['backend'],
        description: 'Design and maintain scalable APIs and microservices.'
      },
      {
        title: 'UI/UX Designer',
        company: 'BlueSky',
        location: 'New York, NY',
        type: 'Full time',
        level: 'Mid Level',
        salary_min: 90000,
        salary_max: 130000,
        skills: ['Figma', 'Sketch', 'Prototyping'],
        roles: ['design'],
        description: 'Create intuitive user experiences for our product suite.'
      },
      {
        title: 'Digital Marketing Specialist',
        company: 'GreenTech',
        location: 'Remote',
        type: 'Part time',
        level: 'Entry Level',
        salary_min: 50000,
        salary_max: 70000,
        skills: ['SEO', 'Google Ads', 'Analytics'],
        roles: ['marketing'],
        description: 'Drive growth through data-driven marketing campaigns.'
      },
      {
        title: 'Product Manager',
        company: 'Nova Labs',
        location: 'Austin, TX',
        type: 'Full time',
        level: 'Senior Level',
        salary_min: 130000,
        salary_max: 170000,
        skills: ['Agile', 'Roadmapping', 'Data Analysis'],
        roles: ['product'],
        description: 'Own the product vision and roadmap for our core platform.'
      }
    ];

    for (const job of jobs) {
      await client.query(`
        INSERT INTO jobs (title, company, location, type, level, salary_min, salary_max, skills, roles, description)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT DO NOTHING
      `, [
        job.title, job.company, job.location, job.type, job.level,
        job.salary_min, job.salary_max, job.skills, job.roles, job.description
      ]);
    }

    console.log('Seed data inserted ✓');
    console.log('\n🎉  Database ready! Run: npm start\n');
  } catch (err) {
    console.error('Init failed:', err.message);
    process.exit(1);
  } finally {
    client.release();
    await pool.end();
  }
}

init();
