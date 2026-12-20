"""Export the current dataset in the format accepted by EVOLVE_DATASET."""
import argparse
import json
from pathlib import Path

from planner import DAY, DEPOT, START, END, fixture, stamp

parser = argparse.ArgumentParser()
parser.add_argument("output", type=Path)
args = parser.parse_args()
vehicles, deliveries, stations = fixture()
args.output.write_text(json.dumps({
    "planning_date": DAY, "depot": DEPOT, "shift_start": stamp(START), "shift_end": stamp(END),
    "vehicles": vehicles, "deliveries": deliveries, "stations": stations
}, indent=2), encoding="utf-8")
