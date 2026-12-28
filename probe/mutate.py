import subprocess, re
T='src/hooks/travellingTitle.ts'; F='src/hooks/useFollowedScroll.ts'; I='src/components/app-bar/index.tsx'
M=[
('easing to linear',I,"'cubic-bezier(0.49, 0.833, 0.85, 1)'","'linear'",'most of its way'),
('crosses removed',T,'lines > 1 ? Math.min(range, crosses) : range','range','before the subtitle comes|no time to go'),
('no patch',T,"'--app-bar-fade-shown': 'visible',",'','paints nothing beside'),
('a hard edge',T,'const SOFT = 24','const SOFT = 0.01','paints nothing beside'),
('no hug',T,"...(box > places.edge && { '--app-bar-hug': 'fit-content' }),",'','sideways'),
('past the edge',T,'last < dock + SWAP || isTooWide ||','last < dock + SWAP ||','sideways'),
('no load listener',F,"document.head.addEventListener('load', look, { capture: true })",'','stylesheet has come'),
('no icon watched',F,'line === null ? [] : partsOf(line)','[]','icon that has grown'),
('alike icons',T,'|| !isAlike','','changes over with an icon'),
('subtitle early',F,'to: Math.max(subtitle.to, gone),','to: subtitle.to,','subtitle at every offset'),
('stuck page travels',F,'const travel = isStuck ? undefined : way','const travel = way','short page with a subtitle'),
('settles as before',F,'(travel?.parts ?? fades.handover)','fades.handover','rests where it is left'),
('page head clips',I,"    backgroundClip: 'text',\n    backgroundColor: 'inherit',\n  },","    backgroundClip: 'text',\n    backgroundColor: 'inherit',\n    overflow: 'clip',\n  },",'cuts nothing|there whole beside'),
('sheer hides',T,'(spills && places.isSheer)','false','sheer'),
]
for name,p,a,b,t in M:
    s=open(p).read()
    if s.count(a)!=1: print('MUTATION',name,'NOT APPLIED',s.count(a)); continue
    open(p,'w').write(s.replace(a,b))
    r=subprocess.run(['npx','vitest','run','--project','unit*','-t',t,'src/components/app-bar/travelling.test.tsx'],capture_output=True,text=True)
    open(p,'w').write(s)
    m=re.findall(r'Tests .*',re.sub(r'\x1b\[[0-9;]*m','',r.stdout))
    print('MUTATION',name,'->',m[-1:] or r.stdout[-300:],flush=True)
