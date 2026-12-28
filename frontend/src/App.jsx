import { useEffect, useRef, useState } from "react";
import {
  AudioLines, Bot, CircleStop, Mic, Send, Sparkles,
  Volume2, VolumeX, Trash2, UserRound, Waves, Settings2
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const STORAGE_KEY = "voxai_chat_history_v1";

const initialMessage = {
  role: "assistant",
  content: "Hi! I'm VoxAI. You can type a message or tap the microphone and speak to me."
};

function loadSavedMessages() {
  try {
    const savedMessages = localStorage.getItem(STORAGE_KEY);

    if (savedMessages) {
      const parsedMessages = JSON.parse(savedMessages);

      if (
        Array.isArray(parsedMessages) &&
        parsedMessages.length > 0 &&
        parsedMessages.every(
          (message) =>
            (message.role === "user" || message.role === "assistant") &&
            typeof message.content === "string"
        )
      ) {
        return parsedMessages;
      }
    }
  } catch (error) {
    console.error("Could not load saved chat:", error);
  }

  return [initialMessage];
}

function App() {
  const [messages, setMessages] = useState(loadSavedMessages);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [error, setError] = useState("");

  // Voice settings
  const [language, setLanguage] = useState("en-IN");
  const [availableVoices, setAvailableVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [speechRate, setSpeechRate] = useState(1);

  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);

  // Save conversation in browser
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
    } catch (error) {
      console.error("Could not save chat:", error);
      setError("Unable to save chat in this browser.");
    }
  }, [messages]);

  // Load browser voices
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    function loadVoices() {
      const voices = window.speechSynthesis.getVoices();
      setAvailableVoices(voices);
    }

    loadVoices();

    window.speechSynthesis.addEventListener(
      "voiceschanged",
      loadVoices
    );

    return () => {
      window.speechSynthesis.removeEventListener(
        "voiceschanged",
        loadVoices
      );
    };
  }, []);

  // Automatically scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Cleanup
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

  // AI voice output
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

      if (matchingVoice) {
        utterance.voice = matchingVoice;
      }
    }

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }

  // Microphone input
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
      setError(
        "Voice recognition is not supported in this browser. Please use Chrome or Edge."
      );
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
        setError(
          "Microphone permission was blocked. Allow microphone access in your browser."
        );
      } else if (event.error !== "aborted" && event.error !== "no-speech") {
        setError(`Microphone error: ${event.error}`);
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

  // Send message to Gemini
  async function sendMessage(event) {
    event?.preventDefault();

    const message = input.trim();

    if (!message || loading) return;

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
      { role: "user", content: message }
    ]);

    setInput("");
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          history
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Something went wrong. Please try again."
        );
      }

      setMessages((current) => [
        ...current,
        { role: "assistant", content: data.reply }
      ]);

      speak(data.reply);

    } catch (err) {
      setError(err.message || "Could not connect to the backend.");
    } finally {
      setLoading(false);
    }
  }

  // Clear conversation
  function clearChat() {
    const confirmed = window.confirm(
      "Are you sure you want to clear this conversation?"
    );

    if (!confirmed) return;

    recognitionRef.current?.stop();
    setListening(false);

    stopSpeaking();

    setMessages([
      {
        role: "assistant",
        content: "Chat cleared. What would you like to talk about?"
      }
    ]);

    setInput("");
    setError("");
  }

  function toggleVoice() {
    if (voiceEnabled) {
      stopSpeaking();
    }

    setVoiceEnabled((value) => !value);
  }

  const controlStyle = {
    padding: "9px 11px",
    background: "#0e1326",
    color: "#e4e7f5",
    border: "1px solid #ffffff20",
    borderRadius: "9px",
    fontSize: "11px",
    width: "100%",
    outline: "none"
  };

  const labelStyle = {
    display: "block",
    color: "#9ca5c2",
    fontSize: "10px",
    marginBottom: "7px",
    fontWeight: "600"
  };

  return (
    <main className="app-shell">

      <header className="topbar">
        <a className="brand" href="/">
          <span className="brand-mark">
            <AudioLines size={22} />
          </span>

          <span>
            Vox<span>AI</span>
          </span>
        </a>

        <div className="status">
          <span className="status-dot" />
          AI ASSISTANT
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

      <section className="workspace">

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

        <div className="messages">

          {messages.map((message, index) => (
            <div
              className={`message-row ${message.role}`}
              key={`${index}-${message.role}`}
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
        <div
          style={{
            margin: "15px 20px",
            padding: "15px",
            background: "#ffffff08",
            border: "1px solid #ffffff14",
            borderRadius: "12px"
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "7px",
              color: "#b9aaff",
              fontSize: "11px",
              fontWeight: "700",
              marginBottom: "13px"
            }}
          >
            <Settings2 size={15} />
            VOICE SETTINGS
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
              gap: "13px"
            }}
          >

            <div>
              <label style={labelStyle}>
                Speech Language
              </label>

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
              <label style={labelStyle}>
                AI Voice
              </label>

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
                style={{
                  width: "100%",
                  accentColor: "#a99aff",
                  marginTop: "10px"
                }}
              />
            </div>

          </div>

          <p
            style={{
              color: "#737e9d",
              fontSize: "10px",
              margin: "12px 0 0",
              lineHeight: "1.5"
            }}
          >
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

      </section>

      <footer>
        Powered by Gemini AI <span>·</span> Voice powered by your browser
      </footer>

    </main>
  );
}

export default App;