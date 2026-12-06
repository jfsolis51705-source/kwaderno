"""Trial plugin: checkpoint lines with Rich (colour, aligned). Plain text when Rich isn't installed."""
from __future__ import annotations

from kelson_brain.core.plugin_api import ReporterPlugin


class RichReporter(ReporterPlugin):
    name = "rich"

    def available(self) -> tuple[bool, str]:
        try:
            import rich  # noqa: F401,PLC0415
            return True, "rich"
        except Exception as e:
            return False, f"rich not installed ({type(e).__name__})"

    def checkpoint(self, row: dict) -> str:
        import io  # noqa: PLC0415

        from rich.console import Console  # noqa: PLC0415
        c = Console(record=True, width=160, file=io.StringIO())
        colour = "green" if row["online_ai_pct"] <= 5 else "red"
        c.print(f"[bold]Day {row['day']:>3}[/] requests {row['total']:>6} | offline hit [cyan]{row['offline_hit_pct']:5.1f}%[/] | "
                f"online AI [{colour}]{row['online_ai_pct']:4.2f}%[/] | verified {row['verified_pct']:5.1f}% | correct {row['correct_pct']:5.1f}% | "
                f"retries {row['retries']:>4} | promotions {row['promotions']:>4} | rules {row['rules']:>4}")
        return c.export_text().rstrip()
