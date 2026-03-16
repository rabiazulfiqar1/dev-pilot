from fastapi import FastAPI
from api.routers.auth import router as auth_router
from api.routers.agent import router as agent_router
from api.routers.github import router as github_router
from api.routers.profile import router as profile_router

app = FastAPI()
app.include_router(auth_router, prefix="/api/auth", tags=["auth"])
app.include_router(profile_router, prefix="/api", tags=["profile"])
app.include_router(agent_router, prefix="/api/agent", tags=["agent"])
app.include_router(github_router, prefix="/api/auth", tags=["github"])