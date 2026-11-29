"""Backup AI that keeps KELSON answering without the main outside AI.

The chain tries each answerer in order and returns the first real answer:

  local   KELSON Local AI: an open model on a machine KELSON controls, through any
          OpenAI-compatible server (Ollama or llama.cpp). Free; nothing leaves that machine.
  gemini  Google Gemini through its OpenAI-compatible endpoint (needs GEMINI_API_KEY,
          or a key the network proxy adds). Free tier for testing only.
  brain   KELSON Brain: KELSON's own rules, memory and word matching. No AI, always available.

Order: ANSWER_PROVIDERS (default "local,gemini,brain"). Before any text goes to an AI,
phone numbers, e-mail addresses and the names the caller lists are removed. Prices and stock
must still come from the store's own records; the AI only drafts words.
"""
from __future__ import annotations

import os
import re
import sys
from pathlib import Path

import httpx

SYSTEM = (
    "You are KELSON AI, the helper for small neighbourhood stores (sari-sari stores in the Philippines, "
    "warungs in Indonesia). Answer the store owner's question in 2 to 5 short, plain sentences, in the "
    "language of the question (English, Tagalog/Taglish or Bahasa Indonesia). Think it through: what is "
    "happening, what to check, the options, then one clear suggestion. Never invent prices, stock or "
    "laws; if a number is needed, tell the owner where in KELSON to look. If you are not sure, say so."
)
_PHONE = re.compile(r"(?<!\d)(?:\+?63|\+?62|0)?[\s-]?9?\d{2,3}[\s-]?\d{3}[\s-]?\d{3,4}(?!\d)")
_EMAIL = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")


def redact(text: str, names: list[str] | None = None) -> str:
    """Remove e-mails, phone numbers and the given names before text leaves for an AI."""
    out = _EMAIL.sub("[email]", text or "")
    out = _PHONE.sub("[number]", out)
    for n in sorted({n.strip() for n in names or [] if n and len(n.strip()) >= 2}, key=len, reverse=True):
        out = re.sub(re.escape(n), "[name]", out, flags=re.IGNORECASE)
    return out


async def _chat(base: str, model: str, key: str, question: str, context: str, timeout: float) -> str | None:
    messages = [{"role": "system", "content": SYSTEM}]
    if context:
        messages.append({"role": "system", "content": "Store facts from KELSON (trust these numbers): " + context[:4000]})
    messages.append({"role": "user", "content": question[:2000]})
    headers = {"authorization": f"Bearer {key}"} if key else {}
    async with httpx.AsyncClient(timeout=timeout) as client:
        r = await client.post(base.rstrip("/") + "/chat/completions", json={"model": model, "messages": messages, "temperature": 0.3}, headers=headers)
    if r.status_code != 200:
        return None
    try:
        text = r.json()["choices"][0]["message"]["content"].strip()
    except (KeyError, IndexError, TypeError, ValueError):
        return None
    return text or None


async def ask_local(question: str, context: str) -> str | None:
    base = os.environ.get("LOCAL_LLM_BASE_URL", "")
    if not base:
        return None
    return await _chat(base, os.environ.get("LOCAL_LLM_MODEL", "qwen2.5:7b-instruct"), os.environ.get("LOCAL_LLM_KEY", ""), question, context, float(os.environ.get("LOCAL_LLM_TIMEOUT", "120")))


async def ask_gemini(question: str, context: str) -> str | None:
    key = os.environ.get("GEMINI_API_KEY", "")
    if not key and not os.environ.get("GEMINI_KEY_FROM_PROXY"):
        return None
    base = os.environ.get("GEMINI_OPENAI_URL", "https://generativelanguage.googleapis.com/v1beta/openai")
    return await _chat(base, os.environ.get("GEMINI_MODEL", "gemini-2.5-flash"), key or "proxy", question, context, 60)


_brain = None


def ask_brain(question: str, context: str) -> str | None:
    """KELSON Brain answers from its own rules and memory; it never guesses."""
    global _brain
    if _brain is None:
        root = Path(os.environ.get("KELSON_BRAIN_DIR", Path(__file__).resolve().parents[2] / "brain"))
        if not (root / "brain_engine.py").exists():
            return None
        sys.path.insert(0, str(root))
        from brain_engine import Brain  # noqa: E402  (KELSON's own, standard library only)

        _brain = Brain(path=os.environ.get("KELSON_BRAIN_FILE", str(root / "brain.json")))
    out = _brain.respond(question)
    if out.get("needs_teach"):
        _brain.pending_teach = None
        return None
    return out.get("reply") or None


async def answer(question: str, context: str = "", names: list[str] | None = None) -> dict:
    """Try each answerer in order. Returns {answer, provider, tried}; answer is None when nobody was sure."""
    order = [p.strip() for p in os.environ.get("ANSWER_PROVIDERS", "local,gemini,brain").split(",") if p.strip()]
    safe_q, safe_ctx = redact(question, names), redact(context, names)
    tried = []
    for p in order:
        try:
            if p == "local":
                text = await ask_local(safe_q, safe_ctx)
            elif p == "gemini":
                text = await ask_gemini(safe_q, safe_ctx)
            elif p == "brain":
                text = ask_brain(question, context)  # stays on this machine, so the original text is fine
            else:
                continue
        except (httpx.HTTPError, OSError, ValueError) as e:
            tried.append({"provider": p, "ok": False, "error": type(e).__name__})
            continue
        tried.append({"provider": p, "ok": bool(text)})
        if text:
            return {"answer": text, "provider": p, "tried": tried}
    return {"answer": None, "provider": None, "tried": tried}
