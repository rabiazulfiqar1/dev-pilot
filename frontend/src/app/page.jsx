import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 relative overflow-hidden py-12">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[680px] h-[680px] bg-indigo-600/10 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/4 w-80 h-80 bg-indigo-500/10 rounded-full blur-2xl" />
      </div>

      <div className="relative z-10 text-center w-full max-w-4xl">
        <div className="inline-flex items-center gap-2 bg-indigo-600/10 border border-indigo-500/30 rounded-full px-4 py-1.5 mb-8">
          <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
          <span className="text-indigo-300 text-sm font-medium">
            Powered by Amazon Nova 2 Lite
          </span>
        </div>

        <h1 className="font-[family-name:var(--font-syne)] text-4xl sm:text-6xl font-bold text-white mb-6 leading-tight tracking-tight">
          Your AI{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-indigo-300">
            project advisor
          </span>
          <br />
          for CS students
        </h1>

        <p className="text-white/55 text-lg sm:text-xl mb-12 leading-relaxed max-w-3xl mx-auto">
          Discover trending projects, get a personalised task breakdown,
          scaffold your GitHub repo, and prep for interviews — all in one flow.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/auth/register"
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-8 py-3 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 text-base w-full sm:w-auto"
          >
            Get started free
          </Link>
          <Link
            href="/auth/login"
            className="bg-white/5 hover:bg-white/10 text-white/80 font-medium px-8 py-3 rounded-xl border border-white/10 transition-all duration-200 hover:border-white/20 text-base w-full sm:w-auto"
          >
            Sign in
          </Link>
        </div>

        <div className="mt-14 p-5 sm:p-6 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {[
              "🔍 Trending project radar",
              "🧠 AI task breakdown",
              "🐙 GitHub scaffolding",
              "🎤 Voice career counsellor",
              "📄 ATS resume builder",
            ].map((f) => (
              <span
                key={f}
                className="inline-flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white/70 text-sm justify-center"
              >
                {f}
              </span>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
