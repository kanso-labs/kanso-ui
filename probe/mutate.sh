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
timeout 600 npx vitest run --project unit src/components/app-bar src/hooks > probe-out/mut/base-all.log 2>&1; sed 's/\x1b\[[0-9;]*m//g' probe-out/mut/base-all.log | grep -E '^ *(Tests|Test Files|×|FAIL|Duration)'
T base
run patchhidden $F "'--app-bar-fade-shown': 'visible'" "'--app-bar-fade-shown': 'hidden'"
run patchlate $F "'--app-bar-fade-at': \`\${fades}px\`" "'--app-bar-fade-at': \`\${fades + 60}px\`"
run patchhard $F "const SOFT = 24" "const SOFT = 0"
run patchcolour $F "'--app-bar-fade-paper': 'initial'" "'--app-bar-fade-paper': 'transparent'"
run patchclip $F "'--app-bar-fade-clip': 'text'" "'--app-bar-fade-clip': 'border-box'"
run patchheld $X "    '::after': { opacity: '0 !important' }," ""
run sheer $F " || (spills && places.isSheer)" ""
run toowide $F " || isTooWide" ""
run hug $F "box > places.edge &&" "false &&"
run hugalways $F "box > places.edge &&" "true &&"
run same $F "const SAME = 3" "const SAME = 300"
run sameplace $F "(here.bottom - large.baseline) * block -" "0 * block +"
run crosses $F "Math.min(range, crosses)" "range"
run easing $X "cubic-bezier(0.49, 0.833, 0.85, 1)" "linear"
run stuck $H "const travel = isStuck ? undefined : way" "const travel = way"
run leastseen $H "const LEAST_SEEN = 1 / 3" "const LEAST_SEEN = 0"
run subtitleearly $H "to: Math.max(subtitle.to, gone)" "to: subtitle.to"
run loadlistener $H "document.head.addEventListener('load', look, { capture: true })" ""
run partsize $H "sizes.observe(part, { box: 'border-box' })" "void part"
run settleparts $H "(travel?.parts ?? fades.handover)" "fades.handover"
run settlesub $H "Math.min(swap.from, subtitle?.from ?? swap.from)" "swap.from"
run facesheer $H ".concat(String(isSheer(bar)))" ""
run lookstyle $H "looks.observe(bar, { attributeFilter: ['class', 'dir', 'style'] })" "looks.observe(bar, { attributeFilter: ['class', 'dir'] })"
run goneclip $F "...(lines > 1 && {" "...(false && {"
run printhug $X "'var(--app-bar-hug, auto)', [PRINT]: 'auto'" "'var(--app-bar-hug, auto)'"
git diff --stat -- src/hooks src/components/app-bar
echo MUTATIONS DONE
