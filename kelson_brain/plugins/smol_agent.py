"""Optional trial plugin: a smolagents hook for Tier 3, strictly behind the 5% gate.
Only available when `smolagents` is installed AND KELSON_SMOL_MODEL names a model; otherwise it reports why."""
from __future__ import annotations

import os

from kelson_brain.core.plugin_api import FallbackPlugin


class SmolAgentFallback(FallbackPlugin):
    name = "smolagents"
    online = True

    def available(self):
        try:
            import smolagents  # noqa: F401,PLC0415
        except Exception as e:
            return False, f"smolagents not installed ({type(e).__name__})"
        if not os.environ.get("KELSON_SMOL_MODEL"):
            return False, "no model configured (KELSON_SMOL_MODEL)"
        return True, "smolagents"

    def answer(self, norm: str, context: dict):  # pragma: no cover - needs a model
        from smolagents import CodeAgent, InferenceClientModel  # noqa: PLC0415
        agent = CodeAgent(tools=[], model=InferenceClientModel(model_id=os.environ["KELSON_SMOL_MODEL"]))
        text = str(agent.run(f"Answer briefly for a small store owner: {context.get('raw', norm)}"))[:600]
        return {"text": text, "intent": "online:" + norm[:40], "confidence": 0.5}
