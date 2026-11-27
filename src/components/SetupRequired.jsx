import React, { useState } from "react";
import {
  AlertTriangle,
  Building2,
  Check,
  Copy,
  Database,
  ExternalLink,
  FileCode,
  KeyRound,
  LockKeyhole,
  Server,
  ShieldCheck,
  Terminal,
  Zap
} from "lucide-react";

export default function SetupRequired() {
  const [copied, setCopied] = useState(false);

  const copyEnvSnippet = () => {
    const text = `VITE_SUPABASE_URL=https://your-project-id.supabase.co\nVITE_SUPABASE_ANON_KEY=your-actual-anon-key`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-[#060b18] text-slate-100 flex flex-col justify-center items-center p-6 selection:bg-purple-600/40">
      <div className="w-full max-w-4xl space-y-8 my-auto">
        {/* Brand Header */}
        <div className="flex items-center gap-3 justify-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-500 to-purple-700 text-white shadow-xl shadow-purple-950/60">
            <Zap size={24} className="fill-white/20" />
          </div>
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-1">
              Skillora<span className="text-purple-400">.</span>
            </h1>
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-purple-300/80">
              Enterprise Day 1 Readiness OS
            </p>
          </div>
        </div>

        {/* Main Configuration Card */}
        <div className="rounded-3xl border border-purple-500/30 bg-gradient-to-b from-[#0d1527] to-[#0a1024] p-8 md:p-10 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 opacity-5">
            <Database size={200} />
          </div>

          <div className="relative z-10 space-y-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <AlertTriangle size={20} />
              </span>
              <div>
                <h2 className="text-xl font-black text-white tracking-tight">
                  Supabase Database Connection Required
                </h2>
                <p className="text-xs text-slate-400 font-medium">
                  Mock and hardcoded data have been removed. Connect your live Supabase project to proceed.
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-300 font-medium">
              Skillora operates on real-time PostgreSQL with role-based Row Level Security (RLS) for
              <strong> Trainers</strong> and <strong> Trainees</strong>. To start using the platform with live synchronized
              data, follow the 3 quick setup steps below:
            </p>

            {/* 3 Step Setup Guide */}
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-black text-purple-400">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-500/20 text-[11px]">
                    1
                  </span>
                  <span>Create Supabase Project</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Go to <a href="https://supabase.com" target="_blank" rel="noreferrer" className="text-purple-300 underline font-semibold">supabase.com</a>, create a free project, and open the <strong>SQL Editor</strong>.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-black text-purple-400">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-500/20 text-[11px]">
                    2
                  </span>
                  <span>Execute SQL Migration</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Run <code className="text-purple-300 font-mono">supabase/schema.sql</code> and <code className="text-purple-300 font-mono">supabase/seed.sql</code> in the Supabase SQL editor to create all tables, RLS policies, and scenario seeds.
                </p>
              </div>

              <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-black text-purple-400">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-500/20 text-[11px]">
                    3
                  </span>
                  <span>Set Environment Variables</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-normal">
                  Copy your Project URL and Anon Public Key from Project Settings &gt; API into a <code className="text-purple-300 font-mono">.env</code> file in the project root.
                </p>
              </div>
            </div>

            {/* .env Snippet Box */}
            <div className="rounded-2xl border border-slate-800 bg-[#060b18] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                <span className="flex items-center gap-2">
                  <FileCode size={15} className="text-purple-400" />
                  <span>Create <code className="text-slate-200">.env</code> in project root:</span>
                </span>
                <button
                  onClick={copyEnvSnippet}
                  className="flex items-center gap-1.5 text-[11px] text-purple-400 hover:text-purple-300 font-semibold"
                >
                  {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                  <span>{copied ? "Copied!" : "Copy Template"}</span>
                </button>
              </div>
              <pre className="font-mono text-xs leading-relaxed text-purple-300 p-3 bg-black/40 rounded-xl overflow-x-auto border border-white/5">
                VITE_SUPABASE_URL=https://your-project-id.supabase.co{"\n"}
                VITE_SUPABASE_ANON_KEY=your-actual-anon-key
              </pre>
            </div>

            {/* Security Notice */}
            <div className="flex items-center gap-3 rounded-xl border border-teal-500/30 bg-teal-500/10 p-4 text-xs text-teal-200">
              <ShieldCheck size={18} className="text-teal-400 shrink-0" />
              <span>
                <strong>Security Guardrail:</strong> Row Level Security (RLS) guarantees trainees can only view their own records, and your secret service role key is never exposed to client code.
              </span>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-500">
          Once the environment variables are saved in <code className="text-slate-400">.env</code>, restart Vite with <code className="text-slate-400">npm run dev</code> to automatically load the live login screen.
        </p>
      </div>
    </div>
  );
}
