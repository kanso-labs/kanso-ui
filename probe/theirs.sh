#!/usr/bin/env bash
# Their page of moving columns, with their waits and with mine, for this head and for 0.74.4.
npx playwright install chromium > /dev/null 2>&1
cp theirs/rest.stories.txt src/components/app-bar/rest.stories.tsx
cp src/hooks/useFollowedScroll.ts /tmp/new.ts
for tree in last-release this-head; do
  [ $tree = last-release ] && cp src/hooks/useFollowedScrollPrev.ts src/hooks/useFollowedScroll.ts || cp /tmp/new.ts src/hooks/useFollowedScroll.ts
  (npx storybook dev -p 6006 --ci > probe-out/sb-$tree.txt 2>&1 &)
  timeout 240 bash -c 'until curl -sf localhost:6006/index.json > /dev/null; do sleep 2; done'
  curl -sf 'localhost:6006/iframe.html?viewMode=story&id=navigation-rest--all' > /dev/null; sleep 15
  for v in "" "PRE=1" "LATE=400" "PRE=1 LATE=400"; do echo "THEIRS $1 $tree [$v]"; env $v node theirs/moves.mjs $tree $1 2>&1 | grep -v ^ROW; done
  pkill -f 'storybook' ; sleep 5
done
