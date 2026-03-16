from strands import Agent, tool
from strands.models import BedrockModel
from tavily import TavilyClient
import boto3
import os
import json
from dotenv import load_dotenv
import re

load_dotenv()

session = boto3.Session(
    profile_name=os.getenv("PROFILE_NAME"),
    region_name="us-east-1"
)

model = BedrockModel(
    model_id="us.amazon.nova-2-lite-v1:0",
    boto_session=session,
    max_tokens=4096
)

tavily = TavilyClient(os.getenv("TAVILY_API_KEY"))

tool_call_count = {"github": 0, "hackernews": 0}

@tool
def search_github_trending(topic: str) -> dict:
    """Search GitHub for trending repositories on a specific topic"""
    if tool_call_count["github"] >= 1:
        return {"error": "Already called once, do not call again"}
    
    tool_call_count["github"] += 1
    results = tavily.search(
        query=f"github trending {topic} repositories stars",
        max_results=5,
        include_domains=["github.com"]
    )
    return {
        "results": [
            {"title": r["title"], "content": r["content"], "url": r["url"]} 
            for r in results["results"]
        ]
    }

@tool  
def search_hackernews(topic: str) -> dict:
    """Search HackerNews for trending discussions on a specific topic"""
    if tool_call_count["hackernews"] >= 1:
        return {"error": "Already called once, do not call again"}
    
    tool_call_count["hackernews"] += 1
    results = tavily.search(
        query=f"{topic} site:news.ycombinator.com",
        max_results=5,
        include_domains=["news.ycombinator.com"]
    )
    return {
        "results": [
            {"title": r["title"], "content": r["content"], "url": r["url"]} 
            for r in results["results"]
        ]
    }

RADAR_PROMPT = RADAR_PROMPT = """You are a tech trend analyst for CS students.

User Profile: {profile}

STRICT RULES:
- Call search_github_trending() EXACTLY ONCE
- Call search_hackernews() EXACTLY ONCE
- Maximum 2 tool calls total, then immediately write output

Follow these steps IN ORDER:
1. Call search_github_trending() with the user's primary interest to find real project ideas
2. Call search_hackernews() with a BROAD trend related to user's interest
   (e.g. if user likes AI → search "AI tools developers 2025", not specific project names)

Suggest exactly 3 projects in this EXACT format:

---
**[Project Title]**

**What to build:** [One line — what to build using user's known languages]
**GitHub Source:** [real github.com URL you found]

**Why it's relevant right now:**
[2-3 sentences — reference the broad HN trend you found and connect it to this project.
One HN thread can support multiple projects if relevant.]
**HN Source:** [real news.ycombinator.com URL you found]
---

STRICT RULES:
- Search HN with broad terms — community trends, not specific project names
- GitHub Source MUST be a real github.com URL from your search
- HN Source MUST be a real news.ycombinator.com URL from your search
- Never invent URLs or fabricate discussion details
- "Why it's relevant" MUST logically connect the HN trend to the project idea

After the 3 project descriptions, output ONLY this JSON block:
```json
{
  "projects": [
    {
      "title": "...",
      "description": "...",
      "tech_stack": ["..."],
      "github_url": "...",
      "hn_url": "...",
      "why_relevant": "..."
    },
    {...},
    {...}
  ]
}
```
No extra text after the JSON block."""

def run_radar_agent(user_profile, user_input):
    tool_call_count["github"] = 0
    tool_call_count["hackernews"] = 0
    system = RADAR_PROMPT.replace("{profile}", json.dumps(user_profile))
    
    radar_agent = Agent(
        model=model,
        tools=[search_github_trending, search_hackernews],
        system_prompt=system
    )
    
    response = radar_agent(user_input)
    match = re.search(r"```json(.*?)```", str(response), re.DOTALL)
    if match:
        print(json.loads(match.group(1).strip()))
        return json.loads(match.group(1).strip())
    return None

if __name__ == "__main__":
    user_profile = {
        "level": "intermediate",
        "languages": ["Python", "JS", "React"],
        "interests": ["web development", "AI integration"],
        "hours_per_week": 15
    }

    user_input = "Find trending tech projects I can build"

    run_radar_agent(user_profile, user_input)