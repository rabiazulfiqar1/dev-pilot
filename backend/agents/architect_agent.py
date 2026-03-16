import boto3
import json
from dotenv import load_dotenv
import os

load_dotenv()
PROFILE_NAME = os.getenv("PROFILE_NAME")

session = boto3.Session(profile_name=PROFILE_NAME, region_name="us-east-1")
client = session.client("bedrock-runtime", region_name="us-east-1")

# Input to this agent: 
# {"title": "text", "description": "about project", "tech_stack": "list of technologies used in the project", "user_profile": "JSON obj"}

def task_breakdown_agent(project_details, system_prompt):
    message = [
        {
            "role": "user",
            "content": [{"text": json.dumps(project_details)}]
        }
    ]

    response = client.converse(
        modelId = "us.amazon.nova-2-lite-v1:0",
        system = [{"text": system_prompt}],
        messages = message,
        inferenceConfig={"maxTokens": 4096}
    )

    return response["output"]["message"]["content"][0]["text"]

ARCHITECT_PROMPT = """You are an expert software architect.
Given a project description and user profile, break down the project into
milestones, and for each milestone, list the tasks that need to be done.
For each task: estimated time to complete, skills to learn and hint
Return ONLY a JSON array with milestones, tasks, time_estimate, skills_to_learn, hints. No extra text."""

if __name__=="__main__":
    project_details = {
        "title": "Weather App",
        "description": "Real time weather app with forecasting",
        "tech_stack": ["Python", "FastAPI", "React"],
        "user_profile": {
            "level": "intermediate",
            "languages": ["Python", "JS"],
            "hours_per_week": 15
        }
    }
    result = task_breakdown_agent(project_details, ARCHITECT_PROMPT)
    result = result.removeprefix("```json").removesuffix("```").strip()
    print(json.loads(result))