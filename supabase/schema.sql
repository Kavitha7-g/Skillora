-- ==============================================================================
-- SKILLORA PRODUCTION DATABASE SCHEMA (PostgreSQL / Supabase)
-- Enterprise Day 1 Readiness Platform for IT Associates
-- Includes: All 7 Core Tables + Audit Logs, Foreign Keys, RLS Policies, 
-- Triggers, Realtime Publications, and Default Seeds.
-- ==============================================================================

-- 1. EXTENSIONS
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. CUSTOM TYPES & ENUMS
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('trainer', 'trainee');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE assessment_status AS ENUM ('pending', 'in_progress', 'submitted', 'evaluated', 'retest_assigned');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE verdict_type AS ENUM ('DEPLOY', 'DEPLOY WITH TRAINING', 'ESCALATE TO TRAINER');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ==============================================================================
-- 3. TABLES DEFINITION (All 7 Core Tables + Activity Logs)
-- ==============================================================================

-- TABLE 1: PROFILES (Extends auth.users with role and profile metadata)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'trainee',
    avatar_initials TEXT NOT NULL DEFAULT 'SK',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- TABLE 2: CLIENT ACCOUNTS (Enterprise client profiles)
CREATE TABLE IF NOT EXISTS public.client_accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL UNIQUE,
    tier TEXT NOT NULL DEFAULT 'Tier-1 Enterprise',
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- TABLE 3: ACCOUNT CONTRACTS (Gating rules, tech stack, and thresholds)
CREATE TABLE IF NOT EXISTS public.account_contracts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    account_id UUID REFERENCES public.client_accounts(id) ON DELETE CASCADE,
    account_name TEXT NOT NULL,
    stack TEXT[] NOT NULL DEFAULT ARRAY['Java', 'Spring Boot', 'SQL'],
    critical_skills TEXT[] NOT NULL DEFAULT ARRAY['Java fundamentals', 'Spring Boot REST APIs', 'SQL joins'],
    non_critical_skills TEXT[] NOT NULL DEFAULT ARRAY['Git workflow', 'Unit testing', 'Logging & monitoring'],
    hidden_threshold INTEGER NOT NULL DEFAULT 80 CHECK (hidden_threshold BETWEEN 50 AND 100),
    rubric_threshold INTEGER NOT NULL DEFAULT 14 CHECK (rubric_threshold BETWEEN 8 AND 20),
    is_approved BOOLEAN NOT NULL DEFAULT false,
    approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    approved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- TABLE 4: SCENARIOS (Seeded Day 1 Production Bug Scenarios)
CREATE TABLE IF NOT EXISTS public.scenarios (
    id TEXT PRIMARY KEY,
    account_id UUID REFERENCES public.client_accounts(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    tag TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'Core',
    service TEXT NOT NULL,
    description TEXT NOT NULL,
    requirements TEXT[] NOT NULL,
    file_name TEXT NOT NULL,
    original_code TEXT NOT NULL,
    reference_code TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- TABLE 5: ASSESSMENTS (Assigned Assessments linking Trainee, Scenario and Contract)
CREATE TABLE IF NOT EXISTS public.assessments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    trainee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    trainer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    contract_id UUID REFERENCES public.account_contracts(id) ON DELETE SET NULL,
    scenario_id TEXT NOT NULL REFERENCES public.scenarios(id) ON DELETE RESTRICT,
    status assessment_status NOT NULL DEFAULT 'pending',
    current_step INTEGER NOT NULL DEFAULT 0,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    submitted_at TIMESTAMPTZ,
    evaluated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_assessments_trainee ON public.assessments(trainee_id);
CREATE INDEX IF NOT EXISTS idx_assessments_status ON public.assessments(status);

-- TABLE 6: ASSESSMENT SUBMISSIONS (Trainee code submission and client communication)
CREATE TABLE IF NOT EXISTS public.assessment_submissions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
    trainee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    submitted_code TEXT NOT NULL,
    is_changed BOOLEAN NOT NULL DEFAULT false,
    exact_fix BOOLEAN NOT NULL DEFAULT false,
    client_message TEXT NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_submissions_assessment ON public.assessment_submissions(assessment_id);

-- TABLE 7: ASSESSMENT RESULTS (Final verdicts, hidden tests, rubric scores and gaps)
CREATE TABLE IF NOT EXISTS public.assessment_results (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_id UUID NOT NULL UNIQUE REFERENCES public.assessments(id) ON DELETE CASCADE,
    trainee_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    hidden_pass_rate INTEGER NOT NULL DEFAULT 0,
    rubric_total INTEGER NOT NULL DEFAULT 0,
    rubric_scores JSONB NOT NULL DEFAULT '[]'::jsonb,
    critical_gaps TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    verdict verdict_type NOT NULL,
    trainer_feedback TEXT,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_results_trainee ON public.assessment_results(trainee_id);
CREATE INDEX IF NOT EXISTS idx_results_verdict ON public.assessment_results(verdict);

-- TABLE 8 (AUDIT): ACTIVITY LOGS (Chronological tamper-proof audit trail)
CREATE TABLE IF NOT EXISTS public.activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assessment_id UUID REFERENCES public.assessments(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    actor_name TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    title TEXT NOT NULL,
    detail TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs(created_at DESC);

-- ==============================================================================
-- 4. DATABASE TRIGGERS
-- ==============================================================================

-- Automatically create profile row when user signs up via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role, avatar_initials)
    VALUES (
        new.id,
        new.email,
        COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
        COALESCE((new.raw_user_meta_data->>'role')::public.user_role, 'trainee'::public.user_role),
        UPPER(SUBSTRING(COALESCE(new.raw_user_meta_data->>'full_name', 'SK') FROM 1 FOR 2))
    )
    ON CONFLICT (id) DO UPDATE SET
        full_name = EXCLUDED.full_name,
        role = EXCLUDED.role;
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account_contracts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if re-running
DROP POLICY IF EXISTS "Profiles readable by authenticated users" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Accounts readable by all authenticated" ON public.client_accounts;
DROP POLICY IF EXISTS "Accounts modifiable by trainers" ON public.client_accounts;
DROP POLICY IF EXISTS "Contracts readable by all authenticated" ON public.account_contracts;
DROP POLICY IF EXISTS "Contracts modifiable by trainers" ON public.account_contracts;
DROP POLICY IF EXISTS "Scenarios readable by all authenticated" ON public.scenarios;
DROP POLICY IF EXISTS "Scenarios modifiable by trainers" ON public.scenarios;
DROP POLICY IF EXISTS "Trainee can view own assessments" ON public.assessments;
DROP POLICY IF EXISTS "Trainee can update own assessment progress" ON public.assessments;
DROP POLICY IF EXISTS "Trainers can create assessments" ON public.assessments;
DROP POLICY IF EXISTS "Submissions viewable by trainee and trainer" ON public.assessment_submissions;
DROP POLICY IF EXISTS "Trainees can insert own submissions" ON public.assessment_submissions;
DROP POLICY IF EXISTS "Results viewable by trainee and trainer" ON public.assessment_results;
DROP POLICY IF EXISTS "Results manageable by trainers and trainees" ON public.assessment_results;
DROP POLICY IF EXISTS "Activity logs readable" ON public.activity_logs;
DROP POLICY IF EXISTS "Activity logs insertable" ON public.activity_logs;

-- Policies for profiles
CREATE POLICY "Profiles readable by authenticated users"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = id);

-- Policies for client_accounts
CREATE POLICY "Accounts readable by all authenticated"
    ON public.client_accounts FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Accounts modifiable by trainers"
    ON public.client_accounts FOR ALL
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

-- Policies for account_contracts
CREATE POLICY "Contracts readable by all authenticated"
    ON public.account_contracts FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Contracts modifiable by trainers"
    ON public.account_contracts FOR ALL
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

-- Policies for scenarios
CREATE POLICY "Scenarios readable by all authenticated"
    ON public.scenarios FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Scenarios modifiable by trainers"
    ON public.scenarios FOR ALL
    TO authenticated
    USING (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

-- Policies for assessments
CREATE POLICY "Trainee can view own assessments"
    ON public.assessments FOR SELECT
    TO authenticated
    USING (
        trainee_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

CREATE POLICY "Trainee can update own assessment progress"
    ON public.assessments FOR UPDATE
    TO authenticated
    USING (
        trainee_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

CREATE POLICY "Trainers can create assessments"
    ON public.assessments FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

-- Policies for assessment_submissions
CREATE POLICY "Submissions viewable by trainee and trainer"
    ON public.assessment_submissions FOR SELECT
    TO authenticated
    USING (
        trainee_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

CREATE POLICY "Trainees can insert own submissions"
    ON public.assessment_submissions FOR INSERT
    TO authenticated
    WITH CHECK (trainee_id = auth.uid());

-- Policies for assessment_results
CREATE POLICY "Results viewable by trainee and trainer"
    ON public.assessment_results FOR SELECT
    TO authenticated
    USING (
        trainee_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

CREATE POLICY "Results manageable by trainers and trainees"
    ON public.assessment_results FOR ALL
    TO authenticated
    USING (
        trainee_id = auth.uid() OR
        EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'trainer')
    );

-- Policies for activity_logs
CREATE POLICY "Activity logs readable"
    ON public.activity_logs FOR SELECT
    TO authenticated
    USING (true);

CREATE POLICY "Activity logs insertable"
    ON public.activity_logs FOR INSERT
    TO authenticated
    WITH CHECK (true);

-- ==============================================================================
-- 6. REPLICA IDENTITY (Required for Supabase Realtime Updates & Deletes)
-- ==============================================================================

ALTER TABLE public.assessments REPLICA IDENTITY FULL;
ALTER TABLE public.assessment_submissions REPLICA IDENTITY FULL;
ALTER TABLE public.assessment_results REPLICA IDENTITY FULL;
ALTER TABLE public.activity_logs REPLICA IDENTITY FULL;
ALTER TABLE public.account_contracts REPLICA IDENTITY FULL;

-- ==============================================================================
-- 7. REALTIME PUBLICATION CONFIGURATION
-- ==============================================================================

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.assessments;
EXCEPTION WHEN others THEN null;
END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.assessment_submissions;
EXCEPTION WHEN others THEN null;
END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.assessment_results;
EXCEPTION WHEN others THEN null;
END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.activity_logs;
EXCEPTION WHEN others THEN null;
END $$;

DO $$ BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.account_contracts;
EXCEPTION WHEN others THEN null;
END $$;

-- ==============================================================================
-- 8. INITIAL SEED DATA (Northwind Bank Account & 3 Standard Scenarios)
-- ==============================================================================

-- Seed Northwind Bank Account
INSERT INTO public.client_accounts (id, name, tier)
VALUES 
    ('a0000000-0000-0000-0000-000000000001', 'Northwind Bank', 'Tier-1 Core Banking')
ON CONFLICT (name) DO UPDATE SET tier = EXCLUDED.tier;

-- Seed Standard Northwind Bank Contract
INSERT INTO public.account_contracts (
    id, 
    account_id, 
    account_name, 
    stack, 
    critical_skills, 
    non_critical_skills, 
    hidden_threshold, 
    rubric_threshold, 
    is_approved
)
VALUES (
    'c0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
    'Northwind Bank',
    ARRAY['Java', 'Spring Boot', 'SQL'],
    ARRAY['Java fundamentals', 'Spring Boot REST APIs', 'SQL joins'],
    ARRAY['Git workflow', 'Unit testing', 'Logging & monitoring'],
    80,
    14,
    true
)
ON CONFLICT (id) DO NOTHING;

-- Seed Scenario 1: NullPointerException
INSERT INTO public.scenarios (
    id,
    account_id,
    title,
    tag,
    level,
    service,
    description,
    requirements,
    file_name,
    original_code,
    reference_code
)
VALUES
(
    'loan-null',
    'a0000000-0000-0000-0000-000000000001',
    'Loan eligibility returns a 500',
    'NullPointerException',
    'Core',
    'loan-eligibility-service',
    'A customer with no existing credit profile receives an HTTP 500 when checking loan eligibility. The endpoint should return a safe eligibility response and preserve the existing response contract.',
    ARRAY['Handle a missing credit profile without throwing', 'Keep the current response shape', 'Do not treat missing profile data as an automatic approval'],
    'LoanEligibilityService.java',
    E'public EligibilityResponse checkEligibility(Customer customer) {\n    CreditProfile profile = creditClient.findProfile(customer.getId());\n    int score = profile.getCreditScore();\n    boolean eligible = score >= 650;\n    return new EligibilityResponse(customer.getId(), eligible, score);\n}',
    E'public EligibilityResponse checkEligibility(Customer customer) {\n    CreditProfile profile = creditClient.findProfile(customer.getId());\n    if (profile == null) {\n        return new EligibilityResponse(customer.getId(), false, null);\n    }\n    Integer score = profile.getCreditScore();\n    boolean eligible = score != null && score >= 650;\n    return new EligibilityResponse(customer.getId(), eligible, score);\n}'
)
ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    tag = EXCLUDED.tag,
    description = EXCLUDED.description,
    requirements = EXCLUDED.requirements,
    file_name = EXCLUDED.file_name,
    original_code = EXCLUDED.original_code,
    reference_code = EXCLUDED.reference_code;

-- Seed Scenario 2: Off-by-one pagination
INSERT INTO public.scenarios (
    id,
    account_id,
    title,
    tag,
    level,
    service,
    description,
    requirements,
    file_name,
    original_code,
    reference_code
)
VALUES
(
    'pagination',
    'a0000000-0000-0000-0000-000000000001',
    'Transaction history skips the final record',
    'Off-by-one pagination',
    'Core',
    'transaction-query-service',
    'The last transaction disappears on pages where the result count is an exact multiple of the page size. Fix the page boundary calculation without changing the API\'s zero-based page index.',
    ARRAY['Use an exclusive end index', 'Return all records on exact page boundaries', 'Keep page indexes zero-based'],
    'TransactionPage.java',
    E'public List<Transaction> page(List<Transaction> rows, int page, int size) {\n    int start = page * size;\n    int end = Math.min(start + size - 1, rows.size());\n    return rows.subList(start, end);\n}',
    E'public List<Transaction> page(List<Transaction> rows, int page, int size) {\n    int start = page * size;\n    int end = Math.min(start + size, rows.size());\n    return rows.subList(start, end);\n}'
)
ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    tag = EXCLUDED.tag,
    description = EXCLUDED.description,
    requirements = EXCLUDED.requirements,
    file_name = EXCLUDED.file_name,
    original_code = EXCLUDED.original_code,
    reference_code = EXCLUDED.reference_code;

-- Seed Scenario 3: Incorrect SQL join
INSERT INTO public.scenarios (
    id,
    account_id,
    title,
    tag,
    level,
    service,
    description,
    requirements,
    file_name,
    original_code,
    reference_code
)
VALUES
(
    'sql-join',
    'a0000000-0000-0000-0000-000000000001',
    'Customer report duplicates accounts',
    'Incorrect SQL join',
    'Applied',
    'customer-reporting',
    'The monthly customer report duplicates balances because the join uses a non-unique customer name. Join on the stable customer identifier and preserve customers without transactions.',
    ARRAY['Join on customer_id', 'Keep customers with no transactions', 'Avoid duplicate customer rows'],
    'CustomerBalanceRepository.sql',
    E'SELECT c.customer_id, c.name, SUM(t.amount) AS balance\nFROM customers c\nJOIN transactions t\n  ON c.name = t.customer_name\nGROUP BY c.customer_id, c.name;',
    E'SELECT c.customer_id, c.name, COALESCE(SUM(t.amount), 0) AS balance\nFROM customers c\nLEFT JOIN transactions t\n  ON c.customer_id = t.customer_id\nGROUP BY c.customer_id, c.name;'
)
ON CONFLICT (id) DO UPDATE SET
    title = EXCLUDED.title,
    tag = EXCLUDED.tag,
    description = EXCLUDED.description,
    requirements = EXCLUDED.requirements,
    file_name = EXCLUDED.file_name,
    original_code = EXCLUDED.original_code,
    reference_code = EXCLUDED.reference_code;
