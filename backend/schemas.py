from pydantic import BaseModel, Field

class LoginRequest(BaseModel):
    email: str
    password: str

class ProfileData(BaseModel):
    level: str
    languages: list[str]
    interests: list[str]
    hours_per_week: int

class RegisterRequest(BaseModel):
    name: str
    email: str
    password: str

class ConfirmRequest(BaseModel):
    email: str
    confirmation_code: str

class RefineRequest(BaseModel):
    messages: list = []
    user_idea: str
    user_profile: dict

class BreakdownRequest(BaseModel):
    refined_idea: dict

class RadarRequest(BaseModel):
    user_profile: dict
    user_input: str

class GithubRequest(BaseModel):
    refined_idea: dict
    task_breakdown: list
    project_id: str

class ProjectSaveRequest(BaseModel):
    title: str
    description: str
    tech_stack: list[str]
    source_github_url: str = ""
    github_url: str = ""
    hn_url: str = ""
    why_relevant: str = ""

class CoachRequest(BaseModel):
    message: str
    refined_idea: dict | None = None
    task_breakdown: list | None = None
    user_profile: dict | None = None
    history: list = []

class BreakdownSaveRequest(BaseModel):
    project_id: str
    breakdown: list

class VoiceSummaryRequest(BaseModel):
    project: dict | None = None
    task_breakdown: list | None = None
    user_profile: dict | None = None
    transcript: list[dict] = Field(default_factory=list)