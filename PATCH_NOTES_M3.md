# M3 patch: smarter search + better lesson display

NEW files:      backend/app/aliases.py, backend/app/semantic.py, backend/tests/test_search.py,
                frontend/src/components/LevelBadge.jsx
REPLACED files: backend/app/search.py, backend/app/schemas.py, backend/app/routers/concepts.py,
                frontend/package.json, frontend/src/api.js, frontend/src/App.jsx,
                frontend/src/components/{ConceptView,SearchBar,Markdown}.jsx
NOT touched:    .env, backend/content/ (your lessons), tutor.py, llm.py, generator.py

Apply:  extract into the project root (where docker-compose.yml is), choose "Replace".
Then:   docker compose restart frontend     (installs remark-breaks; wait ~1 min)
        backend reloads by itself; no database change needed.
Test:   cd backend && pytest -q   (or: docker compose exec backend pytest -q)
