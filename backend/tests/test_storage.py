from livable.storage import PostgresSnapshotStore, prune_snapshot_blobs, sha256_hex


def test_postgres_store_round_trips_and_dedupes(conn):
    store = PostgresSnapshotStore(conn)
    body = "<urlset>सिंथेटिक</urlset>".encode() * 100
    key = store.put(body)
    assert key == f"pg:{sha256_hex(body)}"
    assert store.put(body) == key
    assert store.get(key) == body
    assert conn.execute("SELECT count(*) FROM snapshot_blobs").fetchone()[0] == 1
    assert len(conn.execute("SELECT gz FROM snapshot_blobs").fetchone()[0]) < len(body)


def test_prune_removes_only_old_bytes(conn):
    store = PostgresSnapshotStore(conn)
    old, new = store.put(b"old"), store.put(b"new")
    conn.execute("UPDATE snapshot_blobs SET stored_at = now() - interval '40 days' WHERE sha256 = %s",
                 (old.removeprefix("pg:"),))
    assert prune_snapshot_blobs(conn, 30) == 1
    assert store.get(old) is None and store.get(new) == b"new"
