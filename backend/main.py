# import fastapi and websocket
import fastapi
import websockets
import httpx
from llm import generate_reply

app = fastapi.FastAPI()

# print("FastAPI app created")

# create a websocket endpoint
@app.websocket("/ws")

# define the websocket endpoint
async def websocket_endpoint(websocket: fastapi.WebSocket):
    await websocket.accept()
    print("WebSocket connection accepted")
    try:
        while True:
            data = await websocket.receive_json()
            print(f"Received data: {data}")

            # generate a reply using the llm module
            async with httpx.AsyncClient(timeout=30.0) as client:
                reply = await generate_reply(client, data["text"])
                await websocket.send_json({"type": "reply", "text": reply})
    except fastapi.WebSocketDisconnect:
        print("Browser disconnected")

#  run the app using uvicorn
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)

