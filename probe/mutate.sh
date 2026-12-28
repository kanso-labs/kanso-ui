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
run steplate $F '    to: isOther ? Math.min(last, dock + CROSSING) : dock,
  }' '    to: isOther ? Math.min(last, dock + CROSSING) : dock + 2,
  }'
run screenpixel $H '  return [place, place * window.devicePixelRatio].some(' '  return [place].some('
run endany $H '    (isEnding && now >= limit - 1)
' '    now >= limit - 1
'
run partsnone $H '        parts.push(change)' '';;
2)
run stepmoved $F '    from: dock,
    to: isOther ? Math.min(last, dock + CROSSING) : dock,' '    from: isOther ? dock : dock + 3,
    to: isOther ? Math.min(last, dock + CROSSING) : dock + 3,'
run stillstart $H '      isBetween && (travel === undefined || scroller.scrollTop <= start)' '      isBetween && (travel === undefined || scroller.scrollTop <= 0)'
run goneat $H 'scroller.scrollTop >= travel.swap.to - 0.5' 'scroller.scrollTop >= travel.swap.to + 6'
run scaledtype $H 'lengthOf(own, '\''line-height'\'') * drawn' 'lengthOf(own, '\''line-height'\'')';;
3)
run stepearly $F '    from: dock,
    to: isOther ? Math.min(last, dock + CROSSING) : dock,' '    from: isOther ? dock : dock - 2,
    to: isOther ? Math.min(last, dock + CROSSING) : dock - 2,'
run stillforever $H '      isBetween && (travel === undefined || scroller.scrollTop <= start)' '      isBetween'
run goneearly $H 'scroller.scrollTop >= travel.swap.to - 0.5' 'scroller.scrollTop >= travel.swap.to - 12'
run comes $H 'const COMES = 0.75' 'const COMES = 0.45';;
4)
run stepalways $F 'to: isOther ? Math.min(last, dock + CROSSING) : dock,' 'to: dock,'
run stilltravel $H '      isBetween && (travel === undefined || scroller.scrollTop <= start)' '      isBetween && scroller.scrollTop <= start'
run stuckheld $H '        : last.isStuck
' '        : isEnding
'
run leastclear $H 'limit < clear + LEAST_ARRIVAL' 'limit < clear';;
5)
run crossing $F 'const CROSSING = 16' 'const CROSSING = 6'
run stillone $X 'var(--app-bar-still, ${travel}), var(--app-bar-still, ${dock})' 'var(--app-bar-still, ${travel}), ${dock}'
run lastline $H '                  lengthOf(own, '\''line-height'\'') * drawn || under.height,' '                  under.height,'
run clearone $F 'Math.max(early, Math.min(dock, past))' 'early';;
6)
run heldtitle $X '                        standsIn && followed.heldCopyLine,
' ''
run laidout $H '  const box = laidOut(headline, () => headline.getBoundingClientRect())' '  const box = headline.getBoundingClientRect()'
run clearlines $H 'places.lines > 1 ? swap.to : offset(way.clear)' 'places.lines > 1 ? swap.from : offset(way.clear)';;
7)
run stays $X '  stays: { opacity: '\''1 !important'\'' },' '  stays: {},'
run before $H '    [before, now].some((at) => isAtEnd(at, { from: start, to: end })) ||' '    [now].some((at) => isAtEnd(at, { from: start, to: end })) ||'
run deepparts $F 'Math.max(large.deep, lines > 1 ? 0 : lowest - large.baseline) / drawn' 'large.deep / drawn';;
8)
run betweennever $H '    isBetween: isBetweenPixels(box.left),' '    isBetween: false,'
run pagesend $H '    (isEnding && now >= limit - 1)
' '    false
'
run cancel $H 'bar.addEventListener('\''transitioncancel'\'', onTurned)' '';;
9)
run betweenalways $H '    isBetween: isBetweenPixels(box.left),' '    isBetween: true,'
run waitsend $H '        (seen >= limit - 1 ||
          isAtEnd(seen, { from: start, to: start + range })))' '        isAtEnd(seen, { from: start, to: start + range }))'
run facesmall $H '[headlineOf(head), ...copy.children]' '[headlineOf(head), copy.firstElementChild]';;
esac
echo MUTATIONS DONE
