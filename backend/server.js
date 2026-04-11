const dotenv = require('dotenv')
dotenv.config()

const { createClient } = require('@supabase/supabase-js')


const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
)

const multer = require('multer')
const upload = multer({
  storage: multer.memoryStorage()
})

const express = require("express");
const cors = require("cors");

const app = express();


const path = require("path");

const storage = multer.memoryStorage()



app.use(cors());
app.use(express.json());

const pool = require("./db");

// ✅ DB CONNECTION TEST
(async () => {
  try {
    await pool.query("SELECT 1");
    console.log("DB connected successfully");
  } catch (err) {
    console.error("DB connection error", err);
  }
})();

app.get("/", (req, res) => {
  res.send("Server running");
});


// ================= AUTH =================

// REGISTER
// app.post("/register", async (req, res) => {
//   const { name, email, password, role } = req.body;

//   if (!email || !password || !role) {
//     return res.status(400).json({ message: "Email, password, and role are required" });
//   }

//   try {
//     // ✅ FIXED (removed role from check)
//     const userCheck = await pool.query(
//       "SELECT * FROM users WHERE email = $1",
//       [email]
//     );

//     if (userCheck.rows.length > 0) {
//       return res.status(400).json({ message: "User already exists" });
//     }
//     const age = parseInt(req.body.age) || null;
//     const result = await pool.query(
//       "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role",
//       [name || "User", email, password, role]
//     );

//     const newUser = result.rows[0];

//     if (role === "seeker") {
//       await pool.query(
//         "INSERT INTO seekers (name, email, age, resume) VALUES ($1, $2, $3, $4)",
//         [name, email, ageValue, resumePath]
//       );
//     }

//     res.status(201).json({ message: "User registered", user: newUser });

//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: "Registration error" });
//   }
// });

// REGISTER
app.post("/register", upload.single('resume'), async (req, res) => {
  console.log("🔥 REGISTER ROUTE HIT");
  const { name, email, password, role } = req.body;
  const file = req.file;

  if (!email || !password || !role) {
    return res.status(400).json({ message: "Email, password, and role are required" });
  }

  try {
    // ✅ Check if user exists
    const userCheck = await pool.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );



    // 🔹 Upload resume ONLY if role = seeker
    let resumeUrl = null;

    if (role === "seeker") {
      if (!file) {
        return res.status(400).json({ message: "Resume is required for seekers" });
      }

      // Optional: allow only PDF
      if (file.mimetype !== 'application/pdf') {
        return res.status(400).json({ message: "Only PDF allowed" });
      }

      const fileName = `resume_${Date.now()}_${file.originalname}`;

      const { error: uploadError } = await supabase.storage
        .from('resumes')
        .upload(fileName, file.buffer, {
          contentType: file.mimetype
        });

      if (uploadError) {
        return res.status(500).json({ message: uploadError.message });
      }

      const { data: urlData } = supabase.storage
        .from('resumes')
        .getPublicUrl(fileName);

      resumeUrl = urlData.publicUrl;
      console.log(req.file)
    }

    // 🔹 Insert into users table
    const result = await pool.query(
      "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role",
      [name || "User", email, password, role]
    );

    const newUser = result.rows[0];

    // 🔹 Insert into seekers table
    if (role === "seeker") {
      const age = parseInt(req.body.age) || null;

      await pool.query(
        "INSERT INTO seekers (user_id, name, email, age, resume_path) VALUES ($1, $2, $3, $4, $5)",
        [newUser.id, name, email, age, resumeUrl]
      );
    }

    res.status(201).json({ message: "User registered", user: newUser });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Registration error" });
  }

});


// LOGIN
app.post("/login", async (req, res) => {
  const { email, password, role } = req.body;

  if (!email || !password || !role) {
    return res.status(400).json({ message: "Missing credentials" });
  }

  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1 AND password = $2 AND role = $3",
      [email, password, role]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    res.json({
      message: "Login successful",
      user: result.rows[0]
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Server error" });
  }
});


// ================= JOBS =================

app.post("/api/jobs/post", upload.single('company_logo'), async (req, res) => {
  console.log("🚀 POST JOB ROUTE HIT");
  const { 
    title, company, location, type, level, 
    salary_min, salary_max, salary_currency,
    skills, responsibilities, qualifications, 
    description 
  } = req.body;
  const file = req.file;

  try {
    let logoUrl = null;

    if (file) {
      // Validate file type
      const allowedTypes = ['image/png', 'image/jpeg', 'image/svg+xml'];
      if (!allowedTypes.includes(file.mimetype)) {
        return res.status(400).json({ message: "Only PNG, JPG or SVG allowed for logo" });
      }

      const fileName = `logo_${Date.now()}_${file.originalname.replace(/\s+/g, '_')}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('Company Logo')
        .upload(fileName, file.buffer, {
          contentType: file.mimetype,
          upsert: false
        });

      if (uploadError) {
        console.error("Supabase upload error:", uploadError);
        return res.status(500).json({ message: "Logo upload failed: " + uploadError.message });
      }

      const { data: urlData } = supabase.storage
        .from('Company Logo')
        .getPublicUrl(fileName);

      logoUrl = urlData.publicUrl;
      console.log("✅ Logo uploaded:", logoUrl);
    }

    // Parse array fields if they come as strings (common with FormData)
    const skillsArray = typeof skills === 'string' ? JSON.parse(skills) : (skills || []);
    const responsibilitiesArray = typeof responsibilities === 'string' ? JSON.parse(responsibilities) : (responsibilities || []);
    const qualificationsArray = typeof qualifications === 'string' ? JSON.parse(qualifications) : (qualifications || []);

    const result = await pool.query(
      `INSERT INTO jobs (
        title, company, company_logo_url, location, type, level, 
        salary_min, salary_max, salary_currency, 
        skills, responsibilities, qualifications, 
        description
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
      [
        title, company, logoUrl, location, type, level,
        parseInt(salary_min) || 0, parseInt(salary_max) || 0, salary_currency || 'INR',
        skillsArray, responsibilitiesArray, qualificationsArray,
        description
      ]
    );

    res.status(201).json({ message: "Job posted successfully", job: result.rows[0] });

  } catch (err) {
    console.error("Post Job Error:", err);
    res.status(500).json({ message: "Error posting job", error: err.message });
  }
});

app.get("/api/jobs", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM jobs ORDER BY posted_at DESC");
    res.json(result.rows);
  } catch (err) {
    console.error("Fetch Jobs Error:", err);
    res.status(500).json({ message: "Error fetching jobs" });
  }
});

app.delete("/api/jobs/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("DELETE FROM jobs WHERE id = $1", [id]);
    res.json({ message: "Job deleted successfully" });
  } catch (err) {
    console.error("Delete Job Error:", err);
    res.status(500).json({ message: "Error deleting job" });
  }
});

app.post("/add-job", async (req, res) => {
  const { title, company, description } = req.body;

  try {
    const result = await pool.query(
      "INSERT INTO jobs (title, company, description) VALUES ($1, $2, $3) RETURNING *",
      [title, company, description]
    );

    res.json(result.rows[0]);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding job" });
  }
});


// ================= SKILLS =================

app.post("/add-skill", async (req, res) => {
  const { name } = req.body;

  try {
    const result = await pool.query(
      "INSERT INTO skills (name) VALUES ($1) ON CONFLICT DO NOTHING RETURNING *",
      [name]
    );

    res.json(result.rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding skill" });
  }
});

app.post("/add-user-skill", async (req, res) => {
  const { user_id, skill_id } = req.body;

  try {
    await pool.query(
      "INSERT INTO user_skills (user_id, skill_id) VALUES ($1, $2)",
      [user_id, skill_id]
    );

    res.send("Skill added");

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error adding user skill" });
  }
});


// ================= MATCHING =================

app.get("/match-jobs/:userId", async (req, res) => {
  const userId = req.params.userId;

  try {
    const result = await pool.query(`
      SELECT j.*, COUNT(*) AS match_count
      FROM jobs j
      JOIN job_skills js ON j.id = js.job_id
      JOIN user_skills us ON js.skill_id = us.skill_id
      WHERE us.user_id = $1
      GROUP BY j.id
      ORDER BY match_count DESC
    `, [userId]);

    res.json(result.rows);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error matching jobs" });
  }
});


// ================= PROFILE =================

// ✅ INSERT OR UPDATE SEEKER PROFILE
app.post("/save-profile", upload.single('resume'), async (req, res) => {
  console.log("Save Profile Body:", req.body);

  const user_id = req.body.user_id;
  const full_name = req.body.full_name;
  const age = req.body.age;
  const experience = req.body.experience;

  // Handles both "roles[]" and "roles" and plain string
  const rolesRaw = req.body["roles[]"] ?? req.body["roles"] ?? [];
  const skillsRaw = req.body["skills[]"] ?? req.body["skills"] ?? [];

  const rolesArray = Array.isArray(rolesRaw) ? rolesRaw : rolesRaw ? [rolesRaw] : [];
  const skillsArray = Array.isArray(skillsRaw) ? skillsRaw : skillsRaw ? [skillsRaw] : [];

  const roles = `{${rolesArray.join(",")}}`;
  const skills = `{${skillsArray.join(",")}}`;
  const file = req.file;

  if (!user_id) {
    return res.status(400).json({ message: "User ID required" });
  }

  try {
    let resumeUrl = null;

    if (file) {
      if (file.mimetype !== 'application/pdf') {
        return res.status(400).json({ message: "Only PDF allowed" });
      }

      const fileName = `resume_${Date.now()}_${file.originalname}`;
      const { error: uploadError } = await supabase.storage
        .from('resumes')
        .upload(fileName, file.buffer, {
          contentType: file.mimetype
        });

      if (uploadError) {
        console.error("Supabase upload error:", uploadError);
        return res.status(500).json({ message: uploadError.message });
      }

      const { data: urlData } = supabase.storage
        .from('resumes')
        .getPublicUrl(fileName);

      resumeUrl = urlData.publicUrl;
      console.log("✅ Resume uploaded:", resumeUrl);
    }

    const check = await pool.query(
      "SELECT id FROM seekers WHERE user_id = $1",
      [user_id]
    );

    let result;
    if (check.rows.length > 0) {
      result = await pool.query(
        `UPDATE seekers 
         SET name = $1, age = $2, experience = $3, roles = $4, skills = $5,
             resume_path = COALESCE($6, resume_path)
         WHERE user_id = $7 RETURNING *`,
        [full_name, parseInt(age) || null, experience, roles, skills, resumeUrl, user_id]
      );
    } else {
      result = await pool.query(
        `INSERT INTO seekers (user_id, name, age, experience, roles, skills, resume_path)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
        [user_id, full_name, parseInt(age) || null, experience, roles, skills, resumeUrl]
      );
    }

    res.json({ message: "Profile saved successfully", profile: result.rows[0] });

  } catch (err) {
    console.error("Save Profile Error:", err);
    res.status(500).json({ message: "Error saving profile", error: err.message });
  }
});

app.post("/api/seeker/profile", upload.single("resume"), async (req, res) => {
  try {
    console.log("HIT API ✅");

    const { name, email } = req.body;
    const resumePath = req.file ? req.file.path : null;

    await pool.query(
      "INSERT INTO seekers (name, email, resume) VALUES ($1, $2, $3)",
      [name, email, resumePath]
    );

    res.json({ message: "Profile saved", file: resumePath });

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error saving profile" });
  }
});

app.use("/uploads", express.static("uploads"));

// ================= RESUME =================

app.post('/upload', upload.single('resume'), async (req, res) => {
  try {
    const file = req.file

    if (!file) {
      return res.status(400).send("No file uploaded")
    }

    const fileName = `resume_${Date.now()}_${file.originalname}`

    const { data, error } = await supabase.storage
      .from('resumes')
      .upload(fileName, file.buffer, {
        contentType: file.mimetype
      })

    if (error) {
      return res.status(500).send(error.message)
    }

    // Get public URL
    const { data: urlData } = supabase.storage
      .from('resumes')
      .getPublicUrl(fileName)

    res.send({
      message: "Upload successful",
      url: urlData.publicUrl
    })

  } catch (err) {
    res.status(500).send(err.message)
  }
})

// ================= SERVER =================

app.listen(5000, () => {
  console.log("Server started on port 5000");
});

