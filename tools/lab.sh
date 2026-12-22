#!/bin/bash
# Card and pair labs on a frozen copy of the code: bash tools/lab.sh <name of a batch folder> [card reps] [pair reps]
D=.tmp/$1; mkdir -p $D/tools; [ -d $D/src ] || cp -r src package.json $D/; cp tools/lab.js $D/tools/; cd $D
for i in 1 2 3; do node tools/lab.js cards lc$i.json $i/3 ${2:-24} & done; wait
for i in 1 2 3; do node tools/lab.js pairs lp$i.json $i/3 ${3:-3} & done; wait
