# /// script
# requires-python = ">=3.12"
# dependencies = ["shapely>=2,<3"]
# ///
"""Validate completed transit-grid chunks and prepare static site data."""

import argparse
import base64
import hashlib
import json
import shutil
from pathlib import Path

from shapely.geometry import box, shape
from shapely.ops import unary_union


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input-dir", required=True, type=Path)
    parser.add_argument("--boundary", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    args = parser.parse_args()
    metadata = json.loads((args.input_dir / "manifest.json").read_text())
    count = metadata["rows"] * metadata["cols"]
    if metadata["format"] != 1 or count != 6767:
        parser.error("unsupported input grid")
    chunks = []
    for start in range(0, count, 50):
        end = min(start + 50, count)
        path = args.input_dir / f"{start:04d}-{end:04d}.bin"
        if not path.is_file() or path.stat().st_size != (end - start) * count:
            parser.error(f"missing or incomplete chunk: {path.name}")
        chunks.append(path)
    boundary_bytes = args.boundary.read_bytes()
    features = json.loads(boundary_bytes)["features"]
    land = unary_union([shape(feature["geometry"]) for feature in features])
    if land.is_empty or not land.is_valid:
        parser.error("boundary must contain valid land polygons")
    step = metadata["step"]
    mask = bytearray()
    for cell in range(count):
        lat = metadata["min_lat"] + (cell // metadata["cols"]) * step
        lng = metadata["min_lng"] + (cell % metadata["cols"]) * step
        mask.append(int(land.intersects(box(lng - step / 2, lat - step / 2, lng + step / 2, lat + step / 2))))
    if sum(mask) < 100:
        parser.error("boundary does not cover enough of the grid")
    metadata["land_mask"] = base64.b64encode(mask).decode("ascii")
    metadata["land_boundary_sha256"] = hashlib.sha256(boundary_bytes).hexdigest()
    args.output_dir.mkdir(parents=True, exist_ok=False)
    for chunk in chunks:
        shutil.copyfile(chunk, args.output_dir / chunk.name)
    (args.output_dir / "manifest.json").write_text(json.dumps(metadata, separators=(",", ":")))
    print(f"prepared {len(chunks)} chunks; {sum(mask)} grid cells intersect the boundary")


if __name__ == "__main__":
    main()
