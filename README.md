# Voice agent demo

A small voice agent. A React page sends your message over a WebSocket to a Python (FastAPI) server. The server asks an LLM (OpenRouter) for a reply, turns the reply into speech (Fish Audio), and sends both text and audio back.

```
Browser (React)  <-- WebSocket /ws -->  FastAPI  -->  OpenRouter (LLM)
                                                 -->  Fish Audio (TTS)
```

## Features

- Type a message, or speak it using browser speech recognition.
- Text reply from an LLM through OpenRouter.
- Spoken reply (WAV audio) from Fish Audio, played in the browser.
- **Conversation memory:** the agent remembers the last 6 exchanges (see below).

## Project layout

| Path | Purpose |
| --- | --- |
| `src/App.jsx` | React UI: chat, microphone, audio playback |
| `backend/main.py` | FastAPI WebSocket endpoint and conversation memory |
| `backend/llm.py` | OpenRouter chat completion call |
| `backend/tts.py` | Fish Audio text-to-speech call |
| `backend/try_llm.py`, `backend/try_tts.py` | Small scripts to test the LLM and TTS on their own |
| `LEARNING_PATH.md` | Step-by-step learning guide |

## Setup

### 1. Backend

Requires Python 3.10+.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install fastapi "uvicorn[standard]" httpx python-dotenv websockets
cp .env.example .env
```

Fill in `backend/.env`:

| Variable | Description |
| --- | --- |
| `OPENROUTER_API_KEY` | Your OpenRouter API key |
| `OPENROUTER_MODEL` | Model ID from https://openrouter.ai/models |
| `FISH_API_KEY` | Your Fish Audio API key |
| `FISH_TTS_MODEL` | Fish Audio TTS model name |
| `FISH_VOICE_ID` | Fish Audio voice (reference) ID |

Start the server:

```bash
python -m uvicorn main:app --reload --port 8000
```

### 2. Frontend

```bash
npm install
npm run dev
```

Open the URL Vite prints. The page connects to `ws://localhost:8000/ws` by default and shows **Server offline** until the backend runs. To use another URL, copy `.env.example` to `.env.local` and change `VITE_WS_URL`.

## WebSocket messages

Browser to server:

```json
{ "type": "message", "text": "Hello" }
```

Server to browser:

- `{"type": "reply", "text": "..."}` — the LLM reply text.
- A binary frame — the WAV audio for that reply, sent right after the text.
- `{"type": "status", "text": "..."}` — optional status line.
- `{"type": "error", "message": "..."}` — optional error message.

## Conversation memory

The server keeps a `history` list for each WebSocket connection (`backend/main.py`).

1. A message arrives. The server calls the LLM with: system prompt, then the saved history, then the new message.
2. When the reply comes back, the user message and the assistant reply are added to `history` as a pair, using `{"role": "user" | "assistant", "content": "..."}`.
3. `history` is trimmed to the last 12 items, which is the last 6 exchanges. Older exchanges are dropped.

Notes:

- Memory lives in server RAM, per connection. Refreshing the page or reconnecting starts with empty memory.
- Different browser tabs do not share memory.
- Nothing is saved to disk.

To test it: say "My name is Sam", then ask "What's my name?". Send 6 more messages and ask again. The agent should no longer know.

## Notes

- Browser speech recognition has limited support and may send audio to the browser vendor. Typing works everywhere.
- Never commit `backend/.env`. It is listed in `.gitignore`.

See [LEARNING_PATH.md](LEARNING_PATH.md) for the full learning guide and the remaining voice milestones.
