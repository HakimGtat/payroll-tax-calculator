#!/bin/sh
# Compiles PAYCALC to cobol/bin/paycalc. Needs GnuCOBOL (cobc).
set -e
cd "$(dirname "$0")"
mkdir -p bin
cobc -x -Wall -I copybooks -o bin/paycalc PAYCALC.cbl
echo "Built cobol/bin/paycalc"
