#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
python3 -B -m unittest discover -s tests -v
(cd reporting && python3 -B -m unittest discover -s tests -v)
sh reporting/demo.sh
