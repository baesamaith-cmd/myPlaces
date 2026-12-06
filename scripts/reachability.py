# /// script
# requires-python = ">=3.12"
# dependencies = ["r5py>=1.1,<2", "geopandas>=1,<2"]
# ///
"""Calculate a Singapore transit-and-walk travel-time grid for one origin."""

import argparse
import datetime as dt
import json
from pathlib import Path

import geopandas as gpd
from shapely.geometry import Point
from r5py import TransportMode, TransportNetwork, TravelTimeMatrix


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--osm", type=Path, required=True)
    parser.add_argument("--gtfs", type=Path, required=True)
    parser.add_argument("--lat", type=float, required=True)
    parser.add_argument("--lng", type=float, required=True)
    parser.add_argument("--departure", type=dt.datetime.fromisoformat, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    if not (1.15 <= args.lat <= 1.5 and 103.55 <= args.lng <= 104.1):
        parser.error("origin must be within the Singapore region")
    if args.departure.tzinfo is not None:
        parser.error("departure must be local Singapore time without a UTC offset")
    if args.output.exists():
        parser.error("output already exists")

    restaurants_path = Path(__file__).resolve().parent.parent / "data/restaurants.json"
    restaurants = json.loads(restaurants_path.read_text())
    origin = gpd.GeoDataFrame({"id": ["origin"], "geometry": [Point(args.lng, args.lat)]}, crs=4326)
    # Approximate 500 m grid; sea and off-network cells remain unreachable.
    grid = [(1.2 + row * 0.0045, 103.6 + col * 0.0045) for row in range(67) for col in range(101)]
    points = grid + [(place["lat"], place["lng"]) for place in restaurants]
    destinations = gpd.GeoDataFrame({
        "id": [str(i) for i in range(len(points))],
        "geometry": [Point(lng, lat) for lat, lng in points],
    }, crs=4326)
    network = TransportNetwork(args.osm, [args.gtfs])
    result = TravelTimeMatrix(
        network, origins=origin, destinations=destinations, departure=args.departure,
        departure_time_window=dt.timedelta(minutes=5),
        transport_modes=[TransportMode.TRANSIT, TransportMode.WALK],
        max_time=dt.timedelta(minutes=90),
    )
    times = [None] * len(points)
    for row in result.itertuples():
        if row.travel_time == row.travel_time:
            times[int(row.to_id)] = float(row.travel_time)
    output = {
        "origin": {"lat": args.lat, "lng": args.lng},
        "departure_singapore": args.departure.isoformat(),
        "grid": {"min_lat": 1.2, "min_lng": 103.6, "step": 0.0045, "rows": 67, "cols": 101, "minutes": times[:len(grid)]},
        "restaurants": [{"id": place.get("id"), "name": place["name"], "minutes": minutes} for place, minutes in zip(restaurants, times[len(grid):])],
    }
    with args.output.open("x") as file:
        json.dump(output, file, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
