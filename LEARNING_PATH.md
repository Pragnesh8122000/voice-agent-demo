# Build a Python voice agent: learning and revision guide

You write the Python backend; I explain, review, and provide hints. This is our living guide for the whole demo. Completed stages explain what you built; future stages give exercises to return to. Update the checkpoints as you finish them.

Our implementation style: concise, idiomatic Python; one helper for the model request; explicit timeouts and known failure handling; reuse network clients; introduce abstractions when an actual requirement needs them. Start with `main.py` and `llm.py`; add `schemas.py` when implementing validation. Keep examples small enough to understand and extend.

Current learning order: get one OpenRouter answer in the terminal, connect it to the WebSocket chat, check the browser microphone and spoken reply together, then add message validation. Section 4 remains a reference for that later step; it is not a prerequisite for section 5.

## Progress

Reviewed on 21 November 2026.

| Stage | Current evidence | Success check |
| --- | --- | --- |
| React screen | Implemented; missing React import fixed and checked in browser | Page loads from Vite's HTTP URL |
| WebSocket echo | Implemented in `backend/main.py` | Typed message returns a JSON reply |
| Browser voice | You heard your echo spoken aloud | Browser turns speech into text and reads replies |
| Disconnect handling | Implemented | Refresh ends the old handler without a traceback |
| Input validation | Deferred until the basic voice chatbot works | Bad message gets an error; next valid message still works |
| OpenRouter configuration | `llm.py` loads non-empty key and model; HTTPX and dotenv installed | Settings load; provider access still needs a real request |
| OpenRouter reply | Next exercise: write and test `generate_reply` | Python returns a model-generated answer |
| Conversation history | Planned | Model remembers a fact within one connection |
| Python audio processing | Planned | Python transcribes audio and generates spoken replies |
| Streaming and interruptions | Planned | A new turn stops the old answer |

The current flow is **microphone → browser makes text → React sends JSON → Python replies → React displays it → browser speaks it**.

An LLM generates the answer's words. Speech recognition turns audio into words. Text-to-speech (TTS) turns words into audio. Adding OpenRouter changes the answer generation; browser voice continues working.

## 1. Setup and daily run commands

First-time Python setup from the project root:

```bash
mkdir backend
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install fastapi uvicorn websockets
```

If the folder and environment already exist, skip creating them. A virtual environment keeps installed Python packages separate from other projects.

After creating `backend/main.py`, run from `backend`:

```bash
source .venv/bin/activate
python -m uvicorn main:app --reload --port 8000
```

`main:app` means the `app` object in `main.py`. `--reload` restarts Python after code changes. Activate the environment in each new backend terminal.

In a second terminal at the project root:

```bash
npm install
npm run dev
```

Open the HTTP URL Vite prints. Opening `index.html` directly from disk does not run the React development setup. Frontend settings belong in root `.env.local`; backend secrets belong in `backend/.env`. The frontend's `VITE_WS_URL` defaults to `ws://localhost:8000/ws`. Restart Vite after changing its environment settings.

## 2. Understand the first backend

Read `backend/main.py` and explain these lines in your own words:

- `fastapi.FastAPI()` creates your application.
- `@app.websocket("/ws")` registers the function below it at the `/ws` address. This registration syntax is called a decorator.
- `async def` defines a function that can pause for network work while other connections progress.
- `await websocket.accept()` accepts the connection.
- `while True` receives messages repeatedly on that connection.
- `receive_json()` decodes the incoming JSON text into a Python value.
- `send_json()` converts a Python value into JSON for React.
- `except fastapi.WebSocketDisconnect` ends this handler cleanly when the connection closes.

`await` pauses the current function while an operation finishes. It does not automatically make ordinary blocking Python code asynchronous.

| JavaScript | Python |
| --- | --- |
| `async function reply() {}` | `async def reply():` followed by an indented body |
| `data.text` | `data["text"]` for a dictionary |
| Optional property access | `data.get("text")` returns `None` if missing |
| `null` | `None` |
| `typeof text === "string"` | `isinstance(text, str)` |
| `text.trim()` | `text.strip()` |
| `try / catch` | `try / except` |
| `continue` | `continue` starts the next loop iteration |
| `await fetch(...)` | `await client.post(...)` with HTTPX |

## 3. The message agreement

React sends:

```json
{"type":"message","text":"Hello"}
```

Python can send any one of these separate messages:

```json
{"type":"reply","text":"Hello!"}
{"type":"status","text":"Thinking..."}
{"type":"error","message":"Please send a non-empty text message."}
```

`reply` and `status` use `text`; `error` uses `message`. React already supports these forms.

`Message received: {"text":"Hello"}` is not valid JSON as a whole. A JSON-looking fragment inside plain text does not make the complete message JSON.

## 4. Validate messages with one Pydantic model

Deferred by choice: complete the basic OpenRouter chat with browser speech recognition and TTS first, then return here.

Delete the unused `import websockets` from `main.py`. Keep the installed package for Uvicorn's WebSocket support.

Use Pydantic, the validation library already used by FastAPI, to describe an incoming message once. Think of this as a TypeScript type that also checks real incoming values at runtime, similar to a Zod schema.

Create `backend/schemas.py` yourself with this model:

```python
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field

class ChatMessage(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    type: Literal["message"]
    text: str = Field(strict=True, min_length=1, max_length=4000)
```

This requires both fields, accepts only the `message` type, requires actual string text, trims surrounding whitespace, and rejects empty or oversized text. Pydantic ignores extra fields by default; that is sufficient for this demo. The 4,000-character limit is an application rule, separate from Uvicorn's network frame-size limit.

`BaseModel` supplies validation. `ConfigDict` sets model behavior. `Literal` restricts a value to the listed options. `Field` attaches rules to a field. After validation, use `message.text`, with normal attribute access.

In `main.py`, import `ChatMessage` from `schemas` and `ValidationError` from `pydantic`. Inside your existing `while True`, replace receiving JSON with this small boundary check:

```python
try:
    message = ChatMessage.model_validate_json(await websocket.receive_text())
except ValidationError:
    await websocket.send_json({
        "type": "error",
        "message": "Send type 'message' and text containing 1–4000 characters."
    })
    continue
```

Then use `message.text` for the echo or model call. Do not keep the old `receive_json()` call as well: that would consume another message. `model_validate_json()` handles both JSON decoding and field validation, so malformed JSON also takes this error path. WebSocket messages are not automatically validated just because you imported a Pydantic model; you explicitly call it here.

Keep `except fastapi.WebSocketDisconnect` around the loop. Validation failures reject one input and preserve the connection; disconnection ends the handler. Unexpected programming errors remain visible during learning.

**Checkpoint:** Reject missing `text`, numeric `text`, whitespace-only text, wrong `type`, a JSON list, malformed JSON, and more than 4,000 characters. Accept `"  Hello  "` as `"Hello"`. After each rejection, confirm the same connection accepts a valid message. Section 9 shows how to send custom messages from the browser Console.

## 5. Add OpenRouter in small checkpoints

### A. Use OpenRouter as this project's provider

AI Bestie's `server/src/services/llmService.ts` includes OpenRouter using `https://openrouter.ai/api/v1/chat/completions`. Its config lives in `server/src/config/index.ts`; both files are under `../ai-bestie/` relative to this project.

This demo will call OpenRouter directly. Pick an exact model ID from the [OpenRouter model catalog](https://openrouter.ai/models), or list IDs with the public `GET https://openrouter.ai/api/v1/models` endpoint. Keep it in configuration so changing the model does not require changing application logic. Leave the example model blank until you choose one; availability, prices, and free quotas vary.

Start with one complete answer. Add history and streaming when that works.

### B. Load backend settings

From `backend`, with the environment active:

```bash
python -m pip install httpx python-dotenv
cp .env.example .env
```

HTTPX sends HTTP requests; python-dotenv loads local settings. Fill in `OPENROUTER_API_KEY` locally in `backend/.env`. Create or manage a key in [OpenRouter settings](https://openrouter.ai/settings/keys). Reusing a key shares its account usage and limits; check the chosen model's price and access.

Set `OPENROUTER_MODEL` to your chosen exact model ID. The key and model ID are both required; fail at startup if either is empty.

Create `backend/llm.py`. These configuration building blocks load settings beside that file, regardless of your current working directory:

```python
import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).with_name(".env"))
api_key = os.getenv("OPENROUTER_API_KEY", "").strip()
model = os.getenv("OPENROUTER_MODEL", "").strip()
base_url = "https://openrouter.ai/api/v1"
```

`__file__` identifies this Python file. `with_name(".env")` points to its neighboring settings file. Add a startup check that raises a clear `RuntimeError` if the key or model is empty.

Keep the key in the ignored `backend/.env`. Never put it in a `VITE_` variable, which belongs to frontend code. Only placeholders belong in `.env.example`.

**Checkpoint:** Print the model and `bool(api_key)` to confirm loading. Do not print the key. Do not call the provider yet.

Completed checkpoint: the current `llm.py` loads both values and the needed packages are installed. Non-empty settings do not prove the key is valid or the model is accessible. Continue to C.

### C. Build an isolated request helper

Use OpenRouter's chat-completions endpoint, matching AI Bestie's HTTP approach. HTTPX lets you make the same kind of request you know from JavaScript `fetch`, using Python's asynchronous client.

Start with this function and fill in its missing work:

```python
import httpx

async def generate_reply(client: httpx.AsyncClient, text: str) -> str:
    # Build headers and a request body using the table below.
    # Await the POST request and check its status.
    # Read and validate the answer, then return the answer string.
    raise NotImplementedError("Build the OpenRouter request here")
```

| Request part | Value |
| --- | --- |
| Method | `POST` |
| URL | `base_url + "/chat/completions"` |
| Authorization header | `"Bearer " + api_key` |
| Content-Type header | `application/json` |
| Body `model` | Your `model` setting |
| Body `messages` | A list of system and user messages |
| Body `stream` | Python `False`, for a complete reply |

The body uses this message list:

```python
[
    {"role": "system", "content": "You are a friendly assistant. Reply briefly in plain language."},
    {"role": "user", "content": text}
]
```

System instructions describe behavior; the user message contains the question. There is no conversation history in this first helper.

Useful pieces to assemble:

- `await client.post(url, headers=headers, json=payload)` sends the body as JSON.
- `response.raise_for_status()` raises an exception for a failed HTTP status.
- `response.json()` gives the decoded response. Unlike JavaScript's method, HTTPX's buffered `response.json()` does not need `await`.
- A normal answer lives at `body["choices"][0]["message"]["content"]`.

Check that the choices list exists and has an item, and the content is a non-empty string. A blocked answer, empty response, or unexpected provider result might not have usable text. Raise a clear error instead of indexing blindly or returning an empty answer.

Create a temporary terminal-only runner using `asyncio.run(...)`. Inside its async function, open `async with httpx.AsyncClient(timeout=30.0) as client:`, call your helper with one short question, and print the answer. The context block closes its connections afterward. This timeout limits network waiting; it is not a strict deadline for all application work.

After implementing the helper, create `backend/try_llm.py` yourself:

```python
import asyncio
import httpx
from llm import generate_reply

async def main():
    async with httpx.AsyncClient(timeout=30.0) as client:
        reply = await generate_reply(client, "Say hello in one sentence.")
        print(reply)

if __name__ == "__main__":
    asyncio.run(main())
```

From the activated `backend` environment, run `python try_llm.py`. This is a manual learning check that makes one real provider request. `asyncio.run()` starts the asynchronous function from a normal Python script. The runner creates and closes the client; the helper receives that client and uses it.

**Checkpoint:** One question prints one OpenRouter answer in the terminal. Debug this before involving the WebSocket loop. This request uses the configured provider account.

### D. Use the helper in your existing loop

Import `generate_reply` in `main.py`. Open one `httpx.AsyncClient(timeout=30.0)` using `async with` outside the message loop and pass it to the helper. Reuse it for that WebSocket connection's messages. Later, use FastAPI's application lifecycle to share a client across connections.

For the initial chatbot, keep your existing `receive_json()` and use the text supplied by React. The loop's next actions are:

```python
await websocket.send_json({"type": "status", "text": "Thinking..."})
reply = await generate_reply(client, data["text"])
await websocket.send_json({"type": "reply", "text": reply})
```

When you later complete section 4, replace receiving with model validation and use `message.text` here. For now, the initial path expects the normal React message format and does not handle malformed input.

There are two different connections: React ↔ Python uses the WebSocket; Python ↔ OpenRouter uses HTTP. While this loop awaits the model, other connections can progress, but this loop receives its next message only after the current answer finishes.

**Checkpoint:** Ask “Explain a Python dictionary in one sentence.” React should show the model's answer and the browser should read it aloud.

Next, press Speak message, ask a short question, and confirm the transcript is sent, the model answers, and the browser speaks the answer. Microphone recognition still depends on browser support. Once this basic voice path works, return to section 4 for message validation.

### E. Handle model failures per message

Wrap the model call in its own `try`/`except` inside the loop. On a known failure, send an `error` message and continue. Let connection errors reach your outer `WebSocketDisconnect` handler, including a disconnect while sending a result.

| Failure | What to investigate |
| --- | --- |
| `httpx.TimeoutException` | Provider exceeded a configured network timeout |
| `httpx.RequestError` | DNS, internet, or another transport problem |
| `httpx.HTTPStatusError` | Inspect `error.response.status_code` |
| HTTP 400 | Invalid request fields or unsupported settings; inspect provider error |
| HTTP 401/403 | Key, account permissions, or access restrictions |
| HTTP 402 | Account credits or spending limit |
| HTTP 404 | Wrong endpoint or unavailable model |
| HTTP 429 | Quota or rate limit; follow retry guidance rather than repeatedly resending |
| HTTP 5xx | Provider service failure |
| Invalid JSON or missing answer | Check status, response content type, and expected fields |

Inspect provider details locally as needed, avoiding secrets and private chat text. Send a short explanation to the browser rather than the full provider response. Handle known decoding/shape failures explicitly and allow unexpected programming errors to remain visible during learning.

**Checkpoint:** Use an invalid model setting, restart Python, and verify an error appears on the page. Restore the model, restart, and verify a normal answer.

Once it works, record dependencies from the activated environment:

```bash
python -m pip freeze > requirements.txt
```

A fresh backend environment can install them with `python -m pip install -r requirements.txt`.

## 6. Add conversation history

After one model reply works, send “My name is Pragnesh,” then “What is my name?” A request containing only the latest message cannot reliably recall the earlier one.

1. Create a history list inside the WebSocket function, before its loop, so each connection has its own history.
2. Expand the helper to accept message history. Keep the system instructions separate from changing conversation turns.
3. Send previous successful turns plus the new user message.
4. Add the user message and assistant answer to history together after success, so failed requests leave no partial turn.
5. Keep the most recent 10 complete user/assistant pairs and preserve the system instructions.

**Checkpoint:** Recall works in that tab; a second tab has separate history; refreshing clears the history. Saving it to a database is a later exercise.

## 7. Move speech processing to Python

These are future milestones. Choose providers and audio formats when you reach each one.

### Speech recognition

1. React records a short clip with `MediaRecorder` after the user presses Record.
2. Inspect the actual MIME type and agree on supported format, duration, and size.
3. Agree how Python knows the complete clip has arrived, then send it to Python.
4. Python calls speech recognition, returns the transcript, then uses the validated model path.
5. Handle permission errors, empty transcripts, and recording cleanup.

**Checkpoint:** Spoken words appear as a transcript, followed by a model reply. Update React to handle any new message types before the server sends them.

### Speech generation

AI Bestie's server TTS uses Fish Audio; its reference is `../ai-bestie/server/src/services/fishAudioTts.ts`. Verify the provider's current API docs when beginning this stage.

1. Python sends the final reply text to the TTS provider.
2. Return audio in an agreed format and let React play it.
3. Turn off browser `speechSynthesis` for this path to prevent duplicate speech.
4. Handle audio errors and stop an old reply before playing a new one.

**Checkpoint:** Verify a provider audio response is actually being played; sound alone does not prove which TTS path ran.

## 8. Streaming, interruptions, and fallback

Stream model text before attempting streamed audio. React currently expects a complete `reply`; it will need to combine fragments into one answer.

Later exercises: give each turn an ID; cancel the old request and audio on interruption; ignore late old fragments; bound queues; clean up work on disconnect; test two connections at once. Add fallback models through OpenRouter only after the single-model error path is clear. Verify model IDs and access then.

**Checkpoint:** Interrupt a long answer and verify the old reply never resumes over the new one.

## 9. Debugging and previous fixes

Trace a single message through React sending, Python receiving, Python sending, and React receiving. With OpenRouter, add the outgoing provider request and returned status/answer.

1. Reproduce using a small fixed input such as “Hello.”
2. Search your code for the exact error wording to identify who reported it.
3. Open browser developer tools → Network → WS → `/ws` → Messages and compare actual JSON with the agreed format.
4. Read the Python terminal and the relevant bottom lines of a traceback. For local learning, `print(type(data), data)` reveals the value's Python type. Avoid logging private conversations.
5. Isolate the failing part, such as trying the model helper from the terminal.
6. Change one thing and repeat both the success and failure case.

To send custom inputs without changing React, use the Console of your local app:

```javascript
const debugSocket = new WebSocket('ws://localhost:8000/ws')
debugSocket.onmessage = event => console.log('Server:', event.data)
debugSocket.onopen = () => debugSocket.send(JSON.stringify({ type: 'message' }))
```

After connection, send a valid message on that same socket:

```javascript
debugSocket.send(JSON.stringify({ type: 'message', text: 'Hello' }))
```

It should work after the validation error. This is a separate connection from React's own connection. Close it with `debugSocket.close()` when finished. Adjust the URL if your backend uses another address.

| Symptom | Cause found or first check |
| --- | --- |
| Missing `websockets` module | Install in the Python environment running Uvicorn |
| Blank React screen | Missing React import was fixed; use Vite's HTTP URL |
| Disconnect code 1001 | Connection went away, often on refresh; handle `WebSocketDisconnect` |
| React could not read reply | Plain text prefix made the response invalid JSON |
| `KeyError: 'text'` | Field read before input validation |
| Unknown message type | JSON parsed, but fields do not match React's expectations |
| Server offline | Check Python terminal, port, and WebSocket URL |

## 10. Notes to fill in as you finish

For each completed stage, record what changed, why, how you checked it, and remaining limits. Include provider/model IDs, package versions, settings names, audio formats, history lifetime, cancellation rules, and fresh-checkout run instructions. Never record API keys. Future stages in this guide remain planned until their checkpoints pass.

## References

- [FastAPI WebSockets](https://fastapi.tiangolo.com/advanced/websockets/): JSON messages and disconnect handling.
- [OpenRouter API reference](https://openrouter.ai/docs/api-reference/overview): chat-completions endpoint and message format.
- [OpenRouter quickstart](https://openrouter.ai/docs/quickstart): authentication and model selection.
- [Pydantic models](https://docs.pydantic.dev/latest/concepts/models/): validation and `model_validate_json()`.
- [HTTPX asynchronous requests](https://www.python-httpx.org/async/): awaiting requests and reusing clients.
- [Browser speech synthesis](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis): current TTS path.
