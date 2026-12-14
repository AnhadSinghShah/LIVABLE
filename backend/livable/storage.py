"""Raw snapshot storage, addressed by content hash. Snapshots are never edited."""

from __future__ import annotations

import gzip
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


class PostgresSnapshotStore:
    """Stores gzip-compressed snapshots in the snapshot_blobs table (zero-budget option)."""

    def __init__(self, conn) -> None:
        self.conn = conn

    def put(self, content: bytes) -> str:
        digest = sha256_hex(content)
        self.conn.execute(
            "INSERT INTO snapshot_blobs (sha256, gz) VALUES (%s, %s) ON CONFLICT (sha256) DO NOTHING",
            (digest, gzip.compress(content, compresslevel=9)),
        )
        return f"pg:{digest}"

    def get(self, key: str) -> bytes | None:
        row = self.conn.execute(
            "SELECT gz FROM snapshot_blobs WHERE sha256 = %s", (key.removeprefix("pg:"),)
        ).fetchone()
        return gzip.decompress(row[0]) if row else None


def prune_snapshot_blobs(conn, keep_days: int = 30) -> int:
    """Delete raw bytes older than keep_days. Hashes in raw_snapshots are kept."""
    cur = conn.execute(
        "DELETE FROM snapshot_blobs WHERE stored_at < now() - make_interval(days => %s)", (keep_days,)
    )
    conn.commit()
    return cur.rowcount
