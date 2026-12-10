# NetLearn — M1 (Foundation)

Search a networking concept -> theory, example, diagram -> ask the AI tutor.

## Run
```bash
cp .env.example .env        # add GROQ_API_KEY (free) or run Ollama locally
docker compose up --build
```
- UI: http://localhost:5173
- API docs: http://localhost:8000/docs

## Switch AI model (no code change)
Edit `LLM_MODEL` / `LLM_FALLBACKS` in `.env` (LiteLLM format), then `docker compose restart backend`.

## Tests
```bash
cd backend && pip install -r requirements.txt && pytest -q
```

## Structure
- `backend/app/` config, db, models, search, llm (provider switch), tutor (RAG), routers, seed
- `frontend/src/` App, api, components (SearchBar, ConceptView, Diagram, TutorChat)

## M2 — Content engine (AI drafts, you review)
Topics live in `backend/content/topics.json` (21 new CCNA topics; add your own).
Run these inside the backend container (or the venv for Option B):
```bash
docker compose exec backend python manage.py generate --all      # AI drafts -> content/drafts/
docker compose exec backend python manage.py list                # status of each topic
docker compose exec backend python manage.py show subnetting-cidr
#   review/edit backend/content/drafts/<slug>.json; test the diagram at mermaid.live
docker compose exec backend python manage.py approve subnetting-cidr   # or: approve --all
docker compose exec backend python manage.py publish             # approved -> database
```
`reject <slug>` deletes a draft; `generate --slug <slug> --force` regenerates it.
Review checklist: facts correct, example numbers add up (esp. subnetting), diagram renders.
