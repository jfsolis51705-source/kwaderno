# KELSON backup AI

KELSON keeps answering when the main outside AI is not available. `POST /v1/answer` tries, in order:

| Step | Name | What it is | Cost | Data leaves KELSON's machine? |
|---|---|---|---|---|
| 1 | KELSON Local AI | An open model (Qwen 2.5 Instruct, Apache 2.0) run by Ollama (MIT) on a computer KELSON controls | Free | No |
| 2 | Gemini | Google's AI through its OpenAI-compatible endpoint; needs `GEMINI_API_KEY` | Free tier for testing | Yes, with names, phone numbers and e-mails removed |
| 3 | KELSON Brain | KELSON's own rules, memory and word matching; no AI | Free | No |

If none is sure, the answer is empty and the question waits for a person. Prices and stock always come from the store's own records.

## Install KELSON Local AI on your own computer (one time)

Needs a computer with 16 GB of memory for the 7B model (8 GB is enough for the smaller 1.5B model).

1. Install Ollama from ollama.com (Windows, Mac or Linux). It is free and open source (MIT).
2. Download the open model:

   ```bash
   ollama pull qwen2.5:7b-instruct
   ```

   On a smaller computer: `ollama pull qwen2.5:1.5b-instruct`. Both are Apache 2.0. Avoid the 3B and 72B Qwen 2.5 sizes: they come under Qwen's own licence, not Apache 2.0.
3. Check it answers:

   ```bash
   ollama run qwen2.5:7b-instruct "Paano ko madadagdagan ang benta ng sari-sari store ko?"
   ```

4. Point the AI service at it:

   ```bash
   LOCAL_LLM_BASE_URL=http://localhost:11434/v1 LOCAL_LLM_MODEL=qwen2.5:7b-instruct .venv/bin/uvicorn app.main:app --port 8001
   ```

## Or with Docker, on a server

```bash
docker compose --profile local-ai up -d ollama
docker compose exec ollama ollama pull qwen2.5:7b-instruct
LOCAL_LLM_BASE_URL=http://ollama:11434/v1 docker compose --profile app up -d
```

## Ask it

```bash
curl -s -X POST http://localhost:8001/v1/answer -H "authorization: Bearer $AI_SERVICE_TOKEN" -H "content-type: application/json" -d '{"question":"Ano ang dapat kong i-restock?","context":"Best sellers this week: 555 Tuna 40 pcs, Kopiko 60 pcs","names":["Aling Nena"]}'
```

The reply says which step answered (`provider`) and what was tried (`tried`).

## Settings

| Variable | Default | Meaning |
|---|---|---|
| `ANSWER_PROVIDERS` | `local,gemini,brain` | Order to try |
| `LOCAL_LLM_BASE_URL` | empty (off) | Ollama: `http://localhost:11434/v1`; llama.cpp server works too |
| `LOCAL_LLM_MODEL` | `qwen2.5:7b-instruct` | Any model the local server has |
| `GEMINI_API_KEY` | empty (off) | Free key from Google AI Studio; keep it in the environment's settings, never in chat or code |
| `KELSON_BRAIN_DIR` | `../brain` | Where KELSON Brain lives |

Tests: `.venv/bin/python -m pytest tests/test_answer.py` (a stand-in Ollama server checks the local path; KELSON Brain answers for real).
