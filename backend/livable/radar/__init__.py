"""LIVABLE's private story radar. See docs/radar.md. Its output never leaves the owner's Telegram and Notion."""

import json
from pathlib import Path

CONFIG = json.loads((Path(__file__).parent / "config.json").read_text(encoding="utf-8"))
FRONTEND = Path(__file__).resolve().parents[3] / "frontend"
