import boto3
import os
from dotenv import load_dotenv
from fastapi.responses import StreamingResponse
import json

load_dotenv()
PROFILE_NAME = os.getenv("PROFILE_NAME")
session = boto3.Session(profile_name=PROFILE_NAME, region_name="us-east-1")
client = session.client("bedrock-runtime", region_name="us-east-1")

VOICE_SUMMARY_PROMPT = """Create a structured session document from transcript.
Sections required:
1. Session Overview
2. Key Points (bullets)
3. Interview Q&A (Q + suggested better A)
4. Improvement Tips
5. Next 7-Day Practice Plan
Rules: concise, practical, markdown, no extra blank lines."""
 

def build_voice_session_document_stream(project, task_breakdown, user_profile, transcript):
    payload = {
        "project": project,
        "task_breakdown": task_breakdown,
        "user_profile": user_profile,
        "transcript": transcript,
    }

    def generate():
        response = client.converse_stream(
            modelId="us.amazon.nova-2-lite-v1:0",
            system=[{"text": VOICE_SUMMARY_PROMPT}],
            messages=[{"role": "user", "content": [{"text": json.dumps(payload, indent=2)}]}],
            inferenceConfig={"maxTokens": 2048},
        )
        for event in response["stream"]:
            if "contentBlockDelta" in event:
                delta = event["contentBlockDelta"]["delta"]
                if "text" in delta:
                    yield delta["text"]

    return StreamingResponse(generate(), media_type="text/plain")