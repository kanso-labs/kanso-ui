import subprocess, re
F='src/hooks/useFollowedScroll.ts'; A='src/components/app-bar/index.tsx'
M=[('never told',F,"    rest(hasScrolled && track.limit < 1)\n",""),
('never let go',F,"rest(hasScrolled && track.limit < 1)","rest(rests || (hasScrolled && track.limit < 1))"),
('the lines not drawn whole',A,"const isWhole = held || rests","const isWhole = held"),
('the divider left',A,"          follows && rests && followed.restingRoot,\n","")]
for name,p,a,b in M:
    s=open(p).read()
    if s.count(a)!=1: print('MUTATION',name,'NOT APPLIED',s.count(a),flush=True); continue
    open(p,'w').write(s.replace(a,b))
    for proj in ['firefox','unit']:
        r=subprocess.run(['npx','vitest','run','--maxWorkers=4','--project',proj,'src/components/app-bar/short-page'],capture_output=True,text=True)
        out=re.sub(r'\x1b\[[0-9;]*m','',r.stdout+r.stderr)
        print('MUTATION',name,proj,'->',re.findall(r' Tests .*',out)[-1:] or out[-600:],flush=True)
        for l in sorted(set(re.findall(r'FAIL.*',out)))[:6]: print('     ',l[:220],flush=True)
    open(p,'w').write(s)
