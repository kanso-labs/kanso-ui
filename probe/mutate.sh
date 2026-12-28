#!/usr/bin/env bash
# Breaks the code on purpose, one change at a time, and runs the bar's tests.
F=src/hooks/travellingTitle.ts; X=src/components/app-bar/index.tsx; H=src/hooks/useFollowedScroll.ts; A=src/hooks/useTitleArrival.ts
mkdir -p probe-out/mut
t() { timeout 330 npx vitest run --project unit "src/components/app-bar/$2.test.tsx" > "probe-out/mut/$1-$2.log" 2>&1; local c=$?; sed 's/\x1b\[[0-9;]*m//g' "probe-out/mut/$1-$2.log" > /tmp/l; echo "MUT $1 $2 exit $c: $(grep -E '^ *Tests ' /tmp/l)"; grep -E '^ *(×|FAIL)' /tmp/l | sort -u | cut -c1-190 | head -4; return $c; }
T() { t "$1" travelling || return; t "$1" following || return; t "$1" action-label || return; echo "UNCAUGHT $1"; }
run() { cp "$2" /tmp/backup; if python3 - "$2" "$3" "$4" <<'P'
import sys
f,a,b=sys.argv[1:]; s=open(f).read()
if a not in s: print('NOTFOUND',a); sys.exit(1)
open(f,'w').write(s.replace(a,b,1))
P
then T "$1"; fi; cp /tmp/backup "$2"; }
case $1 in
1)
run comes $H "const COMES = 0.75" "const COMES = 0.45"
run fades $H "const FADES = 0.25" "const FADES = 0.9"
run arrival $H "const LEAST_ARRIVAL = 2" "const LEAST_ARRIVAL = 0"
run lastline $H "                  lengthOf(own, 'line-height') * drawn || under.height," "                  under.height,";;
2)
run clearone $F "Math.max(early, Math.min(dock, past))" "early"
run cleardock $F "Math.max(early, Math.min(dock, past))" "dock"
run clearlines $H "places.lines > 1 ? within(way.spans.leave.to) : offset(way.clear)" "places.lines > 1 ? within(way.spans.leave.from) : offset(way.clear)"
run deepparts $F "Math.max(large.deep, lines > 1 ? 0 : lowest - large.baseline) / drawn" "large.deep / drawn";;
3)
run hangpixel $F "Math.max(0, out) / drawn + 1" "Math.max(0, out) / drawn"
run hangtop $F "above: hang(box.top - highest)" "above: 1"
run tall $F "Math.max(large.tall, large.baseline - highest) / drawn" "large.tall / drawn"
run hugfloor $F "Math.floor(places.box - places.width - 1)" "places.box - places.width - 1";;
4)
run cancel $H "bar.addEventListener('transitioncancel', onTurned)" ""
run leftbehind $H "bar.removeEventListener('transitionend', onTurned)" ""
run target $H "    if (target === bar) {
      look()
    }" "    look()"
run waits $H "(isWaiting && isAtEnd(seen, { from: start, to: start + range }))" "isWaiting";;
5)
run neverback $H "(isWaiting && isAtEnd(seen, { from: start, to: start + range }))" "false"
run partsmerged $H "        parts.push(change)" "        parts[0] = { from: Math.min(change.from, swap.from), to: Math.max(change.to, swap.to) }"
run partsnone $H "        parts.push(change)" ""
run facesmall $H "[headlineOf(head), ...copy.children]" "[headlineOf(head), copy.firstElementChild]";;
6)
run heldline $X "held && followed.heldCopyLine" "false"
run arrivalfirst $A "copy.getAnimations()" "(copy.firstElementChild?.getAnimations() ?? [])"
run stuckheld $H "        : last.isStuck
" "        : isEnding
"
run scaledtype $H "lengthOf(own, 'line-height') * drawn" "lengthOf(own, 'line-height')";;
7)
run handbase $H "from + limit - small.to" "from"
run leastclear $H "limit < clear + LEAST_ARRIVAL" "limit < clear"
run smalltop $F "(wordsOf(line).top - room.top) / drawn" "(line.getBoundingClientRect().top - room.top) / drawn"
run fadeclip $F "'--app-bar-fade-clip': 'text'" "'--app-bar-fade-clip': 'border-box'"
run hugalways $F "...(shift + places.box * scale.inline > places.edge && {" "...(true && {";;
esac
echo MUTATIONS DONE
