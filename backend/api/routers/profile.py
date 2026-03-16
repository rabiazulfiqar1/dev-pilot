from fastapi import APIRouter, Depends
from services.dynamo import retrieve_profile, save_profile
from api.dependencies import get_current_user
from schemas import ProfileData

router = APIRouter()

@router.get("/profile")
def get_profile(user=Depends(get_current_user)):
    profile = retrieve_profile(user["sub"])
    return profile or {}

@router.post("/profile")
def update_profile(data: ProfileData, user=Depends(get_current_user)):
    save_profile(user["sub"], data.model_dump())
    return {"status": "saved"}