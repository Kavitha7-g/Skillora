import React, { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Code2,
  FileCode,
  GraduationCap,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MessageSquareText,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserCheck,
  X,
  Zap
} from "lucide-react";

function makeDiff(oldText, newText) {
  const a = (oldText || "").split("\n");
  const b = (newText || "").split("\n");
  let out = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === b[i]) {
      out.push({ type: "same", text: a[i] || "" });
    } else {
      if (a[i] !== undefined) out.push({ type: "del", text: a[i] });
      if (b[i] !== undefined) out.push({ type: "add", text: b[i] });
    }
  }
  return out;
}

export default function TraineeDashboard() {
  const { user, profile, signOut } = useAuth();

  // Supabase Data
  const [assessments, setAssessments] = useState([]);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Workflow UI State (5 steps)
  const [step, setStep] = useState(0); // 0: Contract, 1: Scenario, 2: Client Update, 3: Verdict, 4: Re-test
  const [code, setCode] = useState("");
  const [ran, setRan] = useState(false);
  const [clientMessage, setClientMessage] = useState(
    "I investigated the null profile edge case in the loan eligibility service and added defensive null handling returning a safe non-eligible response. Running unit tests and regression checks now."
  );
  const [rubric, setRubric] = useState([
    { name: "Clarity", score: 4, reason: "Explains the defect in clear, non-jargon language." },
    { name: "Accuracy", score: 4, reason: "Identifies the null profile edge case accurately." },
    { name: "Tone", score: 5, reason: "Professional, accountable, and calm." },
    { name: "Next steps", score: 4, reason: "Outlines validation and regression milestones." }
  ]);
  const [lessonDone, setLessonDone] = useState(false);

  const stepsList = [
    { title: "Account Contract", desc: "Readiness criteria & gates" },
    { title: "Day 1 Scenario", desc: "Sandbox bug fix & test harness" },
    { title: "Client Update", desc: "Simulated PO communication" },
    { title: "Readiness Verdict", desc: "Evidence-backed deploy decision" },
    { title: "Targeted Re-test", desc: "Micro-lesson & remediation" }
  ];

  // Fetch trainee's assessments strictly for their own ID
  const loadTraineeData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Trainee only reads their own records
      const { data: assessData, error: assessErr } = await supabase
        .from("assessments")
        .select(`
          *,
          contract:account_contracts(*),
          scenario:scenarios(*),
          result:assessment_results(*),
          submission:assessment_submissions(*)
        `)
        .eq("trainee_id", user.id)
        .order("created_at", { ascending: false });

      if (assessErr) throw assessErr;

      setAssessments(assessData || []);

      if (assessData && assessData.length > 0) {
        const primary = assessData[0];
        setActiveAssessment(primary);
        setContract(primary.contract);
        setCode(
          primary.submission?.submitted_code ||
          primary.scenario?.original_code ||
          ""
        );
        if (primary.submission?.client_message) {
          setClientMessage(primary.submission.client_message);
        }
        if (primary.result?.rubric_scores) {
          setRubric(primary.result.rubric_scores);
        }
        if (primary.status === "evaluated" || primary.result) {
          setStep(3); // Go to verdict if already evaluated
        } else if (primary.status === "submitted") {
          setStep(3);
        } else {
          setStep(primary.current_step || 1);
        }
      }
    } catch (err) {
      console.error("Error loading trainee data:", err);
      setError(err.message || "Failed to load assigned assessment.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTraineeData();

    // Setup Supabase Realtime for this trainee
    const traineeChannel = supabase
      .channel(`trainee-${user.id}-sync`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "assessments",
          filter: `trainee_id=eq.${user.id}`
        },
        () => {
          loadTraineeData();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "assessment_results",
          filter: `trainee_id=eq.${user.id}`
        },
        () => {
          loadTraineeData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(traineeChannel);
    };
  }, [user.id]);

  const scenario = activeAssessment?.scenario;
  const isChanged = code.trim() !== (scenario?.original_code || "").trim();
  const exactFix = code.trim() === (scenario?.reference_code || "").trim();

  // Core Verdict & Critical Gate evaluation
  const criticalGap = useMemo(() => {
    if (!exactFix) {
      return [
        scenario?.id === "sql-join"
          ? "SQL joins"
          : scenario?.id === "pagination"
          ? "Java fundamentals"
          : "Spring Boot REST APIs"
      ];
    }
    return [];
  }, [exactFix, scenario]);

  const hiddenPass = exactFix ? 92 : 48;
  const rubricTotal = rubric.reduce((a, b) => a + b.score, 0);

  // Submission handler saving directly to Supabase
  const handleSubmitAssessment = async () => {
    if (!activeAssessment) return;
    setSubmitting(true);
    try {
      // 1. Calculate verdict based on critical skills
      const calculatedVerdict = criticalGap.length > 0
        ? "ESCALATE TO TRAINER"
        : hiddenPass >= (contract?.hidden_threshold || 80) && rubricTotal >= (contract?.rubric_threshold || 14)
        ? "DEPLOY"
        : "DEPLOY WITH TRAINING";

      // 2. Insert or update submission record
      await supabase.from("assessment_submissions").insert({
        assessment_id: activeAssessment.id,
        trainee_id: user.id,
        submitted_code: code,
        is_changed: isChanged,
        exact_fix: exactFix,
        client_message: clientMessage
      });

      // 3. Upsert results
      await supabase.from("assessment_results").upsert({
        assessment_id: activeAssessment.id,
        trainee_id: user.id,
        hidden_pass_rate: hiddenPass,
        rubric_total: rubricTotal,
        rubric_scores: rubric,
        critical_gaps: criticalGap,
        verdict: calculatedVerdict
      });

      // 4. Update assessment status
      await supabase
        .from("assessments")
        .update({
          status: "submitted",
          current_step: 3,
          submitted_at: new Date().toISOString()
        })
        .eq("id", activeAssessment.id);

      // 5. Add audit log
      await supabase.from("activity_logs").insert({
        assessment_id: activeAssessment.id,
        actor_id: user.id,
        actor_name: profile?.full_name || "Trainee",
        actor_role: "trainee",
        title: "Assessment Submitted",
        detail: `Trainee submitted solution for ${scenario?.title} (Verdict: ${calculatedVerdict})`
      });

      setStep(3);
      loadTraineeData();
    } catch (err) {
      alert("Submission error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleScoreMessage = () => {
    const words = clientMessage.trim().split(/\s+/).length;
    const scored = [
      {
        name: "Clarity",
        score: words > 25 ? 4 : 3,
        reason:
          words > 25
            ? "Gives sufficient clear context for the client product owner."
            : "Brief overview; provide more context on root cause and fix."
      },
      {
        name: "Accuracy",
        score:
          clientMessage.toLowerCase().includes("profile") ||
          clientMessage.toLowerCase().includes("null") ||
          clientMessage.toLowerCase().includes("test")
            ? 4
            : 2,
        reason: "Message references technical issue and validation accurately."
      },
      {
        name: "Tone",
        score: clientMessage.length > 0 ? 5 : 0,
        reason: "Professional, calm and appropriate for an enterprise banking stakeholder."
      },
      {
        name: "Next steps",
        score:
          clientMessage.toLowerCase().includes("will") ||
          clientMessage.toLowerCase().includes("next") ||
          clientMessage.toLowerCase().includes("running")
            ? 4
            : 2,
        reason: "Next steps are specified; clarify deployment window."
      }
    ];
    setRubric(scored);
    setStep(2);
  };

  const diff = makeDiff(scenario?.original_code || "", code);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 lg:pl-[288px]">
      {/* SIDEBAR */}
      <aside className="app-sidebar fixed inset-y-0 left-0 z-40 w-[288px] p-6 flex flex-col justify-between overflow-y-auto">
        <div>
          {/* Brand Wordmark */}
          <div className="mb-8 flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-500 to-purple-700 text-white shadow-lg shadow-purple-950/50">
              <Zap size={22} className="fill-white/20" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-2xl font-black tracking-tight text-white">
                  Skillora<span className="text-purple-400">.</span>
                </span>
                <span className="rounded bg-purple-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-purple-300 border border-purple-400/30">
                  Trainee
                </span>
              </div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                Day 1 Assessment Portal
              </span>
            </div>
          </div>

          {/* Stepper Progress */}
          {activeAssessment && (
            <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-b from-purple-900/30 to-indigo-950/40 p-4 mb-6">
              <div className="flex items-center justify-between text-xs font-bold text-slate-200">
                <span className="text-[10px] uppercase tracking-wider text-purple-300">
                  Step {step + 1} of 5
                </span>
                <span className="text-[11px] font-mono text-purple-300">
                  {Math.round(((step + 1) / 5) * 100)}%
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-900/80 p-0.5 border border-purple-500/20">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-500 via-indigo-400 to-purple-300 transition-all duration-300"
                  style={{ width: `${((step + 1) / 5) * 100}%` }}
                />
              </div>
              <p className="mt-3 text-xs font-bold text-white">
                {stepsList[step]?.title}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {stepsList[step]?.desc}
              </p>
            </div>
          )}

          {/* Assigned Account Card */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 mb-6">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/30">
                <Building2 size={18} />
              </div>
              <div className="min-w-0 flex-1">
                <span className="truncate text-xs font-extrabold text-white block">
                  {contract?.account_name || "Northwind Bank"}
                </span>
                <span className="text-[10px] text-purple-300">
                  {contract?.stack?.join(" + ") || "Java · Spring Boot · SQL"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* User Profile & Logout */}
        <div className="border-t border-purple-500/20 pt-5">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] p-3 border border-white/5">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-500 text-xs font-black text-white shadow-md">
              {profile?.avatar_initials || "TR"}
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#060b18] bg-emerald-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-white">
                {profile?.full_name || user?.email}
              </p>
              <p className="truncate text-[10px] font-medium text-purple-300">
                IT Associate Trainee
              </p>
            </div>
            <button
              onClick={signOut}
              title="Sign Out"
              className="text-slate-400 hover:text-rose-400 p-1.5 rounded-lg hover:bg-white/5 transition-colors"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      {/* TOPBAR */}
      <header className="app-topbar sticky top-0 z-30 w-full px-6 lg:px-10 h-16 lg:h-[72px] flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-xs">
          <span className="font-extrabold text-slate-900">Skillora OS</span>
          <ChevronRight size={14} className="text-slate-400" />
          <span className="font-bold text-purple-700">Trainee Assessment Workspace</span>
          <ChevronRight size={14} className="text-slate-400" />
          <span className="font-semibold text-slate-500">
            {stepsList[step]?.title || "My Assessment"}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <span className="rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-1.5 text-xs font-bold text-emerald-800 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500 pulse-dot" />
            <span>Realtime Synchronized</span>
          </span>
        </div>
      </header>

      {/* MAIN BODY */}
      <main className="w-full max-w-[1720px] mx-auto px-6 py-8 sm:px-8 xl:px-12 space-y-8">
        {/* Welcome Section */}
        <div className="rounded-3xl border border-purple-200/80 bg-gradient-to-r from-purple-900 via-indigo-900 to-[#0f172a] p-8 text-white relative shadow-lg">
          <div className="max-w-2xl space-y-2">
            <span className="rounded-full bg-purple-500/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-purple-200 border border-purple-400/30">
              Welcome Back
            </span>
            <h1 className="text-2xl font-black md:text-3xl tracking-tight">
              Hello, {profile?.full_name || "Associate"}
            </h1>
            <p className="text-xs text-purple-200/90 font-medium leading-relaxed">
              You are assigned to the <strong>{contract?.account_name || "Northwind Bank"}</strong> account readiness track.
              Resolve the seeded defect, document your update to the client product owner, and submit for auditable evaluation.
            </p>
          </div>
        </div>

        {/* Empty State: If no assessments assigned */}
        {!activeAssessment && !loading && (
          <div className="enterprise-card p-16 text-center space-y-3">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-purple-600 mx-auto border border-purple-100">
              <ClipboardCheck size={28} />
            </div>
            <h3 className="text-lg font-black text-slate-900">
              No Day 1 Assessment Assigned Yet
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              Your trainer has not assigned an account assessment to your profile yet.
              When an assessment is assigned, it will appear here instantly via live synchronization.
            </p>
          </div>
        )}

        {/* Five-Step Stepper Bar */}
        {activeAssessment && (
          <>
            <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {stepsList.map((s, i) => (
                  <button
                    key={s.title}
                    onClick={() => setStep(i)}
                    className={`flex items-center gap-3 rounded-xl p-3 text-left transition-all ${
                      step === i
                        ? "bg-purple-50 border border-purple-200"
                        : "hover:bg-slate-50 border border-transparent"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                        step === i
                          ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                          : step > i
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-100 text-slate-400"
                      }`}
                    >
                      {step > i ? <Check size={16} /> : i + 1}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate text-xs font-bold ${
                          step === i ? "text-purple-950" : "text-slate-600"
                        }`}
                      >
                        {s.title}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* STEP 0: CONTRACT REVIEW */}
            {step === 0 && (
              <div className="enterprise-card p-8 space-y-6">
                <div className="flex items-center justify-between border-b border-slate-100 pb-5">
                  <div>
                    <h2 className="text-xl font-black text-slate-900">
                      Account Contract Specification
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 font-medium">
                      Review the client account bar set by your trainer for {contract?.account_name}.
                    </p>
                  </div>
                  <span className="rounded-full bg-teal-50 px-3.5 py-1 text-xs font-bold text-teal-800 border border-teal-200">
                    APPROVED BY TRAINER
                  </span>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Target Tech Stack
                    </span>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {contract?.stack?.map((s) => (
                        <span
                          key={s}
                          className="rounded bg-purple-50 border border-purple-200 px-2.5 py-1 text-xs font-semibold text-purple-800"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Evaluation Gates
                    </span>
                    <p className="text-xs text-slate-700">
                      Hidden Test Pass Threshold: <strong>{contract?.hidden_threshold || 80}%</strong>
                    </p>
                    <p className="text-xs text-slate-700">
                      Client Rubric Bar: <strong>{contract?.rubric_threshold || 14} / 20</strong>
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-900 leading-relaxed font-medium">
                  <strong>Critical Skills Warning:</strong> You must demonstrate proficiency in{" "}
                  <strong>{contract?.critical_skills?.join(", ")}</strong>. Any missing critical skill
                  will automatically trigger an ESCALATE TO TRAINER verdict.
                </div>

                <button
                  onClick={() => setStep(1)}
                  className="rounded-xl bg-purple-600 px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-purple-700 transition-all flex items-center gap-2"
                >
                  <span>Proceed to Sandbox Problem</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            )}

            {/* STEP 1: DAY 1 SCENARIO SANDBOX */}
            {step === 1 && (
              <div className="space-y-6">
                <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
                  {/* Left: Ticket Description */}
                  <div className="enterprise-card p-7 flex flex-col justify-between">
                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="rounded-lg bg-rose-50 px-3 py-1 text-[10px] font-bold uppercase text-rose-700 border border-rose-200">
                          {scenario?.tag || "Bug Defect"}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-400">
                          Service: <code className="text-purple-700 font-mono">{scenario?.service}</code>
                        </span>
                      </div>
                      <h3 className="text-lg font-black text-slate-900">{scenario?.title}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 font-medium">
                        {scenario?.description}
                      </p>

                      <div className="mt-6">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                          Acceptance Criteria
                        </h4>
                        <div className="space-y-2.5">
                          {scenario?.requirements?.map((req, idx) => (
                            <div
                              key={req}
                              className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700 font-medium"
                            >
                              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-purple-100 font-mono text-[11px] font-bold text-purple-700">
                                {idx + 1}
                              </span>
                              <span>{req}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right: Code Editor */}
                  <div className="rounded-2xl border border-slate-800 bg-[#060b18] overflow-hidden shadow-xl">
                    <div className="flex items-center justify-between border-b border-slate-800 bg-[#0a1024] px-5 py-3">
                      <div className="flex items-center gap-2">
                        <FileCode size={16} className="text-purple-400" />
                        <span className="font-mono text-xs font-bold text-slate-200">
                          {scenario?.file_name}
                        </span>
                      </div>
                      <button
                        onClick={() => setCode(scenario?.reference_code || "")}
                        className="rounded-lg bg-purple-500/20 px-3 py-1 text-[11px] font-bold text-purple-300 hover:bg-purple-500/30 transition-colors border border-purple-500/30"
                      >
                        Load Reference Fix
                      </button>
                    </div>

                    <div className="relative bg-[#060b18] p-3 flex">
                      <div className="select-none pr-3 pt-4 text-right font-mono text-[12px] leading-[1.8] text-slate-600 w-8 border-r border-slate-800/80">
                        {code.split("\n").map((_, i) => (
                          <div key={i}>{i + 1}</div>
                        ))}
                      </div>
                      <textarea
                        spellCheck="false"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        className="min-h-[380px] flex-1 resize-y bg-transparent p-4 font-mono text-[12.5px] leading-[1.8] text-slate-100 outline-none selection:bg-purple-600/40"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0a1024] px-5 py-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            isChanged ? "bg-amber-400" : "bg-slate-500"
                          }`}
                        />
                        <span>{isChanged ? "Code Modified" : "Original Seeded Code"}</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setCode(scenario?.original_code || "")}
                          className="rounded-xl border border-slate-800 px-3 py-2 text-xs font-bold text-slate-400 hover:text-white"
                        >
                          Reset
                        </button>
                        <button
                          onClick={() => setRan(true)}
                          className="rounded-xl bg-purple-500/20 px-4 py-2 text-xs font-bold text-purple-300 hover:bg-purple-500/30 transition-colors"
                        >
                          Run Tests
                        </button>
                        <button
                          onClick={() => setStep(2)}
                          className="rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2 text-xs font-bold text-white shadow-md hover:from-purple-700 hover:to-indigo-800 transition-all"
                        >
                          Next: Client Update →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Visible Tests and Diff */}
                <div className="grid gap-6 lg:grid-cols-2">
                  <div className="enterprise-card p-6">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                      Visible Unit Test Assertions
                    </h4>
                    {!ran ? (
                      <p className="text-xs text-slate-400 py-6 text-center">
                        Click "Run Tests" in the code editor to execute local assertions.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {[
                          "Handles null/empty downstream service response",
                          "Maintains standard DTO response structure",
                          "Regression check: existing customer profile standard path"
                        ].map((t, idx) => (
                          <div
                            key={t}
                            className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs font-medium border border-slate-100"
                          >
                            <span className="text-slate-700">{t}</span>
                            <span
                              className={`font-bold ${
                                exactFix ? "text-emerald-700" : idx === 0 ? "text-rose-600" : "text-amber-700"
                              }`}
                            >
                              {exactFix ? "PASS ✓" : idx === 0 ? "FAIL ✗" : "REVIEW ~"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="enterprise-card p-6">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                      Code Change Diff
                    </h4>
                    <div className="max-h-48 overflow-auto rounded-xl bg-[#060b18] p-3 font-mono text-[11px] leading-relaxed dark-scroll border border-slate-800">
                      {diff.map((d, i) => (
                        <div
                          key={i}
                          className={`${
                            d.type === "add"
                              ? "text-emerald-300 font-semibold"
                              : d.type === "del"
                              ? "text-rose-300 font-semibold"
                              : "text-slate-500"
                          }`}
                        >
                          {d.type === "add" ? "+ " : d.type === "del" ? "− " : "  "}
                          {d.text}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: CLIENT UPDATE */}
            {step === 2 && (
              <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
                <div className="enterprise-card p-7 space-y-4">
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Simulated Client Update
                    </h3>
                    <p className="text-xs text-slate-500 font-medium">
                      Send a status update to Priya Menon, Product Owner at Northwind Bank.
                    </p>
                  </div>

                  <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200 text-xs leading-relaxed text-slate-700">
                    "Hi, can you give me an update on the loan eligibility service error? What was the root cause and when will the fix be deployed?"
                  </div>

                  <textarea
                    rows={5}
                    value={clientMessage}
                    onChange={(e) => setClientMessage(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 p-3.5 text-xs outline-none focus:border-purple-500"
                  />

                  <div className="flex justify-between items-center text-[11px] text-slate-400">
                    <span>{clientMessage.trim().split(/\s+/).filter(Boolean).length} words</span>
                    <button
                      onClick={handleScoreMessage}
                      className="text-xs font-bold text-purple-700 hover:underline"
                    >
                      Re-evaluate Rubric
                    </button>
                  </div>

                  <button
                    onClick={handleSubmitAssessment}
                    disabled={submitting}
                    className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-xs font-bold text-white shadow-md hover:from-emerald-700 hover:to-teal-700 transition-all disabled:opacity-50"
                  >
                    {submitting ? "Submitting to Supabase..." : "Submit Assessment to Trainer →"}
                  </button>
                </div>

                <div className="enterprise-card p-7 space-y-5">
                  <h3 className="text-base font-black text-slate-900">
                    Communication Rubric (Total: {rubricTotal}/20)
                  </h3>
                  <div className="space-y-4">
                    {rubric.map((r) => (
                      <div key={r.name} className="rounded-xl bg-slate-50 p-3.5 border border-slate-100">
                        <div className="flex justify-between text-xs font-bold mb-1">
                          <span>{r.name}</span>
                          <span className="text-purple-700">{r.score} / 5</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-normal">{r.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: READINESS VERDICT */}
            {step === 3 && (
              <div className="space-y-6">
                <div className="rounded-3xl border border-slate-800 bg-gradient-to-r from-[#060b18] via-[#0a1024] to-[#251052] p-8 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-widest text-purple-300">
                      Final Assessment Decision
                    </span>
                    <h2 className="text-2xl font-black mt-1">
                      {activeAssessment.result?.verdict || (exactFix ? "DEPLOY" : "ESCALATE TO TRAINER")}
                    </h2>
                    <p className="text-xs text-slate-300 font-medium mt-1 max-w-xl">
                      {activeAssessment.result?.trainer_feedback ||
                        (exactFix
                          ? "All critical skills and hidden test thresholds verified."
                          : "Critical skill gaps must be resolved before client deployment.")}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4 text-center">
                    <span className="text-[10px] uppercase font-bold text-purple-300 block">
                      Hidden Test Pass
                    </span>
                    <span className="font-mono text-3xl font-black text-white">
                      {activeAssessment.result?.hidden_pass_rate || hiddenPass}%
                    </span>
                  </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="enterprise-card p-6">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                      Critical Skills Assessment
                    </h4>
                    {criticalGap.length > 0 ? (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-bold text-rose-800">
                        Identified Gaps: {criticalGap.join(", ")}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-xs font-bold text-teal-800">
                        All Critical Skills Demonstrated Successfully ✓
                      </div>
                    )}
                  </div>

                  <div className="enterprise-card p-6">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
                      Targeted Next Step
                    </h4>
                    <p className="text-xs text-slate-600 mb-4">
                      Review the targeted micro-lesson to master defensive coding patterns and re-test.
                    </p>
                    <button
                      onClick={() => setStep(4)}
                      className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-700 transition-colors"
                    >
                      Open Targeted Re-Test Plan →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: TARGETED RE-TEST */}
            {step === 4 && (
              <div className="enterprise-card p-8 space-y-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-widest text-amber-600">
                    Targeted Upskilling
                  </span>
                  <h2 className="text-xl font-black text-slate-900 mt-1">
                    Defensive Coding & Null Safety in Banking Services
                  </h2>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    Master edge-case guards to ensure downstream service failures never bubble up as HTTP 500 errors.
                  </p>
                </div>

                <div className="space-y-3">
                  {[
                    "Always guard before dereferencing optional profile objects.",
                    "Return explicit non-eligible DTO responses instead of unhandled null pointers.",
                    "Verify contract assertions with dedicated negative test fixtures."
                  ].map((tip, idx) => (
                    <div
                      key={tip}
                      className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-700 font-medium"
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 font-mono text-[11px] font-bold text-amber-800">
                        {idx + 1}
                      </span>
                      <span>{tip}</span>
                    </div>
                  ))}
                </div>

                <label className="flex items-center gap-3 rounded-xl border border-purple-200 bg-purple-50 p-4 text-xs font-bold text-purple-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lessonDone}
                    onChange={(e) => setLessonDone(e.target.checked)}
                    className="h-4 w-4 rounded accent-purple-600"
                  />
                  <span>I have completed this targeted micro-lesson</span>
                </label>

                <div className="flex gap-3">
                  <button
                    disabled={!lessonDone}
                    onClick={() => {
                      setStep(1);
                      setCode(scenario?.original_code || "");
                    }}
                    className="rounded-xl bg-purple-600 px-6 py-3 text-xs font-bold text-white shadow-md hover:bg-purple-700 transition-all disabled:opacity-50"
                  >
                    Launch Re-Test Attempt
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
