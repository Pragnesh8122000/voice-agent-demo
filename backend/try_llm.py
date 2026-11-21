import asyncio
import httpx
from llm import generate_reply

async def main():
    async with httpx.AsyncClient(timeout=30.0) as client:
        reply = await generate_reply(client, "Hello, how are you?")
        print(reply)

if __name__ == "__main__":
    asyncio.run(main())
