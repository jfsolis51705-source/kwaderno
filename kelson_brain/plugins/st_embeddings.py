"""Trial plugin: local embedding similarity with Sentence Transformers (open-weight models).
Degrades gracefully: if the package or the model download is unavailable, it says why and the next plugin
(or the native TF-IDF scorer) is used. Never required."""
from __future__ import annotations

import os

from kelson_brain.core.plugin_api import SimilarityPlugin

MODEL = os.environ.get("KELSON_EMBED_MODEL", "sentence-transformers/all-MiniLM-L6-v2")


class SentenceTransformerSimilarity(SimilarityPlugin):
    name = "sentence-transformers"

    def __init__(self):
        self._model = None
        self._why = ""
        self._docs: list[str] = []
        self._emb = None

    def available(self) -> tuple[bool, str]:
        if self._model is not None:
            return True, MODEL
        try:
            from sentence_transformers import SentenceTransformer  # noqa: PLC0415
        except Exception as e:  # not installed
            return False, f"sentence-transformers not installed ({type(e).__name__})"
        try:
            self._model = SentenceTransformer(MODEL, local_files_only=os.environ.get("KELSON_ALLOW_DOWNLOAD") != "1")
            return True, MODEL
        except Exception as e:  # model not on disk / download blocked
            return False, f"model {MODEL} unavailable offline ({type(e).__name__}); set KELSON_ALLOW_DOWNLOAD=1 where downloads work"

    def fit(self, docs: list[str]) -> None:
        self._docs = list(docs)
        self._emb = self._model.encode(self._docs, normalize_embeddings=True) if self._docs else None

    def rank(self, query: str, docs=None, k: int = 5):
        if docs is not None and docs != self._docs:
            self.fit(docs)
        if self._emb is None:
            return []
        q = self._model.encode([query], normalize_embeddings=True)[0]
        scores = (self._emb @ q).tolist()
        return sorted(enumerate(scores), key=lambda x: -x[1])[:k]
