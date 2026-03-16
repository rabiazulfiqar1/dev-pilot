"use client";

import { useState, useEffect, useRef } from "react";
import { agentApi } from "@/lib/api";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";

const QUICK_PROMPTS = [
  "How do I explain this project in an interview?",
  "What problem does my project solve?",
  "What was the hardest part to build?",
  "What roles does this project qualify me for?",
  "What should I learn next?",
  "How do I write this as a resume bullet?",
  "What impact can I claim for this project?",
  "Ask me about my project like an interviewer",
  "What technical questions might they ask?",
];

function MarkdownMessage({ text }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeSanitize]}
      components={{
        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
        ul: ({ children }) => (
          <ul className="list-disc pl-5 space-y-1 mb-2 last:mb-0">
            {children}
          </ul>
        ),
        ol: ({ children }) => (
          <ol className="list-decimal pl-5 space-y-1 mb-2 last:mb-0">
            {children}
          </ol>
        ),
        strong: ({ children }) => (
          <strong className="font-semibold text-white">{children}</strong>
        ),
        h1: ({ children }) => (
          <h4 className="font-semibold text-white mb-2">{children}</h4>
        ),
        h2: ({ children }) => (
          <h5 className="font-semibold text-white mb-2">{children}</h5>
        ),
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-300 underline"
          >
            {children}
          </a>
        ),
      }}
    >
      {text || ""}
    </ReactMarkdown>
  );
}

export default function ProjectCoach({ refinedIdea, breakdown, userProfile }) {
  const [messages, setMessages] = useState([]);
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const el = messagesEndRef.current;
    if (!el) return;

    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [messages, loading]);

  async function ask(message) {
    if (!message?.trim()) return;

    const userMessage = { role: "user", text: message };
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setLoading(true);
    setError("");

    const nextHistory = [...history, { role: "user", content: message }];

    try {
      const result = await agentApi.coach(
        message,
        refinedIdea,
        breakdown,
        userProfile,
        nextHistory,
      );

      let assistantText = result.message;
      if (result.resume_tips?.length) {
        assistantText += `\n\nSuggested ATS bullets:\n${result.resume_tips
          .map((tip) => `• ${tip}`)
          .join("\n")}`;
      }

      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: assistantText },
      ]);
      setHistory([
        ...nextHistory,
        { role: "assistant", content: assistantText },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-10 p-6 sm:p-7 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_10px_35px_rgba(0,0,0,0.25)]">
      <div className="mb-5">
        <p className="text-xs uppercase tracking-[0.14em] text-white/35 mb-2">
          Project Coach
        </p>
        <h3 className="font-[family-name:var(--font-syne)] text-xl sm:text-2xl font-semibold text-white mb-1">
          Practice articulation, resume, and interviews
        </h3>
        <p className="text-white/45 text-sm">
          Ask Nova about your project story, role fit, learning roadmap, and
          interview prep.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => ask(prompt)}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg border text-xs font-medium transition-all bg-white/[0.04] border-white/10 text-white/70 hover:border-indigo-400/50 hover:text-white disabled:opacity-40"
          >
            {prompt}
          </button>
        ))}
      </div>

      <div className="border border-white/10 rounded-2xl overflow-hidden">
        <div
          ref={messagesEndRef}
          className="min-h-[220px] max-h-[380px] overflow-y-auto p-4 space-y-3 bg-black/10"
        >
          {messages.length === 0 && (
            <p className="text-white/30 text-sm">
              Start with a quick prompt above, or type your own question.
            </p>
          )}

          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-base whitespace-pre-wrap leading-relaxed ${
                  message.role === "user"
                    ? "bg-indigo-600/20 border border-indigo-500/30 text-white"
                    : "bg-white/5 border border-white/10 text-white/85"
                }`}
              >
                {message.role === "assistant" ? (
                  <MarkdownMessage text={message.text} />
                ) : (
                  <span className="whitespace-pre-wrap">{message.text}</span>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white/5 border border-white/10 rounded-2xl px-4 py-3 text-white/50 text-sm">
                Nova is thinking...
              </div>
            </div>
          )}
        </div>

        <div className="p-3 border-t border-white/10 flex gap-2">
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !loading && input.trim()) {
                ask(input);
              }
            }}
            placeholder="Ask about interview framing, role fit, resume bullets..."
            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500/50"
            disabled={loading}
          />
          <button
            type="button"
            onClick={() => ask(input)}
            disabled={loading || !input.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Ask
          </button>
        </div>
      </div>

      {error && <p className="mt-3 text-red-400 text-sm">{error}</p>}
    </div>
  );
}
