# Brandigade Prospect Finder — Vercel Deployment Guide

## Folder structure
```
brandigade-vercel/
├── api/
│   ├── search.js              ← Main AI search endpoint
│   └── admin/
│       ├── stats.js           ← Admin stats
│       ├── leads.js           ← Admin leads list
│       └── searches.js        ← Admin search history
├── public/
│   ├── index.html             ← Brandigade site + popup
│   └── admin.html             ← Admin dashboard
├── package.json
├── vercel.json
└── README.md
```

---

## Step 1 — Get your free Groq API key
1. Go to https://console.groq.com
2. Sign up (no credit card)
3. Go to API Keys → Create API key
4. Copy it (starts with gsk_)

---

## Step 2 — Push to GitHub
1. Create a new repo at https://github.com/new
2. Name it e.g. brandigade-prospect
3. Upload all these files (drag & drop in GitHub UI, or use git)

---

## Step 3 — Deploy on Vercel
1. Go to https://vercel.com → Sign up with GitHub (free)
2. Click "Add New Project"
3. Import your GitHub repo
4. Click "Deploy" — Vercel auto-detects the config

---

## Step 4 — Add environment variables
In Vercel dashboard → your project → Settings → Environment Variables:

| Name | Value |
|------|-------|
| GROQ_API_KEY | gsk_your_key_here |
| ADMIN_SECRET | any password you choose |

Click Save, then go to Deployments → Redeploy

---

## Step 5 — Add Vercel KV (free database)
1. In Vercel dashboard → your project → Storage tab
2. Click "Create" → choose KV (Redis)
3. Name it anything, click Create
4. Click "Connect to Project" → select your project
5. Redeploy — environment variables are added automatically

---

## Step 6 — You're live!
Your site: `https://your-project.vercel.app`
Admin dashboard: `https://your-project.vercel.app/admin.html`

---

## What gets tracked
Every time someone uses the prospect finder:
- Their name, company, email
- What product they searched for
- Target geography, employee range, industry
- How many results they requested
- Timestamp

All visible in the admin dashboard.
