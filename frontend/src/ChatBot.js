import { useState, useRef, useEffect, useCallback } from "react";
import { chatAPI } from "./api";

/* ─── Bot Avatar ─────────────────────────────────────────── */
function BotAvatar({ size = "md" }) {
  const sizes = {
    sm: "w-6 h-6",
    md: "w-7 h-7",
    lg: "w-9 h-9",
    xl: "w-10 h-10",
    bubble: "w-10 h-10",
  };
  const innerSizes = {
    sm: "text-[10px]",
    md: "text-xs",
    lg: "text-sm",
    xl: "text-base",
    bubble: "text-base",
  };
  return (
    <div className={`${sizes[size]} rounded-full bg-gradient-to-br from-orange-400 via-rose-500 to-violet-600 flex items-center justify-center flex-shrink-0 shadow-md relative overflow-hidden`}>
      {/* Robot face */}
      <div className={`${innerSizes[size]} flex flex-col items-center justify-center`}>
        {/* Eyes */}
        <div className="flex gap-[3px] mb-[1px]">
          <div className="w-[4px] h-[4px] bg-white rounded-full shadow-sm" style={{ boxShadow: '0 0 3px rgba(255,255,255,0.8)' }} />
          <div className="w-[4px] h-[4px] bg-white rounded-full shadow-sm" style={{ boxShadow: '0 0 3px rgba(255,255,255,0.8)' }} />
        </div>
        {/* Smile */}
        <div className="w-[8px] h-[4px] border-b-[1.5px] border-white rounded-b-full" />
      </div>
      {/* Stethoscope accent — small cross */}
      <div className="absolute top-[2px] right-[2px] w-[5px] h-[5px] flex items-center justify-center">
        <span className="text-[6px] text-yellow-200 font-bold">+</span>
      </div>
    </div>
  );
}

/* ─── Quick Suggestion Chips ─────────────────────────────── */
const QUICK_SUGGESTIONS = [
  "What could cause a headache?",
  "When should I see a doctor?",
  "Tips for better sleep",
  "How to reduce fever at home",
];

/* ─── Typing Indicator ───────────────────────────────────── */
function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 max-w-[80%]">
      <BotAvatar size="md" />
      <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3">
        <div className="flex gap-1">
          <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
          <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
          <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
        </div>
      </div>
    </div>
  );
}

/* ─── Single Chat Message ────────────────────────────────── */
function ChatMessage({ message }) {
  const isUser = message.role === "user";
  const isError = message.role === "error";

  if (isError) {
    return (
      <div className="flex justify-center my-2">
        <div className="bg-red-50 border border-red-200 text-red-600 text-xs rounded-xl px-4 py-2 max-w-[85%]">
          ⚠ {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-end gap-2 ${isUser ? "flex-row-reverse" : ""} animate-fadeIn`}>
      {/* Avatar */}
      {!isUser && <BotAvatar size="md" />}
      {isUser && (
        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center flex-shrink-0">
          <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
          </svg>
        </div>
      )}

      {/* Bubble */}
      <div
        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
          isUser
            ? "bg-gradient-to-r from-rose-600 to-violet-600 text-white rounded-br-sm"
            : "bg-gray-100 text-gray-800 rounded-bl-sm"
        }`}
      >
        {message.content}
      </div>
    </div>
  );
}

/* ─── Main ChatBot Component ─────────────────────────────── */
export default function ChatBot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const [showGreeting, setShowGreeting] = useState(false);
  const [highlightBubble, setHighlightBubble] = useState(false);
  const [periodicMsg, setPeriodicMsg] = useState("");
  const [showPeriodicGreeting, setShowPeriodicGreeting] = useState(false);
  const [bubbleWiggle, setBubbleWiggle] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const periodicIndex = useRef(0);

  // Auto-greeting on first visit — show tooltip + highlight bubble
  useEffect(() => {
    const hasVisited = sessionStorage.getItem("symptocare_chat_greeted");
    if (hasVisited) return;

    // Step 1: Highlight the bubble after 1.5s
    const highlightTimer = setTimeout(() => {
      setHighlightBubble(true);
    }, 1500);

    // Step 2: Show greeting tooltip after 2.5s
    const greetTimer = setTimeout(() => {
      setShowGreeting(true);
    }, 2500);

    // Step 3: Auto-open the chat after 4s
    const openTimer = setTimeout(() => {
      setIsOpen(true);
      setShowGreeting(false);
      setHighlightBubble(false);
      sessionStorage.setItem("symptocare_chat_greeted", "true");
    }, 4000);

    return () => {
      clearTimeout(highlightTimer);
      clearTimeout(greetTimer);
      clearTimeout(openTimer);
    };
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      setTimeout(() => inputRef.current?.focus(), 300);
    }
  }, [isOpen]);

  // Clear greeting & badge when opened
  useEffect(() => {
    if (isOpen) {
      setHasNewMessage(false);
      setShowGreeting(false);
      setShowPeriodicGreeting(false);
      setBubbleWiggle(false);
      setHighlightBubble(false);
    }
  }, [isOpen]);

  // Periodic greeting messages — rotate every 10s when chat is closed
  const PERIODIC_MESSAGES = [
    "Hey! I'm SymptoCare Assistant 👋",
    "Need health advice? Ask me! 💬",
    "Feeling unwell? I can help ❤️",
    "Try our symptom checker! 🩺",
    "Hi! Got health questions? 🙋",
    "Your health buddy is here! 💚",
  ];

  useEffect(() => {
    // Start periodic greetings after initial greeting finishes (8s)
    const startDelay = setTimeout(() => {
      const interval = setInterval(() => {
        if (!isOpen) {
          setPeriodicMsg(PERIODIC_MESSAGES[periodicIndex.current % PERIODIC_MESSAGES.length]);
          periodicIndex.current += 1;
          setBubbleWiggle(true);
          setShowPeriodicGreeting(true);

          // Hide after 4s
          setTimeout(() => {
            setShowPeriodicGreeting(false);
            setBubbleWiggle(false);
          }, 4000);
        }
      }, 6000); // every 6 seconds

      return () => clearInterval(interval);
    }, 8000);

    return () => clearTimeout(startDelay);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Send message handler
  const sendMessage = useCallback(
    async (text) => {
      const trimmed = (text || input).trim();
      if (!trimmed || isLoading) return;

      const userMsg = { role: "user", content: trimmed };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setIsLoading(true);

      try {
        // Build history for context (exclude errors)
        const history = [...messages, userMsg]
          .filter((m) => m.role !== "error")
          .map((m) => ({ role: m.role, content: m.content }));

        const result = await chatAPI.sendMessage(trimmed, history);

        if (result.error) {
          setMessages((prev) => [...prev, { role: "error", content: result.error }]);
        } else {
          setMessages((prev) => [...prev, { role: "assistant", content: result.reply }]);
          if (!isOpen) setHasNewMessage(true);
        }
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          { role: "error", content: "Failed to reach the server. Please try again." },
        ]);
      } finally {
        setIsLoading(false);
      }
    },
    [input, isLoading, messages, isOpen]
  );

  // Handle Enter key
  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Clear chat
  const clearChat = () => {
    setMessages([]);
    setInput("");
  };

  return (
    <>
      {/* ─── Chat Window ──────────────────────────────────── */}
      <div
        className={`fixed bottom-24 right-6 z-50 transition-all duration-300 ease-out ${
          isOpen
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
            : "opacity-0 scale-95 translate-y-4 pointer-events-none"
        }`}
      >
        <div className="w-[380px] h-[540px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-orange-500 via-rose-600 to-violet-700 px-5 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center p-[2px]">
                <BotAvatar size="lg" />
              </div>
              <div>
                <h3 className="text-white font-semibold text-sm">SymptoCare AI</h3>
                <p className="text-rose-100 text-xs">Health Assistant</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {messages.length > 0 && (
                <button
                  onClick={clearChat}
                  className="text-white/70 hover:text-white transition-colors p-1"
                  title="Clear chat"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              )}
              <button
                onClick={() => setIsOpen(false)}
                className="text-white/70 hover:text-white transition-colors p-1"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {/* Welcome message if empty */}
            {messages.length === 0 && !isLoading && (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <div className="w-16 h-16 bg-gradient-to-br from-orange-50 to-rose-50 rounded-full flex items-center justify-center mb-4 shadow-lg border-2 border-rose-100">
                  <div className="scale-[2.2]">
                    <BotAvatar size="md" />
                  </div>
                </div>
                <h4 className="text-gray-800 font-semibold text-base mb-1">Hi there! 👋</h4>
                <p className="text-gray-500 text-sm mb-5">
                  I'm your SymptoCare health assistant. Ask me anything about symptoms, wellness, or health tips.
                </p>
                {/* Quick suggestions */}
                <div className="flex flex-wrap gap-2 justify-center">
                  {QUICK_SUGGESTIONS.map((suggestion, i) => (
                    <button
                      key={i}
                      onClick={() => sendMessage(suggestion)}
                      className="text-xs bg-orange-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-full px-3 py-1.5 transition-colors"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Chat messages */}
            {messages.map((msg, idx) => (
              <ChatMessage key={idx} message={msg} />
            ))}

            {/* Typing indicator */}
            {isLoading && <TypingIndicator />}
          </div>

          {/* Disclaimer */}
          <div className="px-4 py-1.5 bg-amber-50 border-t border-amber-100">
            <p className="text-[10px] text-amber-600 text-center">
              ⚕ For informational purposes only. Not a substitute for professional medical advice.
            </p>
          </div>

          {/* Input Area */}
          <div className="px-4 py-3 border-t border-gray-100 bg-gray-50/50">
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about symptoms, health tips..."
                rows={1}
                className="flex-1 resize-none border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/40 focus:border-rose-400 bg-white placeholder-gray-400 max-h-24 transition-shadow"
                style={{ minHeight: "40px" }}
                disabled={isLoading}
              />
              <button
                onClick={() => sendMessage()}
                disabled={!input.trim() || isLoading}
                className="w-10 h-10 bg-gradient-to-r from-orange-500 to-rose-600 hover:from-orange-600 hover:to-rose-700 text-white rounded-xl flex items-center justify-center transition-all disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0 shadow-md hover:shadow-lg"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Greeting Tooltip (first visit) ─────────────────── */}
      {showGreeting && !isOpen && (
        <div className="fixed bottom-24 right-6 z-50 animate-fadeIn">
          <div
            className="bg-white rounded-2xl shadow-2xl border border-gray-200 px-5 py-4 max-w-[260px] cursor-pointer hover:shadow-xl transition-shadow"
            onClick={() => { setIsOpen(true); setShowGreeting(false); }}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <BotAvatar size="sm" />
              <span className="text-sm font-semibold text-gray-800">SymptoCare AI</span>
            </div>
            <p className="text-sm text-gray-600 leading-snug">
              Hi there! 👋 Need help with any health questions? I'm here for you!
            </p>
            <div className="absolute -bottom-2 right-8 w-4 h-4 bg-white border-r border-b border-gray-200 transform rotate-45" />
          </div>
        </div>
      )}

      {/* ─── Periodic Greeting Tooltip ────────────────────── */}
      {showPeriodicGreeting && !isOpen && !showGreeting && (
        <div className="fixed bottom-24 right-6 z-50 chatbot-tooltip-pop">
          <div
            className="bg-gradient-to-r from-orange-500 via-rose-500 to-violet-600 rounded-2xl shadow-2xl px-5 py-3.5 max-w-[250px] cursor-pointer hover:scale-105 transition-transform"
            onClick={() => { setIsOpen(true); setShowPeriodicGreeting(false); }}
          >
            <div className="flex items-center gap-2.5">
              <div className="chatbot-wave-hand text-xl">🤖</div>
              <p className="text-white font-semibold text-sm leading-snug">
                {periodicMsg}
              </p>
            </div>
            <div className="absolute -bottom-2 right-8 w-4 h-4 bg-gradient-to-br from-rose-500 to-violet-600 transform rotate-45" />
          </div>
        </div>
      )}

      {/* ─── Floating Chat Bubble ─────────────────────────── */}
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          setShowGreeting(false);
          setShowPeriodicGreeting(false);
          setHighlightBubble(false);
          setBubbleWiggle(false);
          if (!sessionStorage.getItem("symptocare_chat_greeted")) {
            sessionStorage.setItem("symptocare_chat_greeted", "true");
          }
        }}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 ${
          isOpen
            ? "bg-gray-700 hover:bg-gray-800"
            : highlightBubble
              ? "bg-white chatbot-highlight-ring shadow-xl"
              : bubbleWiggle
                ? "bg-white shadow-xl chatbot-wiggle"
                : "bg-white hover:bg-orange-50 shadow-xl hover:shadow-2xl"
        }`}
        title={isOpen ? "Close chat" : "Chat with SymptoCare AI"}
      >
        {/* Notification badge */}
        {hasNewMessage && !isOpen && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-bounce">
            !
          </span>
        )}

        {isOpen ? (
          <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <BotAvatar size="bubble" />
        )}
      </button>
    </>
  );
}
