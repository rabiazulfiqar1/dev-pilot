import asyncio
import boto3
from dotenv import load_dotenv
import os
import json
from services.github import create_repo, create_issue, create_file
import re

load_dotenv()

PROFILE_NAME = os.getenv("PROFILE_NAME")
session = boto3.Session(profile_name=PROFILE_NAME, region_name="us-east-1")
client = session.client("bedrock-runtime", region_name="us-east-1")

def generate_repo_structure(refined_idea: dict) -> dict:
    prompt = f"""Given this project:
    {json.dumps(refined_idea, indent=2)}

    Generate appropriate folder structure based on the tech stack.

    Return ONLY this JSON:
    {{
    "repo_name": "kebab-case-name",
    "readme": "full README.md content",
    "folders": ["folders based on this project's actual tech stack"]
    }}"""
    response = client.converse(
        modelId="us.amazon.nova-2-lite-v1:0",
        messages=[{"role": "user", "content": [{"text": prompt}]}],
        inferenceConfig={"maxTokens": 2048},
    )

    text = response["output"]["message"]["content"][0]["text"]
    text = text.removeprefix("```json").removesuffix("```").strip()
    text = re.sub(r"[\x00-\x1f\x7f]", " ", text)

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        title = refined_idea.get("title", "my-project")
        return {
            "repo_name": title.lower().replace(" ", "-")[:50],
            "readme": f"# {title}\n\n{refined_idea.get('description', '')}",
            "folders": ["src", "tests", "docs"],
        }

def _normalize_folders(folders):
    out = []
    for folder in folders or []:
        if not isinstance(folder, str):
            continue
        clean = folder.strip().strip("/")
        if clean and clean not in out:
            out.append(clean)
    return out

async def create_repo_quick(github_token: str, refined_idea: dict):
    structure = generate_repo_structure(refined_idea)
    repo_name = structure.get("repo_name") or "my-project"
    repo_description = refined_idea.get("description", "")
    readme_content = structure.get("readme") or f"# {repo_name}"
    folders = _normalize_folders(structure.get("folders", []))

    repo = await create_repo(github_token, repo_name, repo_description)
    if "full_name" not in repo:
        error_msg = str(repo.get("message", "Unknown GitHub error"))
        raise Exception(f"GitHub repo creation failed: {error_msg}")

    repo_full_name = repo["full_name"]
    repo_url = repo.get("html_url", f"https://github.com/{repo_full_name}")

    return {
        "repo_url": repo_url,
        "repo_name": repo_name,
        "repo_full_name": repo_full_name,
        "readme_content": readme_content,
        "folders": folders,
    }

async def scaffold_repo_background(
    github_token: str,
    repo_full_name: str,
    readme_content: str,
    folders: list,
    task_breakdown: list,
):
    try:
        readme_result = await create_file(
            github_token, repo_full_name, "README.md", readme_content, "Add README.md"
        )
        if not isinstance(readme_result, dict) or "content" not in readme_result:
            print("⚠️ README creation failed")

        semaphore = asyncio.Semaphore(5)

        async def create_file_safe(path, content, message):
            async with semaphore:
                return await create_file(github_token, repo_full_name, path, content, message)

        async def create_issue_safe(title, body):
            async with semaphore:
                return await create_issue(github_token, repo_full_name, title, body)

        folder_coroutines = [
            create_file_safe(f"{folder}/.gitkeep", "", f"Create {folder} directory")
            for folder in folders
        ]
        folder_results = await asyncio.gather(*folder_coroutines, return_exceptions=True)
        folder_failures = sum(
            1 for r in folder_results if isinstance(r, Exception) or not (isinstance(r, dict) and "content" in r)
        )

        issue_payloads = []
        for milestone in task_breakdown or []:
            tasks = milestone.get("tasks", []) if isinstance(milestone, dict) else []
            for task in tasks:
                if not isinstance(task, dict):
                    continue
                title = task.get("task") or "Project task"
                skills = task.get("skills_to_learn", [])
                if not isinstance(skills, list):
                    skills = [str(skills)]
                issue_payloads.append({
                    "title": title,
                    "body": f"⏱ {task.get('time_estimate', 'TBD')}\n\n🎯 Skills: {', '.join(skills)}\n\n💡 {task.get('hints', '')}",
                })

        issue_coroutines = [create_issue_safe(i["title"], i["body"]) for i in issue_payloads]
        issue_results = await asyncio.gather(*issue_coroutines, return_exceptions=True)
        issue_failures = sum(
            1 for r in issue_results if isinstance(r, Exception) or not (isinstance(r, dict) and "id" in r)
        )

        if folder_failures or issue_failures:
            print(
                f"⚠️ GitHub scaffolding warnings: {folder_failures} folder operations failed, "
                f"{issue_failures} issue operations failed"
            )
    except Exception as err:
        print(f"❌ Background scaffolding failed for {repo_full_name}: {err}")