"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(form.email, form.password);
      router.push("/dashboard");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="p-8 sm:p-9 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
      <p className="text-xs uppercase tracking-[0.14em] text-white/35 mb-3">
        Welcome back
      </p>
      <h2 className="font-[family-name:var(--font-syne)] text-2xl font-semibold text-white mb-2">
        Welcome back
      </h2>
      <p className="text-white/45 text-sm mb-6">
        Sign in to continue your project planning flow.
      </p>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="text-sm text-white/50 mb-1.5 block">Email</label>
          <input
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all hover:border-white/20"
            type="email"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            required
          />
        </div>
        <div>
          <label className="text-sm text-white/50 mb-1.5 block">Password</label>
          <input
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all hover:border-white/20"
            type="password"
            placeholder="••••••••"
            value={form.password}
            onChange={(e) =>
              setForm((f) => ({ ...f, password: e.target.value }))
            }
            required
          />
        </div>
        {error && <p className="text-red-400 text-sm">{error}</p>}
        <button
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-2.5 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 w-full mt-2"
          disabled={loading}
        >
          {loading ? (
            <span className="loading-dots">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          ) : (
            "Sign in"
          )}
        </button>
      </form>
      <p className="text-center text-white/40 text-sm mt-6">
        No account?{" "}
        <Link
          href="/auth/register"
          className="text-indigo-400 hover:text-indigo-300 font-medium"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
