from fastapi import HTTPException, Header
from services.auth import decode_cognito_jwt

def get_current_user(authorization: str = Header(...)):
    try:
        token = authorization.replace("Bearer ", "")
        user = decode_cognito_jwt(token)
        return user
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired token")