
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
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

  const toneEmojiMap = {
    positive: ["😊", "✨", "👍"],
    excited: ["🎉", "🚀", "🔥"],
    curious: ["🤔", "🧐", "💡"],
    negative: ["😞", "💔", "😕"],
    angry: ["😡", "💢", "👎"],
    neutral: ["🙂", "😐", "💬"],
  };

  const computeToneLocal = (text) => {
    const tokens = (text.toLowerCase().match(/[a-z']+/g) || []);
    const positive = new Set(["great","awesome","nice","love","happy","cool","amazing","good","thanks","thank","yay","lol","lmao","perfect","fantastic","sweet","win","wins","success","succeed","smooth","easy","fixed","working","resolved","appreciate","grateful","brilliant"]);
    const negative = new Set(["bad","sad","angry","mad","hate","terrible","awful","worst","sorry","ugh","annoyed","frustrated","broken","bug","issue","fails","failed","failing","error","errors","problem","problems","crash","crashed","hang","stuck","slow","lag","confusing"]);
    const question = new Set(["why","how","what","when","where","who","can","does","do","is","are"]);
    const excited = new Set(["wow","omg","yo","yay","lets","let's","woo","yess"]);
    const intensifiers = new Set(["very","really","so","extremely","super","too","quite","absolutely"]);
    const negations = new Set(["not","no","never","dont","don't","isnt","isn't","cant","can't","wont","won't"]);

    let pos = 0;
    let neg = 0;
    let q = 0;
    let ex = 0;
    let intensity = 0;
    let negationWindow = 0;
    for (const t of tokens) {
      if (intensifiers.has(t)) {
        intensity += 1;
        negationWindow = 0;
        continue;
      }
      if (negations.has(t)) {
        negationWindow = 3;
        continue;
      }
      const isPos = positive.has(t);
      const isNeg = negative.has(t);
      if (negationWindow > 0) {
        if (isPos) neg += 1;
        else if (isNeg) pos += 1;
        negationWindow -= 1;
        continue;
      }
      if (isPos) pos += 1;
      if (isNeg) neg += 1;
      if (question.has(t)) q += 1;
      if (excited.has(t)) ex += 1;
    }
    q += (text.match(/\?/g) || []).length;
    ex += (text.match(/!/g) || []).length;

    let score = (pos - neg) + (0.2 * ex) - (0.1 * q) + (0.3 * intensity);
    let label = "neutral";
    if (score >= 2) label = "positive";
    else if (score <= -2) label = "negative";
    if (ex >= 2 && (label === "positive" || label === "neutral")) label = "excited";
    if (q >= 3 && label === "neutral") label = "curious";
    return { label, score, evidence: { positive: pos, negative: neg, questions: q, exclaim: ex, intensity } };
  };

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
    if (e.key === "Escape") {
      setEmojiPickerOpen(false);
      return;
    }
    if (e.ctrlKey && !e.shiftKey) {
      const key = e.key.toLowerCase();
      if (key === "control") {
        e.preventDefault();
        setEmojiPickerOpen(true);
        return;
      }
      if (emojiPickerOpen && (key === "s" || key === "d" || key === "f")) {
        e.preventDefault();
        const idx = key === "s" ? 0 : key === "d" ? 1 : 2;
        const options = toneEmojiMap[tone.label] || toneEmojiMap.neutral;
        const chosen = options[idx];
        if (chosen) {
          insertAtCursor(chosen);
          setEmojiPickerOpen(false);
        }
        return;
      }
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
    const timeoutId = setTimeout(() => {
      const trimmed = input.trim();
      if (!trimmed && messages.length === 0) {
        setTone({ label: "neutral", score: 0, evidence: {} });
        return;
      }
      const localText = trimmed || messages.map(m => m.content).join(" ");
      setTone(computeToneLocal(localText));
    }, 120);

    return () => clearTimeout(timeoutId);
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
            {emojiPickerOpen && (
              <div className="emojiPicker">
                <div className="emojiHeader">Tone emojis</div>
                <div className="emojiRow">
                  {(toneEmojiMap[tone.label] || toneEmojiMap.neutral).map((emo) => (
                    <button
                      key={emo}
                      className="emojiItem"
                      onClick={() => {
                        insertAtCursor(emo);
                        setEmojiPickerOpen(false);
                      }}
                    >
                      {emo}
                    </button>
                  ))}
                </div>
                <div className="emojiHint">Esc to close</div>
              </div>
            )}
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
