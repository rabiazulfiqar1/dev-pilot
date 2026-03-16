"use client";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import StepIndicator from "@/components/StepIndicator";
import RadarStep from "@/components/steps/RadarStep";
import RefineStep from "@/components/steps/RefineStep";
import BreakdownStep from "@/components/steps/BreakdownStep";
import GithubStep from "@/components/steps/GithubStep";
import { useRouter, useSearchParams } from "next/navigation";
import { profileApi, projectApi } from "@/lib/api";

const STEPS = ["Discover", "Refine", "Breakdown", "Launch"];

// Fallback used only if profile hasn't been saved yet (new user)
const EMPTY_PROFILE = {
  level: "beginner",
  languages: [],
  interests: [],
  hours_per_week: 10,
};

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [profile, setProfile] = useState(null); // loaded from DynamoDB
  const [profileExists, setProfileExists] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileLoading, setPL] = useState(true);
  const [step, setStep] = useState(0);
  const [selectedIdea, setSelected] = useState(null);
  const [refinedIdea, setRefined] = useState(null);
  const [breakdown, setBreakdown] = useState(null);
  const [repoUrl, setRepoUrl] = useState(null);
  const [activeProjectId, setActiveProjectId] = useState(null);
  const [resumeLoaded, setResumeLoaded] = useState(false);

  // Load profile from DynamoDB on mount
  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await profileApi.get();
        const exists = !!(data && data.level);
        setProfileExists(exists);
        setProfile(exists ? data : EMPTY_PROFILE);
        setEditingProfile(!exists);
      } catch {
        // Profile doesn't exist yet — new user
        setProfileExists(false);
        setProfile(EMPTY_PROFILE);
        setEditingProfile(true);
      } finally {
        setPL(false);
      }
    }
    if (user) loadProfile();
  }, [user]);

  useEffect(() => {
    if (searchParams.get("editProfile") === "1") {
      setEditingProfile(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.location.pathname === "/dashboard"
    ) {
      router.replace("/dashboard/idea");
    }
  }, [router]);

  useEffect(() => {
    const resumeProjectId = searchParams.get("resume_project_id");
    if (!user || !resumeProjectId || resumeLoaded) return;

    async function loadResumeProject() {
      try {
        const data = await projectApi.get(resumeProjectId);
        const project = data?.project;
        const breakdownItem = data?.breakdown;

        if (!project) return;

        setActiveProjectId(resumeProjectId);
        setRefined(project);
        setBreakdown(breakdownItem?.milestones || []);
        setRepoUrl(project.github_url || "");
        setStep(3);
      } catch (err) {
        console.error("Failed to restore project for GitHub retry:", err);
      } finally {
        setResumeLoaded(true);
      }
    }

    loadResumeProject();
  }, [user, searchParams, resumeLoaded]);

  async function upsertProject(update = {}) {
    const projectData = {
      title: refinedIdea?.title || selectedIdea?.title || "Untitled",
      description: refinedIdea?.description || selectedIdea?.description || "",
      tech_stack: refinedIdea?.tech_stack || selectedIdea?.tech_stack || [],
      source_github_url: refinedIdea?.github_url || selectedIdea?.github_url || "",
      github_url: update.github_url || repoUrl || "",
      hn_url: selectedIdea?.hn_url || "",
      why_relevant: selectedIdea?.why_relevant || "",
    };

    try {
      if (activeProjectId) {
        // Already saved — update karo
        // (backend mein update route banana hoga)
        return;
      }
      const result = await projectApi.save(projectData);
      setActiveProjectId(result.project_id);
    } catch (err) {
      console.error("Project save failed:", err);
    }
  }

  if (profileLoading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="loading-dots text-indigo-400 text-2xl">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-10 p-6 sm:p-7 bg-white/4.5 border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
        <p className="text-xs uppercase tracking-[0.16em] text-white/35 mb-2">
          Dashboard
        </p>
        <h1 className="font-(family-name:--font-syne) text-2xl sm:text-3xl font-bold text-white mb-2">
          Hey {user?.email?.split("@")[0]} 👋
        </h1>
        <p className="text-white/50">
          Let's find your next project and ship it.
        </p>
      </div>

      {editingProfile ? (
        <div className="mb-8">
          <ProfileSetup
            initialValues={profile}
            submitLabel="Save profile"
            onSave={(p) => {
              setProfile(p);
              setProfileExists(true);
              setEditingProfile(false);
            }}
            onCancel={
              profileExists ? () => setEditingProfile(false) : undefined
            }
          />
        </div>
      ) : (
        <div className="mb-8 p-5 sm:p-6 bg-white/4.5 border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <p className="text-xs uppercase tracking-[0.14em] text-white/35">
              Profile
            </p>
            <button
              type="button"
              onClick={() => setEditingProfile(true)}
              className="bg-white/5 hover:bg-white/10 text-white/80 font-medium px-3 py-1.5 rounded-xl border border-white/10 transition-all duration-200 hover:border-white/20 text-sm"
            >
              Edit profile
            </button>
          </div>
          <div className="grid sm:grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-white/35 mb-1">Level</p>
              <p className="text-white capitalize">
                {profile?.level || "beginner"}
              </p>
            </div>
            <div>
              <p className="text-white/35 mb-1">Skills</p>
              <p className="text-white/80 line-clamp-2">
                {profile?.languages?.length
                  ? profile.languages.join(", ")
                  : "Not set"}
              </p>
            </div>
            <div>
              <p className="text-white/35 mb-1">Interests</p>
              <p className="text-white/80 line-clamp-2">
                {profile?.interests?.length
                  ? profile.interests.join(", ")
                  : "Not set"}
              </p>
            </div>
          </div>
        </div>
      )}

      <StepIndicator steps={STEPS} current={step} onStepChange={setStep} />

      <div className="mt-8">
        {step === 0 && (
          <RadarStep
            userProfile={profile}
            onSelect={(idea) => {
              setActiveProjectId(null);
              setRefined(null);
              setBreakdown(null);
              setRepoUrl(null);
              setSelected(idea);
              setStep(1);
            }}
          />
        )}

        {step === 1 && (
          <RefineStep
            initialIdea={selectedIdea || null}
            userProfile={profile}
            onDone={async (idea) => {
              setRefined(idea);
              await upsertProject();
              setStep(2);
            }}
            onBack={() => setStep(0)}
          />
        )}

        {step === 2 &&
          (refinedIdea ? (
            <BreakdownStep
              refinedIdea={refinedIdea}
              onDone={async (data) => {
                setBreakdown(data);
                if (activeProjectId) {
                  await projectApi.saveBreakdown(activeProjectId, data);
                }
                setStep(3);
              }}
              onBack={() => setStep(1)}
            />
          ) : (
            <div className="p-6 sm:p-7 bg-white/4.5 border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
              <h3 className="font-(family-name:--font-syne) text-xl font-semibold text-white mb-2">
                Refined idea needed
              </h3>
              <p className="text-white/50 mb-5">
                You can go to Refine directly, submit your own idea, then come
                back here for breakdown.
              </p>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all duration-200"
              >
                Go to Refine
              </button>
            </div>
          ))}

        {step === 3 &&
          (refinedIdea && breakdown ? (
            <GithubStep
              refinedIdea={refinedIdea}
              breakdown={breakdown}
              repoUrl={repoUrl}
              userId={user?.userId}
              projectId={activeProjectId}
              onLaunched={(url) => {
                setRepoUrl(url);
                upsertProject({ github_url: url });
              }}
              onBack={() => setStep(2)}
            />
          ) : (
            <div className="p-6 sm:p-7 bg-white/4.5 border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
              <h3 className="font-(family-name:--font-syne) text-xl font-semibold text-white mb-2">
                Breakdown needed before launch
              </h3>
              <p className="text-white/50 mb-5">
                You can still skip Discover. Go Refine → Breakdown, then launch
                to GitHub.
              </p>
              <button
                type="button"
                onClick={() => setStep(refinedIdea ? 2 : 1)}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all duration-200"
              >
                {refinedIdea ? "Go to Breakdown" : "Go to Refine"}
              </button>
            </div>
          ))}
      </div>

      <div className="mt-10 p-5 sm:p-6 bg-white/4.5 border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-white/35 mb-1">
              Coach
            </p>
            <p className="text-white/55 text-sm">
              Project coaching has moved to a dedicated page.
            </p>
          </div>
          <button
            type="button"
            onClick={() => router.push("/dashboard/coach")}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all duration-200"
          >
            Open Coach
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Options for profile selectors ─────────────────────────────────────────

const LANGUAGE_OPTIONS = [
  "Python",
  "JavaScript",
  "TypeScript",
  "Java",
  "C++",
  "C#",
  "Go",
  "Rust",
  "Swift",
  "Kotlin",
  "PHP",
  "Ruby",
  "Dart",
  "Scala",
  "R",
  "React",
  "Next.js",
  "Vue",
  "Angular",
  "Svelte",
  "Node.js",
  "FastAPI",
  "Django",
  "Flask",
  "Spring Boot",
  "Express",
  "React Native",
  "Flutter",
  "SwiftUI",
  "PostgreSQL",
  "MongoDB",
  "MySQL",
  "Redis",
  "SQLite",
  "Docker",
  "Kubernetes",
  "Terraform",
  "AWS",
  "GCP",
  "Azure",
];

const INTEREST_OPTIONS = [
  "AI / Machine Learning",
  "Web Development",
  "Mobile Apps",
  "DevOps / Cloud",
  "Data Engineering",
  "Cybersecurity",
  "Game Development",
  "Blockchain / Web3",
  "Open Source",
  "Developer Tools",
  "Fintech",
  "Healthcare Tech",
  "E-commerce",
  "Productivity Apps",
  "Automation / Scripting",
  "APIs & Integrations",
  "Embedded Systems",
  "AR / VR",
];

function TagSelector({ options, selected, onChange }) {
  function toggle(opt) {
    onChange(
      selected.includes(opt)
        ? selected.filter((s) => s !== opt)
        : [...selected, opt],
    );
  }
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            onClick={() => toggle(opt)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-all ${
              active
                ? "bg-indigo-600/25 border-indigo-500 text-indigo-300"
                : "bg-white/4 border-white/10 text-white/40 hover:border-white/25 hover:text-white/60"
            }`}
          >
            {opt}
          </button>
        );
      })}
    </div>
  );
}

// ── Profile setup for new users ────────────────────────────────────────────

function ProfileSetup({
  onSave,
  onCancel,
  initialValues,
  submitLabel = "Save and continue →",
}) {
  const [form, setForm] = useState({
    level: initialValues?.level || "intermediate",
    languages: initialValues?.languages || [],
    interests: initialValues?.interests || [],
    hours_per_week: initialValues?.hours_per_week || 10,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(e) {
    e.preventDefault();
    if (form.languages.length === 0) {
      setError("Please select at least one language or framework.");
      return;
    }
    setSaving(true);
    setError("");
    const profile = {
      level: form.level,
      languages: form.languages,
      interests: form.interests,
      hours_per_week: Number(form.hours_per_week),
    };
    try {
      await profileApi.save(profile);
      onSave(profile);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-8">
        <h2 className="font-(family-name:--font-syne) text-2xl sm:text-3xl font-semibold text-white tracking-tight mb-2">
          Set up your profile
        </h2>
        <p className="text-white/45 text-sm sm:text-base leading-relaxed max-w-xl">
          Nova uses this to tailor project ideas and task breakdowns to your
          skill level.
        </p>
      </div>

      <form
        onSubmit={save}
        className="p-6 sm:p-7 space-y-6 bg-white/4.5 border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]"
      >
        {/* Skill level */}
        <div>
          <label className="text-sm text-white/50 mb-2 block">
            Skill level
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {["beginner", "intermediate", "advanced"].map((level) => (
              <button
                key={level}
                type="button"
                className={`py-2.5 rounded-xl border text-sm font-medium capitalize transition-all
                  ${
                    form.level === level
                      ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
                      : "bg-white/5 border-white/10 text-white/40 hover:border-white/20"
                  }`}
                onClick={() => setForm((f) => ({ ...f, level }))}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Languages */}
        <div>
          <label className="text-sm text-white/50 mb-2 block">
            Languages & frameworks
            {form.languages.length > 0 && (
              <span className="ml-2 text-indigo-400">
                {form.languages.length} selected
              </span>
            )}
          </label>
          <TagSelector
            options={LANGUAGE_OPTIONS}
            selected={form.languages}
            onChange={(v) => setForm((f) => ({ ...f, languages: v }))}
          />
        </div>

        {/* Interests */}
        <div>
          <label className="text-sm text-white/50 mb-2 block">
            Interests
            {form.interests.length > 0 && (
              <span className="ml-2 text-indigo-400">
                {form.interests.length} selected
              </span>
            )}
          </label>
          <TagSelector
            options={INTEREST_OPTIONS}
            selected={form.interests}
            onChange={(v) => setForm((f) => ({ ...f, interests: v }))}
          />
        </div>

        {/* Hours per week */}
        <div>
          <label className="text-sm text-white/50 mb-2 block">
            Hours available per week:{" "}
            <span className="text-white">{form.hours_per_week}h</span>
          </label>
          <input
            type="range"
            min="2"
            max="40"
            step="1"
            value={form.hours_per_week}
            onChange={(e) =>
              setForm((f) => ({ ...f, hours_per_week: e.target.value }))
            }
            className="w-full accent-indigo-500"
          />
          <div className="flex justify-between text-white/20 text-xs mt-1">
            <span>2h</span>
            <span>40h</span>
          </div>
        </div>

        {error && <p className="text-red-400 text-sm">{error}</p>}

        <button
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-3 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 w-full"
          disabled={saving}
        >
          {saving ? (
            <span className="loading-dots">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          ) : (
            submitLabel
          )}
        </button>

        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="bg-white/5 hover:bg-white/10 text-white/80 font-medium px-5 py-3 rounded-xl border border-white/10 transition-all duration-200 hover:border-white/20 w-full"
          >
            Cancel
          </button>
        )}
      </form>
    </div>
  );
}
