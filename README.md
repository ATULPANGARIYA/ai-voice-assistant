# VoxAI – AI Voice Assistant

An AI-powered voice assistant built using React, FastAPI, and Google Gemini. VoxAI allows users to interact with AI through both text and voice, with support for English and Hindi.

## Project Overview

VoxAI is a browser-based AI voice assistant that combines Google's Gemini AI with browser speech technologies to provide an interactive conversational experience.

Users can type messages or speak through their microphone, receive AI-generated responses, and listen to those responses using text-to-speech.

## Features

- AI-powered conversations using Google Gemini.
- Text-based chat interface.
- Voice input using Speech-to-Text.
- AI responses with Text-to-Speech.
- English and Hindi language support.
- Browser voice selection.
- Adjustable speech speed.
- Stop Speaking functionality.
- Enable or disable voice replies.
- Persistent chat history using browser localStorage.
- Clear conversation functionality.
- Responsive and user-friendly interface.

## Tech Stack

**Frontend**
- React.js
- Vite
- JavaScript
- CSS
- Lucide React

**Backend**
- Python
- FastAPI
- Uvicorn
- Google GenAI SDK

**AI & Voice Technologies**
- Google Gemini API
- Web Speech API
- Speech Recognition
- Speech Synthesis

## Project Structure

```text
ai-voice-assistant/
│
├── backend/
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── style.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

Install the following before running the project:

- Python 3.10 or later
- Node.js 20 or later
- npm
- Google Gemini API key
- Chrome or Microsoft Edge recommended for voice features

### 1. Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/ai-voice-assistant.git
cd ai-voice-assistant
```

Replace `YOUR-USERNAME` with your GitHub username.

### 2. Backend Setup

Open a terminal in the project root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend/.env` and add your Gemini API key and model configuration.

Example:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Keep your API key private. Never upload your `.env` file to GitHub.

Start the backend:

```powershell
uvicorn main:app --reload --port 8000
```

Backend API:

```text
http://127.0.0.1:8000
```

Health check:

```text
http://127.0.0.1:8000/health
```

### 3. Frontend Setup

Open a second terminal at the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the URL provided by Vite, usually:

```text
http://localhost:5173
```

Make sure the backend is running while using the application.

## Voice Support

VoxAI uses the browser's built-in Web Speech API.

- Voice input requires microphone permission.
- Speech recognition works best in supported browsers such as Chrome and Edge.
- Available AI voices depend on the voices installed in the browser and operating system.
- If voice recognition is unavailable, users can still interact through text chat.

## Conversation History

Chat messages are saved in browser localStorage, allowing users to restore their conversation after refreshing the page.

Clearing the chat removes the saved conversation from that browser.

## Security Notes

- Keep Gemini API keys in backend environment variables.
- Never expose API keys in frontend code.
- Never commit `.env` files or other secrets.
- Add authentication, rate limiting, and production security controls before public deployment.

## Future Improvements

- User authentication and personalized conversations.
- Cloud-based conversation history.
- More language and voice options.
- Additional AI-powered assistant capabilities.

## Author

Developed as an AI/ML portfolio project to explore AI integration, full-stack development, and browser-based voice technologies.