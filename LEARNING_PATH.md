# Build your voice agent, one step at a time

You will write the Python backend. Bring me your code or error after each step and I will help you move forward.

## Roadmap

1. WebSocket echo: receive a message and reply.
2. Conversation memory: remember recent messages for each connection.
3. AI reply: call a model from Python and keep its key on the server.
4. Python speech recognition: send audio from React and transcribe it in Python.
5. Python spoken replies: generate audio and play it in React.
6. Real-time conversation: stream audio, handle interruptions and reconnects.

AI Bestie is a reference for the user experience. It uses browser recognition and a Node backend; this project starts smaller and puts the agent in Python.

For this first version, the path is: **your voice → browser makes text → WebSocket sends text → Python replies → browser reads the reply aloud**. A WebSocket is simply a connection that stays open so both sides can send messages. Later, Python will receive audio itself.

## Step 1: Make a WebSocket echo server

**Goal:** Type in React and see a response written by your own Python code.

1. Open a terminal in this project and create a `backend` folder: `mkdir backend && cd backend`.
2. Create and activate a Python virtual environment: `python3 -m venv .venv` and then `source .venv/bin/activate`. This keeps this project's Python packages separate from your other projects.
3. Install the packages: `python -m pip install fastapi uvicorn websockets`. FastAPI handles your web app; Uvicorn runs it; `websockets` supplies the WebSocket connection support. You do not need to write `import websockets` in this exercise because FastAPI gives you the `WebSocket` class.
4. Create `backend/main.py`. Import `FastAPI` and `WebSocket`, then create `app = FastAPI()`.
5. Add a WebSocket route at `/ws` and accept each connection.
6. In a loop, receive JSON. When `type` is `"message"`, read its `text`.
7. Send JSON with `type` set to `"reply"` and text like `You said: <message>`.
8. From the `backend` folder, run `python -m uvicorn main:app --reload --port 8000`. In another terminal at the project root, run `npm run dev` and send a message.

**Success check:** The page shows **Connected to Python**. Your typed message appears on the right; your Python reply appears on the left.

**Hints:** FastAPI gives you `await websocket.accept()`, `await websocket.receive_json()`, and `await websocket.send_json(...)`. `async def` is Python's version of an asynchronous JavaScript function. If the client closes the connection, `receive_json()` raises `WebSocketDisconnect`; handle that after the basic exchange works.

| JavaScript you know | Python here |
| --- | --- |
| `const app = ...` | `app = ...` |
| `async function name() {}` | `async def name():` |
| `await socket.receive()` | `await websocket.receive_json()` |
| `socket.send(JSON.stringify(value))` | `await websocket.send_json(value)` |

Stop here and show me your code or tell me what happened. We will review it before adding AI or server-side audio.

Reference: [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/).
