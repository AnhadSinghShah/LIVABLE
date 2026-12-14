"""Raw snapshot storage, addressed by content hash. Snapshots are never edited."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Protocol


def sha256_hex(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()


class SnapshotStore(Protocol):
    def put(self, content: bytes) -> str:
        """Store content and return its storage key."""
        ...


class LocalSnapshotStore:
    """Filesystem store for development. Production swaps in S3-compatible storage."""

    def __init__(self, root: Path) -> None:
        self.root = root

    def put(self, content: bytes) -> str:
        digest = sha256_hex(content)
        key = f"sha256/{digest[:2]}/{digest}"
        path = self.root / key
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            tmp = path.with_suffix(".tmp")
            tmp.write_bytes(content)
            tmp.replace(path)
        return key
