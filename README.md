# VoxAI – AI Voice Assistant

VoxAI is a full-stack, AI-powered voice assistant that allows users to interact with Google Gemini through text and voice in English and Hindi.

## Live Demo

**Try VoxAI:** https://voxai-frontend-rho.vercel.app/

## Features

- User Signup, Login and Logout
- AI-powered conversations using Google Gemini
- Text-based and voice-based interaction
- Hindi and English language support
- Speech-to-Text and Text-to-Speech
- User-specific conversation history
- Cloud-based chat storage using PostgreSQL
- Create, rename, search and delete conversations
- Persistent conversations across devices
- Protected backend API endpoints
- Responsive user interface

## Tech Stack

### Frontend
- React.js
- Vite
- JavaScript
- CSS
- Lucide React
- Supabase JavaScript Client

### Backend
- Python
- FastAPI
- Uvicorn
- Google GenAI SDK

### Database and Authentication
- Supabase
- PostgreSQL
- Supabase Authentication
- Row Level Security (RLS)

### AI and Voice
- Google Gemini API
- Web Speech API
- Speech Recognition
- Speech Synthesis

### Deployment
- Vercel – Frontend
- Render – Backend

## Architecture

```text
React + Vite Frontend
        |
        |---- Supabase Authentication
        |
        |---- Supabase PostgreSQL
        |
        |---- FastAPI Backend
                    |
                    |---- JWT Authentication
                    |
                    |---- Google Gemini API
```

## Project Structure

```text
ai-voice-assistant/
|
|-- backend/
|   |-- main.py
|   |-- requirements.txt
|   |-- .env.example
|
|-- frontend/
|   |-- src/
|   |   |-- App.jsx
|   |   |-- main.jsx
|   |   |-- style.css
|   |   |-- supabase.js
|   |
|   |-- package.json
|   |-- index.html
|
|-- .gitignore
|-- README.md
```

## Local Setup

### Prerequisites

- Python 3.10+
- Node.js 20+
- npm
- Google Gemini API Key
- Supabase Project

### 1. Clone Repository

```bash
git clone https://github.com/ATULPANGARIYA/ai-voice-assistant.git
cd ai-voice-assistant
```

### 2. Backend Setup

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
cd backend
pip install -r requirements.txt
```

Create `backend/.env` and configure:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
SUPABASE_URL=your_supabase_project_url
SUPABASE_KEY=your_supabase_publishable_key
FRONTEND_ORIGINS=http://localhost:5173
```

Start backend:

```bash
uvicorn main:app --reload --port 8000
```

Backend health check:

```text
http://127.0.0.1:8000/health
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env`:

```env
VITE_API_URL=http://127.0.0.1:8000
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Start frontend:

```bash
npm run dev
```

Open:

```text
http://localhost:5173
```

## Database

VoxAI uses Supabase PostgreSQL with two main tables:

- `conversations` – stores user conversations.
- `messages` – stores individual chat messages.

Row Level Security policies ensure users can access only their own conversations and messages.

## Security

- Gemini API key is stored in backend environment variables.
- Backend chat endpoint requires authentication.
- Supabase authentication manages user sessions.
- PostgreSQL Row Level Security protects user data.
- Environment files containing secrets are excluded from Git.

**Never commit API keys, passwords, or private environment variables.**

## Author

Developed as a full-stack AI/ML portfolio project to explore Generative AI, voice interaction, authentication, database management and cloud deployment.