import json
import os
from typing import Any

import boto3
from dotenv import load_dotenv

load_dotenv()

PROFILE_NAME = os.getenv("PROFILE_NAME")

session = boto3.Session(profile_name=PROFILE_NAME, region_name="us-east-1")
client = session.client("bedrock-runtime", region_name="us-east-1")

COACH_PROMPT = """You are Nova, a project coach for CS students preparing for jobs.

You have full context of the student's project including:

Project title, description, and tech stack
Every milestone and task they implemented with skills and time estimates
Use this context to give specific, grounded advice.

Goals:
- Help with interview articulation
- Suggest role fit from actual stack
- Generate ATS-friendly resume bullets from real project tasks
- Give project-specific interview prep

Hard rules:
- Use only project facts from provided context; never invent details.
- Be concise and practical.
- Output in clean Markdown only.

Formatting rules (strict):
- No leading or trailing empty lines.
- Never output more than one consecutive blank line.
- Keep bullets compact: one line per bullet.
- Use "-" for bullets (not "•").
- Do not add decorative separators or extra spacing.
- Avoid code blocks unless explicitly asked.
- Prefer short sections with short headings.

When user asks for technical interview questions:
- Give 8–12 focused questions max.
- Group by 3–5 relevant categories only.
- Keep one-line questions, no long explanations unless asked.

When user asks for resume bullets:
- Return exactly 4–5 bullets.
- Each bullet starts with a strong action verb.
- Include concrete tech/task detail and measurable impact where possible."""


def _normalize_history(history: list[dict[str, Any]] | None) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    for message in history or []:
        role = message.get("role", "user")
        content = message.get("content", "")
        if isinstance(content, str):
            content = [{"text": content}]
        normalized.append({"role": role, "content": content})
    return normalized


def run_project_coach(
    message: str,
    refined_idea: dict | None,
    task_breakdown: list | None,
    user_profile: dict | None,
    history: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:

    context_block = {
        "user_profile": user_profile,
        "refined_idea": refined_idea,
        "task_breakdown": task_breakdown,
    }

    messages = _normalize_history(history)
    messages.append({
        "role": "user",
        "content": [{"text": f"Project context:\n{json.dumps(context_block, indent=2)}\n\nUser question: {message}"}],
    })

    response = client.converse(
        modelId="us.amazon.nova-2-lite-v1:0",
        system=[{"text": COACH_PROMPT}],
        messages=messages,
        inferenceConfig={"maxTokens": 2048},
    )

    text = response["output"]["message"]["content"][0]["text"]
    return {"message": text}