export const accountSeed = {
  name: "Northwind Bank",
  stack: ["Java", "Spring Boot", "SQL"],
  critical: ["Java fundamentals", "Spring Boot REST APIs", "SQL joins"],
  nonCritical: ["Git workflow", "Unit testing", "Logging & monitoring"],
  hiddenThreshold: 80,
  rubricThreshold: 14
};

export const scenarios = [
  {
    id: "loan-null",
    title: "Loan eligibility returns a 500",
    tag: "NullPointerException",
    level: "Core",
    service: "loan-eligibility-service",
    description: "A customer with no existing credit profile receives an HTTP 500 when checking loan eligibility. The endpoint should return a safe eligibility response and preserve the existing response contract.",
    requirements: ["Handle a missing credit profile without throwing", "Keep the current response shape", "Do not treat missing profile data as an automatic approval"],
    file: "LoanEligibilityService.java",
    original: `public EligibilityResponse checkEligibility(Customer customer) {\n    CreditProfile profile = creditClient.findProfile(customer.getId());\n    int score = profile.getCreditScore();\n    boolean eligible = score >= 650;\n    return new EligibilityResponse(customer.getId(), eligible, score);\n}`,
    reference: `public EligibilityResponse checkEligibility(Customer customer) {\n    CreditProfile profile = creditClient.findProfile(customer.getId());\n    if (profile == null) {\n        return new EligibilityResponse(customer.getId(), false, null);\n    }\n    Integer score = profile.getCreditScore();\n    boolean eligible = score != null && score >= 650;\n    return new EligibilityResponse(customer.getId(), eligible, score);\n}`
  },
  {
    id: "pagination",
    title: "Transaction history skips the final record",
    tag: "Off-by-one pagination",
    level: "Core",
    service: "transaction-query-service",
    description: "The last transaction disappears on pages where the result count is an exact multiple of the page size. Fix the page boundary calculation without changing the API's zero-based page index.",
    requirements: ["Use an exclusive end index", "Return all records on exact page boundaries", "Keep page indexes zero-based"],
    file: "TransactionPage.java",
    original: `public List<Transaction> page(List<Transaction> rows, int page, int size) {\n    int start = page * size;\n    int end = Math.min(start + size - 1, rows.size());\n    return rows.subList(start, end);\n}`,
    reference: `public List<Transaction> page(List<Transaction> rows, int page, int size) {\n    int start = page * size;\n    int end = Math.min(start + size, rows.size());\n    return rows.subList(start, end);\n}`
  },
  {
    id: "sql-join",
    title: "Customer report duplicates accounts",
    tag: "Incorrect SQL join",
    level: "Applied",
    service: "customer-reporting",
    description: "The monthly customer report duplicates balances because the join uses a non-unique customer name. Join on the stable customer identifier and preserve customers without transactions.",
    requirements: ["Join on customer_id", "Keep customers with no transactions", "Avoid duplicate customer rows"],
    file: "CustomerBalanceRepository.sql",
    original: `SELECT c.customer_id, c.name, SUM(t.amount) AS balance\nFROM customers c\nJOIN transactions t\n  ON c.name = t.customer_name\nGROUP BY c.customer_id, c.name;`,
    reference: `SELECT c.customer_id, c.name, COALESCE(SUM(t.amount), 0) AS balance\nFROM customers c\nLEFT JOIN transactions t\n  ON c.customer_id = t.customer_id\nGROUP BY c.customer_id, c.name;`
  }
];

export const associates = [
  ["Aarav Menon","DEPLOY",[], "20 Nov 2026"],
  ["Diya Sharma","DEPLOY WITH TRAINING",["Unit testing"], "20 Nov 2026"],
  ["Rohan Iyer","ESCALATE TO TRAINER",["SQL joins","Spring Boot REST APIs"], "19 Nov 2026"],
  ["Meera Nair","DEPLOY",[], "19 Nov 2026"],
  ["Ishaan Patel","DEPLOY WITH TRAINING",["Git workflow"], "18 Nov 2026"],
  ["Ananya Rao","ESCALATE TO TRAINER",["Java fundamentals"], "18 Nov 2026"],
  ["Kabir Das","DEPLOY WITH TRAINING",["Logging & monitoring"], "17 Nov 2026"],
  ["Sana Khan","DEPLOY",[], "17 Nov 2026"],
  ["Vikram Reddy","ESCALATE TO TRAINER",["SQL joins"], "16 Nov 2026"],
  ["Nila Krishnan","DEPLOY WITH TRAINING",["Unit testing","Git workflow"], "16 Nov 2026"]
].map((r,i)=>({id:i+1,name:r[0],account:"Northwind Bank",verdict:r[1],gaps:r[2],last:r[3]}));

export const initialRubric = [
  {name:"Clarity",score:4,reason:"The update explains the issue in direct, readable language."},
  {name:"Accuracy",score:4,reason:"The technical status is consistent with the work completed."},
  {name:"Tone",score:5,reason:"Professional, calm and appropriate for a client stakeholder."},
  {name:"Next steps",score:3,reason:"A validation step is named, but ownership and timing could be more explicit."}
];
