"use client";
import { useState, useEffect } from "react";
import { agentApi } from "@/lib/api";

export default function BreakdownStep({ refinedIdea, onDone, onBack }) {
  const [breakdown, setBreakdown] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({});

  useEffect(() => {
    generate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function generate() {
    setLoading(true);
    setError("");
    try {
      const data = await agentApi.breakdown(refinedIdea);
      const milestones = data.task_breakdown || [];
      setBreakdown(milestones);
      // Expand first milestone by default
      if (milestones.length > 0) {
        setExpanded({ 0: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const totalTasks =
    breakdown?.reduce((s, m) => s + (m.tasks?.length || 0), 0) || 0;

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
            Task breakdown
          </h2>
          <p className="text-white/45 text-sm leading-relaxed">
            Nova mapped your project into milestones and tasks.
          </p>
        </div>
      </div>

      {loading && (
        <div className="p-12 text-center bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
          <div className="loading-dots text-indigo-400 text-2xl mb-4">
            <span>.</span>
            <span>.</span>
            <span>.</span>
          </div>
          <p className="text-white/30 text-sm">
            Nova is planning your project...
          </p>
        </div>
      )}

      {error && (
        <div className="bg-white/[0.045] border border-red-500/20 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)] bg-red-500/5 p-4 mb-4 text-red-400 text-sm flex items-center justify-between">
          <span>{error}</span>
          <button
            onClick={generate}
            className="bg-white/5 hover:bg-white/10 text-white/80 font-medium px-3 py-1.5 rounded-xl border border-white/10 transition-all duration-200 hover:border-white/20 text-sm"
          >
            Retry
          </button>
        </div>
      )}

      {breakdown && (
        <>
          {/* Summary bar */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <div className="px-5 py-3 flex-1 text-center bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
              <div className="text-2xl font-[family-name:var(--font-syne)] font-bold text-white">
                {breakdown.length}
              </div>
              <div className="text-white/40 text-xs mt-0.5">Milestones</div>
            </div>
            <div className="px-5 py-3 flex-1 text-center bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
              <div className="text-2xl font-[family-name:var(--font-syne)] font-bold text-white">
                {totalTasks}
              </div>
              <div className="text-white/40 text-xs mt-0.5">Tasks</div>
            </div>
            <div className="px-5 py-3 flex-1 text-center bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
              <div className="text-2xl font-[family-name:var(--font-syne)] font-bold text-white">
                {breakdown.reduce((s, m) => {
                  const hrs =
                    m.tasks?.reduce((ts, t) => {
                      const match = t.time_estimate?.match(/(\d+)/);
                      return ts + (match ? parseInt(match[1]) : 0);
                    }, 0) || 0;
                  return s + hrs;
                }, 0)}
                h
              </div>
              <div className="text-white/40 text-xs mt-0.5">Est. hours</div>
            </div>
          </div>

          {/* Milestones */}
          <div className="space-y-3 mb-8">
            {breakdown.map((milestone, mi) => (
              <div
                key={mi}
                className="overflow-hidden bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]"
              >
                <button
                  className="w-full flex items-center justify-between p-5 text-left hover:bg-white/[0.02] transition-colors"
                  onClick={() => setExpanded((e) => ({ ...e, [mi]: !e[mi] }))}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-7 h-7 rounded-full bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 text-xs font-semibold flex-shrink-0">
                      {mi + 1}
                    </div>
                    <div>
                      <p className="font-medium text-white text-sm">
                        {milestone.milestone ||
                          milestone.title ||
                          `Milestone ${mi + 1}`}
                      </p>
                      <p className="text-white/30 text-xs mt-0.5">
                        {milestone.tasks?.length || 0} tasks
                      </p>
                    </div>
                  </div>
                  <span className="text-white/20 text-sm">
                    {expanded[mi] ? "▲" : "▼"}
                  </span>
                </button>

                {expanded[mi] && milestone.tasks?.length > 0 && (
                  <div className="border-t border-white/5 divide-y divide-white/5">
                    {milestone.tasks.map((task, ti) => (
                      <div key={ti} className="px-5 py-4">
                        <div className="flex items-start gap-3">
                          <div className="w-1.5 h-1.5 rounded-full bg-indigo-500/50 mt-2 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-white/80 text-sm font-medium mb-1">
                              {task.task}
                            </p>
                            <div className="flex flex-wrap gap-3 text-xs text-white/30">
                              {task.time_estimate && (
                                <span>⏱ {task.time_estimate}</span>
                              )}
                              {task.skills_to_learn?.length > 0 && (
                                <span>
                                  🎯 {task.skills_to_learn.join(", ")}
                                </span>
                              )}
                            </div>
                            {task.hints && (
                              <p className="text-white/25 text-xs mt-2 leading-relaxed">
                                💡 {task.hints}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <button
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-3 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 w-full"
            onClick={() => onDone(breakdown)}
          >
            Scaffold GitHub repo →
          </button>
        </>
      )}
    </div>
  );
}
