"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const initials = user?.email?.[0]?.toUpperCase() || "U";

  function handleLogout() {
    logout();
    router.push("/");
  }

  return (
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#09090f]/75 backdrop-blur-xl">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
        <Link
          href="/dashboard"
          className="font-[family-name:var(--font-syne)] font-bold text-lg text-white tracking-tight"
        >
          Dev<span className="text-indigo-400">Pilot</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {user && (
            <>
              <div className="hidden md:flex items-center gap-2 mr-2">
                <Link
                  href="/dashboard/idea"
                  className="text-white/70 hover:text-white text-sm px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
                >
                  Idea
                </Link>
                <Link
                  href="/dashboard/projects"
                  className="text-white/70 hover:text-white text-sm px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
                >
                  Projects
                </Link>
                <Link
                  href="/dashboard/coach"
                  className="text-white/70 hover:text-white text-sm px-3 py-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10"
                >
                  Coach
                </Link>
              </div>
              <span className="text-white/60 text-sm hidden sm:block bg-white/5 border border-white/10 rounded-lg px-3 py-1.5">
                {user.email}
              </span>
              <Link
                href="/dashboard/idea?editProfile=1"
                title="Edit profile"
                className="w-9 h-9 rounded-full bg-indigo-600/20 border border-indigo-500/40 text-indigo-300 flex items-center justify-center text-sm font-semibold hover:bg-indigo-600/30"
              >
                {initials}
              </Link>
              <button
                onClick={handleLogout}
                className="bg-white/5 hover:bg-white/10 text-white/80 font-medium px-4 py-2.5 rounded-xl border border-white/10 transition-all duration-200 hover:border-white/20 text-sm"
              >
                Sign out
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
