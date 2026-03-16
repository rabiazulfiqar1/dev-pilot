"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { projectApi } from "@/lib/api";

export default function ProjectsPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const data = await projectApi.list();
        setProjects(data.projects || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    if (user) load();
  }, [user]);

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

  return (
    <div>
      <div className="mb-6 card p-6">
        <p className="text-xs uppercase tracking-widest text-white/30 mb-2">
          Tracking
        </p>
        <h1 className="font-display text-3xl font-bold text-white mb-2">
          My Projects
        </h1>
        <p className="text-white/40">All your projects in one place.</p>
      </div>

      {projects.length === 0 ? (
        <div className="card p-12 text-center">
          <p className="text-white/40 mb-6">No projects yet.</p>
          <Link href="/dashboard" className="btn-primary px-6 py-3">
            Start a project →
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {projects.map((project) => (
            <Link
              key={project.project_id}
              href={`/dashboard/project/${project.project_id}`}
              className="card p-5 hover:border-brand-500/30 transition-all block"
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <h3 className="font-display text-lg font-semibold text-white">
                  {project.title}
                </h3>
                <span className="tag">{project.status}</span>
              </div>
              <p className="text-white/40 text-sm mb-3">
                {project.description}
              </p>
              <div className="flex flex-wrap gap-2">
                {project.tech_stack?.map((t) => (
                  <span key={t} className="tag">
                    {t}
                  </span>
                ))}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
