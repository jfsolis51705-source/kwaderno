import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest
from fastapi.testclient import TestClient

from app import answer as A
from app import main


@pytest.fixture()
def anyio_backend():
    return "asyncio"


class FakeOllama(BaseHTTPRequestHandler):
    """Stands in for Ollama / llama.cpp: the same OpenAI-style /chat/completions reply."""
    seen = []

    def do_POST(self):  # noqa: N802
        body = json.loads(self.rfile.read(int(self.headers["content-length"])))
        FakeOllama.seen.append(body)
        reply = {"choices": [{"message": {"role": "assistant", "content": "Check Reports → Best sellers, then restock the top 5 first."}}]}
        data = json.dumps(reply).encode()
        self.send_response(200); self.send_header("content-type", "application/json"); self.send_header("content-length", str(len(data))); self.end_headers(); self.wfile.write(data)

    def log_message(self, *a):
        pass


@pytest.fixture()
def fake_local(monkeypatch):
    srv = HTTPServer(("127.0.0.1", 0), FakeOllama)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    monkeypatch.setenv("LOCAL_LLM_BASE_URL", f"http://127.0.0.1:{srv.server_port}/v1")
    FakeOllama.seen.clear()
    yield
    srv.shutdown()


@pytest.fixture(autouse=True)
def isolated_brain(monkeypatch, tmp_path):
    monkeypatch.setenv("KELSON_BRAIN_FILE", str(tmp_path / "brain.json"))
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    monkeypatch.delenv("GEMINI_KEY_FROM_PROXY", raising=False)
    monkeypatch.delenv("LOCAL_LLM_BASE_URL", raising=False)
    A._brain = None


def test_redact_removes_contacts_and_names():
    out = A.redact("Si Aling Nena (09171234567, nena@mail.com) may utang", ["Aling Nena"])
    assert "Nena" not in out and "0917" not in out and "@" not in out
    assert "[name]" in out and "[number]" in out and "[email]" in out


@pytest.mark.anyio
async def test_local_open_model_answers_first(fake_local):
    out = await A.answer("Ano ang dapat kong i-restock ngayong linggo?", "Best sellers: 555 Tuna 40 pcs", ["Aling Nena"])
    assert out["provider"] == "local" and "restock" in out["answer"]
    sent = FakeOllama.seen[0]
    assert sent["messages"][0]["role"] == "system" and "KELSON AI" in sent["messages"][0]["content"]


@pytest.mark.anyio
async def test_names_never_reach_the_ai(fake_local):
    await A.answer("Magkano ang utang ni Aling Nena? Tel 09171234567", "", ["Aling Nena"])
    text = json.dumps(FakeOllama.seen[0])
    assert "Nena" not in text and "09171234567" not in text


@pytest.mark.anyio
async def test_falls_back_to_kelson_brain_without_any_ai():
    out = await A.answer("How many black coffee are left?")
    assert out["provider"] == "brain" and out["answer"]
    assert [t["provider"] for t in out["tried"]] == ["local", "gemini", "brain"]


@pytest.mark.anyio
async def test_not_sure_means_no_answer_not_a_guess():
    out = await A.answer("zzqx plorb vintage carburetor?")
    assert out["answer"] is None and out["provider"] is None


@pytest.mark.anyio
async def test_local_down_moves_on(monkeypatch):
    monkeypatch.setenv("LOCAL_LLM_BASE_URL", "http://127.0.0.1:9/v1")  # nothing listens here
    monkeypatch.setenv("LOCAL_LLM_TIMEOUT", "2")
    out = await A.answer("How many black coffee are left?")
    assert out["provider"] == "brain"
    assert out["tried"][0] == {"provider": "local", "ok": False, "error": "ConnectError"}


def test_answer_endpoint_needs_token(monkeypatch):
    monkeypatch.setenv("AI_SERVICE_TOKEN", "secret")
    c = TestClient(main.app)
    assert c.post("/v1/answer", json={"question": "hi"}).status_code == 401
    r = c.post("/v1/answer", json={"question": "How many black coffee are left?"}, headers={"authorization": "Bearer secret"})
    assert r.status_code == 200 and r.json()["provider"] == "brain"
