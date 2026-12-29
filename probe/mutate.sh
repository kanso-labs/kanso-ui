#!/usr/bin/env bash
# Breaks the code on purpose, one change at a time, and runs the bar's tests.
F=src/hooks/travellingTitle.ts; X=src/components/app-bar/index.tsx; H=src/hooks/useFollowedScroll.ts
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
W="  waits: { opacity: 0, willChange: 'opacity' },"
STEP='    spans.swap = swap.to > swap.from ? swap : { from: start, to: swap.to }'
E1='calc(var(--app-bar-swap-from, ${LG_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${LG_TO})`,'
E2='var(--app-bar-swap-from, ${LG_FROM}) var(--app-bar-swap-to, ${LG_TO})`,'
case $1 in
1)
run nolayer $X "$W" "  waits: { opacity: 0 },"
run layerkept $X "  arrives: {
    opacity: 1," "  arrives: {
    willChange: 'opacity',
    opacity: 1,"
run layertransform $X "$W" "  waits: { opacity: 0, willChange: 'transform' },"
run layernotatall $X "$W" "  waits: { willChange: 'opacity' },";;
2)
run tinylength $H "$STEP" '    spans.swap = swap.to > swap.from ? swap : { from: swap.to - 0.001, to: swap.to }'
run halflength $H "$STEP" '    spans.swap = swap.to > swap.from ? swap : { from: (start + swap.to) / 2, to: swap.to }'
run stepfromzero $H "$STEP" '    spans.swap = swap.to > swap.from ? swap : { from: 0, to: swap.to }'
run nolength $H "$STEP" '    spans.swap = swap';;
3)
run offout $X "  from: { opacity: 1 }," "  from: { opacity: 1, outlineOffset: '0px' },"
run offin $X "  from: { opacity: 0 }," "  from: { opacity: 0, outlineOffset: '0px' },"
run offinend $X "  to: { opacity: 1 }," "  to: { opacity: 1, letterSpacing: '0' },"
run offmove $X "  to: { transform: 'var(--app-bar-travel, none)' }," "  to: { transform: 'var(--app-bar-travel, none)', outlineOffset: '1px' },";;
4)
run earlylgtitle $X "      [TIMELINES]: \`$E1" "      [TIMELINES]: \`$E2"
run earlylgheadline $X "$E1"' ${HEADLINE_MOVES}`,' "$E2"' ${HEADLINE_MOVES}`,'
run earlylgheadline2 $X 'calc(var(--app-bar-swap-from, ${LG_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${LG_TO}), ${HEADLINE_MOVES}`' 'var(--app-bar-swap-from, ${LG_FROM}) var(--app-bar-swap-to, ${LG_TO}), ${HEADLINE_MOVES}`'
run comes $H 'const COMES = 0.75' 'const COMES = 0.45';;
5)
for i in 1 2 3 4 5; do for f in travelling following action-label; do t whole-$i $f; done; done;;
esac
echo MUTATIONS DONE
