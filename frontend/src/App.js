
import React, { useState, useEffect, useRef } from 'react';
import ChatHistory from './compontents/ChatHistory';

function App() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  // Fixed username for the session
  const [username] = useState("User_" + Math.floor(Math.random() * 100));
  const socket = useRef(null);
  const inputRef = useRef(null);
  const [tone, setTone] = useState({ label: "neutral", score: 0, evidence: {} });

  useEffect(() => {
    socket.current = new WebSocket("ws://localhost:8080/ws");
    
    socket.current.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      setMessages(prev => [...prev, msg]);
    };

    return () => socket.current.close();
  }, []);

  const send = () => {
    if (input.trim()) {
      socket.current.send(JSON.stringify({ username, content: input }));
      setInput("");
    }
  };

  const insertAtCursor = (text) => {
    const el = inputRef.current;
    if (!el) {
      setInput(prev => prev + text);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const nextValue = input.slice(0, start) + text + input.slice(end);
    setInput(nextValue);
    requestAnimationFrame(() => {
      const pos = start + text.length;
      el.focus();
      el.setSelectionRange(pos, pos);
    });
  };

  const emojiShortcuts = {
    h: '😊',
    s: '😎',
    t: '🎉',
    l: '❤️',
    f: '🔥',
    c: '😂',
    w: '🌊',
    p: '🙏',
    g: '👍',
    r: '🤖',
  };

  const handleKeyDown = (e) => {
    if (e.ctrlKey && !e.shiftKey) {
      const key = e.key.toLowerCase();
      if (emojiShortcuts[key]) {
        e.preventDefault();
        insertAtCursor(emojiShortcuts[key]);
        return;
      }
    }
    if (e.key === 'Enter') {
      send();
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    const timeoutId = setTimeout(async () => {
      const trimmed = input.trim();
      if (!trimmed && messages.length === 0) {
        setTone({ label: "neutral", score: 0, evidence: {} });
        return;
      }
      try {
        const res = await fetch("http://localhost:8080/tone", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lines: trimmed ? [trimmed] : [],
            history: messages.slice(-12),
          }),
          signal: controller.signal,
        });
        if (!res.ok) {
          throw new Error(`tone failed: ${res.status}`);
        }
        const data = await res.json();
        setTone({
          label: data.tone || "neutral",
          score: typeof data.score === "number" ? data.score : 0,
          evidence: data.evidence || {},
        });
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }, 350);

    return () => {
      controller.abort();
      clearTimeout(timeoutId);
    };
  }, [input, messages]);

  return (
    <div className="app">
      <div className="mainWrapper">
        <aside className="sidebar">
          <div className="sidebarHeader">
            <h3>Online Now</h3>
            <div className="sidebarMeta">1 active</div>
          </div>
          <ul className="userList">
            <li className="userItem">
              <span className="onlineDot" />
              <span className="userName">{username}</span>
              <span className="userBadge">You</span>
            </li>
          </ul>
        </aside>

        <section className="card">
          <div className="header">
            <div>
              <h2>GoChat Room</h2>
              <div className="subTitle">Fast, lightweight realtime chat</div>
            </div>
            <div className="headerBadges">
              <div className={`toneBadge tone-${tone.label}`}>
                Tone: {tone.label}
              </div>
              <div className="statusBadge">● Online</div>
            </div>
          </div>

          <ChatHistory messages={messages} currentUser={username} />

          <div className="inputArea">
            <input 
              className="input"
              placeholder="Write a message..."
              value={input} 
              onChange={e => setInput(e.target.value)} 
              onKeyDown={handleKeyDown}
              ref={inputRef}
            />
            <button className="sendBtn" onClick={send}>Send</button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;
