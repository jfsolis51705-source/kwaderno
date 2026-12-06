"""Trial plugin: scikit-learn TF-IDF (word + character n-grams) similarity. Runs fully offline."""
from __future__ import annotations

from kelson_brain.core.plugin_api import SimilarityPlugin


class SklearnTfidfSimilarity(SimilarityPlugin):
    name = "scikit-learn-tfidf"

    def __init__(self):
        self._vec = None
        self._mat = None
        self._docs: list[str] = []

    def available(self) -> tuple[bool, str]:
        try:
            import sklearn  # noqa: F401,PLC0415
            return True, "scikit-learn " + sklearn.__version__
        except Exception as e:
            return False, f"scikit-learn not installed ({type(e).__name__})"

    def fit(self, docs: list[str]) -> None:
        from scipy.sparse import hstack  # noqa: PLC0415
        from sklearn.feature_extraction.text import TfidfVectorizer  # noqa: PLC0415
        self._docs = list(docs)
        if not self._docs:
            self._mat = None
            return
        self._w = TfidfVectorizer(analyzer="word", sublinear_tf=True, token_pattern=r"(?u)\b\w+\b")
        self._c = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 3), sublinear_tf=True)
        self._mat = hstack([self._w.fit_transform(self._docs), self._c.fit_transform(self._docs)]).tocsr()
        self._hstack = hstack

    def rank(self, query: str, docs=None, k: int = 5):
        if docs is not None and docs != self._docs:
            self.fit(docs)
        if self._mat is None:
            return []
        from sklearn.metrics.pairwise import cosine_similarity  # noqa: PLC0415
        q = self._hstack([self._w.transform([query]), self._c.transform([query])]).tocsr()
        scores = (cosine_similarity(self._mat, q).ravel() / 1.0).tolist()
        return sorted(enumerate(scores), key=lambda x: -x[1])[:k]
