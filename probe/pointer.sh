#!/usr/bin/env bash
# Is it a pointer left over a button that failed the four older pictures?
T=src/components/app-bar/travelling.test.tsx
mkdir -p probe-out
hover() { python3 - "$T" <<'P'
import sys
f=sys.argv[1]; s=open(f).read()
a="describe('the way to the top bar', () => {\n"
assert s.count(a)==1
s=s.replace(a,"it('leaves the pointer over a button', async () => {\n  const page = open({ page: NARROW, trailing: THREE })\n  await userEvent.hover(page.view.getByRole('button', { name: 'Edit' }))\n  page.view.unmount()\n})\n\n"+a)
open(f,'w').write(s)
P
}
go() { npx vitest run --project unit $T -t 'leaves the pointer|paints nothing beside|has the headline where it is laid out|has it back where' > "probe-out/pointer-$1.txt" 2>&1; echo "POINTER $1 exit $?"; sed 's/\x1b\[[0-9;]*m//g' "probe-out/pointer-$1.txt" | grep -E '^ *(Tests|×)|AssertionError' | sort | uniq -c; }
S="src/hooks src/components/app-bar"
git checkout -q c915aae7 -- $T; go 'the tests before the change, pointer elsewhere'
hover; go 'the tests before the change, pointer over a button'
git checkout -q e1006831 -- $T; hover; go 'the tests as they are, pointer over a button'
git checkout -q 0499edeb -- src/hooks/travellingTitle.ts src/hooks/useFollowedScroll.ts src/hooks/useTitleArrival.ts src/components/app-bar; go 'the code and tests of 0499edeb, pointer elsewhere'
hover; go 'the code and tests of 0499edeb, pointer over a button'
git checkout -q e1006831 -- src/hooks/travellingTitle.ts src/hooks/useFollowedScroll.ts src/hooks/useTitleArrival.ts src/components/app-bar
git checkout -q 0499edeb -- $T; go 'the older tests on this code'
git checkout -q e1006831 -- $T
