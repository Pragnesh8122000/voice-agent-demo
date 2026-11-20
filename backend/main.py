# import fastapi and websocket
import fastapi
import websockets

app = fastapi.FastAPI()

print("FastAPI app created")

# create a websocket endpoint
@app.websocket("/ws")
async def websocket_endpoint(websocket: fastapi.WebSocket):
    await websocket.accept()
    print("WebSocket connection accepted")
    try:
        while True:
            data = await websocket.receive_json()
            print(f"Received data: {data}")
            await websocket.send_json({
                "type": "reply",
                "text": f"You said: {data['text']}"
            })
    except fastapi.WebSocketDisconnect:
        print("Browser disconnected")

#  run the app using uvicorn
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)

