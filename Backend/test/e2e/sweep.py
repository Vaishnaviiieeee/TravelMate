"""Opens every page as each role and checks for script errors, broken pages and error boxes. Needs the test server (node test/e2e/server.js)."""
import sys,time,datetime,glob,os
from playwright.sync_api import sync_playwright
B='http://127.0.0.1:3300/';N=str(int(time.time()));PUB=os.path.join(os.path.dirname(__file__),'..','..','public')
pages=sorted(os.path.basename(f) for f in glob.glob(PUB+'/*.html'))
traveler=[p for p in pages if not p.startswith(('guide-','admin-','signup','login'))]+['guide-explore.html'][:0]
guide=[p for p in pages if p.startswith('guide-')];admin=[p for p in pages if p.startswith('admin-')]
public=[p for p in pages if p.startswith(('signup','login'))]
bad=[];seen=0
def api(page,method,url,body=None):
    return page.evaluate("async([m,u,b])=>{const r=await fetch(u,{method:m,headers:{'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined});return {status:r.status,data:await r.json().catch(()=>null)}}",[method,url,body])
def sweep(page,names,label):
    global seen
    for n in names:
        errs=[];h=lambda e:errs.append(str(e));page.on('pageerror',h)
        r=page.goto(B+n);page.wait_for_timeout(1800);page.remove_listener('pageerror',h);seen+=1
        body=page.inner_text('body');problems=[]
        if r.status!=200:problems.append(f'status {r.status}')
        landed=page.url.split('?')[0].split('/')[-1]
        # the sign-up steps send you back to step one when opened directly, and the welcome page needs a traveler session
        expected=landed==n.split('?')[0] or (label=='public' and n.startswith('signup-') and landed in ('signup.html','login.html'))
        if not expected:problems.append('redirected to '+page.url)
        if errs:problems.append('script error: '+errs[0][:80])
        if 'Could not load this' in body:problems.append('shows a load error box')
        if 'Loading…' in body and n not in ('explore.html',):problems.append('stuck on Loading')
        print(('FAIL ' if problems else 'PASS ')+f'{label}: {n}'+('  -> '+'; '.join(problems) if problems else ''))
        if problems:bad.append(n)
with sync_playwright() as pw:
    b=pw.chromium.launch();ctx=lambda:b.new_context(viewport={'width':1440,'height':900}).new_page()
    sweep(ctx(),public,'public')
    T=ctx();T.goto(B+'login.html');api(T,'POST','/api/register',{'name':'Sweep Traveler','email':f'sw{N}@x.in','password':'abcd123!','role':'traveler'})
    start=(datetime.date.today()+datetime.timedelta(days=30)).isoformat()
    api(T,'POST','/api/trips',{'destination':'Jaipur, India','start':start,'days':2,'budget':20000,'details':{'chips':['Heritage']}})
    G=ctx();G.goto(B+'login.html');api(G,'POST','/api/register',{'name':'Sweep Guide','email':f'sg{N}@x.in','password':'abcd123!','role':'guide'})
    A=ctx();A.goto(B+'login.html');api(A,'POST','/api/login',{'email':'admin@test.in','password':'AdminPass1'})
    gid=[x for x in api(A,'GET','/api/admin/guides')['data'] if x['email']==f'sg{N}@x.in'][0]['id'];api(A,'POST',f'/api/admin/guides/{gid}',{'approve':True})
    api(G,'POST','/api/login',{'email':f'sg{N}@x.in','password':'abcd123!'})
    sweep(T,traveler+['explore.html?d=Goa','explore.html?q=fort','explore.html?d=Berlin&c=Germany&lat=52.5&lng=13.4'],'traveler')
    sweep(G,guide+['guide-explore.html?d=Goa'],'guide');sweep(A,admin+['admin-explore.html?d=Bali','admin-approvals.html?tab=users'],'admin')
    # each role must be kept out of the others' pages
    for page,label,names in [(T,'traveler',['guide-dashboard.html','admin-dashboard.html']),(G,'guide',['dashboard.html','admin-dashboard.html']),(A,'admin',['dashboard.html','guide-dashboard.html'])]:
        for n in names:
            page.goto(B+n);page.wait_for_timeout(500);ok=page.url.endswith('login.html');print(('PASS ' if ok else 'FAIL ')+f'{label} is kept out of {n}');
            if not ok:bad.append(n)
    b.close()
print(f'\n{seen} pages opened, {len(bad)} problem(s)');sys.exit(1 if bad else 0)
