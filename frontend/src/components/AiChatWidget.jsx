import React, { useEffect, useRef, useState } from 'react';
import { Bot, MessageSquare, Send, X, Minimize2, Sparkles } from 'lucide-react';
import axiosClient from '../api/axiosClient';

const QUICK_PROMPTS = [
  'Which product sells more & needs restock?',
  'Restock all low stock items',
  'Restock SKU-1002 by 50',
  'Summarize active order demand across warehouses.',
];

/**
 * Floating Supply Chain AI Copilot chat widget mounted in Layout across all pages.
 * Sends user questions and recent conversation turns to POST /api/ai/chat.
 */
export default function AiChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Hello! I am your Gemini Supply Chain Copilot. Ask me about low-stock risks, order telemetry, or replenishment priorities.',
    },
  ]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, loading, isOpen]);

  /**
   * Sends a user prompt (or quick-prompt chip) + last 6 messages to ai-service /api/ai/chat
   * and appends the Gemini/fallback reply to the chat feed.
   */
  const sendMessage = async (textToSend) => {
    const text = (textToSend ?? input).trim();
    if (!text || loading) return;

    const userMsg = { role: 'user', content: text };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await axiosClient.post('/api/ai/chat', {
        message: text,
        history: nextHistory.slice(-6),
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.data.reply,
          modelUsed: res.data.modelUsed,
          actionsTaken: res.data.actionsTaken || [],
        },
      ]);
      if (res.data.actionsTaken?.length > 0) {
        window.dispatchEvent(new CustomEvent('supplychain:updated', { detail: res.data }));
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            err.response?.data?.error ||
            'Unable to reach AI Service right now. Please verify the API Gateway and AI Service are running.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-xl transition hover:bg-indigo-700 sm:bottom-6 sm:right-6 sm:px-5 sm:py-3.5 sm:text-sm"
      >
        <Sparkles className="h-4 w-4" />
        Gemini Copilot
      </button>
    );
  }

  return (
    <div className="fixed bottom-3 left-3 right-3 z-50 flex h-[min(520px,calc(100dvh-5.5rem))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:bottom-6 sm:left-auto sm:right-6 sm:w-[390px]">
      <div className="flex items-center justify-between bg-indigo-600 px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5" />
          <div>
            <p className="text-sm font-semibold leading-none">Gemini Supply Chain AI</p>
            <p className="mt-0.5 text-[11px] text-indigo-100">Live telemetry-grounded copilot</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsOpen(false)}
            className="rounded-lg p-1 text-indigo-100 hover:bg-indigo-500 hover:text-white"
            title="Minimize"
          >
            <Minimize2 className="h-4 w-4" />
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="rounded-lg p-1 text-indigo-100 hover:bg-indigo-500 hover:text-white"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                msg.role === 'user'
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-800'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.modelUsed && (
                <p className="mt-1 text-[10px] text-slate-400">Source: {msg.modelUsed}</p>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs text-slate-500">
              Analyzing inventory & order telemetry...
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-slate-100 bg-white px-3 py-2.5">
        <div className="no-scrollbar mb-2 flex flex-nowrap items-center gap-1.5 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              {q}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1">
            <MessageSquare className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about stockouts, orders, forecasts..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-xl bg-indigo-600 p-2 text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
