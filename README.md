# Skillora — Enterprise Day 1 Readiness Platform

Skillora is an account-specific Day 1 readiness verdict platform for IT associates, backed by a live **PostgreSQL database via Supabase** with **Row Level Security (RLS)** and **Realtime subscriptions**.

---

## 1. Prerequisites & Stack

- **Frontend**: React 19, Tailwind CSS v4, Lucide React, Vite.
- **Backend & Database**: Supabase (PostgreSQL, Supabase Auth, Row Level Security, Realtime websockets).
- **Runtime**: Node.js 18+.

---

## 2. Supabase Setup Instructions

### Step 1: Create a Supabase Project
1. Log in to [supabase.com](https://supabase.com) and create a new project.
2. Note your database password and choose your region.

### Step 2: Run the Database Migrations
1. Open the **SQL Editor** in your Supabase project dashboard.
2. Open the file [`supabase/schema.sql`](./supabase/schema.sql), copy its contents, paste them into the SQL editor, and click **Run**.
   - This creates:
     - `public.profiles` (linked to `auth.users`)
     - `public.client_accounts`
     - `public.account_contracts`
     - `public.scenarios`
     - `public.assessments`
     - `public.assessment_submissions`
     - `public.assessment_results`
     - `public.activity_logs`
     - Full Row Level Security (RLS) policies
     - Supabase Realtime publication enablement
3. Open [`supabase/seed.sql`](./supabase/seed.sql), copy its contents, paste them into the SQL editor, and click **Run**.
   - This populates:
     - The default Tier-1 account: **Northwind Bank**
     - Approved account contract with critical skills and threshold gates
     - 3 production Day 1 scenarios:
       1. `loan-null`: NullPointerException in loan eligibility service
       2. `pagination`: Off-by-one boundary calculation
       3. `sql-join`: Non-unique SQL join in customer balance repository

### Step 3: Configure Environment Variables
1. In your Supabase Dashboard, go to **Project Settings** > **API**.
2. Copy your **Project URL** and **anon / public key**.
3. Create a `.env` file in the root of this project:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
```

*(See `.env.example` for reference. Never expose your service role key in frontend code).*

---

## 3. Running the Application Locally

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

Open the URL displayed in the terminal (typically `http://localhost:5173`).

---

## 4. Testing Live Real-Time Multi-Role Sync

1. **Window 1 (Trainer)**:
   - Go to `http://localhost:5173`.
   - Click **Register Account**, enter name e.g. "Kavya Menon", select role **Trainer**, enter email & password, and submit.
   - You will land on the **Trainer Dashboard**.

2. **Window 2 (Trainee - Incognito / Private Window)**:
   - Open an incognito browser window and navigate to `http://localhost:5173`.
   - Click **Register Account**, enter name e.g. "Aarav Sharma", select role **Trainee**, enter email & password, and submit.
   - You will land on the **Trainee Dashboard**.

3. **Observe Realtime Synchronization**:
   - In **Window 1 (Trainer)**: Click **Assign Assessment**, choose "Aarav Sharma" from the dropdown, choose a scenario, and click **Assign**.
   - Watch **Window 2 (Trainee)**: The assigned Day 1 assessment immediately appears on the screen in real time without refreshing!
   - In **Window 2 (Trainee)**: Edit code or load the reference fix, write a client update to Priya Menon, and click **Submit Assessment to Trainer**.
   - Watch **Window 1 (Trainer)**: The assessment count, status, and live audit feed immediately update in real time!
   - In **Window 1 (Trainer)**: Click **Review Dossier**, review code diff and rubric, confirm verdict, and click **Save Verdict & Sync**.
   - Watch **Window 2 (Trainee)**: The final verdict and trainer feedback update instantly!

---

## 5. Security & Row Level Security (RLS)

- **Trainee Isolation**: Trainees can only query and modify their own assessments and submissions (`trainee_id = auth.uid()`).
- **Trainer Authority**: Trainers have administrative access to manage contracts, assign assessments, and finalize verdicts.
- **Air-Gapped Keys**: All database interaction goes through Supabase's client with anon key + JWT; no secret keys are exposed.
