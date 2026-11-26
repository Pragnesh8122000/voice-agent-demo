import os
from pathlib import Path
from dotenv import load_dotenv
import httpx

load_dotenv(Path(__file__).with_name(".env"))
fish_api_key = os.getenv("FISH_API_KEY", "").strip()
fish_model = os.getenv("FISH_TTS_MODEL", "").strip()
fish_voice_id = os.getenv("FISH_VOICE_ID", "").strip()


# voiceId=process.env.FISH_VOICE_ID?.trim();

url = "https://api.fish.audio/v1/tts"

async def text_to_speech(client: httpx.AsyncClient, text: str) -> bytes:
    payload = {
        "text": text,
        "format": "wav",
        "reference_id": fish_voice_id
    }
    headers = {
        "Authorization": f"Bearer {fish_api_key}",
        "Content-Type": "application/json",
        "model": fish_model
    }
    response = await client.post(url, headers=headers, json=payload)
    response.raise_for_status()
    return response.content

