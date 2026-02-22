import { useState, useRef, useEffect, useCallback } from 'react';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';

// ── Sub-components ────────────────────────────────────────────────────────────

function Avatar({ role }) {
  return role === 'user' ? (
    <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
      U
    </div>
  ) : (
    <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center text-white text-sm flex-shrink-0">
      📅
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 animate-fade-in-up">
      <Avatar role="agent" />
      <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
        <div className="flex gap-1 items-center h-4">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-2 h-2 rounded-full bg-slate-400 animate-bounce"
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Tool call card renderer ───────────────────────────────────────────────────

const TOOL_ICONS = { create_event: '📅', check_availability: '🔍', list_events: '📋' };
const TOOL_LABELS = { create_event: 'Event Created', check_availability: 'Availability Check', list_events: 'List Events' };

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function ToolCallCard({ calls }) {
  return (
    <div className="space-y-2">
      {calls.map((tc, i) => {
        const a = tc.arguments ?? {};
        return (
          <div key={i} className="bg-indigo-50 border border-indigo-200 rounded-xl px-4 py-3 text-sm text-slate-800">
            <p className="font-semibold text-indigo-700 mb-2">
              {TOOL_ICONS[tc.name] ?? '⚙️'} {TOOL_LABELS[tc.name] ?? tc.name}
            </p>
            {tc.name === 'create_event' && (
              <dl className="space-y-1">
                <div className="flex gap-2"><dt className="text-slate-500 w-16 shrink-0">Title</dt><dd className="font-medium">{a.summary ?? '—'}</dd></div>
                <div className="flex gap-2"><dt className="text-slate-500 w-16 shrink-0">Start</dt><dd>{fmt(a.start_time)}</dd></div>
                <div className="flex gap-2"><dt className="text-slate-500 w-16 shrink-0">End</dt><dd>{fmt(a.end_time)}</dd></div>
                {a.location && <div className="flex gap-2"><dt className="text-slate-500 w-16 shrink-0">Location</dt><dd>{a.location}</dd></div>}
                {a.description && <div className="flex gap-2"><dt className="text-slate-500 w-16 shrink-0">Note</dt><dd>{a.description}</dd></div>}
              </dl>
            )}
            {tc.name === 'check_availability' && (
              <dl className="space-y-1">
                <div className="flex gap-2"><dt className="text-slate-500 w-16 shrink-0">From</dt><dd>{fmt(a.start_time)}</dd></div>
                <div className="flex gap-2"><dt className="text-slate-500 w-16 shrink-0">To</dt><dd>{fmt(a.end_time)}</dd></div>
              </dl>
            )}
            {tc.name === 'list_events' && (
              <p className="text-slate-600">Fetching up to <span className="font-medium">{a.max_results ?? 10}</span> events…</p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function parseToolCalls(content) {
  if (!content) return null;
  const match = content.match(/\[\s*\{[\s\S]*?"name"\s*:\s*"[\w]+"[\s\S]*?\}\s*\]/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed) || !parsed[0]?.name) return null;
    return parsed;
  } catch {
    return null;
  }
}

// ── Message bubble ────────────────────────────────────────────────────────────

function MessageBubble({ msg }) {
  const isUser = msg.role === 'user';
  const toolCalls = !isUser ? parseToolCalls(msg.content) : null;

  return (
    <div
      className={`flex items-end gap-2 animate-fade-in-up ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
    >
      <Avatar role={isUser ? 'user' : 'agent'} />
      <div
        className={`max-w-[75%] px-4 py-3 rounded-2xl shadow-sm text-sm leading-relaxed
          ${isUser
            ? 'bg-indigo-600 text-white rounded-br-sm whitespace-pre-wrap break-words'
            : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
          }`}
      >
        {toolCalls ? (
          <ToolCallCard calls={toolCalls} />
        ) : isUser ? (
          <span className="whitespace-pre-wrap break-words">{msg.content}</span>
        ) : (
          <div className="prose prose-sm max-w-none prose-a:text-indigo-600 prose-a:underline">
            <ReactMarkdown
              components={{
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="text-indigo-600 underline hover:text-indigo-800">
                    {children}
                  </a>
                ),
              }}
            >
              {msg.content}
            </ReactMarkdown>
          </div>
        )}
        {msg.isError && (
          <p className="mt-1 text-xs text-red-300">⚠ Error — please try again.</p>
        )}
      </div>
    </div>
  );
}

// ── Suggestion chips ──────────────────────────────────────────────────────────

const SUGGESTIONS = [
  'What events do I have this week?',
  'Am I free tomorrow at 3 PM?',
  'Book a team meeting on Friday at 10 AM for 1 hour',
  'Show my next 5 events',
];

// ── Main ChatBox component ────────────────────────────────────────────────────

export default function ChatBox() {
  const [messages, setMessages] = useState([
    {
      role: 'agent',
      content: "Hi! I'm your AI Calendar Assistant 📅\nI can check your schedule, find free slots, and book meetings. How can I help you today?",
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  // Conversation history stored in the format the backend expects
  const historyRef = useRef([]);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (text) => {
      const trimmed = (text ?? input).trim();
      if (!trimmed || loading) return;

      setInput('');
      setMessages((prev) => [...prev, { role: 'user', content: trimmed }]);
      setLoading(true);

      try {
        const response = await axios.post('/api/agent', {
          message: trimmed,
          history: historyRef.current,
        });

        const { reply, history } = response.data;
        historyRef.current = history;

        setMessages((prev) => [...prev, { role: 'agent', content: reply }]);
      } catch (err) {
        const errorMsg =
          err.response?.data?.error ?? 'Something went wrong. Please try again.';
        setMessages((prev) => [
          ...prev,
          { role: 'agent', content: errorMsg, isError: true },
        ]);
      } finally {
        setLoading(false);
        // Refocus input after response
        setTimeout(() => inputRef.current?.focus(), 100);
      }
    },
    [input, loading]
  );

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <div className="flex flex-col h-screen bg-slate-100">
      {/* ── Header ── */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center gap-3 shadow-sm">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center text-xl">
          📅
        </div>
        <div>
          <h1 className="text-lg font-semibold text-slate-800">AI Calendar Agent</h1>
          <p className="text-xs text-slate-500">Powered by Mistral (Ollama) + Google Calendar</p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs text-slate-500">Online</span>
        </div>
      </header>

      {/* ── Message list ── */}
      <div className="flex-1 overflow-y-auto messages-scroll px-4 py-6 space-y-4">
        {messages.map((msg, i) => (
          <MessageBubble key={i} msg={msg} />
        ))}
        {loading && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>

      {/* ── Suggestion chips (shown only when no user messages yet) ── */}
      {messages.length === 1 && (
        <div className="px-4 pb-2 flex flex-wrap gap-2 justify-center">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => sendMessage(s)}
              className="text-xs bg-white border border-indigo-200 text-indigo-700 rounded-full px-3 py-1.5 hover:bg-indigo-50 transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* ── Input bar ── */}
      <div className="bg-white border-t border-slate-200 px-4 py-4">
        <div className="flex items-end gap-3 max-w-3xl mx-auto">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your calendar…"
            rows={1}
            disabled={loading}
            className="flex-1 resize-none rounded-xl border border-slate-300 px-4 py-2.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent disabled:opacity-50 max-h-32 overflow-y-auto"
            style={{ minHeight: '44px' }}
            onInput={(e) => {
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 128)}px`;
            }}
          />
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center hover:bg-indigo-700 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
            aria-label="Send message"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
              <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
            </svg>
          </button>
        </div>
        <p className="text-center text-xs text-slate-400 mt-2">
          Press <kbd className="bg-slate-100 border border-slate-300 rounded px-1 py-0.5 text-xs">Enter</kbd> to send · <kbd className="bg-slate-100 border border-slate-300 rounded px-1 py-0.5 text-xs">Shift+Enter</kbd> for new line
        </p>
      </div>
    </div>
  );
}
