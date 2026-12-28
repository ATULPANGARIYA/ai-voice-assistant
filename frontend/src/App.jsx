import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Bot,
  CircleStop,
  Mic,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  Trash2,
  UserRound,
  Waves,
  Settings2,
  LogOut,
  Plus,
  MessageSquare,
  Search,
  Pencil,
  Menu,
  X,
  LoaderCircle,
} from "lucide-react";
import { supabase } from "./supabase";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const initialMessage = {
  role: "assistant",
  content: "Hi! I'm VoxAI. You can type a message or tap the microphone and speak to me.",
};

function App() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([initialMessage]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [language, setLanguage] = useState("en-IN");
  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [speechRate, setSpeechRate] = useState(1);

  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  // Check existing Supabase login session
  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      const { data, error: sessionError } = await supabase.auth.getSession();

      if (!mounted) return;

      if (sessionError) {
        setAuthError(sessionError.message);
      }

      setSession(data.session);
      setAuthLoading(false);
    }

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setAuthError("");
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Load user's cloud conversations
  useEffect(() => {
    if (!session?.user) {
      setConversations([]);
      setActiveConversation(null);
      setMessages([initialMessage]);
      return;
    }

    loadConversations();
  }, [session?.user?.id]);

  async function loadConversations() {
    if (!session?.user) return;

    const { data, error: dbError } = await supabase
      .from("conversations")
      .select("id, title, created_at, updated_at")
      .eq("user_id", session.user.id)
      .order("updated_at", { ascending: false });

    if (dbError) {
      setError("Could not load conversations: " + dbError.message);
      return;
    }

    setConversations(data || []);
  }

  // Authentication
  async function handleAuth(event) {
    event.preventDefault();
    setAuthError("");
    setAuthSuccess("");

    if (!email.trim() || !password) {
      setAuthError("Please enter your email and password.");
      return;
    }

    if (password.length < 6) {
      setAuthError("Password must contain at least 6 characters.");
      return;
    }

    setAuthSubmitting(true);

    try {
      if (authMode === "signup") {
        const { data, error: signupError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });

        if (signupError) throw signupError;

        if (data.session) {
          setAuthSuccess("Account created successfully!");
        } else {
          setAuthSuccess("Account created. Please verify your email before logging in.");
          setAuthMode("login");
        }
      } else {
        const { error: loginError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (loginError) throw loginError;
      }
    } catch (err) {
      setAuthError(err.message || "Authentication failed.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    stopSpeaking();
    recognitionRef.current?.stop();

    const { error: logoutError } = await supabase.auth.signOut();

    if (logoutError) {
      setError(logoutError.message);
    } else {
      setConversations([]);
      setActiveConversation(null);
      setMessages([initialMessage]);
      setError("");
    }
  }

  // Create a new conversation
  function startNewConversation() {
    setActiveConversation(null);
    setMessages([initialMessage]);
    setInput("");
    setError("");
    setSidebarOpen(false);
    stopSpeaking();
  }

  // Open an existing conversation
  async function openConversation(conversation) {
    setError("");
    setLoading(true);
    stopSpeaking();

    const { data, error: dbError } = await supabase
      .from("messages")
      .select("id, role, content, created_at")
      .eq("conversation_id", conversation.id)
      .order("created_at", { ascending: true });

    if (dbError) {
      setError("Could not load messages: " + dbError.message);
      setLoading(false);
      return;
    }

    setActiveConversation(conversation);
    setMessages(data?.length ? data : [initialMessage]);
    setInput("");
    setSidebarOpen(false);
    setLoading(false);
  }

  // Create a conversation in Supabase
  async function createConversation(firstMessage) {
    const title = firstMessage.slice(0, 45) || "New Conversation";

    const { data, error: dbError } = await supabase
      .from("conversations")
      .insert({
        user_id: session.user.id,
        title,
      })
      .select()
      .single();

    if (dbError) throw dbError;

    setConversations((current) => [data, ...current]);
    setActiveConversation(data);

    return data;
  }

  // Save a message to PostgreSQL
  async function saveMessage(conversationId, role, content) {
    const { error: dbError } = await supabase
      .from("messages")
      .insert({
        conversation_id: conversationId,
        role,
        content,
      });

    if (dbError) throw dbError;

    await supabase
      .from("conversations")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", conversationId);

    setConversations((current) =>
      current
        .map((conversation) =>
          conversation.id === conversationId
            ? { ...conversation, updated_at: new Date().toISOString() }
            : conversation
        )
        .sort(
          (a, b) =>
            new Date(b.updated_at) - new Date(a.updated_at)
        )
    );
  }

  // Rename conversation
  async function renameConversation(conversation) {
    const newTitle = window.prompt(
      "Enter a new conversation name:",
      conversation.title
    );

    if (newTitle === null || !newTitle.trim()) return;

    const { error: dbError } = await supabase
      .from("conversations")
      .update({ title: newTitle.trim() })
      .eq("id", conversation.id);

    if (dbError) {
      setError("Could not rename conversation: " + dbError.message);
      return;
    }

    setConversations((current) =>
      current.map((item) =>
        item.id === conversation.id
          ? { ...item, title: newTitle.trim() }
          : item
      )
    );

    if (activeConversation?.id === conversation.id) {
      setActiveConversation((current) => ({
        ...current,
        title: newTitle.trim(),
      }));
    }
  }

  // Delete conversation
  async function deleteConversation(conversation) {
    const confirmed = window.confirm(
      `Delete "${conversation.title}" permanently?`
    );

    if (!confirmed) return;

    const { error: dbError } = await supabase
      .from("conversations")
      .delete()
      .eq("id", conversation.id);

    if (dbError) {
      setError("Could not delete conversation: " + dbError.message);
      return;
    }

    setConversations((current) =>
      current.filter((item) => item.id !== conversation.id)
    );

    if (activeConversation?.id === conversation.id) {
      startNewConversation();
    }
  }

  // Load browser voices
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    function loadVoices() {
      setAvailableVoices(window.speechSynthesis.getVoices());
    }

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, []);

  function stopSpeaking() {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }

  // Voice output
  function speak(text) {
    if (!voiceEnabled || !("speechSynthesis" in window)) return;

    stopSpeaking();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.rate = speechRate;

    const voice = availableVoices.find(
      (item) => item.voiceURI === selectedVoice
    );

    if (voice) {
      utterance.voice = voice;
    } else {
      const matchingVoice = availableVoices.find(
        (item) => item.lang.toLowerCase() === language.toLowerCase()
      );

      if (matchingVoice) utterance.voice = matchingVoice;
    }

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }

  // Voice input
  function toggleListening() {
    setError("");

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError("Voice recognition is not supported. Please use Chrome or Edge.");
      return;
    }

    stopSpeaking();

    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.interimResults = true;
    recognition.continuous = false;

    recognitionRef.current = recognition;

    recognition.onstart = () => setListening(true);

    recognition.onresult = (event) => {
      let transcript = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }

      setInput(transcript);
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setError("Microphone permission was blocked. Allow microphone access.");
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        setError("Microphone error: " + event.error);
      }

      setListening(false);
    };

    recognition.onend = () => setListening(false);

    try {
      recognition.start();
    } catch {
      setListening(false);
      setError("Could not start the microphone. Please try again.");
    }
  }

  // Send message to Gemini and save it to Supabase
  async function sendMessage(event) {
    event?.preventDefault();

    const message = input.trim();

    if (!message || loading || !session?.user) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }

    stopSpeaking();

    const history = messages
      .filter(
        (item) => item.role === "user" || item.role === "assistant"
      )
      .slice(-12);

    setMessages((current) => [
      ...current,
      { role: "user", content: message },
    ]);

    setInput("");
    setError("");
    setLoading(true);

    try {
      let conversation = activeConversation;

      if (!conversation) {
        conversation = await createConversation(message);
      }

      await saveMessage(conversation.id, "user", message);

      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          message,
          history,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Something went wrong. Please try again.");
      }

      await saveMessage(conversation.id, "assistant", data.reply);

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply },
      ]);

      speak(data.reply);
    } catch (err) {
      setError(
        err.message || "Could not complete the request. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  // Clear current conversation
  async function clearChat() {
    if (!activeConversation) {
      startNewConversation();
      return;
    }

    const confirmed = window.confirm(
      "Delete this conversation permanently?"
    );

    if (!confirmed) return;

    await deleteConversation(activeConversation);
  }

  function toggleVoice() {
    if (voiceEnabled) stopSpeaking();
    setVoiceEnabled((value) => !value);
  }

  const filteredConversations = conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const controlStyle = {
    padding: "9px 11px",
    background: "#0e1326",
    color: "#e4e7f5",
    border: "1px solid #ffffff20",
    borderRadius: "9px",
    fontSize: "11px",
    width: "100%",
    outline: "none",
  };

  const labelStyle = {
    display: "block",
    color: "#9ca5c2",
    fontSize: "10px",
    marginBottom: "7px",
    fontWeight: "600",
  };

  // Authentication screen
  if (authLoading) {
    return (
      <main className="auth-loading">
        <LoaderCircle className="loading-spinner" size={32} />
        <p>Loading VoxAI...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <span className="brand-mark">
              <AudioLines size={23} />
            </span>
            <span>Vox<span>AI</span></span>
          </div>

          <div className="auth-heading">
            <div className="eyebrow">
              <Sparkles size={14} />
              YOUR PERSONAL AI COMPANION
            </div>

            <h1>
              {authMode === "login" ? "Welcome back." : "Join VoxAI."}
            </h1>

            <p>
              {authMode === "login"
                ? "Sign in to continue your conversations."
                : "Create an account and start talking with AI."}
            </p>
          </div>

          <form className="auth-form" onSubmit={handleAuth}>
            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
            />

            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              placeholder="At least 6 characters"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
              autoComplete={
                authMode === "login" ? "current-password" : "new-password"
              }
            />

            {authError && (
              <div className="error-message auth-message">{authError}</div>
            )}

            {authSuccess && (
              <div className="success-message">{authSuccess}</div>
            )}

            <button
              className="auth-submit"
              type="submit"
              disabled={authSubmitting}
            >
              {authSubmitting
                ? "Please wait..."
                : authMode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>

          <p className="auth-switch">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setAuthMode(authMode === "login" ? "signup" : "login");
                setAuthError("");
                setAuthSuccess("");
              }}
            >
              {authMode === "login" ? "Sign Up" : "Sign In"}
            </button>
          </p>

          <p className="auth-footer">
            Powered by Gemini AI
          </p>
        </div>
      </main>
    );
  }

  // Main authenticated dashboard
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">
            <AudioLines size={22} />
          </span>
          <span>Vox<span>AI</span></span>
        </a>

        <div className="topbar-actions">
          <div className="user-email">
            <UserRound size={15} />
            {session.user.email}
          </div>

          <button
            className="logout-button"
            type="button"
            onClick={handleLogout}
            title="Logout"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>
      </header>

      <section className="hero">
        <div className="eyebrow">
          <Sparkles size={14} />
          YOUR PERSONAL AI COMPANION
        </div>

        <h1>
          Just say it.
          <br />
          <span>VoxAI listens.</span>
        </h1>

        <p>
          Talk naturally, ask anything, and hear your AI assistant respond.
        </p>
      </section>

      <section className={`dashboard-layout ${sidebarOpen ? "sidebar-open" : ""}`}>
        <aside className="sidebar">
          <div className="sidebar-heading">
            <strong>Your Conversations</strong>

            <button
              className="mobile-close"
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>

          <button
            className="new-chat-button"
            type="button"
            onClick={startNewConversation}
          >
            <Plus size={17} />
            New Conversation
          </button>

          <div className="conversation-search">
            <Search size={15} />
            <input
              type="search"
              placeholder="Search conversations..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
            />
          </div>

          <div className="conversation-list">
            {filteredConversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`conversation-item ${
                  activeConversation?.id === conversation.id ? "active" : ""
                }`}
              >
                <button
                  className="conversation-open"
                  type="button"
                  onClick={() => openConversation(conversation)}
                >
                  <MessageSquare size={15} />
                  <span>{conversation.title}</span>
                </button>

                <div className="conversation-actions">
                  <button
                    type="button"
                    title="Rename"
                    aria-label="Rename conversation"
                    onClick={() => renameConversation(conversation)}
                  >
                    <Pencil size={13} />
                  </button>

                  <button
                    type="button"
                    title="Delete"
                    aria-label="Delete conversation"
                    onClick={() => deleteConversation(conversation)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}

            {filteredConversations.length === 0 && (
              <p className="empty-conversations">
                {searchTerm
                  ? "No matching conversations."
                  : "No conversations yet. Start a new chat!"}
              </p>
            )}
          </div>
        </aside>

        <div className="workspace">
          <div className="chat-header">
            <div className="assistant-id">
              <div className="assistant-avatar">
                <Bot size={21} />
              </div>

              <div>
                <strong>VoxAI Assistant</strong>
                <small>
                  <span />
                  Ready to help
                </small>
              </div>
            </div>

            <div className="chat-header-actions">
              <button
                className="mobile-menu"
                type="button"
                onClick={() => setSidebarOpen(true)}
                title="Open conversations"
                aria-label="Open conversations"
              >
                <Menu size={18} />
              </button>

              <button
                className="icon-button"
                onClick={clearChat}
                title="Clear conversation"
                aria-label="Clear conversation"
                type="button"
              >
                <Trash2 size={17} />
              </button>
            </div>
          </div>

          <div className="messages">
            {messages.map((message, index) => (
              <div
                className={`message-row ${message.role}`}
                key={message.id || `${index}-${message.role}`}
              >
                <div className="message-avatar">
                  {message.role === "assistant" ? (
                    <Bot size={17} />
                  ) : (
                    <UserRound size={17} />
                  )}
                </div>

                <div className="message-content">
                  <span className="message-label">
                    {message.role === "assistant" ? "VOXAI" : "YOU"}
                  </span>

                  <p>{message.content}</p>

                  {message.role === "assistant" && (
                    <button
                      className="listen-reply"
                      onClick={() =>
                        speaking
                          ? stopSpeaking()
                          : speak(message.content)
                      }
                      type="button"
                    >
                      {speaking ? (
                        <>
                          <CircleStop size={14} />
                          Stop speaking
                        </>
                      ) : (
                        <>
                          <Volume2 size={14} />
                          Listen
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="typing">
                <span />
                <span />
                <span />
                VoxAI is thinking...
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          {/* Voice settings */}
          <div className="voice-settings">
            <div className="voice-settings-title">
              <Settings2 size={15} />
              VOICE SETTINGS
            </div>

            <div className="voice-settings-grid">
              <div>
                <label style={labelStyle}>Speech Language</label>

                <select
                  value={language}
                  onChange={(event) => {
                    setLanguage(event.target.value);
                    setSelectedVoice("");
                    stopSpeaking();
                  }}
                  style={controlStyle}
                >
                  <option value="en-IN">English (India)</option>
                  <option value="hi-IN">Hindi (India)</option>
                </select>
              </div>

              <div>
                <label style={labelStyle}>AI Voice</label>

                <select
                  value={selectedVoice}
                  onChange={(event) => {
                    setSelectedVoice(event.target.value);
                    stopSpeaking();
                  }}
                  style={controlStyle}
                >
                  <option value="">Automatic voice</option>

                  {availableVoices.map((voice) => (
                    <option
                      key={voice.voiceURI}
                      value={voice.voiceURI}
                    >
                      {voice.name} ({voice.lang})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={labelStyle}>
                  Speaking Speed: {speechRate.toFixed(1)}x
                </label>

                <input
                  type="range"
                  min="0.6"
                  max="1.5"
                  step="0.1"
                  value={speechRate}
                  onChange={(event) => {
                    setSpeechRate(Number(event.target.value));
                    stopSpeaking();
                  }}
                  className="speech-speed"
                />
              </div>
            </div>

            <p className="voice-settings-note">
              Available voices depend on your browser and installed system voices.
            </p>
          </div>

          <form className="composer" onSubmit={sendMessage}>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Type your message or use the mic..."
              aria-label="Message"
              maxLength={12000}
            />

            <button
              type="button"
              className={`mic-button ${listening ? "listening" : ""}`}
              onClick={toggleListening}
              title={listening ? "Stop listening" : "Start voice input"}
              aria-label={listening ? "Stop listening" : "Start voice input"}
            >
              {listening ? (
                <CircleStop size={20} />
              ) : (
                <Mic size={20} />
              )}
            </button>

            <button
              className="send-button"
              type="submit"
              disabled={!input.trim() || loading}
              aria-label="Send message"
            >
              <Send size={18} />
            </button>
          </form>

          <div className="composer-footer">
            <span>
              {listening ? (
                <>
                  <Waves size={14} />
                  Listening... speak now
                </>
              ) : (
                "Press the microphone to speak"
              )}
            </span>

            <button
              className="voice-toggle"
              onClick={toggleVoice}
              type="button"
            >
              {voiceEnabled ? (
                <Volume2 size={15} />
              ) : (
                <VolumeX size={15} />
              )}

              Voice replies {voiceEnabled ? "on" : "off"}
            </button>
          </div>
        </div>
      </section>

      <footer>
        Powered by Gemini AI <span>·</span> Voice powered by your browser
      </footer>
    </main>
  );
}

export default App;