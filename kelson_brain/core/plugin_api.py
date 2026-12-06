"""The common plugin interface. Every plugin (trial or native) implements one of these, so any of them can be
swapped or removed without touching the memory schema. Standard library only."""
from __future__ import annotations


class Plugin:
    name = "plugin"
    kind = "plugin"

    def available(self) -> tuple[bool, str]:  # (usable?, why)
        return False, "not implemented"


class SimilarityPlugin(Plugin):
    kind = "similarity"

    def fit(self, docs: list[str]) -> None: ...

    def rank(self, query: str, docs: list[str] | None = None, k: int = 5) -> list[tuple[int, float]]:
        raise NotImplementedError


class ValidatorPlugin(Plugin):
    kind = "validator"

    def check_answer(self, payload) -> tuple[bool, str]:
        raise NotImplementedError

    def check_tool(self, payload) -> tuple[bool, str]:
        raise NotImplementedError


class ReporterPlugin(Plugin):
    kind = "reporter"

    def checkpoint(self, row: dict) -> str:
        raise NotImplementedError


class FallbackPlugin(Plugin):
    """Tier 3 / last resort. An online one must declare online=True so the 5% budget gate applies to it."""
    kind = "fallback"
    online = False

    def answer(self, norm: str, context: dict):
        raise NotImplementedError


class Registry:
    """Holds one plugin per kind; falls back to the native one when a plugin is missing or unavailable."""

    def __init__(self, natives: dict):
        self.natives = dict(natives)
        self.active: dict = {}
        self.notes: list[str] = []

    def use(self, plugin: Plugin) -> bool:
        ok, why = plugin.available()
        if ok:
            self.active[plugin.kind] = plugin
            self.notes.append(f"{plugin.kind}: using plugin {plugin.name}")
        else:
            self.notes.append(f"{plugin.kind}: plugin {plugin.name} skipped ({why}); native stays")
        return ok

    def remove_all(self) -> list[str]:
        gone = [p.name for p in self.active.values()]
        self.active.clear()
        return gone

    def get(self, kind: str) -> Plugin:
        return self.active.get(kind) or self.natives[kind]
