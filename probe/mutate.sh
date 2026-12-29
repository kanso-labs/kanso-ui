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
run ancestors-not-observed $H "        sizes.observe(parent)
" ""
run scroller-only $H "        sizes.observe(parent)
" "        if (parent === scroller) { sizes.observe(parent) }
"
run up-to-scroller $H "        sizes.observe(parent)
" "        if (scroller.contains(parent)) { sizes.observe(parent) }
"
run any-headline $H "      if (travels) {
        sizes.observe(parent)
        looks" "      sizes.observe(parent)
      if (travels) {
        looks";;
2)
run always-another-width $H "    return contentRect.width === last" "    return false && contentRect.width === last"
run never-another-width $H "    return contentRect.width === last" "    return true || contentRect.width === last"
run width-not-kept $H "    widths.set(target, contentRect.width)" "    if (last === undefined) { widths.set(target, contentRect.width) }"
run height-too $H "    widths.set(target, contentRect.width)
    return contentRect.width === last" "    widths.set(target, contentRect.width + contentRect.height)
    return contentRect.width + contentRect.height === last";;
3)
run left-not-compared $H "    if (bar.getBoundingClientRect().left !== track.left) {" "    if (true) {"
run never-moved $H "    if (bar.getBoundingClientRect().left !== track.left) {" "    if (false) {"
run some-around $H "entries.every(isAround)" "entries.some(isAround)"
run measured-at-once $H "      cancelAnimationFrame(move)
      move = requestAnimationFrame(onMoved)
      return" "      onMoved()
      return";;
4)
run width-two-frames $H "      cancelAnimationFrame(move)
      move = requestAnimationFrame(onMoved)" "      cancelAnimationFrame(move)
      move = requestAnimationFrame(() => { move = requestAnimationFrame(onMoved) })"
run style-one-frame $H "      move = requestAnimationFrame(() => {
        move = requestAnimationFrame(onMoved)
      })" "      move = requestAnimationFrame(onMoved)"
run style-no-frame $H "      move = requestAnimationFrame(() => {
        move = requestAnimationFrame(onMoved)
      })" "      onMoved()"
run style-unminded $H "    if (mayMove && move === 0) {" "    if (false) {";;
5)
run own-style-minded $H "        !(target === bar && attributeName === 'style')," "        true,"
run anything-minded $H "        attributeName !== null &&
        !(target" "        !(target"
run asks-again-each-change $H "    if (mayMove && move === 0) {" "    if (mayMove) {"
run width-not-cancelled $H "      cancelAnimationFrame(move)
      move = requestAnimationFrame(onMoved)
      return" "      move = requestAnimationFrame(onMoved)
      return";;
6)
run left-behind $H "        (bar.isConnected &&
          Array.from(removedNodes).some((node) => node.contains(bar)))," "        false,"
run gone-bar-minded $H "        (bar.isConnected &&
          Array" "        (true &&
          Array"
run move-not-cancelled $H "    cancelAnimationFrame(move)
    bar.removeEventListener" "    bar.removeEventListener"
run move-not-zeroed $H "    move = 0
    if (bar" "    if (bar"
run move-not-watched-again $H "    watch()
    return true" "    return true";;
7)
run left-of-the-row $H "  const { left, top } = bar.getBoundingClientRect()" "  const { top } = bar.getBoundingClientRect(), left = 0"
run waits-for-rest $H "  let move = 0
  const onMoved = () => {
    move = 0
" "  let move = 0
  let was = track.left
  const onMoved = () => {
    move = 0
    const now = bar.getBoundingClientRect().left
    if (now !== was) { was = now; move = requestAnimationFrame(onMoved); return }
"
run offdock $X "  to: { translate: 'var(--app-bar-dock, none)' }," "  to: { translate: 'var(--app-bar-dock, none)', outlineOffset: '1px' },";;
8)
for i in 1 2 3 4 5; do for f in travelling following action-label; do t whole-$i $f; done; done;;
esac
echo MUTATIONS DONE
