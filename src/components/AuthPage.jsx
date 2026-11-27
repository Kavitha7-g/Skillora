import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  LockKeyhole,
  Mail,
  ShieldCheck,
  User,
  UserCheck,
  Zap
} from "lucide-react";

export default function AuthPage() {
  const { signIn, signUp, authError, clearAuthError } = useAuth();
  const [mode, setMode] = useState("signin"); // "signin" | "signup"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [selectedRole, setSelectedRole] = useState("trainer"); // "trainer" | "trainee"
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);
    clearAuthError?.();
    setSuccessMessage(null);
    setLoading(true);

    try {
      if (mode === "signin") {
        await signIn(email, password);
      } else {
        if (!fullName.trim()) {
          throw new Error("Please enter your full name.");
        }
        await signUp(email, password, fullName, selectedRole);
        setSuccessMessage(
          "Registration successful! If email confirmation is enabled on your Supabase project, please check your inbox, otherwise you are signed in."
        );
      }
    } catch (err) {
      setErrorMessage(err.message || "Authentication failed. Please verify credentials.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060b18] text-slate-100 flex flex-col justify-center items-center p-6 selection:bg-purple-600/40">
      <div className="w-full max-w-md space-y-6 my-auto">
        {/* Brand Logo & Header */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-500 to-purple-700 text-white shadow-xl shadow-purple-950/60">
            <Zap size={24} className="fill-white/20" />
          </div>
          <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-1">
            Skillora<span className="text-purple-400">.</span>
          </h1>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-purple-300/80">
            Enterprise Day 1 Readiness Platform
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-3xl border border-purple-500/25 bg-gradient-to-b from-[#0d1527] to-[#0a1024] p-8 shadow-2xl relative">
          {/* Mode Tabs */}
          <div className="flex rounded-xl bg-black/40 p-1 mb-6 border border-white/5">
            <button
              type="button"
              onClick={() => {
                setMode("signin");
                setErrorMessage(null);
                clearAuthError?.();
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition-all ${
                mode === "signin"
                  ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-900/50"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setErrorMessage(null);
                clearAuthError?.();
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-bold transition-all ${
                mode === "signup"
                  ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md shadow-purple-900/50"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Register Account
            </button>
          </div>

          {(errorMessage || authError) && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-300">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMessage || authError}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-teal-500/30 bg-teal-500/10 p-3.5 text-xs text-teal-300">
              <CheckCircle2 size={16} className="shrink-0 mt-0.5 text-teal-400" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "signup" && (
              <>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <User size={15} className="absolute left-3.5 top-3.5 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Kavya Menon or Aarav Sharma"
                      className="w-full rounded-xl border border-slate-800 bg-[#060b18] py-2.5 pl-10 pr-4 text-xs font-medium text-white outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    Account Role
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedRole("trainer")}
                      className={`flex items-center justify-center gap-2 rounded-xl p-3 text-xs font-bold border transition-all ${
                        selectedRole === "trainer"
                          ? "border-purple-500 bg-purple-500/20 text-white shadow-sm"
                          : "border-slate-800 bg-[#060b18] text-slate-400 hover:text-white"
                      }`}
                    >
                      <UserCheck size={16} className="text-purple-400" />
                      <span>Trainer</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRole("trainee")}
                      className={`flex items-center justify-center gap-2 rounded-xl p-3 text-xs font-bold border transition-all ${
                        selectedRole === "trainee"
                          ? "border-purple-500 bg-purple-500/20 text-white shadow-sm"
                          : "border-slate-800 bg-[#060b18] text-slate-400 hover:text-white"
                      }`}
                    >
                      <GraduationCap size={16} className="text-purple-400" />
                      <span>Trainee</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Work Email
              </label>
              <div className="relative">
                <Mail size={15} className="absolute left-3.5 top-3.5 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="w-full rounded-xl border border-slate-800 bg-[#060b18] py-2.5 pl-10 pr-4 text-xs font-medium text-white outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                Password
              </label>
              <div className="relative">
                <LockKeyhole size={15} className="absolute left-3.5 top-3.5 text-slate-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl border border-slate-800 bg-[#060b18] py-2.5 pl-10 pr-4 text-xs font-medium text-white outline-none focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-indigo-700 py-3 text-xs font-bold text-white shadow-lg shadow-purple-600/30 hover:from-purple-700 hover:to-indigo-800 transition-all disabled:opacity-50"
            >
              {loading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <span>{mode === "signin" ? "Sign In to Dashboard" : "Create Account"}</span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        </div>

        {/* Real-time sync testing tip */}
        <div className="rounded-2xl border border-white/5 bg-white/[0.02] p-4 text-center text-xs text-slate-400">
          <p className="font-semibold text-slate-300 mb-1 flex items-center justify-center gap-1.5">
            <ShieldCheck size={14} className="text-teal-400" />
            Testing Live Real-Time Synchronization:
          </p>
          <p className="text-[11px] text-slate-400">
            Open one window as a <strong>Trainer</strong> and an Incognito window as a <strong>Trainee</strong> to watch assessment assignments, submissions, and verdicts synchronize live across sessions!
          </p>
        </div>
      </div>
    </div>
  );
}
