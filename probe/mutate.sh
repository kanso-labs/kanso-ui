#!/usr/bin/env bash
# Breaks the code on purpose, one change at a time, and runs the bar's tests.
F=src/hooks/travellingTitle.ts; X=src/components/app-bar/index.tsx; H=src/hooks/useFollowedScroll.ts
mkdir -p probe-out/mut
T() { timeout 240 npx vitest run --project unit src/components/app-bar/travelling.test.tsx > "probe-out/mut/$1.log" 2>&1; echo "MUT $1: $(sed 's/\x1b\[[0-9;]*m//g' "probe-out/mut/$1.log" | grep -E '^ *Tests ' )"; sed 's/\x1b\[[0-9;]*m//g' "probe-out/mut/$1.log" | grep -E '^ *(×|FAIL)' | sort -u | cut -c1-170 | head -4; }
run() { cp "$2" /tmp/backup; if python3 - "$2" "$3" "$4" <<'P'
import sys
f,a,b=sys.argv[1:]; s=open(f).read()
if a not in s: print('NOTFOUND',a); sys.exit(1)
open(f,'w').write(s.replace(a,b,1))
P
then T "$1"; fi; cp /tmp/backup "$2"; }
if [ "$1" = 1 ]; then
run subtitleearly $H "to: Math.max(subtitle.to, gone)" "to: subtitle.to"
run settleparts $H "(travel?.parts ?? fades.handover)" "fades.handover"
run lookstyle $H "looks.observe(bar, { attributeFilter: ['class', 'dir', 'style'] })" "looks.observe(bar, { attributeFilter: ['class', 'dir'] })"
fi
if [ "$1" = 2 ]; then
run loadlistener $H "document.head.addEventListener('load', look, { capture: true })" ""
run settlesub $H "Math.min(swap.from, subtitle?.from ?? swap.from)" "swap.from"
run goneclip $F "...(lines > 1 && {" "...(false && {"
fi
if [ "$1" = 3 ]; then
run partsize $H "sizes.observe(part, { box: 'border-box' })" "void part"
run facesheer $H ".concat(String(isSheer(bar)))" ""
run printhug $X "'var(--app-bar-hug, auto)', [PRINT]: 'auto'" "'var(--app-bar-hug, auto)'"
fi
echo MUTATIONS DONE
