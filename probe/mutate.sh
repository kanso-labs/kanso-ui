#!/usr/bin/env bash
# Breaks the code on purpose, one change at a time, and runs the bar's tests.
X=src/components/app-bar/index.tsx; H=src/hooks/useFollowedScroll.ts
mkdir -p probe-out/mut
t() { timeout 330 npx vitest run --project unit "src/components/app-bar/$2.test.tsx" > "probe-out/mut/$1-$2.log" 2>&1; local c=$?; sed 's/\x1b\[[0-9;]*m//g' "probe-out/mut/$1-$2.log" > /tmp/l; echo "MUT $1 $2 exit $c: $(grep -E '^ *Tests ' /tmp/l)"; grep -E '^ *(×|FAIL)' /tmp/l | sort -u | cut -c1-190 | head -8; return $c; }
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
run ends-only-on-document $H "new Set<Node>([bar.getRootNode(), document])" "new Set<Node>([document])"
run ends-only-on-root $H "new Set<Node>([bar.getRootNode(), document])" "new Set<Node>([bar.getRootNode()])"
run page-not-told-apart $H "(target === page || target.contains(bar))" "target.contains(bar)"
run page-not-watched $H "      sizes.observe(page)
" ""
run ends-of-anything $H "target instanceof Element && target.contains(bar)" "target instanceof Element"
run ends-not-heard $H "      askAgain()
    }
  }" "    }
  }";;
2)
run never-carried $H "isStill && !(isMoved && isCarried(bar))" "isStill"
run carried-though-unmoved $H "isStill && !(isMoved && isCarried(bar))" "isStill && !isCarried(bar)"
run at-first-frame $H "const isStill = last !== undefined && isSamePlace(last, next)" "const isStill = last === undefined || isSamePlace(last, next)"
run always-whole $H "      if (isMoved) {
        remeasure()
      }" "      remeasure()"
run gives-up-at-once $H "const MOVES_FOR = 2000" "const MOVES_FOR = 0"
run never-gives-up $H "const MOVES_FOR = 2000" "const MOVES_FOR = Infinity";;
3)
run gives-up-soon $H "const MOVES_FOR = 2000" "const MOVES_FOR = 700"
run given-up-for-ever $H "    isGivenUp = false
    ask()" "    ask()"
run given-up-not-kept $H "      isGivenUp = true" "      isGivenUp = false"
run began-not-reset-still $H "      began = 0
      if (isMoved) {" "      if (isMoved) {"
run began-not-reset-up $H "      began = 0
      isGivenUp = true" "      isGivenUp = true"
run quiet-at-once $H "quiet = setTimeout(askAgain, STILL)" "quiet = setTimeout(askAgain, 0)";;
4)
run quiet-never $H "      quiet = setTimeout(askAgain, STILL)
" ""
run quiet-not-put-off $H "      clearTimeout(quiet)
      quiet = setTimeout" "      quiet = setTimeout"
run quiet-left-at-end $H "    clearTimeout(quiet)
    bar.removeEventListener('focusin'" "    bar.removeEventListener('focusin'"
run move-left-at-end $H "    cancelAnimationFrame(move)
    clearTimeout(quiet)
    bar" "    clearTimeout(quiet)
    bar"
run ends-left-at-end $H "          home.removeEventListener(type, onEnded, { capture: true })
" ""
run ask-while-moving $H "} else if (move === 0) {" "} else {";;
5)
run no-animationcancel $H "  'animationcancel',
" ""
run no-animationend $H "  'animationend',
" ""
run no-transitioncancel $H "  'transitioncancel',
  'transitionend',
] as const" "  'transitionend',
] as const"
run no-transitionend $H "  'transitionend',
] as const" "] as const"
run place-kept-in-settle $H "    place = undefined
    const { fades" "    const { fades"
run place-kept-in-scroll $H "      place = undefined
" "";;
6)
run place-not-taken $H "    place = travels ? placeOf(bar, scroller) : undefined
    changes" "    changes"
run nothing-is-harmless $H "/^(?:background.*|boxShadow|.*color|composite|computedOffset|easing|.*filter|offset|opacity|visibility)\$/iu" "/^\$/u"
run all-is-harmless $H "/^(?:background.*|boxShadow|.*color|composite|computedOffset|easing|.*filter|offset|opacity|visibility)\$/iu" "/^/u"
run place-in-frame-not-given $H "        ask(at)" "        ask()"
run place-always-asked $H "        !isSamePlace(place, at, 1)" "        true"
run place-never-asked $H "        !isSamePlace(place, at, 1)" "        false";;
7)
run tight-place $H "!isSamePlace(place, next, 1)" "!isSamePlace(place, next)"
run read-though-moving $H "isGivenUp || move !== 0 ? undefined" "false ? undefined"
run styles-unminded $H "    if (mayMove) {
      ask()" "    if (false) {
      ask()"
run own-style-minded $H "        !(target === bar && attributeName === 'style')," "        true,"
run across-not-compared $H "    Math.abs(one.across - other.across) <= 0.01 &&
" "";;
9)
run tall-not-compared $H "    Math.abs(one.tall - other.tall) <= 0.01 &&
" ""
run down-not-compared $H "Math.abs(one.down - other.down) <= down" "(down > -1)"
run paused-carries $H "          playState === 'running' &&
" ""
run any-timeline-carries $H "          timeline === document.timeline &&
" ""
run bar-itself-not-looked-at $H "    let node: Element | null = bar;" "    let node: Element | null = bar.parentElement;"
run gone-bar-minded $H "        (bar.isConnected &&" "        (true &&";;
8)
for i in 1 2 3 4 5; do for f in travelling following action-label; do t whole-$i $f; done; done;;
esac
echo MUTATIONS DONE
