CareerFlow - Minimal Job Portal (demo)

This workspace contains a small full-stack demo: static frontend pages and a simple Express backend with basic AI-like resume-to-job matching.

Quick start (Node.js required):

1. Install dependencies for backend

```bash
cd backend
npm install
npm run dev   # or `npm start` to run without nodemon
```

2. Open http://localhost:3000/login_page.html in your browser.

Notes:
- This is a minimal prototype. Data is stored in memory (no database) and resumes are only lightly parsed.
- Matching is a simple keyword overlap algorithm intended as a demo of the workflow.
