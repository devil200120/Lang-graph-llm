# AI-First CRM HCP Module - Log Interaction Screen

An AI-first Customer Relationship Management (CRM) system for Healthcare Professional (HCP) interactions. This application enables field representatives to log their interactions with HCPs using either a structured form or a conversational AI chat interface powered by LangGraph and Groq LLMs.

## 🎯 Features

### Log Interaction Screen
- **Dual Input Methods**: Log interactions via structured form OR conversational AI chat
- **HCP Search**: Search and select healthcare professionals
- **Interaction Details**: Capture date, time, type, attendees, and topics
- **Materials & Samples**: Track shared materials and distributed samples
- **Sentiment Analysis**: Record observed/inferred HCP sentiment
- **AI-Suggested Follow-ups**: Get intelligent recommendations for next steps

### LangGraph AI Agent with 5 Tools

1. **Log Interaction** 📝
   - Captures interaction data from natural language input
   - Extracts HCP name, interaction type, topics, sentiment
   - Uses LLM for entity extraction and summarization
   - Generates AI summaries and follow-up suggestions

2. **Edit Interaction** ✏️
   - Modify existing interaction records
   - Update any field: topics, sentiment, outcomes, follow-ups
   - Maintains audit trail with timestamps

3. **Search HCP** 🔍
   - Find healthcare professionals by name, specialty, or institution
   - Returns contact info and interaction history count
   - Fuzzy matching for flexible searches

4. **Get Interaction History** 📊
   - Retrieve past interactions for specific HCPs
   - Filter by date range, interaction type
   - Includes AI-generated summaries

5. **Generate Follow-up Suggestions** 💡
   - AI-powered recommendations based on interaction history
   - Considers sentiment patterns and timing
   - Suggests materials, topics, and optimal contact timing

## 🛠️ Tech Stack

### Frontend
- **React 18** - UI Framework
- **Redux Toolkit** - State Management
- **Axios** - HTTP Client
- **React Icons** - Icon Library
- **Google Inter Font** - Typography

### Backend
- **Python 3.10+** - Runtime
- **FastAPI** - Web Framework
- **LangGraph** - AI Agent Framework
- **LangChain** - LLM Orchestration
- **Groq** - LLM Provider (gemma2-9b-it / llama-3.3-70b-versatile)
- **SQLAlchemy** - ORM
- **PostgreSQL/SQLite** - Database

## 📁 Project Structure

```
├── backend/
│   ├── main.py              # FastAPI application & endpoints
│   ├── agent.py             # LangGraph agent with 5 tools
│   ├── database.py          # SQLAlchemy models & DB config
│   ├── schemas.py           # Pydantic schemas
│   ├── requirements.txt     # Python dependencies
│   └── .env.example         # Environment variables template
│
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── components/
│   │   │   ├── LogInteractionScreen.js   # Main form component
│   │   │   ├── LogInteractionScreen.css
│   │   │   ├── AIAssistant.js            # Chat interface
│   │   │   └── AIAssistant.css
│   │   ├── store/
│   │   │   ├── store.js                  # Redux store
│   │   │   └── slices/
│   │   │       ├── interactionSlice.js
│   │   │       ├── hcpSlice.js
│   │   │       └── chatSlice.js
│   │   ├── services/
│   │   │   └── api.js                    # API service
│   │   ├── App.js
│   │   ├── App.css
│   │   ├── index.js
│   │   └── index.css
│   └── package.json
│
└── README.md
```

## 🚀 Getting Started

### Prerequisites
- Python 3.10+
- Node.js 18+
- Groq API Key (get from https://console.groq.com)

### Backend Setup

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Create virtual environment:**
   ```bash
   python -m venv venv
   
   # Windows
   venv\Scripts\activate
   
   # macOS/Linux
   source venv/bin/activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Configure environment:**
   ```bash
   # Copy example env file
   cp .env.example .env
   
   # Edit .env and add your Groq API key
   GROQ_API_KEY=your_groq_api_key_here
   DATABASE_URL=sqlite:///./hcp_crm.db
   ```

5. **Run the server:**
   ```bash
   uvicorn main:app --reload --port 8000
   ```

   The API will be available at `http://localhost:8000`
   
   API Documentation: `http://localhost:8000/docs`

### Frontend Setup

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start development server:**
   ```bash
   npm start
   ```

   The app will be available at `http://localhost:3000`

## 📡 API Endpoints

### HCPs
- `GET /api/hcps` - List all HCPs
- `GET /api/hcps/{id}` - Get HCP by ID
- `POST /api/hcps` - Create new HCP

### Interactions
- `GET /api/interactions` - List interactions (with filters)
- `GET /api/interactions/{id}` - Get interaction by ID
- `POST /api/interactions` - Create interaction
- `PUT /api/interactions/{id}` - Update interaction
- `DELETE /api/interactions/{id}` - Delete interaction

### AI Assistant
- `POST /api/chat` - Send message to AI agent
- `POST /api/voice-summarize` - Process voice transcript
- `GET /api/agent/tools` - Get available AI tools info

### Materials & Samples
- `GET /api/materials` - List materials
- `GET /api/samples` - List samples

### Follow-ups
- `GET /api/follow-ups` - List follow-up tasks
- `POST /api/follow-ups` - Create follow-up

## 💬 Using the AI Assistant

The AI Assistant understands natural language. Try these examples:

1. **Log an interaction:**
   > "Met Dr. Smith today, discussed OncoBoost efficacy data, she was very positive and interested in the Phase III results. Shared the clinical brochure."

2. **Search for HCPs:**
   > "Find all oncologists I've met"

3. **Get interaction history:**
   > "Show me my recent interactions with Dr. Johnson"

4. **Get follow-up suggestions:**
   > "What follow-ups should I do for Dr. Chen?"

5. **Edit an interaction:**
   > "Update interaction #5 to change sentiment to positive"

## 🏗️ Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│                 │     │                 │     │                 │
│  React Frontend │────▶│  FastAPI        │────▶│  PostgreSQL/    │
│  + Redux        │     │  Backend        │     │  SQLite DB      │
│                 │     │                 │     │                 │
└─────────────────┘     └────────┬────────┘     └─────────────────┘
                                 │
                                 │
                        ┌────────▼────────┐
                        │                 │
                        │  LangGraph      │
                        │  AI Agent       │
                        │                 │
                        └────────┬────────┘
                                 │
                        ┌────────▼────────┐
                        │                 │
                        │  Groq LLM       │
                        │  (gemma2-9b-it) │
                        │                 │
                        └─────────────────┘
```

## 🔧 LangGraph Agent Flow

```
                    ┌───────────────┐
                    │  User Input   │
                    └───────┬───────┘
                            │
                    ┌───────▼───────┐
                    │    Agent      │
                    │  (LLM + Tools)│
                    └───────┬───────┘
                            │
              ┌─────────────┼─────────────┐
              │             │             │
     ┌────────▼──────┐ ┌────▼────┐ ┌──────▼──────┐
     │ Tool Selection │ │ Direct  │ │ Multi-tool  │
     │ (If needed)    │ │ Response│ │ Execution   │
     └────────┬──────┘ └────┬────┘ └──────┬──────┘
              │             │             │
              └─────────────┼─────────────┘
                            │
                    ┌───────▼───────┐
                    │   Response    │
                    │   to User     │
                    └───────────────┘
```

## 📝 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GROQ_API_KEY` | Your Groq API key | Yes |
| `DATABASE_URL` | Database connection string | No (defaults to SQLite) |

## 🎨 UI Screenshots

The Log Interaction Screen features:
- Clean, modern design with Google Inter font
- Structured form on the left for detailed input
- AI Assistant chat panel on the right for natural language logging
- Real-time AI suggestions for follow-up actions
- Material and sample selection with search
- Sentiment tracking with visual indicators

## 🔒 Security Notes

- Never commit `.env` files with real API keys
- In production, use proper CORS configuration
- Implement authentication for production use
- Use PostgreSQL instead of SQLite for production

## 📄 License

This project is created for educational/interview purposes.

## 👤 Author

Created as part of the Internshala Round 1 Interview Task.

---

## 🎥 Video Walkthrough Checklist

For the 10-15 minute video recording, cover:

1. ✅ **Frontend URL walkthrough** - Show the Log Interaction Screen UI
2. ✅ **All 5 LangGraph tools demonstration:**
   - Log Interaction (via chat)
   - Edit Interaction
   - Search HCP
   - Get Interaction History
   - Generate Follow-up Suggestions
3. ✅ **Code flow and architecture explanation**
4. ✅ **Personal understanding summary**
