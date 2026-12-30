import subprocess, re, sys
F='src/hooks/useFollowedScroll.ts'
M=[('a script not heard',F,"    // Before anything is written.\n    hear()\n",""),
('heard only where it is measured',F,"    hear()\n    if (answers) {\n","    if (answers) {\n      hear()\n"),
('heard only while it runs',F,"      if (!heard.has(animation)) {","      if (!heard.has(animation) && animation.playState === 'running') {"),
('a cancelled one not heard',F,"['cancel', 'finish', 'remove']","['finish', 'remove']"),
('a finished one not heard',F,"['cancel', 'finish', 'remove']","['cancel', 'remove']"),
('one that gives way not heard',F,"['cancel', 'finish', 'remove']","['cancel', 'finish']"),
('heard once',F,"{ signal: hearing.signal }","{ once: true, signal: hearing.signal }"),
('heard after unmount',F,"    hearing.abort()\n",""),
('the ends still heard after unmount',F,"        home.removeEventListener(type, onEnded, { capture: true })\n",""),
('a transition cut short not heard',F,"  'transitioncancel',\n",""),
('an animation cut short not heard',F,"  'animationcancel',\n",""),
('the place kept after a settle',F,"known, track)\n    place = undefined\n","known, track)\n"),
('the place kept after a scroll',F,"track, before)\n      place = undefined\n","track, before)\n"),
('a paused one taken for movement',F,"    playState === 'running' &&\n",""),
('one on the scroll taken for movement',F,"      if (animation.timeline === document.timeline) {","      if (bar) {"),
('one of the bar itself not looked at',F,"let node: Element | null = bar;","let node: Element | null = bar.parentElement;"),
('let be after 0.7s',F,"MOVES_FOR = 2000","MOVES_FOR = 700"),
('no place trusted however long',F,"now - since >= STANDS_FOR","now < 0"),
('a width not owed',F,"        isOwed = true\n",""),
('anything owed',F,"(isAtRest || isOwed)","(isAtRest || now > 0)"),
('a width waits with the rest',F,"        isGivenUp = false\n        ask(at)","        ask(at)"),
('the wait put off for ever',F,"Math.min(STILL, waits + MOVES_FOR - now)","STILL"),
('measured as it is asked',F,"    if (!isAtRest && now - began < MOVES_FOR) {","    if (now < 0) {"),
('two alike frames are enough',F,"!animationsAround(bar).some(mayCarry))","isMoved)"),
('what fades counts as moving',F,"!MOVES_NOTHING.test(name)","name.length > 0"),
('the ends not heard',F,"      home.addEventListener(type, onEnded, { capture: true })\n",""),
('the ends not heard in a shadow root',F,"root instanceof ShadowRoot ? root : document","document"),
('the page not watched from a shadow root',F,"      sizes.observe(page)\n",""),
('the page taken for another',F,"(target === page || target.contains(bar))","target.contains(bar)"),
('the wait not cancelled at unmount',F,"    cancelAnimationFrame(move)\n",""),
('the quiet not cancelled at unmount',F,"    cancelAnimationFrame(move)\n    clearTimeout(quiet)\n","    cancelAnimationFrame(move)\n"),
('asked again while it is asked',F,"} else if (move === 0) {","} else {"),
('gone taken for moved',F,"        (bar.isConnected &&\n","        (move < 1e9 &&\n"),
('never given up',F,"!isAtRest && now - began < MOVES_FOR","!isAtRest"),
('given up for good',F,"      quiet = setTimeout(askAgain, Math.min(STILL, waits + MOVES_FOR - now))\n",""),
('along the page not read',F,"return { across, down: top + scroller.scrollTop, tall }","return { across, down: 0, tall }"),
('how large not read',F,"    Math.abs(one.tall - other.tall) <= 0.01 &&\n",""),
('nothing around the bar watched',F,"        sizes.observe(parent)\n",""),
('the scroller alone watched',F,"        sizes.observe(parent)\n","        if (parent === scroller) {\n          sizes.observe(parent)\n        }\n"),
('watched for a headline that does not travel',F,"      changes.observe(parent, { childList: true })\n","      changes.observe(parent, { childList: true })\n      sizes.observe(parent)\n"),
('width never compared',F,"    return contentRect.width === last","    return false"),
('width not kept',F,"    widths.set(target, contentRect.width)\n",""),
('place not compared',F,"isMoved && (isAtRest || isOwed)","isAtRest || isOwed"),
('one that has not moved read again',F,"        !isSamePlace(place, at, 1)\n","        at.tall > 0\n"),
('a bar that is moved not minded',F,"node.contains(bar)","false"),
('styles around it not minded',F,"if (mayMove)","if (mayMove && move < 0)"),
('its own style minded',F,"!(target === bar && attributeName === 'style')","target !== null"),
('the last ones not let go',F,"    sizes.disconnect()\n    changes.disconnect()\n    changes.observe(row","    changes.disconnect()\n    changes.observe(row")]
M+=[('one made outside the page not heard',F,"root instanceof ShadowRoot ? root : document","root"),
('the five taken out of the list',F,"border.*radius|boxShadow|clipPath|.*color|composite|computedOffset|easing|.*filter|offset|opacity|outline.*|textShadow|visibility|(?:webkit)?mask.*","boxShadow|.*color|composite|computedOffset|easing|.*filter|offset|opacity|visibility"),
('the width owed kept',F,"    isOwed = false\n    last = undefined\n","    last = undefined\n"),
('the time it stands kept',F,"    since = 0\n    began = 0\n","    began = 0\n")]
M+=[('one on the scroll answered',F," &&\n      (place !== undefined || !isOnScroll(event, target))\n","\n"),
('one on the scroll never answered',F,"(place !== undefined || !isOnScroll(event, target))","!isOnScroll(event, target)"),
('no end answered without a place',F,"(place !== undefined || !isOnScroll(event, target))","place !== undefined"),
('the box it is on not read',F,"getComputedStyle(target, event.pseudoElement)","getComputedStyle(target)"),
('by the clock as well left out',F,"!own.some((timeline)","!own.every((timeline)"),
('a transition left out',F,"  if (!(event instanceof AnimationEvent)) {\n    return false","  if (!(event instanceof AnimationEvent)) {\n    return true"),
('one that is not there left out',F,"own.length > 0 && ","")]
for name,p,a,b in M[int(sys.argv[1])::5]:
    s=open(p).read()
    if s.count(a)!=1: print('MUTATION',name,'NOT APPLIED',s.count(a),flush=True); continue
    open(p,'w').write(s.replace(a,b))
    r=subprocess.run(['npx','vitest','run','--project','unit*','--maxWorkers=4','-t','a column that starts between|the measure','src/components/app-bar/travelling.test.tsx'],capture_output=True,text=True)
    open(p,'w').write(s); out=re.sub(r'\x1b\[[0-9;]*m','',r.stdout+r.stderr)
    print('MUTATION',name,'->',re.findall(r' Tests .*(?:passed|failed).*',out)[-1:] or out[-300:],flush=True)
    for l in sorted(set(re.findall(r'FAIL.*',out)))[:8]: print('     ',l[:220],flush=True)
