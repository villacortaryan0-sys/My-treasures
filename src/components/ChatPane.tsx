/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import { Send, MessageSquare, Trash2, Sparkles } from "lucide-react";
import { ChatMessage } from "../types";

interface ChatPaneProps {
  messages: ChatMessage[];
  isSendingMessage: boolean;
  onSendMessage: (text: string) => Promise<void>;
  onClearHistory: () => void;
  peopleList: string[];
}

export default function ChatPane({
  messages,
  isSendingMessage,
  onSendMessage,
  onClearHistory,
  peopleList,
}: ChatPaneProps) {
  const [inputText, setInputText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSendingMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if (!text || isSendingMessage) return;
    onSendMessage(text);
    setInputText("");
  };

  const handleSuggestionClick = (suggestion: string) => {
    if (isSendingMessage) return;
    onSendMessage(suggestion);
  };

  // Generate helper suggestion queries dynamically based on current people list
  const getSuggestions = () => {
    const defaultPeople = ["Dhruv", "Sarah", "Sue"];
    const list = peopleList.length > 0 ? peopleList : defaultPeople;
    const p1 = list[0] || "Dhruv";
    const p2 = list[1] || "Sarah";
    const p3 = list[2] || "Sue";

    return [
      `"${p1} had the Nachos"`,
      `"${p1} and ${p2} shared the Pizza"`,
      `"Everyone split the fries"`,
      `"Set tip to 18%"`,
    ];
  };

  return (
    <div id="chat-pane" className="flex flex-col h-full bg-[#0f0f0f] rounded-2xl border border-[#2a2a2a] overflow-hidden shadow-2xl">
      {/* Chat Header */}
      <div className="flex items-center justify-between px-6 py-4 bg-[#0a0a0a] border-b border-[#2a2a2a]">
        <div className="flex items-center gap-3">
          <span className="w-2.5 h-2.5 bg-[#d9ff00] rounded-full animate-pulse shrink-0"></span>
          <div>
            <h2 className="text-xs font-black uppercase tracking-[0.3em] text-[#8a8a8a]" id="chat-pane-title">AI_ASSISTANT_ACTIVE</h2>
            <p className="text-[9px] text-[#8a8a8a] uppercase tracking-widest font-semibold mt-0.5">Assign costs in natural language</p>
          </div>
        </div>
        {messages.length > 1 && (
          <button
            id="clear-chat-btn"
            onClick={onClearHistory}
            className="p-1.5 text-[#8a8a8a] hover:text-[#d9ff00] hover:bg-[#1a1a1a] rounded-lg transition-all"
            title="Clear Chat History"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Messages Thread */}
      <div id="messages-list" className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#0f0f0f]">
        {messages.map((msg) => {
          const isUser = msg.sender === "user";
          const isSystem = msg.sender === "system";

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-sm shadow-md transition-all ${
                  isUser
                    ? "bg-[#2a2a2a] text-[#f5f5f4] rounded-br-none"
                    : isSystem
                    ? "bg-[#141414] text-amber-500 border border-amber-950/40 rounded-bl-none text-xs"
                    : "bg-[#d9ff00] text-[#0a0a0a] font-bold rounded-tl-none prose prose-slate max-w-none"
                }`}
              >
                {msg.sender === "assistant" ? (
                  <div className="markdown-body font-sans text-sm leading-relaxed antialiased">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap font-sans text-sm">{msg.text}</p>
                )}
              </div>
              <span className="text-[9px] uppercase font-black tracking-wider mt-1.5 text-[#8a8a8a] px-1">
                {msg.sender === "assistant" ? "AI" : msg.sender === "system" ? "System" : "You"} · {msg.timestamp}
              </span>
            </div>
          );
        })}

        {isSendingMessage && (
          <div className="flex flex-col items-start" id="chat-typing-indicator">
            <div className="bg-[#d9ff00] text-[#0a0a0a] rounded-2xl rounded-tl-none px-4 py-3 shadow-md flex items-center gap-1.5">
              <span className="w-2 h-2 bg-[#0a0a0a] rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></span>
              <span className="w-2 h-2 bg-[#0a0a0a] rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></span>
              <span className="w-2 h-2 bg-[#0a0a0a] rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></span>
            </div>
            <span className="text-[9px] uppercase font-black tracking-wider mt-1.5 text-[#8a8a8a] px-1">Copilot is thinking...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggestion Chips */}
      <div id="suggestions-container" className="px-6 py-3 bg-[#0a0a0a] border-t border-[#2a2a2a]">
        <span className="text-[9px] font-black text-[#8a8a8a] uppercase tracking-widest block mb-2">Try commands:</span>
        <div className="flex flex-wrap gap-1.5">
          {getSuggestions().map((suggestion, idx) => (
            <button
              key={idx}
              id={`suggest-chip-${idx}`}
              type="button"
              disabled={isSendingMessage}
              onClick={() => handleSuggestionClick(suggestion.replace(/"/g, ""))}
              className="px-3 py-1.5 text-[10px] font-bold bg-[#1a1a1a] hover:bg-[#d9ff00] text-[#8a8a8a] hover:text-[#0a0a0a] border border-[#2a2a2a] hover:border-[#d9ff00] rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-50"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </div>

      {/* Input Form */}
      <form onSubmit={handleSubmit} className="p-4 bg-[#0a0a0a] border-t border-[#2a2a2a]">
        <div className="relative flex items-center">
          <input
            id="chat-message-input"
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isSendingMessage}
            placeholder="Type instructions (e.g. Sarah had the Pizza)"
            className="w-full bg-[#1a1a1a] border border-[#3a3a3a] rounded-full py-4 pl-6 pr-14 text-sm font-bold text-white outline-none focus:border-[#d9ff00] transition-colors disabled:opacity-50 placeholder:text-[#5a5a5a]"
          />
          <button
            id="send-chat-btn"
            type="submit"
            disabled={!inputText.trim() || isSendingMessage}
            className="absolute right-2 bg-[#d9ff00] hover:bg-[#e6ff33] text-[#0a0a0a] w-10 h-10 rounded-full flex items-center justify-center font-black shadow-lg cursor-pointer transition-all disabled:opacity-50"
          >
            &rarr;
          </button>
        </div>
      </form>
    </div>
  );
}
