from fastapi import APIRouter
from fastapi.responses import RedirectResponse
import httpx
import os
import json
import base64
from urllib.parse import urlparse, parse_qsl, urlencode, urlunparse
from dotenv import load_dotenv
from services.dynamo import save_github_token

load_dotenv()

router = APIRouter()

GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID")
GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET")
FRONTEND_URL = os.getenv("FRONTEND_URL")


def _append_query(url: str, **params) -> str:
    parsed = urlparse(url)
    current = dict(parse_qsl(parsed.query, keep_blank_values=True))
    current.update({k: str(v) for k, v in params.items() if v is not None})
    new_query = urlencode(current)
    return urlunparse(parsed._replace(query=new_query))


def _build_frontend_target(return_to: str | None) -> str:
    base = (FRONTEND_URL or "").rstrip("/")
    path = return_to or "/dashboard"
    return f"{base}{path}"


def _encode_state(user_id: str, return_to: str | None) -> str:
    payload = {"user_id": user_id}
    if return_to:
        payload["return_to"] = return_to
    raw = json.dumps(payload).encode("utf-8")
    return base64.urlsafe_b64encode(raw).decode("utf-8").rstrip("=")


def _decode_state(state: str) -> tuple[str, str | None]:
    try:
        padded = state + "=" * (-len(state) % 4)
        decoded = base64.urlsafe_b64decode(padded).decode("utf-8")
        payload = json.loads(decoded)
        user_id = payload.get("user_id")
        return_to = payload.get("return_to")
        if user_id:
            return user_id, return_to
    except Exception:
        pass
    return state, None

@router.get("/github")
def github_login(user_id: str, return_to: str | None = None):
    state = _encode_state(user_id, return_to)
    return RedirectResponse(
        f"https://github.com/login/oauth/authorize"
        f"?client_id={GITHUB_CLIENT_ID}"
        f"&scope=repo"
        f"&state={state}"
    )

@router.get("/github/callback")
async def github_callback(code: str, state: str):
    user_id, return_to = _decode_state(state)
    target = _build_frontend_target(return_to)

    if not GITHUB_CLIENT_ID or not GITHUB_CLIENT_SECRET:
        return RedirectResponse(
            _append_query(target, github="error", reason="GitHub OAuth is not configured")
        )

    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://github.com/login/oauth/access_token",
            data={
                "client_id": GITHUB_CLIENT_ID,
                "client_secret": GITHUB_CLIENT_SECRET,
                "code": code,
            },
            headers={"Accept": "application/json"},
        )

    if response.status_code >= 400:
        return RedirectResponse(
            _append_query(target, github="error", reason=f"GitHub token exchange failed ({response.status_code})")
        )

    token_data = response.json()
    github_token = token_data.get("access_token")
    if not github_token:
        reason = token_data.get("error_description") or token_data.get("error") or "GitHub did not return an access token"
        return RedirectResponse(_append_query(target, github="error", reason=reason))

    save_github_token(user_id, github_token)
    print(f"🎯 Redirecting to: {_append_query(target, github='connected')}")
    return RedirectResponse(_append_query(target, github="connected"))
