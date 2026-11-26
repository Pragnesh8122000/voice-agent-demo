import asyncio
import httpx
from tts import text_to_speech
from pathlib import Path


async def main():
    async with httpx.AsyncClient(timeout=30.0) as client:
        reply = await text_to_speech(client, "Hello from my voice agent.")
        Path("reply.wav").write_bytes(reply)
        # print(reply)

if __name__ == "__main__":
    asyncio.run(main())
