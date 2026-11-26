import React, { useEffect, useRef, useState } from 'react'

const serverUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:8000/ws'
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition

export default function App() {
  const [connection, setConnection] = useState('connecting')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [notice, setNotice] = useState('')
  const [listening, setListening] = useState(false)
  const [readAloud, setReadAloud] = useState(true)
  const [hasReplyAudio, setHasReplyAudio] = useState(false)
  const socketRef = useRef(null)
  const recognitionRef = useRef(null)
  const readAloudRef = useRef(true)
  const audioRef = useRef(null)
  const audioUrlRef = useRef(null)
  const bottomRef = useRef(null)

  function changeReadAloud(enabled) {
    readAloudRef.current = enabled
    setReadAloud(enabled)
    if (!enabled) audioRef.current?.pause()
  }

  async function playReplyAudio() {
    const player = audioRef.current
    const source = audioUrlRef.current
    if (!player || !source) return
    try {
      await player.play()
    } catch (error) {
      if (audioUrlRef.current !== source || error.name === 'AbortError') return
      setNotice(error.name === 'NotAllowedError'
        ? 'Autoplay is blocked. Select Play last reply.'
        : 'The reply audio could not be played.')
    }
  }

  function receiveReplyAudio(data) {
    const player = audioRef.current
    if (!player) return
    const previousUrl = audioUrlRef.current
    const source = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
    player.pause()
    player.src = source
    audioUrlRef.current = source
    if (previousUrl) URL.revokeObjectURL(previousUrl)
    setHasReplyAudio(true)
    if (readAloudRef.current) void playReplyAudio()
  }

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  function connect() {
    socketRef.current?.close()
    setConnection('connecting')
    setNotice('')
    const socket = new WebSocket(serverUrl)
    socket.binaryType = 'blob'
    socketRef.current = socket

    socket.onopen = () => {
      if (socketRef.current !== socket) return
      setConnection('connected')
      setNotice('')
    }
    socket.onclose = () => {
      if (socketRef.current === socket) setConnection('offline')
    }
    socket.onerror = () => {
      if (socketRef.current === socket) setNotice('Start your Python server, then reconnect.')
    }
    socket.onmessage = (event) => {
      if (socketRef.current !== socket) return
      if (event.data instanceof Blob) {
        receiveReplyAudio(event.data)
        return
      }
      let data
      try {
        data = JSON.parse(event.data)
      } catch {
        setNotice('The server sent a message React could not read.')
        return
      }
      if (data.type === 'reply' && typeof data.text === 'string') {
        setMessages((current) => [...current, { role: 'agent', text: data.text }])
        setNotice('')
      } else if (data.type === 'status' && typeof data.text === 'string') {
        setNotice(data.text)
      } else if (data.type === 'error' && typeof data.message === 'string') {
        setNotice(data.message)
      } else {
        setNotice('The server sent an unknown message type.')
      }
    }
  }

  useEffect(() => {
    const player = audioRef.current
    connect()
    return () => {
      const socket = socketRef.current
      socketRef.current = null
      socket?.close()
      recognitionRef.current?.abort()
      player.pause()
      player.removeAttribute('src')
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current)
      audioUrlRef.current = null
    }
  }, [])

  function sendText(value) {
    const text = value.trim()
    if (!text) return
    if (socketRef.current?.readyState !== WebSocket.OPEN) {
      setDraft(text)
      setNotice('Connect to Python before sending a message.')
      return
    }
    socketRef.current.send(JSON.stringify({ type: 'message', text }))
    setMessages((current) => [...current, { role: 'you', text }])
    setDraft('')
    setNotice('')
  }

  function toggleMicrophone() {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    if (!SpeechRecognition || connection !== 'connected') return
    const recognition = new SpeechRecognition()
    recognitionRef.current = recognition
    recognition.lang = 'en-US'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = (event) => {
      const text = event.results[0]?.[0]?.transcript
      if (text) sendText(text)
    }
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') setNotice(`Microphone: ${event.error}. You can type instead.`)
    }
    recognition.onend = () => {
      setListening(false)
      recognitionRef.current = null
    }
    try {
      recognition.start()
      setListening(true)
      setNotice('Listening. Say a short message.')
    } catch {
      setNotice('Could not start the microphone. Try typing instead.')
    }
  }

  return (
    <main className="page">
      <header className="topbar">
        <div className="brand"><span className="brand-mark" aria-hidden="true">◉</span> Voice Lab</div>
        <span className="tagline">A small space to learn voice agents</span>
      </header>

      <section className="workspace" aria-label="Voice agent demo">
        <div className="intro">
          <div>
            <h1>Talk to the agent<br />you are building.</h1>
            <p>The React screen is ready. Build the Python server, connect it, and watch your first conversation appear here.</p>
          </div>
          <div className={`connection ${connection}`} role="status">
            <span className="connection-dot" aria-hidden="true" />
            {connection === 'connected' ? 'Connected to Python' : connection === 'connecting' ? 'Connecting…' : 'Server offline'}
          </div>
        </div>

        <div className="conversation">
          <div className="conversation-heading">
            <div><h2>Conversation</h2><span>Messages stay on this page only</span></div>
            {connection === 'offline' && <button className="reconnect" type="button" onClick={connect}>Reconnect</button>}
          </div>

          <div className="message-list" aria-live="polite" aria-relevant="additions text">
            {messages.length === 0 ? (
              <div className="empty-state">
                <div className="sound-lines" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></div>
                <h3>Your first exchange starts here.</h3>
                <p>Once your Python server is running, type a message or use your microphone.</p>
              </div>
            ) : messages.map((message, index) => (
              <div className={`message ${message.role}`} key={index}>
                <span className="message-label">{message.role === 'you' ? 'You' : 'Agent'}</span>
                <p>{message.text}</p>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="composer">
            {notice && <p className="notice" role="status">{notice}</p>}
            <form onSubmit={(event) => { event.preventDefault(); sendText(draft) }}>
              <label className="sr-only" htmlFor="message">Your message</label>
              <input id="message" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type a message to your agent…" autoComplete="off" />
              <button className="send-button" type="submit" disabled={!draft.trim() || connection !== 'connected'}>Send</button>
            </form>
            <div className="voice-controls">
              <button className={`mic-button ${listening ? 'active' : ''}`} type="button" onClick={toggleMicrophone} disabled={!SpeechRecognition || connection !== 'connected'} aria-pressed={listening}>
                <span aria-hidden="true">{listening ? '■' : '●'}</span>{listening ? 'Stop listening' : 'Speak message'}
              </button>
              <label className="speak-toggle"><input type="checkbox" checked={readAloud} onChange={(event) => changeReadAloud(event.target.checked)} /> Read replies aloud</label>
              {hasReplyAudio && <button className="reconnect" type="button" onClick={() => {
                audioRef.current.currentTime = 0
                setNotice('')
                void playReplyAudio()
              }}>Play last reply</button>}
            </div>
            <audio ref={audioRef} preload="none" hidden />
            {!SpeechRecognition && <p className="support-note">Speech recognition is unavailable in this browser. Typing still works.</p>}
          </div>
        </div>
        <p className="learning-note">Open <strong>LEARNING_PATH.md</strong> in this project. Your first goal: make Python echo a message.</p>
      </section>
    </main>
  )
}
