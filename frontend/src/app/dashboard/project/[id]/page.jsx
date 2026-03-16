"use client";
import { use, useState, useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { projectApi, profileApi, agentApi, authApi } from "@/lib/api";
import ProjectCoach from "@/components/ProjectCoach";
import VoiceCoach from "@/components/VoiceCoach";

export default function ProjectDetailPage({ params }) {
  const { id } = use(params);
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [project, setProject] = useState(null);
  const [breakdown, setBreakdown] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState(null); // null | 'text' | 'voice'
  const [scaffolding, setScaffolding] = useState(false);
  const [scaffoldError, setScaffoldError] = useState("");
  const [oauthRetried, setOauthRetried] = useState(false);

  function isGithubNotConnected(message) {
    return (
      message.includes("GitHub account not connected") ||
      message.includes("GitHub not connected") ||
      message.includes("github_token")
    );
  }

  useEffect(() => {
    async function load() {
      try {
        const [projData, profileData] = await Promise.all([
          projectApi.get(id),
          profileApi.get(),
        ]);
        setProject(projData.project);
        setBreakdown(projData.breakdown);
        setProfile(profileData);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    if (user) load();
  }, [user, id]);

  async function scaffoldGithub(allowOAuthRedirect = true) {
    setScaffolding(true);
    setScaffoldError("");
    try {
      const result = await agentApi.github(
        project,
        breakdown?.milestones || [],
        id
      );
      setProject((prev) => ({ ...prev, github_url: result.repo_url }));
    } catch (err) {
      if (
        allowOAuthRedirect &&
        user?.userId &&
        isGithubNotConnected(err.message)
      ) {
        authApi.connectGithub(user.userId, pathname);
        return;
      }
      setScaffoldError(err.message);
    } finally {
      setScaffolding(false);
    }
  }

  useEffect(() => {
    const githubState = searchParams.get("github");
    const reason = searchParams.get("reason");

    if (githubState === "error") {
      setScaffoldError(reason || "GitHub connection failed. Please try again.");
      router.replace(pathname);
      return;
    }

    if (
      githubState === "connected" &&
      !oauthRetried &&
      user &&
      project &&
      !project.github_url &&
      breakdown
    ) {
      setOauthRetried(true);
      scaffoldGithub(false);
      router.replace(pathname);
    }
  }, [searchParams, oauthRetried, user, project, breakdown, pathname, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="loading-dots text-brand-400 text-2xl">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="card p-12 text-center">
        <p className="text-white/40">Project not found.</p>
      </div>
    );
  }

  const milestones = breakdown?.milestones || [];
  const totalTasks = milestones.reduce((s, m) => s + (m.tasks?.length || 0), 0);

  return (
    <div className="space-y-6">
      {/* Project header */}
      <div className="card p-6">
        <div className="flex items-start justify-between gap-4 mb-3">
          <h1 className="font-display text-2xl font-bold text-white">
            {project.title}
          </h1>
          <span className="tag">{project.status}</span>
        </div>
        <p className="text-white/50 text-sm mb-4">{project.description}</p>
        <div className="flex flex-wrap gap-2 mb-4">
          {project.tech_stack?.map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>

        {/* Links */}
        <div className="flex flex-wrap gap-4 text-sm">
          {project.source_github_url && (
            <a
              href={project.source_github_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/30 hover:text-white/60"
            >
              GitHub source →
            </a>
          )}
          {project.hn_url && (
            <a
              href={project.hn_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/30 hover:text-white/60"
            >
              HackerNews →
            </a>
          )}
          {project.github_url && (
            <a
              href={project.github_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-brand-400 hover:text-brand-300"
            >
              Open repo →
            </a>
          )}
        </div>

        {/* Why relevant */}
        {project.why_relevant && (
          <p className="mt-4 text-white/30 text-xs border-l-2 border-brand-600/30 pl-3 leading-relaxed">
            {project.why_relevant}
          </p>
        )}

        {/* GitHub scaffold button */}
        {project.github_url && <a href={project.github_url}>Open repo →</a>}
        {!project.github_url && (
          <div className="mt-4">
            <button
              onClick={scaffoldGithub}
              disabled={scaffolding || !breakdown}
              className="btn-primary px-5 py-2.5 text-sm"
            >
              {scaffolding ? (
                <span className="loading-dots">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              ) : (
                "Scaffold GitHub repo →"
              )}
            </button>
            {!breakdown && (
              <p className="text-white/30 text-xs mt-2">
                Breakdown needed before scaffolding.
              </p>
            )}
            {scaffoldError && (
              <p className="text-red-400 text-xs mt-2">{scaffoldError}</p>
            )}
          </div>
        )}
      </div>

      {/* Task breakdown */}
      {milestones.length > 0 && (
        <div className="card p-6">
          <div className="flex items-center gap-4 mb-4">
            <h2 className="font-display text-lg font-semibold text-white">
              Task breakdown
            </h2>
            <span className="text-white/30 text-sm">
              {milestones.length} milestones · {totalTasks} tasks
            </span>
          </div>
          <div className="space-y-3">
            {milestones.map((milestone, mi) => (
              <div
                key={mi}
                className="border border-white/10 rounded-xl overflow-hidden"
              >
                <div className="px-4 py-3 bg-white/5 flex items-center gap-3">
                  <div className="step-badge">{mi + 1}</div>
                  <p className="font-medium text-white text-sm">
                    {milestone.milestone ||
                      milestone.title ||
                      `Milestone ${mi + 1}`}
                  </p>
                  <span className="text-white/30 text-xs ml-auto">
                    {milestone.tasks?.length || 0} tasks
                  </span>
                </div>
                <div className="divide-y divide-white/5">
                  {milestone.tasks?.map((task, ti) => (
                    <div key={ti} className="px-4 py-3 flex items-start gap-3">
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-500/50 mt-2 flex-shrink-0" />
                      <div>
                        <p className="text-white/80 text-sm">{task.task}</p>
                        <div className="flex gap-3 mt-1 text-xs text-white/30">
                          {task.time_estimate && (
                            <span>⏱ {task.time_estimate}</span>
                          )}
                          {task.skills_to_learn?.length > 0 && (
                            <span>🎯 {task.skills_to_learn.join(", ")}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Coach section */}
      <div className="card p-6">
        <h2 className="font-display text-lg font-semibold text-white mb-4">
          Project coach
        </h2>
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setMode(mode === "text" ? null : "text")}
            className={`px-4 py-2 rounded-xl border text-sm transition-all
              ${mode === "text" ? "bg-brand-600/20 border-brand-500 text-brand-300" : "bg-white/5 border-white/10 text-white/50"}`}
          >
            Text coach
          </button>
          <button
            onClick={() => setMode(mode === "voice" ? null : "voice")}
            className={`px-4 py-2 rounded-xl border text-sm transition-all
              ${mode === "voice" ? "bg-brand-600/20 border-brand-500 text-brand-300" : "bg-white/5 border-white/10 text-white/50"}`}
          >
            Voice coach
          </button>
        </div>

        {mode === "text" && (
          <ProjectCoach
            refinedIdea={project}
            breakdown={milestones}
            userProfile={profile}
          />
        )}
        {mode === "voice" && (
          <VoiceCoach
            refinedIdea={project}
            breakdown={milestones}
            userProfile={profile}
          />
        )}
        {!mode && (
          <p className="text-white/30 text-sm">
            Select text or voice mode to start coaching.
          </p>
        )}
      </div>
    </div>
  );
}
