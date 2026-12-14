"""TEMPORARY trial plugins (free, open-source). The core never imports this package; Stage C removes it.

similarity:  st_embeddings.SentenceTransformerSimilarity  (all-MiniLM-L6-v2 / BGE-M3 / Qwen3-Embedding; Apache-2.0/MIT)
             sk_similarity.SklearnTfidfSimilarity          (scikit-learn, BSD-3)  -- used when the model can't download
validator:   pydantic_validator.PydanticValidator           (Pydantic v2, MIT)
reporter:    rich_reporter.RichReporter                     (Rich, MIT; CLI via Typer, MIT)
fallback:    sim_online_ai.SimulatedOnlineAI                (simulation stand-in for an online model, Tier 3 only)
             smol_agent.SmolAgentFallback                   (smolagents, Apache-2.0; only if installed and a model is set)
"""


def trial_plugins():
    """Every trial plugin, in preference order per kind. Each one reports itself unavailable instead of failing."""
    from .pydantic_validator import PydanticValidator
    from .rich_reporter import RichReporter
    from .sk_similarity import SklearnTfidfSimilarity
    from .st_embeddings import SentenceTransformerSimilarity
    plugins = [SentenceTransformerSimilarity(), SklearnTfidfSimilarity(), PydanticValidator(), RichReporter()]
    return plugins
