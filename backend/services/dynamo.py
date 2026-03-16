"""
DynamoDB service — single-table design for DevPilot.
 
Table name: devpilot
PK (partition key): USER#<user_id>
SK (sort key):      item type + ID
 
Item types and their sort keys:
  PROFILE                    — user profile (skills, level, etc.)
  PROJECT#<project_id>       — project metadata, status, resume section, voice notes
  BREAKDOWN#<project_id>     — task breakdown (milestones + tasks)
  RESUME#<project_id>        — full resume metadata (ATS score, S3 keys, improvements)
 
Voice session notes and the generated resume section live directly on the
PROJECT# item — they are project-scoped data that the frontend always needs
alongside the project, so co-locating them avoids extra reads.
 
All items for one user live in the same partition → single Query call
to fetch everything. No JOINs, no scans.
 
GSI (Global Secondary Index):
  GSI1-PK: status            — lets you query all in_progress projects
  GSI1-SK: USER#<user_id>    — scoped per user within that status
"""
 
import os
import uuid
from typing import Optional
from datetime import datetime, timezone
 
import boto3
from boto3.dynamodb.conditions import Key, Attr
from dotenv import load_dotenv
 
load_dotenv()
 
PROFILE_NAME = os.getenv("PROFILE_NAME")
TABLE_NAME = os.getenv("DYNAMO_TABLE", "devpilot")
 
session = boto3.Session(profile_name=PROFILE_NAME, region_name="us-east-1")
dynamodb = session.resource("dynamodb", region_name="us-east-1")
table = dynamodb.Table(TABLE_NAME)
 
 
# ---------------------------------------------------------------------------
# Key helpers
# ---------------------------------------------------------------------------
 
def _pk(user_id: str) -> str:
    return f"USER#{user_id}"
 
def _sk_profile() -> str:
    return "PROFILE"
 
def _sk_project(project_id: str) -> str:
    return f"PROJECT#{project_id}"
 
def _sk_breakdown(project_id: str) -> str:
    return f"BREAKDOWN#{project_id}"
 
def _sk_resume(project_id: str) -> str:
    return f"RESUME#{project_id}"
 
def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
 
 
# ---------------------------------------------------------------------------
# User profile
# ---------------------------------------------------------------------------
 
def save_profile(user_id: str, profile: dict) -> None:
    """Create or overwrite the user's profile item."""
    table.put_item(Item={
        "PK": _pk(user_id),
        "SK": _sk_profile(),
        "user_id": user_id,
        "languages": profile.get("languages", []),
        "level": profile.get("level", "beginner"),
        "interests": profile.get("interests", []),
        "hours_per_week": profile.get("hours_per_week", 0),
        "updated_at": _now_iso(),
    })
 
 
def retrieve_profile(user_id: str) -> Optional[dict]:
    """Fetch the user's profile. Returns None if not found."""
    resp = table.get_item(Key={"PK": _pk(user_id), "SK": _sk_profile()})
    return resp.get("Item")
 
 
def save_github_token(user_id: str, github_token: str) -> None:
    """Store the GitHub OAuth token on the user's profile item."""
    table.update_item(
        Key={"PK": _pk(user_id), "SK": _sk_profile()},
        UpdateExpression="SET github_token = :t, updated_at = :u",
        ExpressionAttributeValues={":t": github_token, ":u": _now_iso()},
    )
 
 
# ---------------------------------------------------------------------------
# Projects — CRUD
# ---------------------------------------------------------------------------
 
def create_project(user_id: str, project_data: dict) -> str:
    """
    Save a new project. Returns the generated project_id.
 
    project_data keys:
      title, description, tech_stack, source_github_url(optional) ,github_url (optional),
      hn_url (optional), why_relevant (optional)
    """
    project_id = str(uuid.uuid4())
    table.put_item(Item={
        "PK": _pk(user_id),
        "SK": _sk_project(project_id),
        "project_id": project_id,
        "user_id": user_id,
        "title": project_data.get("title", ""),
        "description": project_data.get("description", ""),
        "tech_stack": project_data.get("tech_stack", []),
        "source_github_url": project_data.get("source_github_url", ""),
        "github_url": project_data.get("github_url", ""),  # initially blank until scaffolding completes    
        "hn_url": project_data.get("hn_url", ""),
        "why_relevant": project_data.get("why_relevant", ""),
        "status": "saved",          # saved | in_progress | completed | archived
        # GSI for status-based queries
        "GSI1-PK": "saved",
        "GSI1-SK": _pk(user_id),
        "created_at": _now_iso(),
        "updated_at": _now_iso(),
    })
    return project_id
 
 
def get_project(user_id: str, project_id: str) -> Optional[dict]:
    """Fetch a single project by ID."""
    resp = table.get_item(Key={
        "PK": _pk(user_id),
        "SK": _sk_project(project_id),
    })
    return resp.get("Item")
 
 
def list_projects(user_id: str, status: Optional[str] = None) -> list[dict]:
    """
    List all projects for a user.
    Optionally filter by status: saved | in_progress | completed
    Note: FilterExpression must be omitted (not None) when unused — boto3
    raises ParamValidationError if you pass None explicitly.
    """
    kwargs: dict = {
        "KeyConditionExpression": (
            Key("PK").eq(_pk(user_id)) &
            Key("SK").begins_with("PROJECT#")
        )
    }
    if status:
        kwargs["FilterExpression"] = Attr("status").eq(status)
    resp = table.query(**kwargs)
    items = resp.get("Items", [])
    return sorted(items, key=lambda x: x.get("updated_at", ""), reverse=True)
 
 
def update_project_status(user_id: str, project_id: str, status: str) -> None:
    """
    Move a project through its lifecycle.
    status: saved → in_progress → completed | archived
    """
    valid = {"saved", "in_progress", "completed", "archived"}
    if status not in valid:
        raise ValueError(f"status must be one of {valid}")
 
    table.update_item(
        Key={"PK": _pk(user_id), "SK": _sk_project(project_id)},
        UpdateExpression="SET #s = :s, #u = :u, #gsi = :gsi",
        ExpressionAttributeNames={"#s": "status", "#u": "updated_at", "#gsi": "GSI1-PK"},
        ExpressionAttributeValues={
            ":s": status,
            ":u": _now_iso(),
            ":gsi": status,   # keep GSI in sync
        },
    )
 
 
def update_project_github(user_id: str, project_id: str, github_url: str, repo_name: str) -> None:
    """Attach the GitHub repo URL after scaffolding completes."""
    table.update_item(
        Key={"PK": _pk(user_id), "SK": _sk_project(project_id)},
        UpdateExpression="SET github_url = :g, repo_name = :r, updated_at = :u",
        ExpressionAttributeValues={
            ":g": github_url,
            ":r": repo_name,
            ":u": _now_iso(),
        },
    )
 
 
def get_latest_project(user_id: str) -> Optional[dict]:
    """
    Returns the most recently updated in_progress project,
    falling back to the most recently updated project of any status.
    Used by voice_agent and resume_agent to load context automatically.
    """
    # Try in_progress first — most relevant for counselling
    projects = list_projects(user_id, status="in_progress")
    if not projects:
        projects = list_projects(user_id)
    return projects[0] if projects else None
 
 
# ---------------------------------------------------------------------------
# Task breakdown
# ---------------------------------------------------------------------------
 
def save_breakdown(user_id: str, project_id: str, breakdown: list) -> None:
    """
    Save the architect agent's milestone+task breakdown for a project.
    Overwrites any existing breakdown for this project.
 
    breakdown: list of { milestone, tasks: [{ task, time_estimate, skills_to_learn, hints }] }
    """
    table.put_item(Item={
        "PK": _pk(user_id),
        "SK": _sk_breakdown(project_id),
        "project_id": project_id,
        "user_id": user_id,
        "milestones": breakdown,
        "task_count": sum(len(m.get("tasks", [])) for m in breakdown),
        "created_at": _now_iso(),
        "updated_at": _now_iso(),
    })
    # Also flip project status to in_progress when breakdown is saved
    update_project_status(user_id, project_id, "in_progress")
 
 
def get_breakdown(user_id: str, project_id: str) -> Optional[dict]:
    """Fetch the task breakdown for a project."""
    resp = table.get_item(Key={
        "PK": _pk(user_id),
        "SK": _sk_breakdown(project_id),
    })
    return resp.get("Item")
 
 
def update_task_complete(user_id: str, project_id: str, milestone_idx: int, task_idx: int) -> None:
    """
    Mark a single task as done.
    Uses DynamoDB's nested update expression to update a specific list element.
    """
    table.update_item(
        Key={"PK": _pk(user_id), "SK": _sk_breakdown(project_id)},
        UpdateExpression=f"SET milestones[{milestone_idx}].tasks[{task_idx}].completed = :v, updated_at = :u",
        ExpressionAttributeValues={":v": True, ":u": _now_iso()},
    )