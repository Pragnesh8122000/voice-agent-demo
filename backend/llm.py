import os
from pathlib import Path
from dotenv import load_dotenv
import httpx

load_dotenv(Path(__file__).with_name(".env"))
api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
model = os.getenv("OPENROUTER_MODEL", "").strip()
base_url = "https://openrouter.ai/api/v1"

async def generate_reply(client: httpx.AsyncClient, text: str, history: list) -> str:
    # 1. Build the headers.
    # 2. Build the request body.
    # 3. Send the request.
    # 4. Read and return the answer.
    payload = {
        "model": model,
        "messages": [
            {"role": "system", "content": "You are a friendly assistant. Reply briefly in plain language."},
            *history,
            {"role": "user", "content": text},
        ],
        "stream": False
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    response = await client.post(
        f"{base_url}/chat/completions",
        headers=headers,
        json=payload,
    )
    response.raise_for_status()
    body = response.json()
    return body["choices"][0]["message"]["content"]