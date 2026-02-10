import React, { useEffect, useRef } from 'react';

const ChatHistory = ({ messages, currentUser }) => {
  const scrollRef = useRef(null);

  // Automatically scroll to the bottom when messages update
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="historyBox" ref={scrollRef}>
      {messages.length === 0 && (
        <div className="emptyState">No messages yet. Start the conversation!</div>
      )}
      
      {messages.map((msg, i) => {
        const isMe = msg.username === currentUser;
        return (
          <div 
            key={i} 
            className={`bubble ${isMe ? 'myBubble' : 'theirBubble'}`}
          >
            <div className="senderTag">
              {isMe ? 'YOU' : msg.username.toUpperCase()}
            </div>
            <div className="content">
              {msg.content}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default ChatHistory;
