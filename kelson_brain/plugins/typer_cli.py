"""Trial plugin: the same stage commands with Typer (MIT). The native argparse CLI in stages.py stays after removal.
Usage: python -m kelson_brain.plugins.typer_cli all"""
import typer

from kelson_brain import stages

app = typer.Typer(help="KELSON AI brain v2 — stages A–D (trial CLI)")


@app.command()
def a(days: int = 365):
    """Stage A: simulate a year with the trial plugins."""
    stages.stage_a(days)


@app.command()
def b():
    """Stage B: copy memory.json and the report to snapshots/."""
    stages.stage_b()


@app.command()
def c():
    """Stage C: remove the plugins; prove the native system runs without them."""
    stages.stage_c()


@app.command()
def d():
    """Stage D: native replacement + post-migration continuity test."""
    stages.stage_d()


@app.command(name="all")
def run_all(days: int = 365):
    """All four stages."""
    stages.stage_a(days)
    stages.stage_b()
    stages.stage_c()
    stages.stage_d()


if __name__ == "__main__":
    app()
