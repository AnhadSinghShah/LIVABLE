from pathlib import Path

from livable.airquality import API, run_openaq
from livable.fetch import Response
from livable.storage import LocalSnapshotStore

FIXTURES = Path(__file__).parent / "fixtures"


class RoutingFetcher:
    """Answers by URL prefix; records the headers it was given."""

    def __init__(self, routes):
        self.routes = routes
        self.headers_seen = []

    def get(self, url, headers=None):
        self.headers_seen.append(headers)
        if url.endswith("/robots.txt"):
            return Response(url, 404, b"", None)
        for prefix, (status, body) in self.routes.items():
            if url.startswith(prefix):
                return Response(url, status, body, "application/json")
        return Response(url, 404, b"", None)


def ok_routes():
    return {
        f"{API}/locations/900001/latest": (200, (FIXTURES / "openaq_latest_900001.json").read_bytes()),
        f"{API}/locations/900003/latest": (200, b'{"results": []}'),
        f"{API}/locations?": (200, (FIXTURES / "openaq_locations.json").read_bytes()),
    }


def test_monitors_and_pollutant_readings_are_stored(conn, tmp_path):
    fetcher = RoutingFetcher(ok_routes())
    result = run_openaq(conn, fetcher, LocalSnapshotStore(tmp_path), "test-key", cities=("Bhopal",))
    assert result.error is None
    assert result.stations == 2          # low-cost sensor skipped
    assert result.readings_new == 2      # temperature is not a pollutant
    rows = conn.execute(
        "SELECT pollutant, value, unit, is_measured, averaging FROM aq_readings ORDER BY pollutant"
    ).fetchall()
    assert rows == [("pm10", 140.0, "µg/m³", True, "unspecified"), ("pm25", 81.5, "µg/m³", True, "unspecified")]
    stations = conn.execute(
        """SELECT name, operator, ST_X(geom), ST_Y(geom), (SELECT name FROM places WHERE id = city_id)
             FROM aq_stations ORDER BY external_id"""
    ).fetchall()
    assert stations[0] == ("SYNTHETIC Station A, Bhopal - SYNTHETIC", "SYNTHETIC Board", 77.0, 23.0, "Bhopal")
    assert stations[1][0] == "SYNTHETIC Industrial Area, Nearby Town"
    assert stations[1][4] is None  # nearby town: not claimed for the city


def test_api_key_is_sent_as_header(conn, tmp_path):
    fetcher = RoutingFetcher(ok_routes())
    run_openaq(conn, fetcher, LocalSnapshotStore(tmp_path), "test-key", cities=("Bhopal",))
    assert {"X-API-Key": "test-key"} in fetcher.headers_seen


def test_rerun_adds_no_duplicate_readings_or_stations(conn, tmp_path):
    store = LocalSnapshotStore(tmp_path)
    run_openaq(conn, RoutingFetcher(ok_routes()), store, "k", cities=("Bhopal",))
    again = run_openaq(conn, RoutingFetcher(ok_routes()), store, "k", cities=("Bhopal",))
    assert again.error is None and again.readings_new == 0
    assert conn.execute("SELECT count(*) FROM aq_stations").fetchone()[0] == 2
    assert conn.execute("SELECT count(*) FROM aq_readings").fetchone()[0] == 2


def test_bad_key_is_logged_and_nothing_kept(conn, tmp_path):
    fetcher = RoutingFetcher({f"{API}/locations?": (401, b'{"detail":"Unauthorized"}')})
    result = run_openaq(conn, fetcher, LocalSnapshotStore(tmp_path), "wrong", cities=("Bhopal",))
    assert result.error and "HTTP 401" in result.error
    assert conn.execute("SELECT count(*) FROM aq_stations").fetchone()[0] == 0
    err = conn.execute("SELECT error FROM fetch_runs WHERE id = %s", (result.fetch_run_id,)).fetchone()[0]
    assert "HTTP 401" in err
