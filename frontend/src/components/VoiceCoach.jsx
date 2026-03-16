"use client";

import { useEffect, useRef, useState } from "react";
import VoiceWaveVisualizer from "@/components/VoiceWaveVisualizer";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { saveAs } from "file-saver";
import { Document, Packer, Paragraph, HeadingLevel } from "docx";
import { jsPDF } from "jspdf";

function apiBase() {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") return window.location.origin;
  return "http://localhost:3000";
}

function wsUrl(token) {
  const base = apiBase();
  const protocol = base.startsWith("https") ? "wss" : "ws";
  const host = base.replace(/^https?:\/\//, "");
  return `${protocol}://${host}/api/agent/voice/ws?token=${encodeURIComponent(token)}`;
}

export default function VoiceCoach({ refinedIdea, breakdown, userProfile }) {
  const [messages, setMessages] = useState([]);
  const [mode, setMode] = useState("chat");
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [recording, setRecording] = useState(false);
  const [interviewStarted, setInterviewStarted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState("");

  const [docLoading, setDocLoading] = useState(false);
  const [docError, setDocError] = useState("");
  const [sessionDoc, setSessionDoc] = useState("");

  const wsRef = useRef(null);
  const audioContextRef = useRef(null);
  const processorRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const sourceRef = useRef(null);
  const audioQueueRef = useRef([]);
  const isPlayingRef = useRef(false);
  const modeRef = useRef(mode);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // ── Audio playback ──────────────────────────────────────────────────────

  async function playAudioChunk(base64Data, sampleRate) {
    audioQueueRef.current.push({ base64Data, sampleRate });
    if (!isPlayingRef.current) await drainAudioQueue();
  }

  async function drainAudioQueue() {
    isPlayingRef.current = true;
    setIsSpeaking(true);
    while (audioQueueRef.current.length > 0) {
      const { base64Data, sampleRate } = audioQueueRef.current.shift();
      const binary = atob(base64Data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

      const int16 = new Int16Array(bytes.buffer);
      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768.0;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext({ sampleRate });
      }
      const ctx = audioContextRef.current;
      const buffer = ctx.createBuffer(1, float32.length, sampleRate);
      buffer.copyToChannel(float32, 0);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      await new Promise((resolve) => {
        source.onended = resolve;
        source.start();
      });
    }
    isPlayingRef.current = false;
    setIsSpeaking(false);
  }

  function stopAudio() {
    audioQueueRef.current = [];
    isPlayingRef.current = false;
    setIsSpeaking(false);
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
  }

  // ── WebSocket ───────────────────────────────────────────────────────────

  function sendJson(payload) {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify(payload));
  }

  async function connect() {
    if (connected || connecting) return;
    const token = localStorage.getItem("id_token");
    if (!token) {
      setError("Please login again.");
      return;
    }

    setConnecting(true);
    setError("");

    const socket = new WebSocket(wsUrl(token));
    wsRef.current = socket;

    socket.onopen = () => {
      setConnected(true);
      setConnecting(false);
      setInterviewStarted(false);

      // Pehla message — project context
      socket.send(
        JSON.stringify({
          project: refinedIdea,
          task_breakdown: breakdown,
          user_profile: userProfile,
        }),
      );

      // Interview mode kickoff
      if (modeRef.current === "interview") {
        const kickoff =
          "Start interviewer mode now. Ask one realistic technical interview question about my project. Wait for my answer after each question.";
        setMessages((prev) => [
          ...prev,
          { role: "user", text: "[Interview mode started]" },
        ]);
        sendJson({ type: "text", message: kickoff });
        setInterviewStarted(true);
      }
    };

    socket.onmessage = async (event) => {
      try {
        const payload = JSON.parse(event.data);

        if (payload.type === "audio") {
          await playAudioChunk(payload.data, payload.sample_rate || 24000);
          return;
        }

        if (payload.type === "interruption") {
          stopAudio();
          return;
        }

        if (payload.type === "transcript") {
          if (payload.is_final && payload.role === "ASSISTANT") {
            setMessages((prev) => [
              ...prev,
              { role: "assistant", text: payload.text },
            ]);
          }
          if (payload.is_final && payload.role === "USER") {
            setMessages((prev) => [
              ...prev,
              { role: "user", text: payload.text },
            ]);
          }
          return;
        }

        if (payload.type === "error") {
          setError(payload.message || "Voice session error");
        }
      } catch {
        setError("Invalid payload");
      }
    };

    socket.onclose = () => {
      setConnected(false);
      setConnecting(false);
      setIsSpeaking(false);
    };

    socket.onerror = () => {
      setError("Voice socket connection failed");
      setConnected(false);
      setConnecting(false);
    };
  }

  function disconnect() {
    sendJson({ type: "end_session" });
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnected(false);
    setConnecting(false);
    setRecording(false);
    setInterviewStarted(false);
    stopAudio();
    stopMicCapture();
  }

  // ── Mic capture ─────────────────────────────────────────────────────────

  async function startMicCapture() {
    if (recording) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const ctx = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      sourceRef.current = source;
      const processor = ctx.createScriptProcessor(1024, 1, 1);
      processorRef.current = processor;

      source.connect(processor);
      processor.connect(ctx.destination);

      processor.onaudioprocess = (e) => {
        const float32 = e.inputBuffer.getChannelData(0);
        const int16 = new Int16Array(float32.length);
        for (let i = 0; i < float32.length; i++) {
          const s = Math.max(-1, Math.min(1, float32[i]));
          int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
        }
        const bytes = new Uint8Array(int16.buffer);
        let binary = "";
        for (let i = 0; i < bytes.byteLength; i++)
          binary += String.fromCharCode(bytes[i]);
        sendJson({ type: "audio_chunk", audio: btoa(binary) });
      };

      setRecording(true);
    } catch {
      setError("Microphone access failed");
    }
  }

  function stopMicCapture() {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setRecording(false);
    sendJson({ type: "audio_end" });
  }

  function sendText() {
    const message = input.trim();
    if (!message || !connected) return;
    setMessages((prev) => [...prev, { role: "user", text: message }]);
    sendJson({ type: "text", message });
    setInput("");
  }

  useEffect(() => {
    return () => {
      disconnect();
    };
  }, []);

  // ── UI ──────────────────────────────────────────────────────────────────

  return (
    <div className="mt-6 p-6 sm:p-7 bg-white/[0.045] border border-white/10 rounded-2xl backdrop-blur-sm">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <button
          type="button"
          onClick={() => {
            setMode("chat");
            setInterviewStarted(false);
          }}
          className={`px-3 py-1.5 rounded-lg border text-sm transition-all ${mode === "chat" ? "bg-indigo-600/20 border-indigo-500 text-indigo-300" : "bg-white/5 border-white/10 text-white/60"}`}
        >
          Chat mode
        </button>
        <button
          type="button"
          onClick={() => setMode("interview")}
          className={`px-3 py-1.5 rounded-lg border text-sm transition-all ${mode === "interview" ? "bg-indigo-600/20 border-indigo-500 text-indigo-300" : "bg-white/5 border-white/10 text-white/60"}`}
        >
          Interview mode
        </button>
        <button
          type="button"
          onClick={connected ? disconnect : connect}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-medium px-4 py-2.5 rounded-xl transition-all"
        >
          {connected
            ? "Disconnect"
            : connecting
              ? "Connecting..."
              : "Connect Voice"}
        </button>
        <button
          type="button"
          disabled={!connected}
          onClick={recording ? stopMicCapture : startMicCapture}
          className="bg-white/5 hover:bg-white/10 text-white/80 font-medium px-4 py-2.5 rounded-xl border border-white/10 transition-all disabled:opacity-40"
        >
          {recording ? "Stop Mic" : "Start Mic"}
        </button>

        {connected && mode === "interview" && !interviewStarted && (
          <button
            type="button"
            onClick={() => {
              setMessages((prev) => [
                ...prev,
                { role: "user", text: "[Interview started]" },
              ]);
              sendJson({
                type: "text",
                message:
                  "Start interviewer mode now. Ask one realistic technical interview question.",
              });
              setInterviewStarted(true);
            }}
            className="bg-white/5 text-white/80 px-3 py-2 rounded-xl border border-white/10 text-sm"
          >
            Start interview
          </button>
        )}
      </div>

      {/* Status indicators */}
      <div className="mb-3 flex items-center gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${recording ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300" : "border-white/10 bg-white/5 text-white/40"}`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${recording ? "bg-emerald-400 animate-pulse" : "bg-white/30"}`}
          />
          Listening
        </span>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${isSpeaking ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-300" : "border-white/10 bg-white/5 text-white/40"}`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${isSpeaking ? "bg-indigo-400 animate-pulse" : "bg-white/30"}`}
          />
          Speaking
        </span>
      </div>

      <div className="mt-4 p-3 rounded-xl border border-white/10 bg-white/5">
        <p className="text-white/75 text-base font-medium mb-1">Voice Coach</p>
        <p className="text-white/45 text-base leading-relaxed">
          {!connected
            ? "Click Connect Voice to start your session."
            : !recording
              ? "Connected. Click Start Mic and begin speaking."
              : "Mic is live. Speak naturally and Nova will respond."}
        </p>
      </div>

      <VoiceWaveVisualizer
        isActive={recording || isSpeaking}
        color={recording ? "emerald" : "indigo"}
        height={56}
      />

      {error && <p className="mt-3 text-red-400 text-sm">{error}</p>}
    </div>
  );
}
