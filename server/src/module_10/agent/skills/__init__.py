"""Read the instructions of a skill (agent/skills/<name>/SKILL.md)."""

from pathlib import Path

SKILLS_DIR = Path(__file__).resolve().parent


def load_skill(name: str) -> str:
    """Return the body of the skill SKILL.md, without its front matter."""
    text = (SKILLS_DIR / name / "SKILL.md").read_text(encoding="utf-8")
    if text.startswith("---"):
        text = text.split("---", 2)[2]
    return text.strip()
