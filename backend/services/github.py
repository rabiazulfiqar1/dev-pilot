import httpx
import base64

GITHUB_API = "https://api.github.com"

async def create_repo(github_token: str, name: str, description: str):
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{GITHUB_API}/user/repos",
            headers={"Authorization": f"token {github_token}"},
            json={"name": name, "description": description, "private":False},
        )
    return response.json()

async def create_issue(github_token: str, repo: str, title: str, body: str):
    async with httpx.AsyncClient() as client:
        response = await client.post(
            f"{GITHUB_API}/repos/{repo}/issues",
            headers={"Authorization": f"token {github_token}"},
            json={"title": title, "body": body},
        )
    return response.json()

async def create_file(github_token: str, repo: str, path: str, content: str, message: str):
    async with httpx.AsyncClient() as client:
        response = await client.put(
            f"{GITHUB_API}/repos/{repo}/contents/{path}",
            headers={"Authorization": f"token {github_token}"},
            json={"message": message, "content": base64.b64encode(content.encode("utf-8")).decode("utf-8")},
        )
    return response.json()

async def get_username(github_token: str):
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{GITHUB_API}/user",
            headers={"Authorization": f"token {github_token}"},
        )
    return response.json()["login"]

async def get_repo(github_token: str, owner: str, name: str):
    async with httpx.AsyncClient() as client:
        response = await client.get(
            f"{GITHUB_API}/repos/{owner}/{name}",
            headers={"Authorization": f"token {github_token}"},
        )
    return response.json()