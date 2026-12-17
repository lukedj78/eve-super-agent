from kit import *
from reg import scr
import kit

def also(t): return mu('Also: '+t,12)
def pg(nav,title,body,sid,route,act='',aside=''):
    return app(nav,title,body,act,aside,sid=sid,route=route)
def skels(n=3): return card(col(''.join(row(skel(32,32,16)+col(skel('60%')+skel('35%',10),6,'flex:1'),12) for _ in range(n)),14),16)
def filt(items,a=0): return f'<div style="flex:none">{seg(items,a)}</div>'
def c1(x): return f'<div>{x}</div>'

# ================= E: Work surfaces =================
@scr('E1','Tasks page','Work surfaces',route='/tasks')
def e1(m):
    t=table(['Task','Owner','Due','Status'],[
      ['Draft Q4 launch announcement','Eve',"Dec 18",chip('open','info')],
      ['Review pricing page copy','Maya Rossi','Dec 19',chip('open','info')],
      ['Reconcile November invoices','Eve','Dec 12',chip('done','ok')],
      ['Book venue for team offsite','Maya Rossi','Dec 22',chip('open','info')],
      ['Update brand colours in Figma','Noah B.','Dec 10',chip('done','ok')]],[4,2,1,1])
    body=filt(['All','Open','Done'],1)+t+row(field('','New task title',True,x='flex:1')+btn('Add task','pri'),8)+also('loading skeleton rows, empty list ("No tasks yet"), save error banner')
    body+=skels(1) if not m else ''
    return pg('Tasks','Tasks',body,'E1','/tasks',btn('Ask Eve to add','sec'))

@scr('E2','API docs page','Work surfaces',route='/api-docs')
def e2(m):
    eps=[('GET','/api/tasks','List tasks'),('POST','/api/tasks','Create a task'),('PATCH','/api/tasks/{id}','Update a task'),('DELETE','/api/tasks/{id}','Delete a task'),('POST','/api/stats','Compute statistics')]
    lst_=lst([listrow(p,d,'',f'<span style="{MONO}font-size:12px;width:56px;display:inline-block">{v}</span>') for v,p,d in eps])
    det=card(col(row(chip('POST','info')+T('/api/tasks',14,500),8)+mu('Creates a task in the Acme Studio workspace. Requires a signed-in session.')+label('Request body')+code('{\n  "title": "Review pricing page copy",\n  "due": "2026-12-19"\n}')+label('Response 201')+code('{ "id": "t_1042", "status": "open" }'),12))
    body=banner('Open to any signed-in visitor of this deployment.','info')+(col(lst_+det,16) if m else row(card(lst_,8,'width:380px;flex:none')+det,20,'align-items:flex-start'))
    return pg('Tasks','API docs',body,'E2','/api-docs')

@scr('E12','Service status page','Work surfaces',route='/backend')
def e12(m):
    st=grid([stat('Service','Healthy','uptime 99.98%'),stat('Version','v1.8.2','deployed Dec 15'),stat('Latency p95','142 ms','last hour')],3,12,1)
    form=card(col(H2('Try it: statistics',16)+mu('Enter numbers separated by commas.')+field('Values','12, 18, 9, 31, 22')+row(btn('Compute','pri'),8)+code('{ "count": 5, "mean": 18.4, "median": 18, "max": 31 }')+banner('Error state: the service did not answer within 10 s. Try again.','err'),12))
    body=st+form+also('loading skeleton while the service wakes up')
    return pg('Tasks','Service status',body,'E12','/backend')

@scr('E3','Files workspace','Work surfaces',route='/files')
def e3(m):
    fl=lst([listrow('brand-guidelines.pdf','2.4 MB · edited today by Eve',chip('saved','ok')),listrow('launch-notes.md','8 KB · edited 2 h ago',chip('saved','ok')),listrow('pricing-table.csv','31 KB · snapshot Dec 14',chip('snapshot','info')),listrow('invoice-nov.xlsx','112 KB · 1 h ago',chip('busy','warn'))])
    side_=card(col(label('Workspace snapshot')+T('Snapshot taken Dec 14, 09:12',14,500)+mu('Restores all 24 files to that moment.')+row(btn('Save snapshot','pri')+btn('Restore','sec'),8)+divider()+banner('The workspace is busy saving. Retrying in 5 s (attempt 2 of 3).','warn')+banner('Save failed: the sandbox is not reachable.','err')+btn('Retry now','sec'),10),16)
    body=(col(fl+side_,16) if m else row(card(fl,0,'padding:4px 20px;flex:1')+side_.replace('<div style="background','<div style="width:340px;flex:none;background',1),20,'align-items:flex-start'))
    return pg('Files','Files',body+also('loading skeleton, empty workspace'),'E3','/files',btn('Upload','sec'))

@scr('E4','Code run','Work surfaces',route='/code/[id]')
def e4(m):
    ctx=card(row(chip('acme/web','vio')+chip('branch fix/pricing-rounding')+chip('Claude Sonnet')+spacer()+chip('running','info'),8,'flex-wrap:wrap'),12)
    def dl(t):
        c=C['err'] if t.startswith('-') else C['ok'] if t.startswith('+') else C['fg']
        bg='background:'+C['sel']+';' if t[0] in '+-' else ''
        return f'<div style="color:{c};{bg}">{esc(t)}</div>'
    L=['@@ -12,7 +12,7 @@ formatPrice','  const cents = toCents(input)','-  return Math.round(cents / 100)','+  return Math.round(cents) / 100',' }','+export const MIN_PRICE = 100']
    diff=code(f'<div style="color:{C["mu"]}">src/pricing/round.ts  +2 -1</div>'+''.join(dl(x) for x in L)).replace('white-space:pre-wrap','white-space:pre-wrap')
    stat_=card(col(label('Pull request')+row(T('#482 Fix price rounding',14,500)+chip('draft','warn')+spacer()+chip('open','info'),8)+label('Checks')+row(chip('lint passed','ok')+chip('unit tests 41/42','err')+chip('build running','info'),6,'flex-wrap:wrap')+row(btn('Open on GitHub','sec')+btn('Mark ready for review','pri'),8,'flex-wrap:wrap'),12),16)
    chat=col(bubble('u','Fix the rounding bug in formatPrice and open a draft PR.')+tool('edit_file','done','src/pricing/round.ts')+tool('run_tests','err','1 failing: price.spec.ts')+bubble('a','I changed the rounding and added a minimum price. One test still fails; I am looking at it.'),10)
    body=ctx+(col(chat+diff+stat_,14) if m else row(col(chat+diff,14,'flex:1.4')+col(stat_+also('loading, run failed banner'),12,'flex:1'),20,'align-items:flex-start'))
    return pg('Code','Fix price rounding',body,'E4','/code/[id]',btn('Stop','sec'))

STN=[('Classifier','done','Bug in pricing'),('Researcher','done','3 files found'),('Analyst','done','Root cause: cents'),('Implementer','run','Writing patch'),('Reviewer','wait','Not started')]
def stations(act=3):
    cs=[]
    for i,(n,s,d) in enumerate(STN):
        ch={'done':chip('done','ok'),'run':chip('running','info'),'wait':chip('waiting')}[s]
        cs.append(card(col(label(f'Station {i+1}')+T(n,14,500)+mu(d,12)+c1(ch),6),14,'flex:1;'+(f'border-color:{C["fg"]}' if i==act else '')))
    return row(''.join(cs),10,'align-items:stretch') if not m_() else col(''.join(cs),8)
def m_(): return kit.M
@scr('E5','Factory run','Work surfaces',route='/factory/[id]')
def e5(m):
    st=stations()
    side_=card(col(label('Draft pull request')+T('#483 Round prices in cents',14,500)+mu('acme/web · 3 files · +24 −9')+c1(chip('draft','warn'))+divider()+label('Clarification')+T('Should prices below $1.00 be allowed?',14)+field('',"Your answer",True)+row(btn('Answer','pri'),8),10),16)
    body=row(chip('Run 2041','vio')+chip('running','info')+mu('Started 6 min ago · from GitHub issue #471'),8,'flex-wrap:wrap')+st+side_+banner('Error state: the implementer failed twice. The run stopped and needs a person.','err')
    return pg('Factory','Factory run',body,'E5','/factory/[id]')

@scr('E15','Factory overview','Work surfaces',route='/factory')
def e15(m):
    wk=grid([stat('Threads','128','this week'),stat('Messages','412'),stat('Answered','94%'),stat('First reply','3 min')],4,12,2)
    pr=card(col(label('Pull requests')+row(chip('7 open','info')+chip('21 merged','ok')+chip('3 closed'),6,'flex-wrap:wrap')+lst([listrow('#483 Round prices in cents','acme/web',chip('draft','warn')),listrow('#479 Add retry to webhook','acme/api',chip('open','info'))]),8),16)
    rp=card(col(label('Repos')+lst([listrow('acme/web','Onboarded Dec 2',chip('active','ok')),listrow('acme/api','Onboarded Dec 9',chip('active','ok')),listrow('acme/docs','Pull request pending',chip('onboarding','warn'))])+row(field('','owner/repo',True,x='flex:1')+btn('Onboard repo','pri'),8),8),16)
    body=wk+(col(pr+rp,14) if m else row(pr+rp,16,'align-items:flex-start'))+also('empty (no repos yet), loading skeleton')
    return pg('Factory','Factory overview',body,'E15','/factory',btn('Open board','sec'))

@scr('E16','Shared board','Work surfaces',route='/board')
def e16(m):
    th=[('GitHub','#471 Prices round wrong on checkout','answered','ok'),('Slack','#support: refund policy question','needs reply','warn'),('GitHub','PR #479 Add retry to webhook','in review','info'),('Slack','#eng: deploy failed on staging','reproducing','info'),('GitHub','#468 Typo on pricing page','closed','mu')]
    ls=lst([listrow(t,f'{s} · updated today',chip(c,k),avatar(s[0],28)) for s,t,c,k in th])
    det=card(col(T('#471 Prices round wrong on checkout',16,500)+row(chip('GitHub')+chip('answered','ok'),6)+msg('Maya Rossi','10:02',T('Totals show $19.00 instead of $19.99.',14),'MR')+msg('Eve','10:03',T('Reproduced on the staging checkout. I opened PR #483 with a fix.',14),'EV',True)+field('','Reply to thread',True),12),16)
    body=filt(['All','GitHub','Slack'])+(ls if m else row(card(ls,0,'padding:4px 16px;'+'flex:1')+det.replace('<div style="background','<div style="width:420px;flex:none;background',1),16,'align-items:flex-start'))+also('empty board, loading')
    return pg('Factory','Board',body,'E16','/board')

@scr('E13','Agent runs','Work surfaces',route='/runs')
def e13(m):
    t=table(['Run','Started','Duration','Outcome','Sites'],[['Check competitor pricing','Today 09:10','2 m 14 s',chip('success','ok'),'example.com'],['Download November invoice','Today 08:30','4 m 02 s',chip('needs login','warn'),'billing.example.com'],['Book meeting room','Yesterday','51 s',chip('failed','err'),'rooms.example.com'],['Fill supplier form','Mon','3 m 40 s',chip('success','ok'),'supplier.example.com']],[3,2,1,2,2])
    det=card(col(label('Run detail')+T('Download November invoice',14,500)+lst([listrow('Opened billing.example.com','08:30:02',chip('ok','ok')),listrow('Clicked "Invoices"','08:30:11',chip('ok','ok')),listrow('Login required','08:30:40',chip('waiting','warn'))])+kv([('Duration','4 m 02 s'),('Outcome','Needs login approval')]),8),16)
    body=t+det+also('empty list, loading')
    return pg('Runs','Agent runs',body,'E13','/runs')

@scr('E6','Investigation','Work surfaces',route='/investigate/[id]')
def e6(m):
    concl=card(col(label('Conclusion')+T('Signups dropped 18% on Dec 9 because the email verification step failed for Gmail addresses.',18,500)+row(chip('high confidence','ok')+chip('3 sources'),6),10),20,f'border-color:{C["fg"]}')
    ev=evidence(['Auth logs: 312 bounce errors Dec 9 to 11','Mail provider status: incident on Dec 9','Dashboard: signups 142 vs 173 per day'])
    steps=col(label('How I got there')+tool('query_logs','done','auth service')+tool('read_status_page','done','mail provider')+tool('query_dashboard','done','signups'),8)
    body=concl+(col(ev+steps,14) if m else row(ev+steps,16,'align-items:flex-start'))+banner('Error state: one source (analytics) did not respond. The conclusion uses the other three.','warn')+also('loading: skeleton lines while evidence is collected')
    return pg('Chat','Why did signups drop?',body,'E6','/investigate/[id]',btn('Share','sec'))

@scr('E7','Analyst answer','Work surfaces',route='component')
def e7(m):
    ch=card(col(label('Revenue by month, 2026')+bars([32,38,35,44,52,61,58],110)+row(''.join(mu(x,11,'flex:1') for x in ['Jun','Jul','Aug','Sep','Oct','Nov','Dec']),6),10),16)
    tb=table(['Month','Revenue','Orders'],[['October','$52,400','812'],['November','$61,100','948'],['December','$58,300','901']],[2,2,1])
    sql=card(row(row(icon('chevron-right',14,C['mu'])+mu('SQL (collapsed)',13),6)+spacer()+chip('read only'),8),12)
    ap=approval('This query scans the full orders table and is estimated to cost $0.42. Run it?','Run query','Cancel','cost approval','warn')
    body=col(bubble('u','Show monthly revenue for the last 6 months.')+bubble('a','Revenue grew 76% since June, with a small dip in December.')+ch+tb+sql+ap,12,'flex:1;overflow:hidden')
    return app('Chat','Revenue analysis',body+composer(),'','',sid='E7',route='component')

@scr('E8','Content draft','Work surfaces',route='/content/[id]')
def e8(m):
    d=card(col(label('Draft')+T('Introducing Acme Studio 2.0',20,500)+T('Today we are releasing a faster editor, shared libraries and a simpler pricing plan. Teams can now collaborate on a single canvas without leaving the browser.',14,400,C['mu'])+row(chip('blog post')+chip('480 words')+chip('v3'),6),10),20)
    v=card(col(label('Reviewer verdict')+row(chip('changes requested','warn'),6)+lst([listrow('Tone matches brand context','',chip('pass','ok')),listrow('Claim "twice as fast" has no source','',chip('fix','err')),listrow('Title length','',chip('pass','ok'))])+row(btn('Revise with Eve','sec')+btn('Send for approval','pri'),8,'flex-wrap:wrap'),10),16)
    body=(col(d+v,14) if m else row(col(d,10,'flex:1.5')+v.replace('<div style="background','<div style="flex:1;background',1),16,'align-items:flex-start'))+also('loading, reviewer failed to run (error banner)')
    return pg('Library','Product launch post',body,'E8','/content/[id]')

@scr('E9','Publication approval','Work surfaces',route='component')
def e9(m):
    ex=col(label('Entries')+check('Blog: Introducing Acme Studio 2.0')+check('Newsletter: December issue')+label('Assets')+check('hero-banner.png (420 KB)')+check('demo-clip.mp4 (3.1 MB)',False)+mu('Publishes to example.com/blog. Visible to everyone once approved.',12),8)
    ap=approval('Publish 2 entries and 1 asset to example.com/blog.','Approve and publish','Reject','waiting for approval','warn',ex)
    body=col(bubble('u','Publish the launch post.')+tool('prepare_publication','done','2 entries, 2 assets')+ap+also('sent state (chip "published")'),12,'flex:1;overflow:hidden')
    return app('Chat','Publish launch post',body+composer(),'','',sid='E9',route='component')

@scr('E10','Alerts and watches','Work surfaces',route='/watches')
def e10(m):
    t=table(['Watch','Condition','Checks','Status'],[['Standing desk','Price below $350','Every 6 h',chip('active','ok')],['Noise-cancelling headphones','Back in stock','Every hour',chip('active','ok')],['Competitor pricing page','Any change','Daily',chip('paused','warn')]],[3,3,2,1])
    body=t+card(col(label('New watch')+row(field('What to watch','Flight AMS to LIS',x='flex:1')+field('Condition','Price below $120',x='flex:1'),12,'flex-wrap:wrap')+row(btn('Create watch','pri'),8),10),16)+empty('No alerts yet','Ask Eve to watch a price, a stock level or any page.','Create watch')
    return pg('Watches','Watches',body,'E10','/watches')

@scr('E11','Purchase approval','Work surfaces',route='component')
def e11(m):
    ex=col(kv([('Item','Standing desk, oak, 140 cm'),('Seller','shop.example.com'),('Subtotal','$329.00'),('Shipping','$19.00'),('Tax','$27.40'),('Final total','$375.40'),('Pay with','Wallet card •••• 4242')])+mu('The final total is fixed by the seller. You approve once, the card is charged once.',12),8)
    ap=approval('Buy this item for $375.40?','Approve purchase','Reject','waiting for approval','warn',ex)
    body=col(bubble('u','Buy the desk if it is under $400.')+tool('checkout','wait','shop.example.com')+ap+banner('Error state: the total changed to $412.00 after tax. Approval was cancelled.','err'),12,'flex:1;overflow:hidden')
    return app('Chat','Standing desk',body+composer(),'','',sid='E11',route='component')

# ================= F: Memory and knowledge =================
def memrow(t,s='',tag=''): return listrow(t,s,btn('Edit','ghost','height:32px')+btn('Delete','ghost','height:32px;color:'+C['err']))
@scr('F1','Personal memory','Memory and knowledge',route='/settings/memory')
def f1(m,sid='F1',route='/settings/memory'):
    cats=[('Preferences',[('Prefers short answers with bullets','Learned Dec 3'),('Works in the Europe/Rome time zone','Learned Nov 20')]),('People',[('Noah B. is the design lead at Acme Studio','Learned Dec 1')]),('Projects',[('Launch of Studio 2.0 is on Jan 12','Learned Dec 10')])]
    body=''.join(card(col(label(c)+lst([listrow(t,s,btn('Edit','ghost','height:32px')+(btn('Delete','ghost','height:32px;color:'+C['err']) if not m else '')) for t,s in its]),4),16) for c,its in cats)
    body+=empty('No memories in Facts','Eve saves lasting facts here as you work.')
    return pg('Memory','Personal memory',body,sid,route,btn('Import','sec'))

@scr('F2','Team and channel memory','Memory and knowledge',route='/settings/team-memory')
def f2(m):
    t=table(['Memory','Scope','Added by','Updated'],[['Brand voice: friendly, concise','Team','Maya Rossi','Dec 8'],['Support escalations go to #support-leads','#support','Noah B.','Dec 2'],['Release freeze starts Dec 20','#eng','Maya Rossi','Dec 14']],[4,2,2,1])
    return pg('Memory','Team memory',filt(['Team','Channels'])+t+also('empty scope, delete confirmation'),'F2','/settings/team-memory',btn('Add memory','pri'))

@scr('F3','Import memory','Memory and knowledge',route='/settings/memory/import')
def f3(m):
    base=f1(m,'F3','/settings/memory/import')
    dlg=col(H2('Import memory',18)+mu('Paste an export from another assistant. Eve shows what she found before saving.')+area('Pasted text','Prefers morning meetings. Works with the Figma team. Uses metric units.',84)+banner('Could not read line 4: unsupported format. 3 items were parsed.','err')+check('Prefers morning meetings')+check('Works with the Figma team')+check('Uses metric units',False)+banner('Imported 2 items.','ok')+row(btn('Cancel','sec')+btn('Save 2 items','pri'),8,'justify-content:flex-end'),10)
    return overlay(base,dlg,'F3','/settings/memory/import')

@scr('F4','Skills and runbooks','Memory and knowledge',route='/knowledge/skills')
def f4(m):
    ls=lst([listrow('Weekly metrics report','v4 · used 12 times',chip('active','ok')),listrow('Customer refund reply','v2 · used 5 times',chip('active','ok')),listrow('Release checklist','v1 · draft',chip('draft','warn'))])
    det=card(col(T('Weekly metrics report',16,500)+label('Versions')+lst([listrow('v4 current','Dec 12 by Eve',chip('current','ok')),listrow('v3','Nov 28 by Maya Rossi',btn('Roll back','sec','height:32px')),listrow('v2','Nov 5')])+code('1. Pull signups and revenue\n2. Compare with last week\n3. Post summary to #team'),8),16)
    body=(col(ls,0)+det) if m else row(card(ls,0,'padding:4px 16px;'+'width:380px;flex:none')+det.replace('<div style="background','<div style="flex:1;background',1),16,'align-items:flex-start')
    return pg('Skills','Skills',body+also('empty list'),'F4','/knowledge/skills',btn('New skill','pri'))

@scr('F5','Scheduled tasks','Memory and knowledge',route='/schedules')
def f5(m):
    t=table(['Task','Schedule','Next run','Status'],[['Weekly metrics report','Mon 08:00','Dec 21',chip('active','ok')],['Check invoices inbox','Daily 09:00','Tomorrow',chip('active','ok')],['Backup files snapshot','Fri 18:00','Dec 18',chip('paused','warn')],['Competitor scan','Daily 07:00','Waiting for answer',chip('needs you','warn')]],[3,2,2,1])
    out=card(col(label('Last run output')+T('Competitor scan, Dec 16',14,500)+mu('Eve found a new plan on competitor.example.com and asks: should I add it to the report?')+row(btn('Skip','sec')+btn('Add to report','pri'),8),8),16)
    return pg('Watches','Scheduled tasks',t+out+also('empty, create form'),'F5','/schedules',btn('New schedule','pri'))

@scr('F6','Company sources','Memory and knowledge',route='/knowledge/sources')
def f6(m):
    t=table(['Source','Type','Documents','Status'],[['Acme handbook','Google Drive','184',chip('synced','ok')],['Support wiki','Notion','92',chip('synced','ok')],['Product docs','example.com/docs','61',chip('syncing','info')],['Sales decks','Google Drive','—',chip('error','err')]],[3,2,1,1])
    cit=card(col(label('Citation preview')+T('"Refunds are available within 30 days of payment."',14)+mu('Acme handbook · Customer policy, page 4',12),6),16)
    return pg('Sources','Company sources',t+cit+banner('Sales decks: permission denied. Reconnect Google Drive.','err'),'F6','/knowledge/sources',btn('Add source','pri'))

@scr('F10','Data catalogue','Memory and knowledge',route='/knowledge/data')
def f10(m):
    t=table(['Model','Description','Columns','Access'],[['orders','One row per paid order','14',chip('allowed','ok')],['customers','Accounts and plans','11',chip('allowed','ok')],['events','Product usage events','22',chip('allowed','ok')],['payouts','Finance only','9',chip('blocked','err')]],[2,4,1,1])
    return pg('Sources','Data catalogue',t+card(col(label('orders')+code('order_id  uuid\ncustomer_id  uuid\namount_cents  int\npaid_at  timestamp'),8),16)+also('empty catalogue'),'F10','/knowledge/data',btn('Add model','pri'))

@scr('F11','Ongoing work','Memory and knowledge',route='/knowledge/work')
def f11(m):
    ws=[('Studio 2.0 launch','Blog post drafted, waiting for review','Dec 15','info'),('Offsite planning','Venue shortlisted, 3 options','Dec 12','info'),('Invoice reconciliation','Paused until the next export','Dec 5','warn')]
    body=''.join(card(col(row(T(n,15,500)+spacer()+chip(('active' if k=='info' else 'paused'),k),8)+mu(d)+mu('Last touched '+t,12)+row(btn('Open','sec','height:32px')+btn('Forget','ghost','height:32px'),8),6),16) for n,d,t,k in ws)
    return pg('Memory','Ongoing work',grid([body],1) if False else col(body,12)+empty('No ongoing work','Eve will list long-running work here.'),'F11','/knowledge/work')

@scr('F7','Library','Memory and knowledge',route='/library')
def f7(m):
    its=[('hero-banner.png','Image','Dec 15'),('launch-post.md','Document','Dec 14'),('revenue-q4.csv','Data','Dec 12'),('demo-clip.mp4','Video','Dec 10'),('brand-kit.pdf','PDF','Dec 3'),('pricing-chart.svg','Image','Dec 1')]
    g=grid([card(col(ph(t.split('.')[-1],70)+T(t,13,500)+mu(k+' · '+d,12),6),12) for t,k,d in its],3 if not m else 2,12,2)
    return pg('Library','Library',filt(['All','Images','Documents','Data'])+g+also('empty library'),'F7','/library',btn('Upload','sec'))

@scr('F8','Brand context','Memory and knowledge',route='/knowledge/brand')
def f8(m):
    ed=card(col(label('Brand context, v7')+area('','Acme Studio sounds friendly and precise. We avoid jargon, use short sentences and never promise dates we cannot keep. Primary colour: neon yellow.',130)+banner('Eve proposes 2 changes. Saving needs your approval and can be undone from version history.','info')+row(btn('Discard','sec')+btn('Approve and save','pri'),8),12),16)
    vh=card(col(label('Versions')+lst([listrow('v7 current','Dec 14 by Maya Rossi',chip('current','ok')),listrow('v6','Nov 30',btn('Restore','sec','height:32px')),listrow('v5','Nov 2',btn('Restore','sec','height:32px'))]),4),16)
    body=col(ed+vh,14) if m else row(col(ed,0,'flex:1.4')+col(vh,0,'flex:1'),16,'align-items:flex-start')
    return pg('Knowledge' if False else 'Sources','Brand context',body,'F8','/knowledge/brand')

@scr('F9','Repository memory','Memory and knowledge',route='/knowledge/repo')
def f9(m):
    its=[('Build','Run pnpm test before opening a pull request','acme/web'),('Style','Use named exports, no default exports','acme/web'),('Release','Tag releases from main on Thursdays','acme/api'),('Gotcha','Staging database resets every night','acme/api')]
    body=filt(['acme/web','acme/api','acme/docs'])+card(lst([listrow(t,d+' · '+r,btn('Edit','ghost','height:32px')) for t,d,r in its]),0,'padding:4px 16px')+also('empty repo (not onboarded yet)')
    return pg('Factory','Repository memory',body,'F9','/knowledge/repo')

# ================= G: Settings =================
def sa(nav,title,body,sid,route,act=''): return pg(nav,title,col(body,16,'max-width:720px'),sid,route,act)
@scr('G1','Profile','Settings',route='/settings/profile')
def g1(m):
    b=card(col(field('Name','Maya Rossi')+field('Email','maya@example.com',hint='Used to sign in')+select('Language','English')+select('Time zone','Europe/Rome (UTC+01:00)')+field('Phone','+00 000 000 0000',hint='Used for one-time codes')+row(btn('Save changes','pri'),8)+banner('Saved.','ok'),14),20)
    return sa('Profile','Profile',b,'G1','/settings/profile')

@scr('G2','Integrations','Settings',route='/settings/integrations')
def g2(m):
    its=[('GitHub','Repos and pull requests','connected','ok'),('Slack','Acme Studio workspace','connected','ok'),('Gmail','maya@example.com','connected','ok'),('Google Calendar','Primary calendar','connected','ok'),('Contacts','Google contacts','not connected','mu'),('Linear','Issues','error','err')]
    cs=[card(col(row(avatar(n[0]),8)+T(n,15,500)+mu(d,12)+c1(chip(s,k))+row(btn('Test connection','sec','height:32px')+btn('Disconnect','ghost','height:32px') if k=='ok' else btn('Connect','pri','height:32px') if k=='mu' else btn('Reconnect','sec','height:32px'),6,'flex-wrap:wrap'),8),16) for n,d,s,k in its]
    dlg=col(H2('Disconnect Slack?',18)+mu('Eve will stop reading and posting in Acme Studio channels. Scheduled tasks that post to Slack will pause.')+row(btn('Cancel','sec')+btn('Disconnect','des'),8,'justify-content:flex-end'),10)
    base=pg('Integrations','Integrations',grid(cs,3,12,1)+banner('Linear: token expired. Reconnect to restore issue sync.','err'),'G2','/settings/integrations')
    return overlay(base,dlg,'G2','/settings/integrations')

@scr('G3','Agent context','Settings',route='/settings/context')
def g3(m):
    b=card(col(field('Agent name','Eve')+field('Your name','Maya Rossi')+area('About you','Founder at Acme Studio. I like short answers and plain language.',80)+field('Shipping address','12 Example Street, 00000 Sample City')+field('Date of birth','Optional',True)+row(btn('Save','pri'),8)+mu('This information stays in your workspace and is used to personalise answers.',12),14),20)
    return sa('Profile','Agent context',b,'G3','/settings/context')

@scr('G4','Model and theme','Settings',route='/settings/appearance')
def g4(m):
    b=card(col(select('Model','Claude Sonnet (balanced)')+col(T('Theme',13,500)+seg(['Light','Dark','System']),6)+row(card(col(ph('',60)+T('Ramp light',13,500),6),12,'flex:1')+with_theme('dark',lambda:card(col(ph('',60)+T('Mercury dark',13,500),6),12,'flex:1')),12)+row(btn('Save','pri')+mu('Saved on this device.',12),10),14),20)
    return sa('Profile','Model and theme',b,'G4','/settings/appearance')

@scr('G5','Setup','Settings',route='/admin/setup')
def g5(m):
    sts=[('Connect Vercel','Project acme-studio-eve found','ok'),('Connect GitHub','App installed on acme/web','ok'),('Connect Slack','Waiting for workspace approval','run'),('Run a first task','Starts when all checks pass','wait')]
    steps=''
    for i,(t,d,s) in enumerate(sts):
        ch={'ok':chip('passed','ok'),'run':chip('checking','info'),'wait':chip('not started')}[s]
        steps+=card(row(avatar(icon('check',16) if s=='ok' else str(i+1),32)+col(T(t,14,500)+mu(d,12),2,'flex:1')+ch,12),14)
    body=progress(50)+col(steps,10)+banner('Error state: Slack check failed: missing permission channels:read. Fix it in Slack, then re-check.','err')+row(btn('Re-check','sec')+btn('Run first task','pri','opacity:.5'),8)
    return sa('Integrations','Setup',body,'G5','/admin/setup')

@scr('G6','Agent number','Settings',route='/settings/channels/number')
def g6(m):
    b=card(col(label('Your agent number')+T('+00 000 000 0000',26,400)+row(chip('ready','ok')+mu('Text it from any phone.'),8)+row(btn('Open messages','pri')+btn('Copy contact card','sec'),8,'flex-wrap:wrap'),12),20)
    alt=grid([card(col(c1(chip('unavailable','warn'))+T('No number free right now',14,500)+mu('Try again in a few minutes.'),6),16),card(col(c1(chip('setup required','err'))+T('Messaging provider missing',14,500)+mu('An admin must connect it in setup.'),6),16),card(col(skel('50%',20)+skel('80%')+mu('Loading number...',12),8),16)],3,12,1)
    return sa('Profile','Agent number',b+alt,'G6','/settings/channels/number')

@scr('G7','External login approval','Settings',route='/approve/[token]')
def g7(m):
    inner=card(col(label('Login approval')+T('Eve wants to sign in to billing.example.com',18,500)+mu('To download the November invoice. Your password manager will fill the login. Eve never sees the password.')+kv([('Site','billing.example.com'),('Identity','maya@example.com'),('Password','••••••••••')])+row(btn('Deny','sec')+btn('Approve with password manager','pri'),8,'flex-wrap:wrap')+banner('Error state: this link has expired. Ask Eve for a new one.','err'),14),24)
    return center(inner,'G7','/approve/[token]',520)

@scr('G8','Browser identities','Settings',route='/settings/browser')
def g8(m):
    t=table(['Identity','Site','Login','Last used'],[['Work account','billing.example.com','maya@example.com',"Today"],['Shopping','shop.example.com','m.rossi@example.com','Dec 14'],['Travel','trips.example.com','maya@example.com','Dec 2']],[2,3,3,1])
    w=card(col(label('Wallet')+row(T('Visa •••• 4242',15,500)+chip('default','ok')+spacer()+btn('Remove','ghost','height:32px'),8)+mu('Spending limit $400 per purchase. Full numbers are never shown.',12),8),16)
    return pg('Browser','Browser identities',t+w+banner('Shopping login failed: password changed. Update it in the vault.','err')+also('empty (no identities yet)'),'G8','/settings/browser',btn('Add identity','pri'))

@scr('G9','Vault','Settings',route='/settings/vault')
def g9(m):
    its=[('Logins','billing.example.com','maya@example.com · ••••••••••'),('Cards','Visa','•••• 4242 · exp ••/••'),('Addresses','Home','12 Example Street, Sample City'),('Contacts','Noah B.','noah@example.com')]
    body=banner('Opened with a private link. The vault is never shown in chat.','info')+c1(tabs(['Logins','Cards','Addresses','Contacts','Import']))+card(lst([listrow(a,b+'' if False else c,btn('Edit','ghost','height:32px')+chip(k),'') for k,a,c in [(x,y,z) for x,y,z in its]]),0,'padding:4px 16px')+card(col(label('Import')+mu('Upload a CSV from your password manager.')+btn('Choose file','sec'),8),16)+also('empty vault, locked state')
    return pg('Security','Vault',body,'G9','/settings/vault',btn('Add item','pri'))
