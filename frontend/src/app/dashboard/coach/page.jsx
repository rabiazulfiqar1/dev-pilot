"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { profileApi, projectApi, agentApi } from "@/lib/api";
import ProjectCoach from "@/components/ProjectCoach";
import VoiceCoach from "@/components/VoiceCoach";

const EMPTY_PROFILE = {
  level: "beginner",
  languages: [],
  interests: [],
  hours_per_week: 10,
};

export default function CoachPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [activeContext, setActiveContext] = useState({
    refinedIdea: null,
    breakdown: null,
  });
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [mode, setMode] = useState("text");

  useEffect(() => {
    async function load() {
      try {
        const data = await profileApi.get();
        if (data?.level) setProfile(data);
      } catch {}

      try {
        const data = await projectApi.list();
        const trackedProjects = data?.projects || [];
        setProjects(trackedProjects);
        if (trackedProjects.length > 0) {
          setSelectedProjectId(trackedProjects[0].project_id);
        }
      } catch {}
    }
    if (user) load();
  }, [user]);

  useEffect(() => {
    async function loadProjectContext() {
      if (!selectedProjectId) {
        setActiveContext({ refinedIdea: null, breakdown: null });
        return;
      }

      try {
        const data = await projectApi.get(selectedProjectId);
        setActiveContext({
          refinedIdea: data?.project || null,
          breakdown: data?.breakdown?.milestones || null,
        });
      } catch {
        setActiveContext({ refinedIdea: null, breakdown: null });
      }
    }

    loadProjectContext();
  }, [selectedProjectId]);

  return (
    <div>
      <div className="mb-6 p-6 sm:p-7 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
        <p className="text-xs uppercase tracking-[0.16em] text-white/35 mb-2">
          Coach
        </p>
        <h1 className="font-[family-name:var(--font-syne)] text-2xl sm:text-3xl font-bold text-white mb-2">
          Project Interview Coach
        </h1>
        <p className="text-white/50">
          Practice articulation, role-fit answers, resume bullets, and interview
          Q&A.
        </p>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode("text")}
            className={`px-3 py-1.5 rounded-lg border text-sm transition-all ${
              mode === "text"
                ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
                : "bg-white/5 border-white/10 text-white/60 hover:border-white/20"
            }`}
          >
            Text mode
          </button>
          <button
            type="button"
            onClick={() => setMode("voice")}
            className={`px-3 py-1.5 rounded-lg border text-sm transition-all ${
              mode === "voice"
                ? "bg-indigo-600/20 border-indigo-500 text-indigo-300"
                : "bg-white/5 border-white/10 text-white/60 hover:border-white/20"
            }`}
          >
            Voice mode
          </button>
        </div>

        <div className="mt-5">
          <label className="text-sm text-white/55 mb-2 block">
            Project context
          </label>
          <select
            value={selectedProjectId}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            className="w-full sm:w-[380px] bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          >
            {projects.length === 0 && (
              <option value="">Current workflow project</option>
            )}
            {projects.map((project) => (
              <option
                key={project.project_id}
                value={project.project_id}
                className="bg-[#12121b]"
              >
                {project.title || "Untitled project"}
              </option>
            ))}
          </select>
        </div>
      </div>

      {mode === "text" ? (
        <ProjectCoach
          key={selectedProjectId}
          refinedIdea={activeContext.refinedIdea}
          breakdown={activeContext.breakdown}
          userProfile={profile}
        />
      ) : (
        <>
          <VoiceCoach
            key={selectedProjectId}
            refinedIdea={activeContext.refinedIdea}
            breakdown={activeContext.breakdown}
            userProfile={profile}
          />
        </>
      )}
    </div>
  );
}
