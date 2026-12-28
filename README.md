# AI Voice Assistant

A beginner-friendly React + FastAPI voice assistant starter.

## Requirements
- Python 3.10+
- Node.js 20+
- A Gemini API key

## Backend setup (PowerShell)
Open a terminal in the project root:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Open `backend/.env` and add your Gemini API key. Keep this file private.

Start the backend:

```powershell
uvicorn main:app --reload --port 8000
```

Check: http://127.0.0.1:8000/health

## Frontend setup
Open a second VS Code terminal at the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open the local URL shown by Vite (usually http://localhost:5173).

## Voice support
Voice input uses the browser Web Speech API. It works best in Chrome or Edge and may require microphone permission. If voice recognition is unavailable, type your message instead. The assistant's spoken response uses browser speech synthesis.

## Security
- Never commit `backend/.env`.
- Do not put the Gemini API key in frontend files.
- This starter is for local development. Add authentication, abuse protection, and deployment hardening before making it public.
