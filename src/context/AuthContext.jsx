import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const fetchProfile = async (userId) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .single();

      if (error) {
        console.warn("Could not load user profile:", error.message);
        return null;
      }
      return data;
    } catch (err) {
      console.error("fetchProfile exception:", err);
      return null;
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    // Initialize existing session
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        const userProfile = await fetchProfile(session.user.id);
        if (userProfile) {
          setProfile(userProfile);
          setRole(userProfile.role);
        } else {
          // If profile table doesn't have it yet, fallback to user metadata
          const metaRole = session.user.user_metadata?.role || "trainee";
          setRole(metaRole);
          setProfile({
            id: session.user.id,
            email: session.user.email,
            full_name: session.user.user_metadata?.full_name || session.user.email.split("@")[0],
            role: metaRole,
            avatar_initials: (session.user.user_metadata?.full_name || "SK")
              .split(" ")
              .map((w) => w[0])
              .join("")
              .toUpperCase()
          });
        }
      }
      setLoading(false);
    });

    // Listen for auth state changes (sign in, sign out, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          setUser(session.user);
          const userProfile = await fetchProfile(session.user.id);
          if (userProfile) {
            setProfile(userProfile);
            setRole(userProfile.role);
          } else {
            const metaRole = session.user.user_metadata?.role || "trainee";
            setRole(metaRole);
            setProfile({
              id: session.user.id,
              email: session.user.email,
              full_name: session.user.user_metadata?.full_name || session.user.email.split("@")[0],
              role: metaRole,
              avatar_initials: (session.user.user_metadata?.full_name || "SK")
                .split(" ")
                .map((w) => w[0])
                .join("")
                .toUpperCase()
            });
          }
        } else {
          setUser(null);
          setProfile(null);
          setRole(null);
        }
        setLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email, password) => {
    setAuthError(null);
    try {
      const cleanEmail = email ? email.trim().toLowerCase() : "";
      if (!cleanEmail) {
        throw new Error("Please enter your email address.");
      }
      if (!password) {
        throw new Error("Please enter your password.");
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password
      });

      if (error) {
        if (error.message.includes("Invalid login credentials") || error.code === "invalid_credentials") {
          throw new Error("Invalid login credentials. Please check that your email and password match your registered account.");
        }
        if (error.message.includes("Email not confirmed") || error.code === "email_not_confirmed") {
          throw new Error("Email not confirmed. Please check your inbox for the verification link or confirm the user in your Supabase Authentication dashboard.");
        }
        throw error;
      }
      return data;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const signUp = async (email, password, fullName, selectedRole) => {
    setAuthError(null);
    try {
      const cleanEmail = email ? email.trim().toLowerCase() : "";
      const cleanName = fullName ? fullName.trim() : "";
      if (!cleanName) {
        throw new Error("Please enter your full name.");
      }
      if (!cleanEmail) {
        throw new Error("Please enter your email address.");
      }
      if (!password) {
        throw new Error("Please enter a password.");
      }

      const initials = cleanName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

      const redirectUrl = typeof window !== "undefined" ? window.location.origin : undefined;

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            full_name: cleanName,
            role: selectedRole
          }
        }
      });

      if (error) {
        if (error.message.includes("User already registered") || error.code === "user_already_exists") {
          throw new Error("This email is already registered. Please switch to the Sign In tab to log in.");
        }
        throw error;
      }

      if (data.user) {
        // Create matching record in public.profiles table
        const { error: profileError } = await supabase.from("profiles").upsert({
          id: data.user.id,
          email: cleanEmail,
          full_name: cleanName,
          role: selectedRole,
          avatar_initials: initials || "SK"
        });
        if (profileError) {
          console.warn("Profile creation warning:", profileError.message);
        }
      }

      return data;
    } catch (err) {
      setAuthError(err.message);
      throw err;
    }
  };

  const signOut = async () => {
    setAuthError(null);
    try {
      await supabase.auth.signOut();
      setUser(null);
      setProfile(null);
      setRole(null);
    } catch (err) {
      console.error("Error signing out:", err);
    }
  };

  const clearAuthError = () => {
    setAuthError(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        role,
        loading,
        authError,
        clearAuthError,
        isConfigured: isSupabaseConfigured,
        signIn,
        signUp,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
