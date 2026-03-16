import boto3
import json
from dotenv import load_dotenv
import os

load_dotenv()

PROFILE_NAME = os.getenv("PROFILE_NAME")

session = boto3.Session(profile_name=PROFILE_NAME, region_name="us-east-1")
client = session.client("bedrock-runtime", region_name="us-east-1")

tools = [
    {
        "toolSpec": {
            "name": "submit_refined_idea",
            "description": "Submit the refined project idea",
            "inputSchema": {
                "json": {
                    "type": "object",
                    "properties": {
                        "title": {
                            "type": "string",
                            "description": "Title of the project idea"
                        },
                        "description": {
                            "type": "string",
                            "description": "Detailed description of the project idea"
                        },
                        "tech_stack": {
                            "type": "array",
                            "items": {"type": "string"},
                            "description": "List of technologies to be used"
                        },
                        "new_tech_stack": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "technology": {"type": "string"},
                                    "reason": {"type": "string"}
                                },
                            },
                            "description": "List of new technologies to learn (if any)"
                        },
                    },
                    "required": ["title", "description", "tech_stack", "new_tech_stack"]
                }
            }
        }
    }
]

def tool_execution(tool_name, tool_input):
    if tool_name == "submit_refined_idea":
        refined_idea = json.dumps(tool_input, indent=2)
        print(refined_idea)
        return {"status": "success", "message": "Project idea submitted successfully!"}
    else:
        return {"status": "error", "message": f"Unknown tool: {tool_name}"}

def idea_refiner_agent(messages, user_idea, system_prompt):
    # Normalize history: frontend sends content as plain strings; Bedrock needs list of blocks
    normalized = []
    for m in messages:
        content = m["content"]
        if isinstance(content, str):
            content = [{"text": content}]
        normalized.append({"role": m["role"], "content": content})

    normalized.append(
        {
            "role": "user",
            "content": [{"text": user_idea}]
        }
    )

    while True:
        response = client.converse(
            modelId = "us.amazon.nova-2-lite-v1:0",
            system = [{"text": system_prompt}],
            messages = normalized,
            toolConfig = {"tools": tools}
        )

        stop_reason = response["stopReason"]
        assistant_message = response["output"]["message"]
        normalized.append(assistant_message)

        if stop_reason == "end_turn":
            return assistant_message["content"][0]["text"], normalized
        elif stop_reason == "tool_use":
            tool_results = []
            tool_requests = assistant_message["content"]
            refined_idea = None
            for tool_request in tool_requests:
                if "toolUse" in tool_request:
                    tool = tool_request["toolUse"]
                    tool_name = tool["name"]
                    tool_input = tool["input"]
                    tool_use_id = tool["toolUseId"]

                    refined_idea = tool_input

                    print(f"Nova is calling: {tool_name}")
                    print(f"With input: {tool_input}")

                    result = tool_execution(tool_name, tool_input)

                    tool_results.append({
                        "toolUseId": tool_use_id,
                        "content": [{"json": result}]
                    })

            normalized.append({
                "role": "user",
                "content": [{"toolResult": tool_result} for tool_result in tool_results]
            })

            return refined_idea, normalized

REFINER_PROMPT = """You are a project idea refiner for CS students.

Your job:
1. Ask 1-2 clarifying questions ONLY if the idea is vague
2. If idea is clear enough, immediately call submit_refined_idea tool
3. Suggest tech stack based on user's profile — include known technologies + 1-2 new valuable ones (if user dont have these skills only)
4. Keep conversation short — max 3 turns before submitting

User profile: {profile}

Never ask more than 2 questions. Be decisive."""

if __name__ == "__main__":
    user_profile = {
        "level": "intermediate",
        "languages": ["Python", "JS", "React"],
        "hours_per_week": 15
    }
    
    system = REFINER_PROMPT.replace("{profile}", json.dumps(user_profile))
    messages = []
    
    user_idea = input("Your idea: ")
    
    while True:
        response, messages = idea_refiner_agent(messages, user_idea, system)
        if isinstance(response, dict):
            print("Refined idea:", response)
            break
        print(f"\nAgent: {response}\n")
        user_idea = input("You: ")
