import subprocess, re
F='src/hooks/useFollowedScroll.ts'
M=[('nothing around the bar watched',F,"        sizes.observe(parent)\n",""),
('the scroller alone watched',F,"        sizes.observe(parent)\n","        if (parent === scroller) {\n          sizes.observe(parent)\n        }\n"),
('watched for a headline that does not travel',F,"      changes.observe(parent, { childList: true })\n","      changes.observe(parent, { childList: true })\n      sizes.observe(parent)\n"),
('no wait',F,"      cancelAnimationFrame(move)\n      move = requestAnimationFrame(onMoved)","      onMoved()"),
('width never compared',F,"    return contentRect.width === last","    return false"),
('width not kept',F,"    widths.set(target, contentRect.width)\n",""),
('place not compared',F,"bar.getBoundingClientRect().left !== track.left","true"),
('a bar that is moved not minded',F,"node.contains(bar)","false"),
('styles around it not minded',F,"if (mayMove && move === 0)","if (mayMove && move === 1)"),
('styled answered at once',F,"      move = requestAnimationFrame(() => {\n        move = requestAnimationFrame(onMoved)\n      })","      move = requestAnimationFrame(onMoved)"),
('its own style minded',F,"!(target === bar && attributeName === 'style')","target !== null"),
('the last ones not let go',F,"    sizes.disconnect()\n    changes.disconnect()\n    changes.observe(row","    changes.disconnect()\n    changes.observe(row")]
for name,p,a,b in M:
    s=open(p).read()
    if s.count(a)!=1: print('MUTATION',name,'NOT APPLIED',s.count(a),flush=True); continue
    open(p,'w').write(s.replace(a,b))
    r=subprocess.run(['npx','vitest','run','--maxWorkers=4','--project','unit*','-t','a column that starts between|the measure','src/components/app-bar/travelling.test.tsx'],capture_output=True,text=True)
    open(p,'w').write(s); out=re.sub(r'\x1b\[[0-9;]*m','',r.stdout+r.stderr)
    print('MUTATION',name,'->',re.findall(r' Tests .*',out)[-1:] or out[-300:],flush=True)
    for l in sorted(set(re.findall(r'FAIL.*',out)))[:8]: print('     ',l[:220],flush=True)
