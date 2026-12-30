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
run ends-on-document $H 'root instanceof ShadowRoot ? root : document' 'document'
run page-not-told-apart $H '(target === page || target.contains(bar))' 'target.contains(bar)'
run page-not-watched $H '      sizes.observe(page)
' ''
run ends-of-anything $H '      target.contains(bar) &&
' ''
run ends-not-heard $H '      askAgain()
    }
  }' '    }
  }'
run ends-left-at-end $H '        home.removeEventListener(type, onEnded, { capture: true })
' ''
run no-animationcancel $H '  '\''animationcancel'\'',
' '';;
2)
run no-animationend $H '  '\''animationend'\'',
' ''
run no-transitioncancel $H '  '\''transitioncancel'\'',
' ''
run no-transitionend $H '  '\''transitionend'\'',
' ''
run place-kept-in-settle $H '    place = undefined
    const { fades' '    const { fades'
run place-kept-in-scroll $H '      place = undefined
' ''
run place-not-taken $H '    place = travels ? placeOf(bar, scroller) : undefined
    changes' '    changes'
run nothing-is-harmless $H '/^(?:background.*|border.*radius|boxShadow|clipPath|.*color|composite|computedOffset|easing|.*filter|offset|opacity|outline.*|textShadow|visibility|(?:webkit)?mask.*)$/iu' '/^$/u';;
3)
run all-is-harmless $H '/^(?:background.*|border.*radius|boxShadow|clipPath|.*color|composite|computedOffset|easing|.*filter|offset|opacity|outline.*|textShadow|visibility|(?:webkit)?mask.*)$/iu' '/^/u'
run old-harmless-list $H '/^(?:background.*|border.*radius|boxShadow|clipPath|.*color|composite|computedOffset|easing|.*filter|offset|opacity|outline.*|textShadow|visibility|(?:webkit)?mask.*)$/iu' '/^(?:background.*|boxShadow|.*color|composite|computedOffset|easing|.*filter|offset|opacity|visibility)$/iu'
run paused-carries $H '    playState === '\''running'\'' &&
' ''
run any-timeline-carries $H 'if (animation.timeline === document.timeline) {' 'if (animation) {'
run bar-itself-not-looked-at $H '    let node: Element | null = bar;' '    let node: Element | null = bar.parentElement;'
run never-carried $H '!animationsAround(bar).some(mayCarry))' 'true)'
run carried-though-unmoved $H '      (!isMoved ||' '      (false ||';;
4)
run gives-up-at-once $H 'const MOVES_FOR = 2000' 'const MOVES_FOR = 0'
run gives-up-soon $H 'const MOVES_FOR = 2000' 'const MOVES_FOR = 700'
run gives-up-late $H 'const MOVES_FOR = 2000' 'const MOVES_FOR = 4000'
run stands-for-ever $H 'const STANDS_FOR = 500' 'const STANDS_FOR = Infinity'
run stands-short $H 'const STANDS_FOR = 500' 'const STANDS_FOR = 100'
run stands-long $H 'const STANDS_FOR = 500' 'const STANDS_FOR = 1500'
run since-not-begun-again $H '    if (!isStill || since === 0) {' '    if (since === 0) {';;
5)
run since-not-reset $H '    since = 0
    began = 0' '    began = 0'
run began-not-reset $H '    since = 0
    began = 0' '    since = 0'
run drift-is-still $H '      last = isStill ? last : next' '      last = next'
run last-kept $H '    last = undefined
    since = 0' '    since = 0'
run owed-not-set $H '        isOwed = true
' ''
run owed-kept $H '    isOwed = false
    last' '    last'
run owed-always $H '(isAtRest || isOwed)' '(isAtRest || true)';;
6)
run owed-not-looked-at $H '(isAtRest || isOwed)' 'isAtRest'
run given-up-not-kept $H '    isGivenUp = !isAtRest
' ''
run always-whole $H '    const answers = isMoved && (' '    const answers = ('
run not-heard $H '    hear()
    if (answers)' '    if (answers)'
run heard-each-time $H 'if (!heard.has(animation)) {' 'if (animation) {'
run no-cancel $H "['cancel', 'finish', 'remove']" "['finish', 'remove']"
run heard-after-unmount $H '    hearing.abort()
' '';;
7)
run width-waits-for-quiet $H '        waits = 0
        isGivenUp = false
        ask(at)' '        ask(at)'
run width-leaves-quiet $H '        clearTimeout(quiet)
        waits = 0
        isGivenUp' '        isGivenUp'
run width-leaves-waits $H '        waits = 0
        isGivenUp = false
        ask(at)' '        isGivenUp = false
        ask(at)'
run quiet-without-ceiling $H 'Math.min(STILL, waits + MOVES_FOR - now)' 'STILL'
run quiet-at-once $H 'Math.min(STILL, waits + MOVES_FOR - now)' '0'
run waits-not-reset $H '    clearTimeout(quiet)
    waits = 0
    isGivenUp = false
    ask()' '    clearTimeout(quiet)
    isGivenUp = false
    ask()'
run given-up-for-ever $H '    isGivenUp = false
    ask()' '    ask()';;
8)
run quiet-not-put-off $H '      clearTimeout(quiet)
      quiet = setTimeout' '      quiet = setTimeout'
run quiet-left-at-end $H '    clearTimeout(quiet)
    hearing' '    hearing'
run move-left-at-end $H '    cancelAnimationFrame(move)
    clearTimeout(quiet)
    hearing' '    clearTimeout(quiet)
    hearing'
run ask-while-moving $H '} else if (move === 0) {' '} else {'
run place-in-frame-not-given $H '        ask(at)' '        ask()'
run place-always-asked $H '        !isSamePlace(place, at, 1)' '        true'
run place-never-asked $H '        !isSamePlace(place, at, 1)' '        false';;
9)
run tight-place $H '!isSamePlace(place, next, 1)' '!isSamePlace(place, next)'
run read-though-moving $H 'move === 0 ? placeOf(bar, scroller) : undefined' 'placeOf(bar, scroller)'
run styles-unminded $H '    if (mayMove) {
      ask()' '    if (false) {
      ask()'
run own-style-minded $H '        !(target === bar && attributeName === '\''style'\''),' '        true,'
run across-not-compared $H '    Math.abs(one.across - other.across) <= 0.01 &&
' ''
run tall-not-compared $H '    Math.abs(one.tall - other.tall) <= 0.01 &&
' ''
run down-not-compared $H 'Math.abs(one.down - other.down) <= down' '(down > -1)';;
10)
run gone-bar-minded $H '        (bar.isConnected &&' '        (true &&';;
11)
run no-finish $H "['cancel', 'finish', 'remove']" "['cancel', 'remove']"
run no-remove $H "['cancel', 'finish', 'remove']" "['cancel', 'finish']"
run heard-only-as-measured $H '    hear()
    if (answers) {
' '    if (answers) {
      hear()
'
run heard-as-it-is-written $H '    hear()
    if (answers) {
      remeasure()
    }' '    if (answers) {
      remeasure()
    }
    hear()'
run heard-once $H '{ signal: hearing.signal }' '{ once: true, signal: hearing.signal }'
run heard-while-it-runs $H 'if (!heard.has(animation)) {' "if (!heard.has(animation) && animation.playState === 'running') {"
run heard-not-over $H 'if (!heard.has(animation)) {' "if (!heard.has(animation) && animation.playState !== 'finished') {";;
12)
run heard-if-it-moves $H 'if (!heard.has(animation)) {' 'if (!heard.has(animation) && mayCarry(animation)) {'
run heard-at-own-root $H 'root instanceof ShadowRoot ? root : document' 'root'
run ask-not-askagain $H 'addEventListener(type, askAgain,' 'addEventListener(type, () => ask(),'
run ends-not-at-all $H 'home.addEventListener(type, onEnded' 'home.addEventListener(type + 1, onEnded';;
13)
run scroll-end-always $H '(place !== undefined || !isOnScroll(event, target))' 'true'
run scroll-end-never $H '(place !== undefined || !isOnScroll(event, target))' '!isOnScroll(event, target)'
run no-end-without-place $H '(place !== undefined || !isOnScroll(event, target))' 'place !== undefined'
run pseudo-not-read $H 'getComputedStyle(target, event.pseudoElement)' 'getComputedStyle(target)'
run transition-left-out $H 'if (!(event instanceof AnimationEvent)) {
    return false' 'if (!(event instanceof AnimationEvent)) {
    return true'
run clock-one-left-out $H '!own.some(' '!own.every('
run gone-left-out $H 'own.length > 0 &&' 'true &&'
run list-not-cycled $H 'timelines[at % timelines.length]' 'timelines[at]'
run name-not-matched $H 'name === event.animationName' 'true';;
remedy)
cp $H /tmp/head; cp src/hooks/useFollowedScrollLast.ts $H
for i in 1 2 3; do for f in travelling following action-label; do t remedy-$i $f; done; done; cp /tmp/head $H;;
whole)
for i in 1 2 3 4 5; do for f in travelling following action-label; do t whole-$i $f; done; done;;
esac
echo MUTATIONS DONE
