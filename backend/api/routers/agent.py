from fastapi import APIRouter, Depends, HTTPException, WebSocket, BackgroundTasks
from agents.architect_agent import task_breakdown_agent, ARCHITECT_PROMPT
from agents.refiner_agent import idea_refiner_agent, REFINER_PROMPT
from agents.github_agent import create_repo_quick, scaffold_repo_background
from agents.coach_agent import run_project_coach
from agents.voice_coach_agent import run_voice_coach
from schemas import RefineRequest, BreakdownRequest, GithubRequest, RadarRequest, CoachRequest, ProjectSaveRequest, BreakdownSaveRequest, VoiceSummaryRequest
from api.dependencies import get_current_user
from services.auth import decode_cognito_jwt
import json
from agents.radar_agent import run_radar_agent
from services.dynamo import create_project, list_projects, get_project, save_breakdown, get_breakdown, retrieve_profile, update_project_github
from agents.document_agent import build_voice_session_document_stream

router = APIRouter()

@router.post("/radar")
async def radar(request: RadarRequest):
    result = run_radar_agent(request.user_profile, request.user_input)
    return {"projects": result.get("projects", []) if result else []}

@router.post("/refine")
def refine(request: RefineRequest):
    refiner_system = REFINER_PROMPT.replace("{profile}", str(request.user_profile))

    response, messages = idea_refiner_agent(request.messages,request.user_idea, refiner_system)
    if isinstance(response, dict):
        return {"refined_idea": response, "done": True, "messages": messages}
    return {"message": response, "done": False, "messages": messages}
    
@router.post("/breakdown")
def breakdown(request: BreakdownRequest):
    result = task_breakdown_agent(request.refined_idea, ARCHITECT_PROMPT)
    result = result.removeprefix("```json").removesuffix("```").strip()
    return {"task_breakdown": json.loads(result)}

@router.post("/github")
async def github(
    request: GithubRequest,
    background_tasks: BackgroundTasks,
    user=Depends(get_current_user),
):
    refined_idea = request.refined_idea
    task_breakdown = request.task_breakdown
    project_id = request.project_id

    profile = retrieve_profile(user["sub"])
    github_token = profile.get("github_token") if profile else None

    if not github_token:
        raise HTTPException(status_code=400, detail="GitHub account not connected.")

    try:
        quick = await create_repo_quick(github_token, refined_idea)

        update_project_github(
            user["sub"],
            project_id,
            quick["repo_url"],
            quick["repo_name"],
        )

        background_tasks.add_task(
            scaffold_repo_background,
            github_token,
            quick["repo_full_name"],
            quick["readme_content"],
            quick["folders"],
            task_breakdown,
        )

        return {"repo_url": quick["repo_url"], "repo_name": quick["repo_name"]}
    except HTTPException:
        raise
    except Exception as err:
        raise HTTPException(status_code=502, detail=f"GitHub scaffolding failed: {str(err)}")

@router.post("/project/save")
def save_project(request: ProjectSaveRequest, user=Depends(get_current_user)):
    project_id = create_project(user["sub"], request.dict())
    return {"project_id": project_id}

@router.get("/project/list")
def get_projects(user=Depends(get_current_user)):
    projects = list_projects(user["sub"])
    return {"projects": projects}

@router.get("/project/{project_id}")
def get_one_project(project_id: str, user=Depends(get_current_user)):
    project = get_project(user["sub"], project_id)
    breakdown = get_breakdown(user["sub"], project_id)
    return {"project": project, "breakdown": breakdown}


@router.post("/project/breakdown/save")
def save_project_breakdown(request: BreakdownSaveRequest, user=Depends(get_current_user)):
    save_breakdown(user["sub"], request.project_id, request.breakdown)
    return {"status": "saved"}

@router.post("/coach")
def coach(request: CoachRequest):
    result = run_project_coach(
        message=request.message,
        refined_idea=request.refined_idea,
        task_breakdown=request.task_breakdown,
        user_profile=request.user_profile,
        history=request.history,
    )
    return result

@router.post("/voice/summary")
def voice_summary(request: VoiceSummaryRequest, user=Depends(get_current_user)):
    return build_voice_session_document_stream(
        request.project,
        request.task_breakdown,
        request.user_profile,
        request.transcript,
    )

@router.websocket("/voice/ws")
async def voice_ws(websocket: WebSocket):
    token = websocket.query_params.get("token")
    if not token:
        await websocket.close(code=1008)
        return

    try:
        decode_cognito_jwt(token)
    except Exception:
        await websocket.close(code=1008)
        return

    await websocket.accept()

    data = await websocket.receive_json()
    project = data.get("project", {})
    breakdown = data.get("task_breakdown", [])
    profile = data.get("user_profile", {})

    await run_voice_coach(
        websocket=websocket,
        project=project,
        task_breakdown=breakdown,
        profile=profile,
    )