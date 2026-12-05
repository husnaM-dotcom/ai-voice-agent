# Car Rental Voice Agent 

A conversational AI voice agent that simulates a car rental service, enabling users to make vehicle inquiries and complete bookings through natural speech. 

> **Project status:** This is a prototype for learning and experimentation. All company details, rental policies, vehicle inventory, customer information, and booking scenarios are fictional or synthetic.

## Screenshot

![Demo](assets/workspace.png)

## Project Objectives

This project explores the practical implementation of:

- Real-time voice AI pipelines.
- Large Language Model (LLM) integration.
- Function calling and tool execution.
- Retrieval-Augmented Generation (RAG).
- Vector databases and semantic retrieval.
- Conversation state management.
- Backend API development.
- Voice-enabled application interfaces.

## Features

### 1. Voice Interaction

- Browser-based voice interaction.
- Speech-to-text processing using Deepgram.
- Text-to-speech generation using Deepgram.
- Voice Activity Detection (VAD).
- WebSocket-based communication.
- Audio processing through a Pipecat pipeline.

### 2. Gemini-Powered AI Agent

- Conversational responses using Google Gemini.
- Context-aware conversation handling.
- Function calling for backend operations.
- Structured collection of simulated booking details.
- Multi-turn conversational interactions.

### 3. Retrieval-Augmented Generation (RAG)


- Policy document loading and processing.
- Text embedding generation using Google's embedding model.
- ChromaDB vector storage.
- Semantic retrieval of relevant document chunks.
- Retrieved context supplied to the AI agent.

### 4. Simulated Car Rental Tools


| Tool                   | Purpose                                                                      |
| ---------------------- | ---------------------------------------------------------------------------- |
| `availability_tool`    | Checks simulated vehicle availability for selected dates.                    |
| `pricing_tool`         | Calculates rental prices using configured vehicle rates and rental duration. |
| `booking_tool`         | Processes simulated rental bookings.                                         |
| `save_booking_details` | Stores booking details collected during a conversation.                      |
| `confirm_booking`      | Handles the simulated booking confirmation workflow.                         |

All operations use fictional business data. They do not communicate with an actual car rental company or create real-world reservations.

### 5. Testing Workspace

The frontend provides a workspace for experimenting with and observing AI agent interactions.

The interface includes:

- Voice conversation testing.
- Customer and agent transcript display.
- Booking information display.
- Tool execution activity tracking.



The workspace is intended for development and experimentation rather than real customer operations.

## System Architecture

The prototype consists of four main components:

1. **Frontend:** Browser-based workspace for voice interaction and monitoring.
2. **Voice Pipeline:** Audio input, voice activity detection, speech recognition, and speech synthesis.
3. **AI Agent:** Gemini-powered conversation handling, context management, and tool calling.
4. **Backend Services:** Simulated availability, pricing, booking, and policy retrieval operations.

### Architecture Flow

```text
                 User
                  |
                  v
          Frontend Workspace
             (JavaScript)
                  |
                  v
              WebSocket
                  |
                  v
          Pipecat Voice Pipeline
                  |
          +-------+-------+
          |               |
          v               v
       Deepgram           VAD
       Speech-to-Text
          |
          v
       Gemini AI Agent
          |
       +--+----------------+
       |                   |
       v                   v
   Tool Calling            RAG
       |                   |
       v                   v
  Backend Tools          ChromaDB
       |
   +---+----------+
   |              |
   v              v
Availability    Pricing
   |
   v
Simulated Booking
   |
   v
SQLite Database
   |
   v
Deepgram Text-to-Speech
   |
   v
      User
```

## Technology Stack

| Technology        | Purpose                            |
| ----------------- | ---------------------------------- |
| Python            | Backend development                |
| FastAPI           | API and WebSocket server           |
| Pipecat           | Voice pipeline orchestration       |
| Google Gemini     | Conversational AI and tool calling |
| Deepgram          | Speech-to-text and text-to-speech  |
| ChromaDB          | Vector database for RAG            |
| Google Embeddings | Text embedding generation          |
| SQLAlchemy        | Database ORM                       |
| SQLite            | Local relational database          |
| JavaScript        | Frontend development               |
| Vite              | Frontend development server        |

## Project Structure

```text
ai-voice-agent/
│
├── assets
├── backend/
│   ├── app/
│   │   ├── agent/
│   │   │   ├── tools/
│   │   │   ├── agent.py
│   │   │   └── conversation.py
│   │   │
│   │   ├── pipeline/
│   │   │   ├── asr.py
│   │   │   ├── tts.py
│   │   │   ├── vad.py
│   │   │   ├── transcription.py
│   │   │   ├── audio_gate.py
│   │   │   └── orchestrator.py
│   │   │
│   │   ├── rag/
│   │   │   ├── document_loader.py
│   │   │   ├── embeddings.py
│   │   │   ├── retriever.py
│   │   │   └── vector_store.py
│   │   │
│   │   ├── routes/
│   │   ├── services/
│   │   ├── schemas/
│   │   ├── db/
│   │   └── main.py
│   │
│   ├── tests/
│   └── chroma_db/
│
├── data/
│   └── policies/
│       └── guide.md
│
├── frontend/
│   ├── index.html
│   ├── main.js
│   ├── workspace.js
│   ├── navigation.js
│   ├── voice-client.js
│   ├── styles.css
│   └── package.json
│
├── requirements.txt
├── .gitignore
└── README.md
```

## Installation and Local Setup

### Prerequisites

- Python 3.11 or later.
- Node.js and npm.
- Google Gemini API key.
- Deepgram API key.

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
cd ai-voice-agent
```

### 2. Create a Virtual Environment

```bash
python3 -m venv .venv
```

Activate it:

**macOS / Linux**

```bash
source .venv/bin/activate
```

**Windows**

```bash
.venv\Scripts\activate
```

### 3. Install Backend Dependencies

```bash
pip install -r requirements.txt
```

### 4. Configure Environment Variables

Create a `.env` file.

Example:

```env
GEMINI_API_KEY=your_gemini_api_key
DEEPGRAM_API_KEY=your_deepgram_api_key
```

### 5. Start the Backend

From the project root:

```bash
uvicorn backend.app.main:app --reload
```

The backend should be available at:

```text
http://localhost:8000
```

### 6. Start the Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL provided by Vite and allow microphone access when prompted.

## Testing

The project includes backend tests for selected application components, including:

- Vehicle availability.
- Pricing calculations.
- Database operations.
- Booking workflows.
- Booking tool functionality.
- Conversation state management.

Run the tests from the project root:

```bash
pytest backend/tests/
```

## Limitations and Scope


- The car rental company and its business information are fictional.
- Vehicle inventory, prices, and rental policies are synthetic.
- Customer and booking information is simulated.
- Bookings do not represent real reservations.
- The application is designed for local development and testing.
- No integration with a real car rental company's operational systems is claimed.
- Production deployment and production-grade reliability have not been established.



## Future Improvements

- Optimise tool-calling speed to reduce delays during agent interactions.
- Refine RAG retrieval accuracy to provide more accurate information.
- Implement interruption handling and more natural conversational turn-taking.
- Improve real-time transcription to display recognised words incrementally.
- Introduce input validation for booking details, including email addresses and phone numbers.
- Expand automated evaluation of response accuracy and booking workflows.



## Author

- GitHub: (https://github.com/husnaM-dotcom)

---