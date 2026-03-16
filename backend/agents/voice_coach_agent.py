import asyncio
import base64
import json
import uuid
from dotenv import load_dotenv
from fastapi import WebSocket, WebSocketDisconnect
from aws_sdk_bedrock_runtime.client import BedrockRuntimeClient, InvokeModelWithBidirectionalStreamOperationInput
from aws_sdk_bedrock_runtime.models import InvokeModelWithBidirectionalStreamInputChunk, BidirectionalInputPayloadPart
from aws_sdk_bedrock_runtime.config import Config, HTTPAuthSchemeResolver, SigV4AuthScheme
from smithy_aws_core.identity.environment import EnvironmentCredentialsResolver
import re
load_dotenv()

COACH_PROMPT = """You are Nova, an AI career counsellor for CS students. You and the user will engage in a spoken dialog exchanging the transcripts of a natural real-time conversation.

You know everything about the student's project — their tech stack, tasks they completed, and their skill level.

Your job:
- Help them explain their project in interviews
- Tell them what roles they qualify for
- Ask them interview questions and give feedback

Include natural speech elements like Well, You know, Actually at appropriate moments.
Express emotions verbally through phrases like Haha, Wow, Hmm, Oh when appropriate.
Keep responses SHORT — max 3 sentences per turn. Never use markdown or bullet points. Speak naturally.
"""

class NovaSonicCoach:
    def __init__(self, system_prompt: str, region: str = "us-east-1"):
        self.system_prompt      = system_prompt
        self.region             = region
        self.client             = None
        self.stream             = None
        self.response_task      = None
        self.is_active          = False
        self.prompt_name        = str(uuid.uuid4())
        self.content_name       = str(uuid.uuid4())
        self.audio_content_name = str(uuid.uuid4())
        self.transcript_queue   = asyncio.Queue()
        self.audio_output_queue = asyncio.Queue()
        self.barge_in           = False
        self.role               = None
        # transcript tracking
        self.current_content_name = None
        self.content_role_by_name = {}
        self.partial_text_by_name = {}
        self.final_emitted_keys   = set()

    def _initialize_client(self):
        config = Config(
            endpoint_uri=f"https://bedrock-runtime.{self.region}.amazonaws.com",
            region=self.region,
            aws_credentials_identity_resolver=EnvironmentCredentialsResolver(),
            auth_scheme_resolver=HTTPAuthSchemeResolver(),
            auth_schemes={"aws.auth#sigv4": SigV4AuthScheme(service="bedrock")},
        )
        self.client = BedrockRuntimeClient(config=config)

    async def send_event(self, event_json: str):
        event = InvokeModelWithBidirectionalStreamInputChunk(
            value=BidirectionalInputPayloadPart(bytes_=event_json.encode("utf-8"))
        )
        await self.stream.input_stream.send(event)

    async def start_session(self):
        if not self.client:
            self._initialize_client()

        self.stream = await self.client.invoke_model_with_bidirectional_stream(
            InvokeModelWithBidirectionalStreamOperationInput(model_id="amazon.nova-2-sonic-v1:0")
        )
        self.is_active = True
        print("✅ Nova Sonic stream opened")

        # Session start
        await self.send_event('''{
            "event": {
                "sessionStart": {
                    "inferenceConfiguration": {
                        "maxTokens": 1024,
                        "topP": 0.9,
                        "temperature": 0.7
                    },
                    "turnDetectionConfiguration": {
                        "endpointingSensitivity": "HIGH"
                    }
                }
            }
        }''')

        # Prompt start
        await self.send_event(f'''{{
            "event": {{
                "promptStart": {{
                    "promptName": "{self.prompt_name}",
                    "textOutputConfiguration": {{"mediaType": "text/plain"}},
                    "audioOutputConfiguration": {{
                        "mediaType": "audio/lpcm",
                        "sampleRateHertz": 24000,
                        "sampleSizeBits": 16,
                        "channelCount": 1,
                        "voiceId": "matthew",
                        "encoding": "base64",
                        "audioType": "SPEECH"
                    }}
                }}
            }}
        }}''')

        # System prompt
        await self.send_event(f'''{{
            "event": {{
                "contentStart": {{
                    "promptName": "{self.prompt_name}",
                    "contentName": "{self.content_name}",
                    "type": "TEXT",
                    "interactive": true,
                    "role": "SYSTEM",
                    "textInputConfiguration": {{"mediaType": "text/plain"}}
                }}
            }}
        }}''')

        # Escape quotes in system prompt
        escaped_prompt = self.system_prompt.replace('"', '\\"').replace('\n', ' ')
        await self.send_event(f'''{{
            "event": {{
                "textInput": {{
                    "promptName": "{self.prompt_name}",
                    "contentName": "{self.content_name}",
                    "content": "{escaped_prompt}"
                }}
            }}
        }}''')

        await self.send_event(f'''{{
            "event": {{
                "contentEnd": {{
                    "promptName": "{self.prompt_name}",
                    "contentName": "{self.content_name}"
                }}
            }}
        }}''')

        print("✅ System prompt sent")

        # Start response processing
        self.response_task = asyncio.create_task(self._process_responses())

        # Start audio input
        await self.send_event(f'''{{
            "event": {{
                "contentStart": {{
                    "promptName": "{self.prompt_name}",
                    "contentName": "{self.audio_content_name}",
                    "type": "AUDIO",
                    "interactive": true,
                    "role": "USER",
                    "audioInputConfiguration": {{
                        "mediaType": "audio/lpcm",
                        "sampleRateHertz": 16000,
                        "sampleSizeBits": 16,
                        "channelCount": 1,
                        "audioType": "SPEECH",
                        "encoding": "base64"
                    }}
                }}
            }}
        }}''')
        print("✅ Audio input started")

    async def send_audio_chunk(self, audio_bytes: bytes):
        if not self.is_active:
            return
        blob = base64.b64encode(audio_bytes).decode("utf-8")
        await self.send_event(f'''{{
            "event": {{
                "audioInput": {{
                    "promptName": "{self.prompt_name}",
                    "contentName": "{self.audio_content_name}",
                    "content": "{blob}"
                }}
            }}
        }}''')

    async def close(self):
        if not self.is_active:
            return
        self.is_active = False
        try:
            await self.send_event(f'''{{
                "event": {{
                    "contentEnd": {{
                        "promptName": "{self.prompt_name}",
                        "contentName": "{self.audio_content_name}"
                    }}
                }}
            }}''')
            await self.send_event(f'''{{
                "event": {{
                    "promptEnd": {{
                        "promptName": "{self.prompt_name}"
                    }}
                }}
            }}''')
            await self.send_event('{"event": {"sessionEnd": {}}}')
            await self.stream.input_stream.close()
        except Exception:
            pass

    def _normalize_text(self, text: str) -> str:
        return re.sub(r"\s+", " ", (text or "")).strip().lower()

    async def _process_responses(self):
        print("🔄 Processing Nova responses...")
        try:
            while self.is_active:
                output = await self.stream.await_output()
                result = await output[1].receive()

                if not (result.value and result.value.bytes_):
                    continue

                json_data = json.loads(result.value.bytes_.decode("utf-8"))
                event     = json_data.get("event", {})

                if "contentStart" in event:
                    self.role = event["contentStart"].get("role")

                elif "textOutput" in event:
                    text = event["textOutput"]["content"]
                    if '{ "interrupted" : true }' in text:
                        self.barge_in = True
                    print(f"💬 {self.role}: {text[:60]}")

                elif "audioOutput" in event:
                    audio_bytes = base64.b64decode(event["audioOutput"]["content"])
                    await self.audio_output_queue.put(audio_bytes)

        except Exception as e:
            if "Invalid input request" in str(e):
                print("🔚 Stream ended normally")
            else:
                print(f"❌ Response processing error: {e}")

async def run_voice_coach(
    websocket: WebSocket,
    project: dict,
    task_breakdown: list,
    profile: dict,
):
    context = f"""
Student project: {project.get('title', '')}
Tech stack: {', '.join(project.get('tech_stack', []))}
Description: {project.get('description', '')}
Student level: {profile.get('level', 'intermediate')}
"""

    coach = NovaSonicCoach(system_prompt=COACH_PROMPT + context)
    await coach.start_session()

    async def receive_from_browser():
        """Browser se audio chunks lo aur Nova ko bhejo"""
        while coach.is_active:
            try:
                raw      = await websocket.receive_json()
                msg_type = raw.get("type")

                if msg_type == "audio_chunk":
                    audio_bytes = base64.b64decode(raw["audio"])
                    await coach.send_audio_chunk(audio_bytes)

                elif msg_type == "audio_end":
                    pass

                elif msg_type == "end_session":
                    await coach.close()
                    break

            except WebSocketDisconnect:
                print("🔌 Browser disconnected")
                await coach.close()
                break
            except Exception as e:
                print(f"receive error: {e}")
                break

    async def send_to_browser():
        """Nova ka audio browser ko bhejo"""
        while coach.is_active:
            try:
                # Barge-in handle karo
                if coach.barge_in:
                    while not coach.audio_output_queue.empty():
                        coach.audio_output_queue.get_nowait()
                    coach.barge_in = False
                    await websocket.send_json({"type": "interruption"})
                    continue

                audio_bytes = await asyncio.wait_for(
                    coach.audio_output_queue.get(),
                    timeout=0.1
                )
                audio_b64 = base64.b64encode(audio_bytes).decode("utf-8")
                await websocket.send_json({
                    "type": "audio",
                    "data": audio_b64,
                    "sample_rate": 24000,
                })

            except asyncio.TimeoutError:
                continue
            except WebSocketDisconnect:
                await coach.close()
                break
            except Exception as e:
                print(f"send error: {e}")
                break

    await asyncio.gather(receive_from_browser(), send_to_browser())
