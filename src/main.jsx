import React from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider, useAuth } from "./context/AuthContext";
import SetupRequired from "./components/SetupRequired";
import AuthPage from "./components/AuthPage";
import TrainerDashboard from "./components/TrainerDashboard";
import TraineeDashboard from "./components/TraineeDashboard";
import { Zap } from "lucide-react";
import "./index.css";

function AppRouter() {
  const { user, role, loading, isConfigured } = useAuth();

  // 1. If Supabase credentials are not set in .env
  if (!isConfigured) {
    return <SetupRequired />;
  }

  // 2. Loading state while session & profile are fetched
  if (loading) {
    return (
      <div className="min-h-screen bg-[#060b18] text-white flex flex-col justify-center items-center p-6 space-y-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-500 via-indigo-500 to-purple-700 shadow-2xl shadow-purple-950/80 animate-pulse">
          <Zap size={28} className="fill-white/30" />
        </div>
        <div className="text-center space-y-1">
          <p className="text-base font-black tracking-tight">Skillora.</p>
          <p className="text-xs text-slate-400 font-medium">Connecting to Supabase...</p>
        </div>
      </div>
    );
  }

  // 3. Unauthenticated: Show Enterprise Login & Registration Page
  if (!user) {
    return <AuthPage />;
  }

  // 4. Role-based Protected Dashboards
  if (role === "trainer") {
    return <TrainerDashboard />;
  }

  if (role === "trainee") {
    return <TraineeDashboard />;
  }

  // Fallback: If role is still loading or undefined, default to Trainee
  return <TraineeDashboard />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

const root = createRoot(document.getElementById("root"));
root.render(<App />);
