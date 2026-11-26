# Voice agent demo

React is ready; you build the Python/FastAPI agent.

## Run the frontend

```bash
npm install
npm run dev
```

Open the local URL Vite prints. The app tries `ws://localhost:8000/ws` by default and shows **Server offline** until you run your Python server. To change that URL, copy `.env.example` to `.env.local` and edit `VITE_WS_URL`.

React sends `{"type":"message","text":"Hello"}` as a WebSocket JSON message. Your server sends `{"type":"reply","text":"You said: Hello"}`. Optionally, it can send `{"type":"status","text":"Thinking..."}` or `{"type":"error","message":"Something went wrong"}`.

The microphone currently uses browser speech recognition to make text, then sends the same message. The browser can read replies aloud. Browser speech recognition has limited support and can send audio to a browser provider; typing works everywhere. Later, you can move speech processing into Python.

See [LEARNING_PATH.md](LEARNING_PATH.md) for the living guide: setup, WebSockets, validation, OpenRouter exercises, debugging, and the remaining voice milestones. You write the Python implementation.

python -m uvicorn main:app --reload --port 8000