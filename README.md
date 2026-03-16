# Nova Pulse (DevPilot)

Dev Pilot is an AI project copilot for CS students. It helps users discover trending project ideas, refine them into portfolio-ready builds, generate milestone-based task plans, scaffold GitHub repositories, and practice interview articulation through text and real-time voice coaching.

## Why this project exists

Students often know they should build projects, but struggle with:
- choosing relevant ideas
- narrowing scope
- planning implementation
- showcasing projects in interviews

Dev Pilot  turns that into one guided workflow from idea → execution → interview prep.

## Core workflow

1. **Discover**: Radar agent finds high-signal project directions using GitHub + Hacker News trends.
2. **Refine**: Refiner agent converts rough ideas into clear project specs and a personalized stack.
3. **Breakdown**: Architect agent generates milestones, tasks, skills, and time estimates.
4. **Launch**: GitHub agent scaffolds a real repository with README, folders, and issues.
5. **Coach**: Project coach (text + voice) trains users for interview articulation and resume bullets.

## Key features

- AI-powered trend radar for project discovery
- Multi-turn idea refinement with user-profile context
- Structured task breakdown (milestones, skills, time hints)
- GitHub OAuth + automated repository scaffolding
- Project-aware coaching for interviews and resume writing
- Real-time voice coaching over WebSocket with Nova Sonic
- Voice session summary generation as structured document text
- User/project persistence using DynamoDB single-table design

## Tech stack

### Frontend
- Next.js 16
- React 19
- Tailwind CSS
- React Markdown
- jsPDF + docx export helpers

### Backend
- FastAPI
- Python async services
- AWS Cognito (auth)
- AWS DynamoDB (data)
- GitHub REST API (repo/issues/files)
- Tavily search integration (trend retrieval)

### AI/LLM
- Amazon Bedrock Nova Lite (`us.amazon.nova-2-lite-v1:0`)
- Amazon Nova Sonic (`amazon.nova-2-sonic-v1:0`) for live voice sessions
- Strands agent framework for tool-using agents

## Architecture

### Frontend routes
- `/auth/login`, `/auth/register`
- `/dashboard/idea` (Discover/Refine/Breakdown/Launch flow)
- `/dashboard/projects` and `/dashboard/project/[id]`
- `/dashboard/coach` (text mode + voice mode)

### Backend routers
- `/api/auth/*` → auth + GitHub OAuth callback
- `/api/profile` → user profile read/write
- `/api/agent/*` → radar/refine/breakdown/github/coach/voice

### Data model (DynamoDB)
Partition key: `USER#<user_id>`

Sort key patterns:
- `PROFILE`
- `PROJECT#<project_id>`
- `BREAKDOWN#<project_id>`
- `RESUME#<project_id>`

## Local setup

## 1) Clone repository

```bash
git clone <your-repo-url>
cd nova-pulse
```

## 2) Backend setup

Create and activate a Python virtual environment, then install dependencies.

```bash
python -m venv venv
venv\Scripts\activate
pip install fastapi uvicorn boto3 python-dotenv python-jose requests httpx tavily-python strands-agents
```

> Note: Your voice streaming modules (`aws_sdk_bedrock_runtime`, `smithy_aws_core`) may require additional package setup depending on your environment.

Run backend:

```bash
cd backend
uvicorn api.main:app --reload --port 8000
```

## 3) Frontend setup

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on `http://localhost:3000` and backend on `http://localhost:8000`.

## Environment variables

Create a root `.env` file with values similar to:

```env
PROFILE_NAME=default

# AWS / Cognito
COGNITO_USER_POOL_ID=...
COGNITO_CLIENT_ID=...

# DynamoDB
DYNAMO_TABLE=devpilot

# Search
TAVILY_API_KEY=...

# GitHub OAuth
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...

# Frontend base URL for OAuth redirect
FRONTEND_URL=http://localhost:3000

# Frontend API base (set in frontend env)
NEXT_PUBLIC_API_URL=http://localhost:8000
```

## API highlights

### Agent routes
- `POST /api/agent/radar`
- `POST /api/agent/refine`
- `POST /api/agent/breakdown`
- `POST /api/agent/github`
- `POST /api/agent/coach`
- `POST /api/agent/voice/summary`
- `WS   /api/agent/voice/ws?token=<id_token>`

### Auth/Profile routes
- `POST /api/auth/register`
- `POST /api/auth/confirm`
- `POST /api/auth/login`
- `GET  /api/profile`
- `POST /api/profile`

## Current status

- End-to-end product flow is implemented (discover → launch → coach)
- Voice coaching infrastructure is integrated with Bedrock Nova Sonic
- GitHub scaffolding runs in background tasks after quick repo creation