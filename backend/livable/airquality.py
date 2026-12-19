"""Air quality from OpenAQ: reference monitoring stations and their latest readings.

Only reference-grade monitors (OpenAQ isMonitor = true) are kept in Phase 1. Low-cost
sensors are excluded until LIVABLE can label their lower accuracy clearly.

Readings are measurements reported by the station operator: is_measured = true.
The averaging period of a 'latest' value is not stated by the API, so it is stored as
'unspecified' rather than guessed.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from urllib.parse import urlencode

import psycopg

from livable.fetch import Fetcher, check_robots
from livable.storage import SnapshotStore, sha256_hex

API = "https://api.openaq.org/v3"
SLUG = "openaq"
POLLUTANTS = {"pm25": "pm25", "pm10": "pm10", "no2": "no2", "so2": "so2", "o3": "o3", "co": "co", "nh3": "nh3"}

# Search centres for station discovery only. They are query parameters, never stored
# as city geometry. Radius is OpenAQ's maximum (25 km).
CITY_SEARCH = {
    "Bhopal": (23.2599, 77.4126),
    "Dehradun": (30.3165, 78.0322),
    "Delhi": (28.6139, 77.2090),
    "Mumbai": (19.0760, 72.8777),
    "Bengaluru": (12.9716, 77.5946),
    "Lucknow": (26.8467, 80.9462),
}
# How a station's own name or locality spells each city (OpenAQ uses e.g. "Bengaluru").
CITY_LABELS = {"Bengaluru": ("bengaluru", "bangalore"), "Mumbai": ("mumbai", "navi mumbai")}

METRO_SLUG = "openaq-metros"


def STALE_BEFORE() -> str:  # noqa: N802 - reads like a constant at the call site
    from datetime import date, timedelta

    return (date.today() - timedelta(days=7)).isoformat()
METRO_CITIES = ("Delhi", "Mumbai", "Bengaluru", "Lucknow")
SEARCH_RADIUS_M = 25000


@dataclass
class AqRunResult:
    fetch_run_id: int
    stations: int
    readings_new: int
    error: str | None


def _get_json(fetcher, store, conn, run_id, url, api_key):
    resp = fetcher.get(url, headers={"X-API-Key": api_key})
    if resp.status != 200:
        raise RuntimeError(f"HTTP {resp.status} from {url.split('?')[0]}")
    digest = sha256_hex(resp.content)
    if not conn.execute("SELECT 1 FROM raw_snapshots WHERE sha256 = %s", (digest,)).fetchone():
        key = store.put(resp.content)
        conn.execute(
            """INSERT INTO raw_snapshots (fetch_run_id, url, sha256, storage_key, content_type)
               VALUES (%s, %s, %s, %s, %s)""",
            (run_id, url, digest, key, resp.content_type),
        )
    return resp.status, json.loads(resp.content)


def run_openaq(
    conn: psycopg.Connection,
    fetcher: Fetcher,
    store: SnapshotStore,
    api_key: str,
    cities: tuple[str, ...] = ("Bhopal", "Dehradun"),
    slug: str = SLUG,
    city_named_only: bool = False,
) -> AqRunResult:
    """city_named_only: skip stations whose name does not name the city (used for the
    metros, where a 25 km circle holds dozens of suburban stations and every station
    costs one API call)."""
    source_id = conn.execute("SELECT id FROM sources WHERE slug = %s", (slug,)).fetchone()[0]
    run_id = conn.execute(
        "INSERT INTO fetch_runs (source_id) VALUES (%s) RETURNING id", (source_id,)
    ).fetchone()[0]
    conn.commit()

    stations = new = 0
    status = None
    error = None
    try:
        with conn.transaction():
            check_robots(fetcher, f"{API}/locations")
            for city in cities:
                city_id = conn.execute(
                    "SELECT id FROM places WHERE name = %s AND level = 'city'", (city,)
                ).fetchone()[0]
                lat, lon = CITY_SEARCH[city]
                q = urlencode({"coordinates": f"{lat},{lon}", "radius": SEARCH_RADIUS_M,
                               "monitor": "true", "limit": 100})
                status, data = _get_json(fetcher, store, conn, run_id, f"{API}/locations?{q}", api_key)

                for loc in data.get("results", []):
                    if not loc.get("isMonitor"):
                        continue
                    # A 25 km search also finds stations in nearby towns (the first live
                    # test found Mandideep for Bhopal). Tie a station to the city only
                    # when its own name or locality says so; otherwise leave it unassigned.
                    label = f"{loc.get('name') or ''} {loc.get('locality') or ''}".lower()
                    names_city = any(w in label for w in CITY_LABELS.get(city, (city.lower(),)))
                    if city_named_only and not names_city:
                        continue
                    # Many metro stations stopped reporting years ago (live check
                    # 2026-12-15: 32 of 81 Delhi-area stations last reported in 2018 to
                    # 2022). Skip those to save API calls.
                    last = ((loc.get("datetimeLast") or {}).get("utc") or "")[:10]
                    if city_named_only and last < STALE_BEFORE():
                        continue
                    station_city_id = city_id if names_city else None
                    coords = loc.get("coordinates") or {}
                    operator = (loc.get("owner") or {}).get("name") or (loc.get("provider") or {}).get("name")
                    station_id = conn.execute(
                        """INSERT INTO aq_stations (source_id, external_id, name, city_id, operator, monitoring, geom)
                           VALUES (%s, %s, %s, %s, %s, 'continuous',
                                   CASE WHEN %s::float8 IS NULL THEN NULL
                                        ELSE ST_SetSRID(ST_MakePoint(%s::float8, %s::float8), 4326) END)
                           ON CONFLICT (source_id, external_id) DO UPDATE
                               SET name = EXCLUDED.name, operator = EXCLUDED.operator, geom = EXCLUDED.geom,
                                   city_id = EXCLUDED.city_id
                           RETURNING id""",
                        (source_id, str(loc["id"]), loc.get("name") or str(loc["id"]), station_city_id, operator,
                         coords.get("longitude"), coords.get("longitude"), coords.get("latitude")),
                    ).fetchone()[0]
                    stations += 1

                    sensors = {
                        s["id"]: s["parameter"]
                        for s in loc.get("sensors", [])
                        if (s.get("parameter") or {}).get("name") in POLLUTANTS
                    }
                    status, latest = _get_json(
                        fetcher, store, conn, run_id, f"{API}/locations/{loc['id']}/latest", api_key
                    )
                    for r in latest.get("results", []):
                        param = sensors.get(r.get("sensorsId"))
                        when = (r.get("datetime") or {}).get("utc")
                        if param is None or when is None or r.get("value") is None:
                            continue
                        inserted = conn.execute(
                            """INSERT INTO aq_readings
                                   (station_id, pollutant, measured_at, averaging, value, unit, is_measured, source_id)
                               VALUES (%s, %s, %s, 'unspecified', %s, %s, true, %s)
                               ON CONFLICT DO NOTHING RETURNING 1""",
                            (station_id, POLLUTANTS[param["name"]], when, r["value"],
                             param.get("units") or "unknown", source_id),
                        ).fetchone()
                        if inserted:
                            new += 1
    except Exception as exc:
        error = f"{type(exc).__name__}: {exc}"
        stations = new = 0

    conn.execute(
        """UPDATE fetch_runs SET finished_at = now(), http_status = %s,
                  items_seen = %s, items_new = %s, error = %s WHERE id = %s""",
        (status, stations, new, error, run_id),
    )
    conn.commit()
    return AqRunResult(run_id, stations, new, error)
