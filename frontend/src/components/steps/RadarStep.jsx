"use client";
import { useState } from "react";
import { agentApi } from "@/lib/api";

export default function RadarStep({ userProfile, onSelect }) {
  const [ideas, setIdeas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [input, setInput] = useState("Find trending tech projects I can build");

  async function run() {
    setLoading(true);
    setError("");
    setIdeas([]);
    try {
      const data = await agentApi.radar(userProfile, input);
      setIdeas(data.projects || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-8">
        <h2 className="font-[family-name:var(--font-syne)] text-2xl sm:text-3xl font-semibold text-white tracking-tight mb-2">
          Discover trending projects
        </h2>
        <p className="text-white/45 text-sm sm:text-base leading-relaxed">
          Nova searches GitHub and HackerNews to find ideas that match your
          stack right now.
        </p>
      </div>

      {/* Search bar */}
      <div className="flex flex-col sm:flex-row gap-3 mb-8">
        <input
          className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all hover:border-white/20 flex-1"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && run()}
          placeholder="What kind of project are you looking for?"
        />
        <button
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-6 py-2.5 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 flex-shrink-0 sm:w-auto w-full"
          onClick={run}
          disabled={loading}
        >
          {loading ? (
            <span className="loading-dots">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          ) : (
            "Search"
          )}
        </button>
      </div>

      {error && (
        <div className="bg-white/[0.045] border border-red-500/20 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)] bg-red-500/5 p-4 mb-6 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="p-6 animate-pulse bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]"
            >
              <div className="h-5 bg-white/10 rounded w-1/3 mb-3" />
              <div className="h-3 bg-white/5 rounded w-full mb-2" />
              <div className="h-3 bg-white/5 rounded w-2/3" />
            </div>
          ))}
        </div>
      )}

      {/* Results */}
      {!loading && ideas.length > 0 && (
        <div className="grid gap-4">
          {ideas.map((idea, i) => (
            <IdeaCard key={i} idea={idea} onSelect={() => onSelect(idea)} />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && ideas.length === 0 && (
        <div className="p-12 text-center bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
          <div className="text-4xl mb-4">🔍</div>
          <p className="text-white/30">
            Click Search to discover trending projects matched to your skills.
          </p>
        </div>
      )}
    </div>
  );
}

function IdeaCard({ idea, onSelect }) {
  return (
    <div className="p-6 hover:border-indigo-500/30 transition-all group hover:-translate-y-0.5 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-[family-name:var(--font-syne)] font-semibold text-white text-lg mb-2 group-hover:text-indigo-300 transition-colors">
            {idea.title}
          </h3>
          <p className="text-white/50 text-sm leading-relaxed mb-4">
            {idea.description}
          </p>

          {/* Tech stack */}
          {idea.tech_stack?.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-4">
              {idea.tech_stack.map((t) => (
                <span
                  key={t}
                  className="inline-flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-white/70"
                >
                  {t}
                </span>
              ))}
            </div>
          )}

          {/* Why relevant */}
          {idea.why_relevant && (
            <p className="text-white/30 text-xs leading-relaxed border-l-2 border-indigo-600/30 pl-3">
              {idea.why_relevant}
            </p>
          )}

          {/* Links */}
          <div className="flex gap-4 mt-4">
            {idea.github_url && (
              <a
                href={idea.github_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                GitHub →
              </a>
            )}
            {idea.hn_url && (
              <a
                href={idea.hn_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-white/30 hover:text-white/60 flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                HN discussion →
              </a>
            )}
          </div>
        </div>

        <button
          onClick={onSelect}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 flex-shrink-0 text-sm"
        >
          Build this →
        </button>
      </div>
    </div>
  );
}
