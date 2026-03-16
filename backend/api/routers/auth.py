from fastapi import APIRouter, HTTPException
from services.auth import register_user, confirm_user, login_user
from schemas import LoginRequest, RegisterRequest, ConfirmRequest

router = APIRouter()

@router.post("/register")
def register(request: RegisterRequest):
    result = register_user(request.email, request.password, request.name)
    if result.get("status") == "error":
        raise HTTPException(status_code=400, detail=result["message"])
    return result

@router.post("/confirm")
def confirm(request: ConfirmRequest):
    result = confirm_user(request.email, request.confirmation_code)
    if result.get("status") == "error":
        raise HTTPException(status_code=400, detail=result["message"])
    return result

@router.post("/login")
def login(request: LoginRequest):
    result = login_user(request.email, request.password)
    if result.get("status") == "error":
        raise HTTPException(status_code=401, detail=result["message"])
    return result