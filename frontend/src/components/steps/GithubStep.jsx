"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { agentApi, authApi } from "@/lib/api";

export default function GithubStep({
  refinedIdea,
  breakdown,
  repoUrl,
  userId,
  projectId,
  onLaunched,
  onBack,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [launched, setLaunched] = useState(!!repoUrl);
  const [url, setUrl] = useState(repoUrl || "");
  const [oauthRetried, setOauthRetried] = useState(false);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  function isGithubNotConnected(message) {
    return (
      message.includes("GitHub account not connected") ||
      message.includes("GitHub not connected") ||
      message.includes("github_token")
    );
  }

  async function scaffold(allowOAuthRedirect = true) {
    setLoading(true);
    setError("");
    try {
      const data = await agentApi.github(refinedIdea, breakdown, projectId);
      setUrl(data.repo_url);
      setLaunched(true);
      onLaunched(data.repo_url);
    } catch (err) {
      if (allowOAuthRedirect && isGithubNotConnected(err.message)) {
        authApi.connectGithub(userId, pathname);
        return;
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const githubState = searchParams.get("github");
    const reason = searchParams.get("reason");

    if (githubState === "error") {
      setError(reason || "GitHub connection failed. Please try again.");
      router.replace(pathname);
      return;
    }

    if (
      githubState === "connected" &&
      !oauthRetried &&
      !launched &&
      refinedIdea &&
      breakdown
    ) {
      setOauthRetried(true);
      scaffold(false);
      router.replace(pathname);
    }
  }, [
    searchParams,
    oauthRetried,
    launched,
    refinedIdea,
    breakdown,
    pathname,
    router,
  ]);

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <button
          onClick={onBack}
          className="bg-white/5 hover:bg-white/10 text-white/80 font-medium px-3 py-1.5 rounded-xl border border-white/10 transition-all duration-200 hover:border-white/20 text-sm"
        >
          ← Back
        </button>
        <div>
          <h2 className="font-[family-name:var(--font-syne)] text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            Launch on GitHub
          </h2>
          <p className="text-white/45 text-sm leading-relaxed">
            Creates a repo, adds a README, and opens{" "}
            {breakdown?.reduce((s, m) => s + (m.tasks?.length || 0), 0)} issues
            — one per task.
          </p>
        </div>
      </div>

      {!launched ? (
        <div className="p-8 text-center bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
          <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-6">
            <svg viewBox="0 0 24 24" className="w-8 h-8 fill-white/60">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
          </div>

          <h3 className="font-[family-name:var(--font-syne)] text-xl font-semibold text-white mb-2">
            Ready to scaffold
          </h3>
          <p className="text-white/40 text-sm mb-2">
            <span className="text-white/70 font-medium">
              {refinedIdea?.title}
            </span>
          </p>
          <p className="text-white/30 text-xs mb-8 leading-relaxed max-w-sm mx-auto">
            Nova will generate a README, create the folder structure, and turn
            every task into a GitHub issue so you can start building
            immediately.
          </p>

          {/* What gets created */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
            {[
              { icon: "📁", label: "Repo + structure" },
              { icon: "📄", label: "README.md" },
              {
                icon: "✅",
                label: `${breakdown?.reduce((s, m) => s + (m.tasks?.length || 0), 0)} issues`,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="py-3 px-2 text-center bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]"
              >
                <div className="text-xl mb-1">{item.icon}</div>
                <div className="text-white/40 text-xs">{item.label}</div>
              </div>
            ))}
          </div>

          {error && (
            <div className="bg-white/[0.045] border border-red-500/20 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)] bg-red-500/5 p-3 mb-4 text-red-400 text-sm text-left">
              {error}
            </div>
          )}

          <button
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-3 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 w-full text-base"
            onClick={scaffold}
            disabled={loading}
          >
            {loading ? (
              <span className="loading-dots">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            ) : (
              "Create GitHub repo →"
            )}
          </button>
          <p className="text-white/20 text-xs mt-3">
            If GitHub isn't connected yet, you'll be redirected to authorise.
          </p>
        </div>
      ) : (
        <SuccessState url={url} idea={refinedIdea} breakdown={breakdown} />
      )}
    </div>
  );
}

function SuccessState({ url, idea, breakdown }) {
  const totalTasks =
    breakdown?.reduce((s, m) => s + (m.tasks?.length || 0), 0) || 0;

  return (
    <div className="p-8 text-center border-indigo-500/20 bg-indigo-600/5 bg-white/[0.045] border rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
      <div className="w-16 h-16 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center mx-auto mb-6 text-3xl">
        🚀
      </div>

      <h3 className="font-[family-name:var(--font-syne)] text-2xl font-bold text-white mb-2">
        You're live!
      </h3>
      <p className="text-white/40 text-sm mb-6">
        {idea?.title} is ready on GitHub with {totalTasks} issues waiting for
        you.
      </p>

      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-8 py-3 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 inline-flex items-center gap-2 mb-6 text-base"
      >
        Open repository →
      </a>

      <div className="p-3 bg-white/5 mt-2 border border-white/10 rounded-2xl">
        <p className="text-white/30 text-xs font-mono break-all">{url}</p>
      </div>

      <div className="mt-8 pt-6 border-t border-white/10">
        <p className="text-white/30 text-sm mb-4">What's next?</p>
        <div className="grid grid-cols-2 gap-3 text-left">
          {[
            {
              icon: "🎤",
              label: "Voice counsellor",
              desc: "Talk to Nova about your career",
            },
            {
              icon: "📄",
              label: "Resume builder",
              desc: "Generate an ATS resume",
            },
            {
              icon: "🎯",
              label: "Interview prep",
              desc: "Practice explaining your project",
            },
            {
              icon: "📊",
              label: "Track progress",
              desc: "Mark tasks complete",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="p-3 hover:border-white/20 transition-colors cursor-pointer bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]"
            >
              <div className="text-lg mb-1">{item.icon}</div>
              <div className="text-white/70 text-xs font-medium">
                {item.label}
              </div>
              <div className="text-white/30 text-xs">{item.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
