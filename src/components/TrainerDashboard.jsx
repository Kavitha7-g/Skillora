import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Code2,
  FileCode,
  Filter,
  GraduationCap,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  MessageSquareText,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  UserCheck,
  Users,
  X,
  Zap
} from "lucide-react";

export default function TrainerDashboard() {
  const { user, profile, signOut } = useAuth();

  // Data states loaded from Supabase
  const [trainees, setTrainees] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [scenarios, setScenarios] = useState([]);
  const [activityLogs, setActivityLogs] = useState([]);

  // UI state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "contract"
  const [search, setSearch] = useState("");
  const [filterVerdict, setFilterVerdict] = useState("ALL");

  // Modals
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedTraineeId, setSelectedTraineeId] = useState("");
  const [selectedScenarioId, setSelectedScenarioId] = useState("");
  const [selectedContractId, setSelectedContractId] = useState("");
  const [assigning, setAssigning] = useState(false);

  // Review Dossier Modal
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [activeAssessment, setActiveAssessment] = useState(null);
  const [reviewVerdict, setReviewVerdict] = useState("DEPLOY");
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [updatingReview, setUpdatingReview] = useState(false);

  // Contract Approval
  const [contractApprovalSuccess, setContractApprovalSuccess] = useState(false);

  // Fetch all live records from Supabase
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError(null);

      // 1. Fetch Trainee Profiles
      const { data: traineesData, error: traineesErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("role", "trainee")
        .order("created_at", { ascending: false });

      if (traineesErr) throw traineesErr;
      setTrainees(traineesData || []);

      // 2. Fetch Assessments with joined relations
      const { data: assessmentsData, error: assessErr } = await supabase
        .from("assessments")
        .select(`
          *,
          trainee:profiles!trainee_id(*),
          contract:account_contracts(*),
          scenario:scenarios(*),
          result:assessment_results(*),
          submission:assessment_submissions(*)
        `)
        .order("created_at", { ascending: false });

      if (assessErr) throw assessErr;
      setAssessments(assessmentsData || []);

      // 3. Fetch Contracts
      const { data: contractsData, error: contractsErr } = await supabase
        .from("account_contracts")
        .select("*")
        .order("created_at", { ascending: false });

      if (contractsErr) throw contractsErr;
      setContracts(contractsData || []);
      if (contractsData?.length > 0 && !selectedContractId) {
        setSelectedContractId(contractsData[0].id);
      }

      // 4. Fetch Scenarios
      const { data: scenariosData, error: scenariosErr } = await supabase
        .from("scenarios")
        .select("*")
        .order("created_at", { ascending: true });

      if (scenariosErr) throw scenariosErr;
      setScenarios(scenariosData || []);
      if (scenariosData?.length > 0 && !selectedScenarioId) {
        setSelectedScenarioId(scenariosData[0].id);
      }

      // 5. Fetch Activity Logs
      const { data: logsData, error: logsErr } = await supabase
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);

      if (logsErr) throw logsErr;
      setActivityLogs(logsData || []);
    } catch (err) {
      console.error("Error loading trainer dashboard:", err);
      setError(err.message || "Failed to load dashboard data from Supabase.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();

    // Setup Supabase Realtime subscriptions
    const assessmentsChannel = supabase
      .channel("trainer-assessments-sync")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "assessments" },
        () => {
          loadDashboardData();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "assessment_submissions" },
        () => {
          loadDashboardData();
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "assessment_results" },
        () => {
          loadDashboardData();
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "activity_logs" },
        (payload) => {
          setActivityLogs((prev) => [payload.new, ...prev.slice(0, 19)]);
        }
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "profiles" },
        (payload) => {
          if (payload.new.role === "trainee") {
            setTrainees((prev) => [payload.new, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(assessmentsChannel);
    };
  }, []);

  // Compute live statistics from actual database records
  const totalTrainees = trainees.length;
  const assessedAssessments = assessments.filter(
    (a) => a.status === "evaluated" || a.result
  );
  const assessedCount = assessedAssessments.length;
  const pendingCount = assessments.filter(
    (a) => a.status === "pending" || a.status === "in_progress" || a.status === "submitted"
  ).length;

  const deployCount = assessments.filter(
    (a) => a.result?.verdict === "DEPLOY"
  ).length;
  const deployWithTrainingCount = assessments.filter(
    (a) => a.result?.verdict === "DEPLOY WITH TRAINING"
  ).length;
  const escalateCount = assessments.filter(
    (a) => a.result?.verdict === "ESCALATE TO TRAINER"
  ).length;

  // Filtered assessments list for directory table
  const filteredAssessments = assessments.filter((a) => {
    const traineeName = a.trainee?.full_name || "Unknown";
    const accountName = a.contract?.account_name || "Northwind Bank";
    const verdict = a.result?.verdict || "PENDING";

    const matchesSearch =
      `${traineeName} ${a.trainee?.email} ${accountName}`
        .toLowerCase()
        .includes(search.toLowerCase());

    const matchesFilter =
      filterVerdict === "ALL"
        ? true
        : filterVerdict === "PENDING"
        ? !a.result
        : a.result?.verdict === filterVerdict;

    return matchesSearch && matchesFilter;
  });

  // Assign Assessment Action
  const handleAssignAssessment = async (e) => {
    e.preventDefault();
    if (!selectedTraineeId || !selectedScenarioId) return;

    setAssigning(true);
    try {
      const { data: newAssess, error: insertErr } = await supabase
        .from("assessments")
        .insert({
          trainee_id: selectedTraineeId,
          trainer_id: user.id,
          contract_id: selectedContractId || null,
          scenario_id: selectedScenarioId,
          status: "pending",
          current_step: 0
        })
        .select(`
          *,
          trainee:profiles!trainee_id(*),
          scenario:scenarios(*)
        `)
        .single();

      if (insertErr) throw insertErr;

      // Add activity log
      await supabase.from("activity_logs").insert({
        assessment_id: newAssess.id,
        actor_id: user.id,
        actor_name: profile?.full_name || "Trainer",
        actor_role: "trainer",
        title: "Assessment Assigned",
        detail: `Assigned ${newAssess.scenario?.title} to ${newAssess.trainee?.full_name}`
      });

      setAssignModalOpen(false);
      loadDashboardData();
    } catch (err) {
      alert("Failed to assign assessment: " + err.message);
    } finally {
      setAssigning(false);
    }
  };

  // Open Review Dossier
  const openReviewModal = (assess) => {
    setActiveAssessment(assess);
    setReviewVerdict(assess.result?.verdict || "DEPLOY");
    setReviewFeedback(assess.result?.trainer_feedback || "");
    setReviewModalOpen(true);
  };

  // Update Review Verdict & Feedback
  const handleSaveReview = async () => {
    if (!activeAssessment) return;
    setUpdatingReview(true);
    try {
      if (activeAssessment.result?.id) {
        // Update existing result
        const { error: resErr } = await supabase
          .from("assessment_results")
          .update({
            verdict: reviewVerdict,
            trainer_feedback: reviewFeedback,
            evaluated_at: new Date().toISOString()
          })
          .eq("id", activeAssessment.result.id);

        if (resErr) throw resErr;
      } else {
        // Insert new result
        const { error: resErr } = await supabase
          .from("assessment_results")
          .insert({
            assessment_id: activeAssessment.id,
            trainee_id: activeAssessment.trainee_id,
            verdict: reviewVerdict,
            trainer_feedback: reviewFeedback,
            hidden_pass_rate: 92,
            rubric_total: 16
          });

        if (resErr) throw resErr;
      }

      // Update assessment status to evaluated
      await supabase
        .from("assessments")
        .update({
          status: "evaluated",
          evaluated_at: new Date().toISOString()
        })
        .eq("id", activeAssessment.id);

      // Log activity
      await supabase.from("activity_logs").insert({
        assessment_id: activeAssessment.id,
        actor_id: user.id,
        actor_name: profile?.full_name || "Trainer",
        actor_role: "trainer",
        title: "Verdict Updated by Trainer",
        detail: `Verdict finalized as ${reviewVerdict} for ${activeAssessment.trainee?.full_name}`
      });

      setReviewModalOpen(false);
      loadDashboardData();
    } catch (err) {
      alert("Failed to update verdict: " + err.message);
    } finally {
      setUpdatingReview(false);
    }
  };

  // Approve Contract
  const handleApproveContract = async (contractId) => {
    try {
      const { error: appErr } = await supabase
        .from("account_contracts")
        .update({
          is_approved: true,
          approved_by: user.id,
          approved_at: new Date().toISOString()
        })
        .eq("id", contractId);

      if (appErr) throw appErr;

      await supabase.from("activity_logs").insert({
        actor_id: user.id,
        actor_name: profile?.full_name || "Trainer",
        actor_role: "trainer",
        title: "Account Contract Approved & Locked",
        detail: "Trainer locked pass criteria and critical skills for Northwind Bank"
      });

      setContractApprovalSuccess(true);
      loadDashboardData();
      setTimeout(() => setContractApprovalSuccess(false), 3000);
    } catch (err) {
      alert("Error approving contract: " + err.message);
    }
  };

  const primaryContract = contracts[0] || {
    id: "default",
    account_name: "Northwind Bank",
    stack: ["Java", "Spring Boot", "SQL"],
    critical_skills: ["Java fundamentals", "Spring Boot REST APIs", "SQL joins"],
    non_critical_skills: ["Git workflow", "Unit testing", "Logging & monitoring"],
    hidden_threshold: 80,
    rubric_threshold: 14,
    is_approved: true
  };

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
                  Trainer
                </span>
              </div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                Enterprise Readiness OS
              </span>
            </div>
          </div>

          {/* Navigation */}
          <div className="mb-8">
            <p className="mb-2.5 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-purple-300/60">
              Trainer Navigation
            </p>
            <nav className="space-y-1.5">
              <button
                onClick={() => setActiveTab("overview")}
                className={`sidebar-nav-item ${
                  activeTab === "overview" ? "sidebar-nav-item-active" : ""
                }`}
              >
                <LayoutDashboard size={18} />
                <span>Cohort Dashboard</span>
                {activeTab === "overview" && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-purple-400 shadow-[0_0_8px_#c084fc]" />
                )}
              </button>
              <button
                onClick={() => setActiveTab("contract")}
                className={`sidebar-nav-item ${
                  activeTab === "contract" ? "sidebar-nav-item-active" : ""
                }`}
              >
                <ClipboardCheck size={18} />
                <span>Account Contracts</span>
                <span className="ml-auto rounded-md bg-purple-500/20 px-2 py-0.5 text-[10px] font-bold text-purple-300 border border-purple-500/30">
                  {contracts.length}
                </span>
              </button>
            </nav>
          </div>

          {/* Real-time Status Card */}
          <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-b from-purple-900/30 to-indigo-950/40 p-4 mb-6">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-emerald-400 font-bold">
                <span className="h-2 w-2 rounded-full bg-emerald-400 pulse-dot" />
                Live Sync Online
              </span>
              <span className="text-[10px] font-mono text-purple-300">PostgreSQL</span>
            </div>
            <p className="mt-2 text-xs text-slate-300 font-medium">
              Connected to Supabase Realtime channel. Updates stream instantly.
            </p>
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
                Lead Technical Trainer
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
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <span className="font-extrabold text-slate-900">Skillora OS</span>
            <ChevronRight size={14} className="text-slate-400" />
            <span className="font-bold text-purple-700">Trainer Control Center</span>
            <ChevronRight size={14} className="text-slate-400" />
            <span className="font-semibold text-slate-500">
              {activeTab === "overview" ? "Trainee Cohort & Readiness" : "Account Contracts"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => loadDashboardData()}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <RefreshCw size={14} className={loading ? "animate-spin text-purple-600" : ""} />
            <span>Sync</span>
          </button>
          <button
            onClick={() => setAssignModalOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-purple-600/25 hover:from-purple-700 hover:to-indigo-800 transition-all"
          >
            <Plus size={15} />
            <span>Assign Assessment</span>
          </button>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="w-full max-w-[1720px] mx-auto px-6 py-8 sm:px-8 xl:px-12 space-y-8">
        {/* Error Banner */}
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={16} className="text-rose-600" />
              <span>{error}</span>
            </div>
            <button
              onClick={loadDashboardData}
              className="font-bold underline hover:text-rose-950"
            >
              Retry
            </button>
          </div>
        )}

        {activeTab === "overview" ? (
          <>
            {/* Header Title */}
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
              <div>
                <div className="mb-1 text-xs font-bold uppercase tracking-widest text-purple-600">
                  Live Cohort Analytics · Real Supabase Records
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 md:text-3xl">
                  IT Associate Readiness Cohort
                </h1>
                <p className="mt-1 text-xs sm:text-sm text-slate-500 font-medium">
                  Auditable Day 1 readiness decisions and real-time trainee assessment results.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-sm flex items-center gap-1.5">
                  <Building2 size={15} className="text-purple-600" />
                  Northwind Bank Stack
                </span>
                <span className="rounded-xl border border-purple-200 bg-purple-50 px-3.5 py-2 text-xs font-bold text-purple-800 shadow-sm flex items-center gap-1.5">
                  <ShieldCheck size={15} className="text-purple-600" />
                  Production Contract
                </span>
              </div>
            </div>

            {/* 6 HORIZONTAL STATISTIC CARDS (Calculated from actual database records) */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="enterprise-card p-5 border-l-4 border-l-purple-600">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Total Trainees
                </span>
                <p className="mt-2 font-mono text-3xl font-black text-slate-900">
                  {totalTrainees}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-purple-700">
                  Registered profiles
                </p>
              </div>

              <div className="enterprise-card p-5 border-l-4 border-l-blue-500">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Assessed
                </span>
                <p className="mt-2 font-mono text-3xl font-black text-slate-900">
                  {assessedCount}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-blue-700">
                  Verdicts generated
                </p>
              </div>

              <div className="enterprise-card p-5 border-l-4 border-l-slate-400">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Pending
                </span>
                <p className="mt-2 font-mono text-3xl font-black text-slate-900">
                  {pendingCount}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-slate-600">
                  In progress / review
                </p>
              </div>

              <div className="enterprise-card p-5 border-l-4 border-l-emerald-500">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Deploy
                </span>
                <p className="mt-2 font-mono text-3xl font-black text-slate-900">
                  {deployCount}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                  Direct placement
                </p>
              </div>

              <div className="enterprise-card p-5 border-l-4 border-l-amber-500">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Deploy w/ Training
                </span>
                <p className="mt-2 font-mono text-3xl font-black text-slate-900">
                  {deployWithTrainingCount}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-amber-700">
                  Minor gaps identified
                </p>
              </div>

              <div className="enterprise-card p-5 border-l-4 border-l-rose-500">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Escalate
                </span>
                <p className="mt-2 font-mono text-3xl font-black text-slate-900">
                  {escalateCount}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-rose-700">
                  Critical skills gap
                </p>
              </div>
            </div>

            {/* DIRECTORY TABLE & RECENT ACTIVITY GRID */}
            <div className="grid gap-8 xl:grid-cols-[1.5fr_0.8fr]">
              {/* Directory Table */}
              <div className="enterprise-card overflow-hidden">
                <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-6 md:flex-row md:items-center">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 tracking-tight">
                      Trainee Assessment Directory
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500 font-medium">
                      Showing {filteredAssessments.length} of {assessments.length} assigned assessments
                    </p>
                  </div>

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative">
                      <Search size={15} className="absolute left-3.5 top-3 text-slate-400" />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search trainee name or email..."
                        className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs font-medium outline-none focus:border-purple-500 sm:w-60"
                      />
                    </div>

                    <select
                      value={filterVerdict}
                      onChange={(e) => setFilterVerdict(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-purple-500"
                    >
                      <option value="ALL">All Verdicts</option>
                      <option value="DEPLOY">DEPLOY</option>
                      <option value="DEPLOY WITH TRAINING">DEPLOY WITH TRAINING</option>
                      <option value="ESCALATE TO TRAINER">ESCALATE TO TRAINER</option>
                      <option value="PENDING">PENDING REVIEW</option>
                    </select>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left">
                    <thead className="bg-slate-50/80 text-[10px] uppercase tracking-wider text-slate-400 font-bold border-b border-slate-100">
                      <tr>
                        <th className="px-6 py-4">Trainee Candidate</th>
                        <th className="px-6 py-4">Scenario & Account</th>
                        <th className="px-6 py-4">Status & Verdict</th>
                        <th className="px-6 py-4">Critical Gaps</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-medium">
                      {filteredAssessments.map((a) => {
                        const verdict = a.result?.verdict;
                        return (
                          <tr key={a.id} className="transition-colors hover:bg-slate-50/80">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-100 to-indigo-100 font-mono text-[11px] font-black text-purple-700 ring-2 ring-white">
                                  {a.trainee?.avatar_initials || "TR"}
                                </div>
                                <div>
                                  <span className="font-bold text-slate-900 block">
                                    {a.trainee?.full_name || "Unknown Trainee"}
                                  </span>
                                  <span className="text-[10px] text-slate-400 font-mono">
                                    {a.trainee?.email}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4">
                              <span className="font-semibold text-slate-800 block">
                                {a.scenario?.title || "Assigned Defect"}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {a.contract?.account_name || "Northwind Bank"}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              {verdict ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-bold ${
                                    verdict === "DEPLOY"
                                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                                      : verdict === "DEPLOY WITH TRAINING"
                                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                                      : "bg-rose-50 text-rose-800 border border-rose-200"
                                  }`}
                                >
                                  <span
                                    className={`h-2 w-2 rounded-full ${
                                      verdict === "DEPLOY"
                                        ? "bg-emerald-500"
                                        : verdict === "DEPLOY WITH TRAINING"
                                        ? "bg-amber-500"
                                        : "bg-rose-500"
                                    }`}
                                  />
                                  {verdict}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600">
                                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                                  {a.status.toUpperCase()}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              {a.result?.critical_gaps?.length ? (
                                <div className="flex flex-wrap gap-1">
                                  {a.result.critical_gaps.map((g) => (
                                    <span
                                      key={g}
                                      className="rounded bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-100"
                                    >
                                      {g}
                                    </span>
                                  ))}
                                </div>
                              ) : (
                                <span className="text-xs font-semibold text-emerald-700">
                                  {verdict ? "— Clean" : "Pending Evaluation"}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => openReviewModal(a)}
                                className="inline-flex items-center gap-1 rounded-lg bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700 hover:bg-purple-100 transition-colors"
                              >
                                Review Dossier <ChevronRight size={14} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {filteredAssessments.length === 0 && (
                    <div className="p-16 text-center">
                      <Users size={32} className="mx-auto text-slate-300" />
                      <p className="mt-3 text-sm font-bold text-slate-700">
                        No assessment records found
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Click "Assign Assessment" at the top to assign a Day 1 scenario to a registered trainee.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Live Activity Audit Feed */}
              <div className="enterprise-card p-6 flex flex-col justify-between">
                <div>
                  <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <Activity size={18} className="text-purple-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Live Activity Audit Feed
                      </h3>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-600 uppercase flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 pulse-dot" />
                      Realtime
                    </span>
                  </div>

                  <div className="space-y-4 max-h-[480px] overflow-auto pr-1">
                    {activityLogs.map((log, idx) => (
                      <div key={log.id || idx} className="flex gap-3 text-xs">
                        <div className="flex flex-col items-center">
                          <span
                            className={`h-2.5 w-2.5 rounded-full ${
                              idx === 0 ? "bg-purple-600 shadow-[0_0_8px_#a855f7]" : "bg-slate-300"
                            }`}
                          />
                          {idx < activityLogs.length - 1 && (
                            <span className="mt-1 h-10 w-px bg-slate-200" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-slate-800">{log.title}</span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {new Date(log.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit"
                              })}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500 leading-normal">
                            {log.detail}
                          </p>
                          <span className="mt-1 inline-block text-[9px] font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded">
                            by {log.actor_name} ({log.actor_role})
                          </span>
                        </div>
                      </div>
                    ))}

                    {activityLogs.length === 0 && (
                      <p className="text-xs text-slate-400 text-center py-8">
                        No activity recorded yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          /* CONTRACT MANAGEMENT VIEW */
          <div className="enterprise-card p-8 space-y-6">
            <div className="flex items-start justify-between border-b border-slate-100 pb-5">
              <div>
                <h2 className="text-xl font-black text-slate-900">
                  Account Contract Specification
                </h2>
                <p className="mt-1 text-xs text-slate-500 font-medium">
                  Define what "ready on Day 1" means for Northwind Bank and approve deployment guardrails.
                </p>
              </div>
              <span
                className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider ${
                  primaryContract.is_approved
                    ? "bg-teal-50 text-teal-800 border border-teal-200"
                    : "bg-amber-50 text-amber-800 border border-amber-200"
                }`}
              >
                {primaryContract.is_approved ? "Approved & Locked" : "Draft Contract"}
              </span>
            </div>

            {contractApprovalSuccess && (
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-4 text-xs font-bold text-teal-800 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-teal-600" />
                <span>Contract successfully approved and locked for all trainee evaluations!</span>
              </div>
            )}

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Account Name
                </span>
                <p className="text-lg font-black text-slate-900">{primaryContract.account_name}</p>
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {primaryContract.stack?.map((s) => (
                    <span
                      key={s}
                      className="rounded bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Quantitative Gating Bars
                </span>
                <p className="text-xs font-medium text-slate-600">
                  Hidden-Test Threshold: <strong>{primaryContract.hidden_threshold}%</strong>
                </p>
                <p className="text-xs font-medium text-slate-600">
                  Client Communication Rubric: <strong>{primaryContract.rubric_threshold}/20</strong>
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-purple-200 bg-purple-50/60 p-5 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-purple-900 flex items-center gap-2">
                <ShieldCheck size={16} className="text-purple-700" />
                Critical Skills (Hard Deployment Gate)
              </h4>
              <p className="text-xs text-purple-800 leading-relaxed font-medium">
                Rule: If any critical skill ({primaryContract.critical_skills?.join(", ")}) is
                missing during a trainee assessment, the verdict is strictly blocked from Deploy.
              </p>
            </div>

            {!primaryContract.is_approved && (
              <button
                onClick={() => handleApproveContract(primaryContract.id)}
                className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-3 text-xs font-bold text-white shadow-md shadow-emerald-600/20 hover:from-emerald-700 hover:to-teal-700 transition-all flex items-center gap-2"
              >
                <LockKeyhole size={15} />
                <span>Approve & Lock Contract</span>
              </button>
            )}
          </div>
        )}
      </main>

      {/* ASSIGN ASSESSMENT MODAL */}
      {assignModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl border border-slate-800 bg-[#090e1a] p-7 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
              <div className="flex items-center gap-2">
                <Plus size={18} className="text-purple-400" />
                <h3 className="text-base font-black">Assign Day 1 Assessment</h3>
              </div>
              <button
                onClick={() => setAssignModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAssignAssessment} className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Select Registered Trainee
                </label>
                <select
                  required
                  value={selectedTraineeId}
                  onChange={(e) => setSelectedTraineeId(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-[#0d1527] p-3 text-xs font-semibold text-white outline-none focus:border-purple-500"
                >
                  <option value="">-- Choose Trainee --</option>
                  {trainees.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name} ({t.email})
                    </option>
                  ))}
                </select>
                {trainees.length === 0 && (
                  <p className="mt-1 text-[11px] text-amber-400">
                    No registered trainees found. Have trainees register first via the registration page.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Select Production Scenario
                </label>
                <select
                  required
                  value={selectedScenarioId}
                  onChange={(e) => setSelectedScenarioId(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-[#0d1527] p-3 text-xs font-semibold text-white outline-none focus:border-purple-500"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.tag})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Target Account Contract
                </label>
                <select
                  value={selectedContractId}
                  onChange={(e) => setSelectedContractId(e.target.value)}
                  className="w-full rounded-xl border border-slate-800 bg-[#0d1527] p-3 text-xs font-semibold text-white outline-none focus:border-purple-500"
                >
                  {contracts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.account_name} ({c.stack.join(" + ")})
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-6 flex justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setAssignModalOpen(false)}
                  className="rounded-xl border border-slate-800 px-4 py-2.5 text-xs font-bold text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigning || !selectedTraineeId}
                  className="rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:from-purple-700 hover:to-indigo-800 transition-all disabled:opacity-50"
                >
                  {assigning ? "Assigning..." : "Assign Assessment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW DOSSIER MODAL */}
      {reviewModalOpen && activeAssessment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-white p-8 text-slate-900 shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
              <div>
                <h3 className="text-lg font-black">
                  Trainee Assessment Dossier: {activeAssessment.trainee?.full_name}
                </h3>
                <p className="text-xs text-slate-500 font-medium">
                  {activeAssessment.scenario?.title} · {activeAssessment.contract?.account_name}
                </p>
              </div>
              <button
                onClick={() => setReviewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-6">
              {/* Code Submission */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Submitted Code Snapshot
                </h4>
                <div className="rounded-xl bg-[#090e1a] p-4 font-mono text-[11px] leading-relaxed text-slate-200 max-h-52 overflow-auto border border-slate-800">
                  <pre>
                    {activeAssessment.submission?.submitted_code ||
                      activeAssessment.scenario?.original_code ||
                      "// No code submission recorded yet"}
                  </pre>
                </div>
              </div>

              {/* Client Message */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Client Communication Update
                </h4>
                <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700 leading-relaxed border border-slate-200 font-medium">
                  {activeAssessment.submission?.client_message ||
                    "No client update written yet."}
                </div>
              </div>

              {/* Quantitative Scores */}
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-purple-50 p-4 border border-purple-100">
                  <span className="text-[10px] font-bold uppercase text-purple-700">
                    Hidden-Test Pass Rate
                  </span>
                  <p className="text-2xl font-black text-purple-950 font-mono mt-1">
                    {activeAssessment.result?.hidden_pass_rate || 0}%
                  </p>
                </div>
                <div className="rounded-xl bg-purple-50 p-4 border border-purple-100">
                  <span className="text-[10px] font-bold uppercase text-purple-700">
                    Client Rubric Total
                  </span>
                  <p className="text-2xl font-black text-purple-950 font-mono mt-1">
                    {activeAssessment.result?.rubric_total || 0} / 20
                  </p>
                </div>
              </div>

              {/* Trainer Review Form */}
              <div className="rounded-2xl border border-slate-200 p-5 bg-slate-50/50 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-2">
                    Trainer Final Verdict Decision
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {["DEPLOY", "DEPLOY WITH TRAINING", "ESCALATE TO TRAINER"].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setReviewVerdict(v)}
                        className={`rounded-xl p-3 text-xs font-bold border transition-all ${
                          reviewVerdict === v
                            ? v === "DEPLOY"
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-md"
                              : v === "DEPLOY WITH TRAINING"
                              ? "bg-amber-500 text-white border-amber-500 shadow-md"
                              : "bg-rose-600 text-white border-rose-600 shadow-md"
                            : "bg-white text-slate-700 border-slate-200 hover:border-purple-300"
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1.5">
                    Trainer Feedback & Next Steps
                  </label>
                  <textarea
                    rows={3}
                    value={reviewFeedback}
                    onChange={(e) => setReviewFeedback(e.target.value)}
                    placeholder="Provide specific feedback on code safety, client communication, and onboarding steps..."
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setReviewModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={updatingReview}
                  onClick={handleSaveReview}
                  className="rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:from-purple-700 hover:to-indigo-800 transition-all disabled:opacity-50"
                >
                  {updatingReview ? "Saving..." : "Save Verdict & Sync"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
