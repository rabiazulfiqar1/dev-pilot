// lib/api.js — matches your exact backend routes

const BASE = process.env.NEXT_PUBLIC_API_URL || '';

function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('id_token');
}

async function request(method, path, body) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || data.error || data.message || `Error ${res.status}`);
  }
  return data;
}

// ── Auth — POST /api/auth/* ──────────────────────────────────────────────

export const authApi = {
  register: (email, password, name) =>
    request('POST', '/api/auth/register', { email, password, name }),

  confirm: (email, code) =>
    request('POST', '/api/auth/confirm', { email, confirmation_code: code }),

  login: async (email, password) => {
    const data = await request('POST', '/api/auth/login', { email, password });
    if (typeof window !== 'undefined') {
      if (data.access_token) localStorage.setItem('access_token', data.access_token);
      if (data.id_token)     localStorage.setItem('id_token', data.id_token);
    }
    return data;
  },

  logout: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('id_token');
    }
  },

  connectGithub: (userId, returnTo) => {
    const resolvedReturnTo =
      returnTo ||
      `${window.location.pathname}${window.location.search || ""}`;
    window.location.href = `http://localhost:8000/api/auth/github?user_id=${encodeURIComponent(userId)}&return_to=${encodeURIComponent(resolvedReturnTo)}`;
  },
};

// ── Agents — POST /api/agent/* ──────────────────────────────────────────

export const agentApi = {
  // Radar — discovers trending project ideas
  // Your pipeline.py likely handles this; adjust path if needed
  radar: (userProfile, userInput) =>
    request('POST', '/api/agent/radar', {
      user_profile: userProfile,
      user_input: userInput,
    }),

  // Refine — multi-turn conversation; pass full message history each call
  refine: (messages, userIdea, userProfile) =>
    request('POST', '/api/agent/refine', {
      messages,
      user_idea: userIdea,
      user_profile: userProfile,
    }),

  // Breakdown — single Nova call, returns milestones + tasks
  breakdown: (refinedIdea) =>
    request('POST', '/api/agent/breakdown', { refined_idea: refinedIdea }),

  // GitHub scaffold — requires GitHub OAuth token connected
  github: (refinedIdea, taskBreakdown, projectId) =>
    request('POST', '/api/agent/github', {
      refined_idea: refinedIdea,
      task_breakdown: taskBreakdown,
      project_id: projectId,
    }),

  // Project coach — articulation, resume, career and interview prep
  coach: (message, refinedIdea, taskBreakdown, userProfile, history = []) =>
    request('POST', '/api/agent/coach', {
      message,
      refined_idea: refinedIdea,
      task_breakdown: taskBreakdown,
      user_profile: userProfile,
      history,
    }),

  voiceSummary: (project, taskBreakdown, userProfile, transcript) =>
    request("POST", "/api/agent/voice/summary", {
      project,
      task_breakdown: taskBreakdown,
      user_profile: userProfile,
      transcript,
    }),
};


// ── Profile — GET/POST /api/profile ─────────────────────────────────────
// Reads from and writes to DynamoDB via backend/services/dynamo.py
 
export const profileApi = {
  get:  ()     => request('GET',  '/api/profile'),
  save: (data) => request('POST', '/api/profile', data),
};

export const projectApi = {
  save: (data) =>
    request('POST', '/api/agent/project/save', data),

  list: () =>
    request('GET', '/api/agent/project/list'),

  get: (projectId) =>
    request('GET', `/api/agent/project/${projectId}`),
};

projectApi.saveBreakdown = (projectId, breakdown) =>
  request('POST', '/api/agent/project/breakdown/save', {
    project_id: projectId,
    breakdown: breakdown,
  });