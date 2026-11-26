# import fastapi and websocket
import fastapi
import websockets
import httpx
from llm import generate_reply
from tts import text_to_speech

app = fastapi.FastAPI()

# print("FastAPI app created")

# create a websocket endpoint
@app.websocket("/ws")

# define the websocket endpoint
async def websocket_endpoint(websocket: fastapi.WebSocket):
    await websocket.accept()
    # print("WebSocket connection accepted")
    history = []
    try:
        while True:
            data = await websocket.receive_json()

            # generate a reply using the llm module
            async with httpx.AsyncClient(timeout=30.0) as client:
                reply = await generate_reply(client, data["text"], history)
                history.append({"role": "user", "content": data["text"]})
                history.append({"role": "assistant", "content": reply})
                history = history[-12:]
                await websocket.send_json({"type": "reply", "text": reply})
                audio = await text_to_speech(client, reply)
                await websocket.send_bytes(audio)
    except fastapi.WebSocketDisconnect:
        # print("Browser disconnected")
        pass

#  run the app using uvicorn
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)

