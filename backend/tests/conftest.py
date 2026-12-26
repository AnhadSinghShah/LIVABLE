import os

import psycopg
import pytest

from livable.migrate import apply_migrations


@pytest.fixture()
def conn():
    """A connection to an empty test database, migrated from scratch.

    TEST_DATABASE_URL must point at a database that is safe to wipe.
    """
    url = os.environ.get("TEST_DATABASE_URL")
    if not url:
        pytest.skip("TEST_DATABASE_URL is not set")
    with psycopg.connect(url) as c:
        c.execute("DROP SCHEMA public CASCADE")
        c.execute("DROP SCHEMA IF EXISTS radar CASCADE")
        c.execute("DROP SCHEMA IF EXISTS civic CASCADE")
        c.execute("DROP SCHEMA IF EXISTS storage CASCADE")
        c.execute("CREATE SCHEMA public")
        c.execute("DROP EXTENSION IF EXISTS postgis CASCADE")
        c.execute("DROP EXTENSION IF EXISTS vector CASCADE")
        c.commit()
        apply_migrations(c)
        yield c
