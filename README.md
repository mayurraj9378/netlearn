# NetLearn

**An interactive networking learning platform.** Search any networking concept and get the theory, a worked example with real IPs and packets, a diagram, and an AI tutor for your doubts. Built for freshers and experienced engineers.

> Status: built in public, one module at a time. M1 to M3 are done. See the roadmap below.

![Search and lesson page](docs/screenshot-lesson.png)

## Features
- **23 lessons** across Fundamentals, Network Layer, Data Link, Routing, Transport, Application, Security and Wireless (OSI, TCP handshake, DNS, subnetting, VLANs, OSPF, BGP, NAT, TLS and more)
- **Smart search:** typo tolerance ("subnting"), synonyms ("ssl certificate" finds TLS), partial words, and an AI fallback for vague questions ("how do computers find websites" finds DNS)
- **Lesson pages:** theory, worked example, Mermaid diagram, level badge, related topics, category and level filters
- **AI tutor:** answers using the lesson you have open, with a Beginner / Experienced mode, and shows its sources
- **Switchable AI models:** Groq, Gemini, Ollama, Claude or OpenAI through LiteLLM. Change one line in `.env`; free models work.
- **Content pipeline:** AI drafts each lesson, a human reviews it, then it is published (see below)

## Tech stack
Python, FastAPI, SQLAlchemy, PostgreSQL, React, Vite, Tailwind CSS, Mermaid, LiteLLM, Docker Compose, pytest

## Run it
Requirements: Docker Desktop.

```bash
git clone https://github.com/mayurraj9378/netlearn.git
cd netlearn
cp .env.example .env      # Windows: copy .env.example .env
# open .env and add a free GROQ_API_KEY from https://console.groq.com
docker compose up --build
```

- App: http://localhost:5173
- API docs: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health

Changed `.env`? Recreate the backend so it reloads: `docker compose up -d --force-recreate backend`

## Switching the AI model
Edit `LLM_MODEL` and `LLM_FALLBACKS` in `.env` using LiteLLM names (`provider/model`). Model names change over time, so check your provider's current list.

## How lessons are made
The topic list lives in `backend/content/topics.json`.

```bash
docker compose exec backend python manage.py generate --all   # AI writes drafts
docker compose exec backend python manage.py show <slug>      # read a draft
docker compose exec backend python manage.py approve <slug>   # after review and edits
docker compose exec backend python manage.py publish          # load into the database
```

Drafts are validated automatically (structure, diagram type), then reviewed by a person for facts and calculations before publishing. AI-assisted content can still contain mistakes, so please open an issue if you spot one.

## Tests
```bash
docker compose exec backend pytest -q
```

## Project structure
```
backend/
  app/            FastAPI app: search, semantic fallback, tutor, models, routers
  content/        topics.json and the reviewed lessons
  manage.py       content workflow CLI
  tests/
frontend/
  src/            React app: search bar, lesson view, diagrams, AI tutor chat
docker-compose.yml
```

## Roadmap
| Module | Scope | Status |
|---|---|---|
| M1 | Foundation: API, database, React app, search, AI tutor | Done |
| M2 | Content engine: AI drafts, review workflow, 23 lessons | Done |
| M3 | Smarter search, related topics, filters, lesson formatting | Done |
| M4 | Interactive visuals: animated packet flows, subnet visualizer | Planned |
| M5 | Agentic tutor: tools (subnet calculator, quiz maker), memory | Planned |
| M6 | Users and progress: login, bookmarks, learning paths | Planned |
| M7 | Practice: quizzes, subnetting drills, troubleshooting scenarios | Planned |
| M8 | Enterprise: admin panel, analytics, roles, CI/CD, deployment | Planned |

## Author
Built by [Mayur](https://github.com/mayurraj9378). Feedback is welcome, especially from network engineers.