# /// script
# requires-python = ">=3.12"
# dependencies = ["r5py>=1.1,<2", "geopandas>=1,<2"]
# ///
"""Build resumable, time-dependent transit-and-walk grid matrices."""

import argparse
import csv
import datetime as dt
import hashlib
import io
import json
import os
import zipfile
from pathlib import Path

import geopandas as gpd
import numpy as np
from shapely.geometry import Point
from r5py import TransportMode, TransportNetwork, TravelTimeMatrix


def digest(path):
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest()


def has_service(path, departure):
    day = departure.strftime("%Y%m%d")
    weekday = departure.strftime("%A").lower()
    with zipfile.ZipFile(path) as feed:
        def rows(name):
            if name not in feed.namelist():
                return []
            return list(csv.DictReader(io.StringIO(feed.read(name).decode("utf-8-sig"))))

        active = {row["service_id"] for row in rows("calendar.txt")
                  if row["start_date"] <= day <= row["end_date"] and row[weekday] == "1"}
        for row in rows("calendar_dates.txt"):
            if row["date"] == day:
                if row["exception_type"] == "1":
                    active.add(row["service_id"])
                elif row["exception_type"] == "2":
                    active.discard(row["service_id"])
        return bool(active)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--osm", required=True, type=Path)
    parser.add_argument("--gtfs", required=True, type=Path)
    parser.add_argument("--departure", required=True, type=dt.datetime.fromisoformat)
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--start", type=int, default=0)
    parser.add_argument("--end", type=int, default=6767)
    parser.add_argument("--batch-size", type=int, default=50)
    args = parser.parse_args()
    count = 67 * 101
    if args.departure.tzinfo is not None:
        parser.error("departure must be Singapore local time without a UTC offset")
    if not (0 <= args.start < args.end <= count and 1 <= args.batch_size <= 100):
        parser.error("invalid origin range or batch size")
    if not has_service(args.gtfs, args.departure):
        parser.error("GTFS has no transit service on the requested date")
    manifest = {
        "format": 1, "rows": 67, "cols": 101, "min_lat": 1.2, "min_lng": 103.6,
        "step": 0.0045, "max_minutes": 90, "unreachable": 255,
        "departure_singapore": args.departure.isoformat(), "departure_window_minutes": 5,
        "osm_sha256": digest(args.osm), "gtfs_sha256": digest(args.gtfs),
    }
    args.output_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = args.output_dir / "manifest.json"
    if manifest_path.exists():
        if json.loads(manifest_path.read_text()) != manifest:
            parser.error("output directory contains a different dataset")
    else:
        with manifest_path.open("x") as file:
            json.dump(manifest, file, indent=2)

    points = gpd.GeoDataFrame({
        "id": [str(i) for i in range(count)],
        "geometry": [Point(103.6 + (i % 101) * 0.0045, 1.2 + (i // 101) * 0.0045) for i in range(count)],
    }, crs=4326)
    network = TransportNetwork(args.osm, [args.gtfs])
    for start in range(args.start, args.end, args.batch_size):
        end = min(start + args.batch_size, args.end)
        path = args.output_dir / f"{start:04d}-{end:04d}.bin"
        if path.exists():
            if path.stat().st_size != (end - start) * count:
                raise ValueError(f"incomplete existing chunk: {path}")
            print(f"already complete: {start}-{end}", flush=True)
            continue
        result = TravelTimeMatrix(
            network, origins=points.iloc[start:end], destinations=points,
            departure=args.departure, departure_time_window=dt.timedelta(minutes=5),
            transport_modes=[TransportMode.TRANSIT, TransportMode.WALK],
            max_time=dt.timedelta(minutes=90),
        )
        data = np.full((end - start, count), 255, dtype=np.uint8)
        valid = result.dropna(subset=["travel_time"])
        data[valid.from_id.astype(int).to_numpy() - start, valid.to_id.astype(int).to_numpy()] = np.minimum(
            254, np.rint(valid.travel_time.to_numpy())
        ).astype(np.uint8)
        temporary = path.with_suffix(".tmp")
        with temporary.open("wb") as file:
            file.write(data.tobytes())
            file.flush()
            os.fsync(file.fileno())
        temporary.replace(path)
        print(f"complete: {start}-{end}", flush=True)


if __name__ == "__main__":
    main()
