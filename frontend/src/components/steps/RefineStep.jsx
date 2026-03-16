"use client";
import { useState, useEffect, useRef } from "react";
import { agentApi } from "@/lib/api";

export default function RefineStep({
  initialIdea,
  userProfile,
  onDone,
  onBack,
}) {
  const [messages, setMessages] = useState([]); // [{role, content}] for display
  const [history, setHistory] = useState([]); // API message history
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refined, setRefined] = useState(null);
  const bottomRef = useRef(null);
  const didSendInitial = useRef(false);

  // Auto-send the initial idea on mount
  useEffect(() => {
    if (initialIdea && !didSendInitial.current) {
      didSendInitial.current = true;
      const initialMsg = initialIdea.description
        ? `I want to build: ${initialIdea.title}. ${initialIdea.description}`
        : `I want to build: ${initialIdea.title}`;
      sendMessage(initialMsg, []);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage(text, currentHistory) {
    if (!text.trim()) return;
    setLoading(true);
    setError("");

    const userMsg = { role: "user", content: text };
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");

    const newHistory = [...currentHistory, userMsg];

    try {
      const data = await agentApi.refine(newHistory, text, userProfile);

      // Update API history
      const updatedHistory = [
        ...newHistory,
        {
          role: "assistant",
          content: data.message || JSON.stringify(data.refined_idea),
        },
      ];
      setHistory(updatedHistory);

      if (data.done && data.refined_idea) {
        setRefined(data.refined_idea);
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: "Great — I've got everything I need. Here's your refined project idea:",
            isComplete: true,
            refined: data.refined_idea,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: data.message },
        ]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleSend() {
    sendMessage(input, history);
  }

  function startFromBlankIdea() {
    setInput("I want to build ");
  }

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
            Refine your idea
          </h2>
          <p className="text-white/45 text-sm leading-relaxed">
            Nova will ask 1-2 questions to understand your project.
          </p>
        </div>
      </div>

      <div className="p-0 overflow-hidden mb-4 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
        <div className="p-5 sm:p-6 space-y-4 min-h-[300px] max-h-[450px] overflow-y-auto">
          {!initialIdea && messages.length === 0 && (
            <div className="p-4 rounded-xl border border-indigo-500/20 bg-indigo-600/10">
              <p className="text-white/80 text-sm mb-3">
                You skipped Discover. Start directly by describing your own
                idea.
              </p>
              <button
                type="button"
                onClick={startFromBlankIdea}
                className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2 rounded-xl transition-all duration-200"
              >
                Start from blank idea
              </button>
            </div>
          )}

          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[80%] ${msg.role === "user" ? "order-2" : "order-1"}`}
              >
                {msg.role === "assistant" && (
                  <div className="flex items-center gap-2 mb-1.5">
                    <div className="w-5 h-5 rounded-full bg-indigo-600/30 border border-indigo-500/30 flex items-center justify-center">
                      <span style={{ fontSize: "10px" }}>N</span>
                    </div>
                    <span className="text-white/30 text-xs">Nova</span>
                  </div>
                )}
                <div
                  className={`rounded-2xl px-4 py-3 text-sm leading-relaxed
                  ${
                    msg.role === "user"
                      ? "bg-indigo-600/20 border border-indigo-500/20 text-white rounded-tr-sm"
                      : "bg-white/5 border border-white/10 text-white/80 rounded-tl-sm"
                  }
                `}
                >
                  {msg.text}
                </div>
                {msg.isComplete && msg.refined && (
                  <RefinedCard idea={msg.refined} />
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white/5 border border-white/10 rounded-2xl rounded-tl-sm px-4 py-3">
                <span className="loading-dots text-white/40 text-lg">
                  <span>.</span>
                  <span>.</span>
                  <span>.</span>
                </span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input bar */}
        {!refined && (
          <div className="border-t border-white/5 p-4 flex gap-3">
            <input
              className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50 transition-all hover:border-white/20 flex-1"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !loading && handleSend()}
              placeholder="Reply to Nova..."
              disabled={loading}
            />
            <button
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-2.5 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5"
              onClick={handleSend}
              disabled={loading || !input.trim()}
            >
              Send
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="bg-white/[0.045] border border-red-500/20 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)] bg-red-500/5 p-4 mb-4 text-red-400 text-sm">
          {error}
        </div>
      )}

      {refined && (
        <button
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-5 py-3 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_8px_20px_rgba(79,70,229,0.35)] hover:-translate-y-0.5 w-full"
          onClick={() => onDone(refined)}
        >
          Generate task breakdown →
        </button>
      )}
    </div>
  );
}

function RefinedCard({ idea }) {
  return (
    <div className="mt-3 p-4 border-indigo-500/20 bg-indigo-600/5 bg-white/[0.045] border rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
      <div className="text-xs text-indigo-400 font-medium mb-2 uppercase tracking-wide">
        Refined idea
      </div>
      <p className="text-white font-medium mb-1">{idea.title}</p>
      <p className="text-white/50 text-xs leading-relaxed mb-3">
        {idea.description}
      </p>
      {idea.tech_stack?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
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
    </div>
  );
}
