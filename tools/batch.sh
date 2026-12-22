#!/bin/bash
# One measuring round: three simulators side by side on a frozen copy of the code.
#   bash tools/batch.sh <name> <seconds>
set -e; N=$1; S=${2:-240}; D=.tmp/$N; mkdir -p $D/tools; cp -r src package.json $D/; cp tools/sim.js $D/tools/
cd $D
node tools/sim.js --mode siege --n 5000 --sec $S --skill medium --diff hard --seed 100000 ${SIEGE:-} --out s1.json &
node tools/sim.js --mode siege --n 5000 --sec $S --skill hard --diff hard --seed 200000 ${SIEGE:-} --out s2.json &
node tools/sim.js --mode arena --n 5000 --sec $S --skill medium --seed 300000 ${ARENA:-} --out a1.json &
wait
