-- ==============================================================================
-- SKILLORA SEED DATA (Supabase / PostgreSQL)
-- Seeds standard Day 1 scenarios and Northwind Bank account contract
-- ==============================================================================

-- 1. Insert Initial Client Account
INSERT INTO public.client_accounts (id, name, tier)
VALUES 
    ('a0000000-0000-0000-0000-000000000001', 'Northwind Bank', 'Tier-1 Core Banking')
ON CONFLICT (name) DO UPDATE SET tier = EXCLUDED.tier;

-- 2. Insert Standard Account Contract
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

-- 3. Insert the 3 Standard Production Day 1 Scenarios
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
),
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
),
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
