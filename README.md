# 📅 Saturday — AI Calendar Scheduling Agent

A production-ready full-stack application that lets you manage your Google Calendar through natural language, powered by OpenAI GPT-4o and Google Gemini tool-calling APIs.

```
User → React Chat UI → Express API → LLM Agent → Tool Functions → Google Calendar API
```

---

## ✨ Features

| Capability            | Description                             |
| --------------------- | --------------------------------------- |
| 💬 Natural language   | "Book a standup tomorrow at 9 AM"       |
| 📋 List events        | Shows upcoming calendar events          |
| 🔍 Check availability | Free/busy query for any time range      |
| ➕ Create events      | Books events with title, time, location |
| 🔄 Multi-turn         | Remembers conversation context          |
| 🔒 Secure             | All API keys stay server-side           |

---

## 🗂 Project Structure

```
Saturday/
├── server/
│   ├── index.js                  # Express entry point
│   ├── getRefreshToken.js        # One-time OAuth token helper
│   ├── routes/
│   │   └── agent.js              # POST /api/agent
│   ├── services/
│   │   ├── openai.js             # Tool definitions + chat completion
│   │   ├── calendar.js           # Google Calendar API functions
│   │   └── agentService.js       # Agentic loop (LLM ↔ tools)
│   ├── utils/
│   │   └── oauth.js              # OAuth2 helpers
│   ├── .env.example
│   └── package.json
│
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   └── ChatBox.jsx       # Full chat UI
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── .gitignore
└── README.md
```

---

## 🚀 Setup Instructions

### Prerequisites

- Node.js 18+
- A Google account
- An OpenAI API key (and/or Google Gemini API key)

---

### 1. Clone & Install

```bash
git clone <your-repo-url> Saturday
cd Saturday

# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

---

### 2. Google OAuth Setup

#### Step 1 — Create a Google Cloud project

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project (e.g. "Calendar Agent")
3. Navigate to **APIs & Services → Library**
4. Enable **Google Calendar API**

#### Step 2 — Configure OAuth consent screen

1. Go to **APIs & Services → OAuth consent screen**
2. Select **External**, fill in App name and support email
3. Add scope: `https://www.googleapis.com/auth/calendar`
4. Add your Google account as a **Test user**

#### Step 3 — Create OAuth 2.0 credentials

1. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**
2. Application type: **Web application**
3. Authorised redirect URIs: `http://localhost:5000/auth/google/callback`
4. Copy the **Client ID** and **Client Secret**

#### Step 4 — Get the Refresh Token (one-time)

Add a temporary route to your server to start the flow, or run this script:

A `getRefreshToken.js` helper script is already included in the `server/` directory:

```bash
cd server
node getRefreshToken.js
```

Follow the printed URL to grant Calendar access, then paste the `code` query param back into the terminal. The refresh token will be printed — copy it into your `.env`.

---

### 3. Configure Environment Variables

```bash
cd server
cp .env.example .env
```

Edit `server/.env`:

```env
PORT=5000
OPENAI_API_KEY=sk-...
GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-client-secret
GOOGLE_REDIRECT_URI=http://localhost:5000/auth/google/callback
GOOGLE_REFRESH_TOKEN=your-refresh-token
```

---

### 4. Run the Application

```bash
# Terminal 1 — Backend
cd server
npm run dev

# Terminal 2 — Frontend
cd client
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) 🎉

---

## 🔌 API Reference

### `POST /api/agent`

Sends a user message to the AI agent.

**Request**

```json
{
  "message": "What meetings do I have this week?",
  "history": []
}
```

**Response**

```json
{
  "reply": "You have 3 upcoming events:\n• Standup | 2024-08-01T09:00:00+05:30 → ...",
  "history": [
    { "role": "user", "content": "What meetings do I have this week?" },
    { "role": "assistant", "content": "You have 3 upcoming events:..." }
  ]
}
```

Pass the returned `history` array back in subsequent requests to maintain conversation context.

---

## 💬 Example Conversations

```
You: What do I have on my calendar this week?
Agent: You have 4 upcoming events:
       • Daily Standup | Mon Aug 5 09:00 → 09:30
       • Product Review | Tue Aug 6 14:00 → 15:00
       ...

You: Am I free on Tuesday at 3 PM for 30 minutes?
Agent: You're free on Tuesday from 3:00 PM to 3:30 PM. No conflicts found!

You: Great, book a "Design Review" meeting then
Agent: ✅ Event created: "Design Review"
       📅 Tuesday, Aug 6 · 3:00 PM – 3:30 PM (IST)
       🔗 View in Google Calendar: https://calendar.google.com/...

You: Add a team lunch on Friday at 1 PM for 1 hour at "The Canteen"
Agent: ✅ Event created: "Team Lunch"
       📅 Friday, Aug 9 · 1:00 PM – 2:00 PM (IST)
       📍 The Canteen
```

---

## 🔧 Available Tools (LLM Tool Calls)

| Tool                 | Parameters                                                       | Description                   |
| -------------------- | ---------------------------------------------------------------- | ----------------------------- |
| `list_events`        | `max_results?`                                                   | List upcoming calendar events |
| `create_event`       | `summary`, `start_time`, `end_time`, `description?`, `location?` | Create a new event            |
| `check_availability` | `start_time`, `end_time`                                         | Check free/busy status        |

All datetimes use **ISO 8601** format with IST offset (`+05:30`).

---

## 🛡 Security Notes

- All API keys (OpenAI, Google) are stored in server-side `.env` only
- The frontend never has access to credentials
- The Vite dev proxy forwards `/api/*` to the backend, avoiding CORS in dev
- In production, serve the built frontend behind a reverse proxy (nginx/Caddy)

---

## 🏭 Production Deployment

```bash
# Build frontend
cd client && npm run build
# Serve dist/ with your preferred static host or Express static middleware

# Start backend
cd server && node index.js
```

Set `NODE_ENV=production` and use a process manager like **PM2**:

```bash
npm install -g pm2
pm2 start server/index.js --name calendar-agent
```
