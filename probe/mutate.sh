#!/usr/bin/env bash
# Breaks the code on purpose, one change at a time, and runs the bar's tests.
F=src/hooks/travellingTitle.ts; X=src/components/app-bar/index.tsx; H=src/hooks/useFollowedScroll.ts; A=src/hooks/useTitleArrival.ts
mkdir -p probe-out/mut
t() { timeout 330 npx vitest run --project unit "src/components/app-bar/$2.test.tsx" > "probe-out/mut/$1-$2.log" 2>&1; local c=$?; sed 's/\x1b\[[0-9;]*m//g' "probe-out/mut/$1-$2.log" > /tmp/l; echo "MUT $1 $2 exit $c: $(grep -E '^ *Tests ' /tmp/l)"; grep -E '^ *(×|FAIL)' /tmp/l | sort -u | cut -c1-190 | head -3; return $c; }
T() { t "$1" travelling || return; t "$1" following || return; t "$1" action-label || return; echo "UNCAUGHT $1"; }
run() { cp "$2" /tmp/backup; if python3 - "$2" "$3" "$4" <<'P'
import sys
f,a,b=sys.argv[1:]; s=open(f).read()
if a not in s: print('NOTFOUND',a); sys.exit(1)
open(f,'w').write(s.replace(a,b,1))
P
then T "$1"; fi; cp /tmp/backup "$2"; }
STEP='    spans.swap = swap.to > swap.from ? swap : { from: start, to: swap.to }'
case $1 in
1)
run nolength $H "$STEP" '    spans.swap = swap'
run stepfromzero $H "$STEP" '    spans.swap = swap.to > swap.from ? swap : { from: 0, to: swap.to }'
run tinylength $H "$STEP" '    spans.swap = swap.to > swap.from ? swap : { from: swap.to - 0.001, to: swap.to }'
run steplate $H "$STEP" '    spans.swap = swap.to > swap.from ? swap : { from: start, to: swap.to + 2 }';;
2)
run nopace $F "      ...(!isOther && { '--app-bar-swap-pace': 'steps(1)' })," ''
run paceall $F "      ...(!isOther && { '--app-bar-swap-pace': 'steps(1)' })," "      '--app-bar-swap-pace': 'steps(1)',"
run pacestart $F "'steps(1)'" "'steps(1, start)'"
run pacetwo $F "'steps(1)'" "'steps(2, jump-none)'";;
3)
run paceheadline $X '`${SWAP_PACE}, ${TRAVEL_EASING}, linear`' '`linear, ${TRAVEL_EASING}, linear`'
run pacetitlemd $X 'var(--app-bar-swap-to, ${MD_TO})`,
    },
    animationTimingFunction: { default: null, [TIMELINES]: SWAP_PACE },' 'var(--app-bar-swap-to, ${MD_TO})`,
    },
    animationTimingFunction: { default: null, [TIMELINES]: '"'linear'"' },'
run pacetitlelg $X 'var(--app-bar-swap-to, ${LG_TO})`,
    },
    animationTimingFunction: { default: null, [TIMELINES]: SWAP_PACE },' 'var(--app-bar-swap-to, ${LG_TO})`,
    },
    animationTimingFunction: { default: null, [TIMELINES]: '"'linear'"' },'
run paceleft $F "  '--app-bar-swap-pace',
" '';;
4)
run noearly $H "  '--app-bar-swap-early': '1px',
" ''
run earlyheadline $X '[TIMELINES]: `calc(var(--app-bar-swap-from, ${MD_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${MD_TO})`,' '[TIMELINES]: `var(--app-bar-swap-from, ${MD_FROM}) var(--app-bar-swap-to, ${MD_TO})`,'
run earlylg $X '[TIMELINES]: `calc(var(--app-bar-swap-from, ${LG_FROM}) - var(--app-bar-swap-early, 0px)) var(--app-bar-swap-to, ${LG_TO})`,' '[TIMELINES]: `var(--app-bar-swap-from, ${LG_FROM}) var(--app-bar-swap-to, ${LG_TO})`,'
run earlykept $H "const UNMOVED: Record<string, string> = { '--app-bar-still': 'none' }" "const UNMOVED: Record<string, string> = {}";;
5)
run screenpixel $H '  return [place, place * window.devicePixelRatio].some(' '  return [place].some('
run endany $H '    (isEnding && now >= limit - 1)
' '    now >= limit - 1
'
run stillstart $H 'scroller.scrollTop <= start)' 'scroller.scrollTop <= 0)'
run goneat $H 'scroller.scrollTop >= travel.swap.to - 0.5' 'scroller.scrollTop >= travel.swap.to + 6';;
6)
run lgfoot $X '      [TIMELINES]: `var(--app-bar-subtitle-from, ${LG_FROM}) var(--app-bar-subtitle-to, ${LG_TO})`,' '      [TIMELINES]: `${LG_FROM} ${LG_TO}`,'
run lgsmall $X '      [TIMELINES]: `var(--app-bar-small-from, ${LG_FROM}) var(--app-bar-small-to, ${LG_TO})`,' '      [TIMELINES]: `${LG_FROM} ${LG_TO}`,'
run handkeeps $H '    for (const name of Object.keys(last)) {
      bar.style.removeProperty(name)
    }' ''
run stillalways $H '      isBetween && (travel === undefined || scroller.scrollTop <= start)' '      isBetween';;
7)
run offcompositor $X "const fadeOut = stylex.keyframes({
  from: { opacity: 1 }," "const fadeOut = stylex.keyframes({
  from: { opacity: 1, outlineOffset: '0px' },"
run importantopacity $X '  root: { '"'--app-bar-fade-paper'"': '"'transparent'"' },' '  root: { '"'--app-bar-fade-paper'"': '"'transparent'"', '"'--app-bar-swap-pace'"': '"'steps(1)'"' },'
run comes $H 'const COMES = 0.75' 'const COMES = 0.45'
run goneone $H 'scroller.scrollTop >= travel.swap.to - 0.5' 'scroller.scrollTop >= travel.swap.to + 1.2';;
esac
echo MUTATIONS DONE
