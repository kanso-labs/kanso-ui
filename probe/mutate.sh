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
run unwatched $H "      sizes.observe(scroller)
      for" "      for"
run always $H "        ? scroller.clientWidth !== width" "        ? true"
run never $H "        ? scroller.clientWidth !== width" "        ? false"
run onlynarrower $H "        ? scroller.clientWidth !== width" "        ? scroller.clientWidth < width"
run onlywider $H "        ? scroller.clientWidth !== width" "        ? scroller.clientWidth > width";;
2)
run widthnotkept $H "    width = scroller.clientWidth
    // Reading" "    // Reading"
run borderbox $H "      sizes.observe(scroller)
      for" "      sizes.observe(scroller, { box: 'border-box' })
      for"
run nextunwatched $H "        sizes.observe(next)
" ""
run lastkept $H "        sizes.unobserve(scroller)
" ""
run offsetwidth $H "    width = scroller.clientWidth
    // Reading" "    width = (scroller as HTMLElement).offsetWidth
    // Reading";;
3)
run nowait $H "      entries.some(isSlot) ||
      entries.every(({ target }) => target === scroller)" "      entries.some(isSlot)"
run some $H "entries.every(({ target }) => target === scroller)" "entries.some(({ target }) => target === scroller)"
run anybar $H "    if (travels) {
      sizes.observe(scroller)" "    sizes.observe(scroller)
    if (travels) {"
run anynext $H "      if (travels) {
        sizes.unobserve(scroller)
        sizes.observe(next)
      }" "      sizes.unobserve(scroller)
      sizes.observe(next)"
run twoframes $H "      frame = requestAnimationFrame(remeasure)" "      frame = requestAnimationFrame(() => { frame = requestAnimationFrame(remeasure) })";;
4)
run comes45 $H 'const COMES = 0.75' 'const COMES = 0.45'
run comes60 $H 'const COMES = 0.75' 'const COMES = 0.6'
run comes90 $H 'const COMES = 0.75' 'const COMES = 0.9'
run comes1 $H 'const COMES = 0.75' 'const COMES = 1'
run offmove $X "  to: { transform: 'var(--app-bar-travel, none)' }," "  to: { transform: 'var(--app-bar-travel, none)', outlineOffset: '1px' },"
run offdock $X "  to: { translate: 'var(--app-bar-dock, none)' }," "  to: { translate: 'var(--app-bar-dock, none)', letterSpacing: '0' },"
;;
5)
for i in 1 2 3 4 5; do for f in travelling following action-label; do t whole-$i $f; done; done;;
esac
echo MUTATIONS DONE
