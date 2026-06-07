# 📍 Team Whereabouts

A shared team availability tracker. Everyone gets a permanent URL they can bookmark.

---

## Setup (takes ~10 minutes, everything is free)

### Step 1 — Create a Supabase database

1. Go to **https://supabase.com** and sign up (free, no credit card)
2. Click **New project**, give it a name like `team-whereabouts`, set a password, choose a region close to you (e.g. EU West)
3. Wait ~2 minutes for it to provision
4. Go to **SQL Editor** (left sidebar) and paste the contents of `supabase-setup.sql`, then click **Run**
5. Go to **Project Settings → API** and copy:
   - **Project URL** (looks like `https://abcdefgh.supabase.co`)
   - **anon / public key** (long string starting with `eyJ...`)

---

### Step 2 — Deploy to Vercel

1. Go to **https://github.com** and create a free account if you don't have one
2. Create a new repository called `team-whereabouts` and upload all these files into it
3. Go to **https://vercel.com**, sign up with your GitHub account
4. Click **Add New Project**, import your `team-whereabouts` repo
5. Before deploying, click **Environment Variables** and add:
   - `VITE_SUPABASE_URL` → your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` → your Supabase anon key
6. Click **Deploy** — Vercel builds and gives you a URL like `https://team-whereabouts.vercel.app`

---

### Step 3 — Share with your team

Send that Vercel URL to everyone. That's it — one link, everyone's on the same live database.

---

## Running locally (optional)

```bash
npm install
cp .env.example .env.local
# Fill in your Supabase values in .env.local
npm run dev
```

---

## Employees

Edit the `EMPLOYEES` array at the top of `src/App.jsx` to change names.
