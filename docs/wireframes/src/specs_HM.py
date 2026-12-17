from kit import *
import kit
from reg import scr

def adm(active,sid,route,title,tabl,body,act=''):
    return app(active,title,(tabs(tabl) if tabl else '')+body,act,sid=sid,route=route)
def sw(lab,sub,on=True,right=''):
    return listrow(lab,sub,right+switch(on))

# ---------------- H
@scr('H2','Capabilities (modules on and off)','Admin',route='/admin/capabilities')
def h2(m):
    mods=[('Chat and memory','Conversations, memory, knowledge',True,'core'),('Browser agent','Opens pages and fills forms with approval',True,'on'),('Code and PRs','Reads repos, opens pull requests',True,'on'),('Voice','Realtime voice sessions',False,'off'),('Watches','Scheduled checks and alerts',True,'on'),('Support console','Escalations and policy answers',False,'off')]
    cs=[card(col(row(T(n,15,500)+spacer()+switch(o),8)+mu(d,13)+row(chip('enabled','ok') if o else chip('off'),8),8),16) for n,d,o,_ in mods]
    return adm('Capabilities','H2','/admin/capabilities','Capabilities',['Modules','Limits','Evals'],grid(cs,3)+mu('Also: loading state shows skeleton cards while module status loads.',12),btn('Save changes','pri'))
@scr('H3','Model providers and key status','Admin',route='/admin/providers')
def h3(m):
    t=table(['Provider','Key','Status','Last check'],[['Anthropic','sk-ant-••••••••3f2a',chip('valid','ok'),'2 min ago'],['OpenAI','sk-••••••••91bc',chip('valid','ok'),'2 min ago'],['Mistral','not set',chip('missing','mu'),'—'],['Local gateway','••••••••e07d',chip('key rejected','err'),'1 h ago']],[2,2,1,1])
    return adm('Providers','H3','/admin/providers','Model providers',['Providers','Routing'],banner('Local gateway: the key was rejected (401). Chats using it fall back to Anthropic.','err')+t+mu('Also: saving state shows "Checking key..." on the row.',12),btn('Add provider','pri'))
@scr('H4','Approval policy','Admin',route='/admin/approvals')
def h4(m):
    rules=[('Send email or message','Always ask',chip('ask','warn')),('Create or merge pull request','Always ask',chip('ask','warn')),('Read files and search','Run without asking',chip('auto','ok')),('Spend over $50','Owner only',chip('owner','vio')),('Delete data','Never from chat',chip('blocked','err'))]
    l=lst([listrow(a,b,c+btn('Edit','ghost','height:32px')) for a,b,c in rules])
    return adm('Capabilities','H4','/admin/approvals','Approval policy',['Rules','Expiry'],card(col(label('Default for new tools')+seg(['Ask','Auto','Block'],0)+mu('Approvals expire after 24 hours and the request is closed.'),10),16)+card(l,'4px 16'),btn('Add rule','pri'))
@scr('H5','Audit trail with undo','Admin',route='/admin/audit')
def h5(m):
    t=table(['When','Who','Change','Action'],[['10:42','Eve for Maya Rossi','Merged branch fix/billing-copy',btn('Undo','sec','height:30px')],['10:15','Noah B.','Turned off Voice module',btn('Undo','sec','height:30px')],['09:58','Eve for Noah B.','Created task "Renewals sweep"',btn('Undo','sec','height:30px')],['Yesterday','Maya Rossi','Changed approval policy',chip('cannot undo')]],[1,2,3,1])
    return adm('Audit','H5','/admin/audit','Audit trail',['All','Agent changes','Sign-ins'],row(field('','Search events',True,x='flex:1')+select('','Last 7 days'),10,'align-items:flex-end')+t+mu('Also: empty state "No events in this range"; loading shows skeleton rows.',12),btn('Export CSV','sec'))
@scr('H6','Confirm irreversible change','Admin',route='dialog')
def h6(m):
    base=h4(m).replace('H4 · /admin/approvals','')
    d=col(H2('Turn off approvals for sending email?')+mu('Eve will send messages from your workspace without asking first. Sent messages cannot be recalled.')+field('Type the workspace name to confirm','Acme Studio',hint='Acme Studio')+row(btn('Cancel','sec')+btn('Turn off approval','des'),8,'justify-content:flex-end'),14)
    return overlay(adm('Capabilities','H6','dialog','Approval policy',['Rules','Expiry'],card(lst([listrow('Send email or message','Always ask',chip('ask','warn'))]),'4px 16')),d,'H6','dialog')
@scr('H7','Channels','Admin',route='/admin/channels')
def h7(m):
    ch=[('Slack','#acme-ops, #support','connected','ok'),('Discord','Acme community','connected','ok'),('Email','eve@acme.example.com','connected','ok'),('iMessage','Owner only','needs setup','warn'),('GitHub','acme/web, acme/api','connected','ok'),('Linear','Acme workspace','error: token expired','err'),('Webhook','2 endpoints','connected','ok')]
    cs=[card(col(row(avatar(n[:2],32)+T(n,15,500)+spacer()+chip(s,k),10)+mu(d,13)+btn('Manage' if k=='ok' else 'Reconnect' if k=='err' else 'Set up','sec','height:34px'),10),16) for n,d,s,k in ch]
    return adm('Capabilities','H7','/admin/channels','Channels',['Channels','Routing'],grid(cs,3)+mu('Also: setup state, connected state, error state with reconnect.',12))
@scr('H8','Who can trigger the agent','Admin',route='/admin/access')
def h8(m):
    t=table(['Who','Role','Where','Can trigger'],[['Maya Rossi','Owner','All channels',chip('yes','ok')],['Noah B.','Member','Slack, email',chip('yes','ok')],['Priya N.','Collaborator','#acme-ops only',chip('limited','warn')],['Guests','—','Public channels',chip('no','err')]],[2,1,2,1])
    return adm('Members','H8','/admin/access','Access to the agent',['Who','Where'],t+banner('Collaborators can ask questions but cannot approve actions.','info')+mu('Also: saved state shows a toast "Access updated".',12),btn('Add person','pri'))
@scr('H9','Webhook intake and tokens','Admin',route='/admin/webhooks')
def h9(m):
    t=table(['Endpoint','Token','Last event','Status'],[['/hooks/deploys','whk_••••••••a41c','3 min ago',chip('active','ok')],['/hooks/billing','whk_••••••••7be2','Yesterday',chip('active','ok')],['/hooks/forms','whk_••••••••02d9','Never',chip('no events')]],[2,2,1,1])
    return adm('Capabilities','H9','/admin/webhooks','Webhooks',['Endpoints','Deliveries'],t+card(col(label('Recent delivery')+code('POST /hooks/deploys  200\n{"event":"deploy.finished","env":"staging"}'),8),16)+mu('Also: empty state "No endpoints yet"; new token is shown once, then masked.',12),btn('New endpoint','pri'))
@scr('H10','Watched channels and runbook defaults','Admin',route='/admin/watch')
def h10(m):
    l=lst([sw('#acme-ops','Alerts and deploys',True,chip('read only')),sw('#support-escalations','Customer issues',True,chip('can draft')),sw('#random','Social',False)])
    rb=card(col(label('Runbook defaults')+field('When an alert fires','Summarise and ask in channel')+field('Quiet hours','22:00 to 07:00 CET'),12),16)
    return adm('Capabilities','H10','/admin/watch','Watched channels',['Channels','Runbooks'],grid([card(l,'4px 16'),rb],2),btn('Save','pri'))
@scr('H11','Evals results per module','Admin',route='/admin/evals')
def h11(m):
    t=table(['Module','Pass rate','Cases','Trend'],[['Chat and memory','96%','240',chip('stable','ok')],['Browser agent','88%','120',chip('down 3 pts','warn')],['Code and PRs','92%','180',chip('up 2 pts','ok')],['Support console','74%','90',chip('failing','err')]],[2,1,1,1])
    return adm('Capabilities','H11','/admin/evals','Evals',['Latest run','History'],grid([stat('Overall pass rate','90%','Run 17 Dec, 08:00'),stat('Cases run','630','4 modules'),bars([60,72,80,76,88,90],70)],3,16,2)+t+mu('Also: loading skeleton while a run is in progress.',12),btn('Run evals','pri'))
@scr('H12','Data roles per person and per channel','Admin',route='/admin/data-roles')
def h12(m):
    t=table(['Who or where','Orders','Billing','Internal docs'],[['Maya Rossi',chip('read','ok'),chip('read','ok'),chip('read','ok')],['Noah B.',chip('read','ok'),chip('none'),chip('read','ok')],['#support-escalations',chip('read','ok'),chip('none'),chip('none')],['Customer channel',chip('own only','warn'),chip('none'),chip('none')]],[2,1,1,1])
    return adm('Members','H12','/admin/data-roles','Data roles',['People','Channels'],t+mu('Also: empty state when no roles are set; changes appear in the audit trail.',12),btn('Add role','pri'))

# ---------------- I
def code_block(t): return code(t)
def ref(n,t): return row(f'<span style="{MONO}font-size:11px;color:{C["mu"]}">[{n}]</span>'+T(t,13),8)
@scr('I1','Slack thread with citations and no-reply','Channel surfaces',route='slack')
def i1(m):
    b=msg('Noah B.','10:02',T('@Eve what did we agree with Northwind about the renewal date?'))+msg('Eve','10:02',T('The renewal moves to 1 March, with a 30-day notice period.')+col(ref(1,'Northwind call notes, 28 Nov')+ref(2,'Contract v3, clause 7'),4),'EV',True)+msg('Priya N.','10:20',T('Thanks. Any news on the invoice?'))+row(mu('Eve read this message and did not reply: not addressed to the agent.',12),8,'padding-left:42px')
    return chanframe('Slack','#acme-ops thread',b,'I1','slack')
@scr('I2','Slack approval buttons','Channel surfaces',route='slack')
def i2(m):
    b=msg('Eve','11:14',T('I drafted a refund of $84.00 for order 4471 (Acme Studio store). Approve?')+card(col(kv([('Customer','client@example.com'),('Policy','Refund within 30 days'),('Amount','$84.00')]),0),'4px 14')+buttons(btn('Approve','pri','height:34px'),btn('Reject','sec','height:34px'),btn('Open in Eve','ghost','height:34px')),'EV',True)+msg('Eve','11:16',T('Approved by Maya Rossi. Refund sent.')+buttons(chip('approved','ok')),'EV',True)+mu('Also: expired (24 h) and rejected states replace the buttons with a status chip.',12)
    return chanframe('Slack','#support-escalations',b,'I2','slack')
@scr('I3','Email weekly digest and reply-to-act','Channel surfaces',route='email')
def i3(m):
    b=col(row(avatar('EV')+col(T('Eve at Acme Studio',14,500)+mu('to maya@example.com · Mon 08:00'),0),10)+H2('Your week at Acme Studio',22)+grid([stat('Tasks done','14'),stat('Waiting on you','3')],2,12,2)+lst([listrow('Approve vendor invoice','$1,240 from Northwind'),listrow('Reply to Priya N.','Renewal question'),listrow('Review PR #482','Billing copy')])+mu('Reply with "approve 1" to act on the first item. Replies are checked before anything runs.',13)+divider()+row(avatar('MR')+T('approve 1',14),10)+msg('Eve','08:03',T('Done. Invoice approved. I will confirm by email.'),'EV',True),14)
    return chanframe('Email','Weekly digest',b,'I3','email')
@scr('I4','iMessage thread with approval link','Channel surfaces',route='imessage')
def i4(m):
    def bub(s,t): return f'<div style="align-self:{"flex-end" if s else "flex-start"};max-width:70%;padding:10px 14px;border-radius:16px;font-size:14px;background:{C["fg"] if s else C["sel"]};color:{C["bg"] if s else C["fg"]}">{t}</div>'
    b=col(bub(1,'Move my 3pm with Noah to Thursday')+bub(0,'I can do Thursday 3pm. This sends an invite to noah@example.com.')+bub(0,f'<u>eve.example.com/a/7Kq…</u><br><span style="font-size:12px;opacity:.8">Review and approve</span>')+bub(1,'Approved')+bub(0,'Done. Invite sent.'),10,'flex:1')
    return chanframe('iMessage','Eve',b,'I4','imessage')
@scr('I5','GitHub PR summary and mention reply','Channel surfaces',route='github')
def i5(m):
    b=card(row(chip('Open','ok')+T('Fix rounding in invoice totals #482',15,500),8),14)+msg('eve-agent','2 h ago',T('Summary')+col(T('Rounds line items before tax, not after.',13)+T('3 files changed, 2 tests added.',13)+T('Risk: low. Totals match the old output on 40 sample invoices.',13),4)+buttons(chip('checks passed','ok'),chip('needs review','warn')),'EV',True)+msg('Noah B.','1 h ago',T('@eve-agent does this affect refunds?'))+msg('eve-agent','1 h ago',T('No. Refunds read the stored total, which this change does not touch. See <u>billing/refund.ts</u> line 41.'),'EV',True)
    return chanframe('GitHub','acme/web pull request',b,'I5','github')
@scr('I6','Linear agent session','Channel surfaces',route='linear')
def i6(m):
    b=card(row(T('ACM-218 Checkout button misaligned on phone',15,500)+spacer()+chip('In progress','info'),8),14)+card(col(label('Agent session')+tool('read_repo','done','acme/web')+tool('edit_file','done','checkout.css')+tool('open_pr','wait','needs approval')+T('Plan: fix padding, add a visual test, open a PR for review.',13),8),14)+msg('Eve','now',T('Draft PR is ready. Approve to open it.')+buttons(btn('Open PR','pri','height:34px'),btn('Not now','sec','height:34px')),'EV',True)
    return chanframe('Linear','ACM-218',b,'I6','linear')
@scr('I7','Discord catch-up thread','Channel surfaces',route='discord')
def i7(m):
    b=msg('Eve','18:00',T('Catch-up for #announcements, last 24 hours')+lst([listrow('Launch moved to Friday','3 replies'),listrow('New docs site is live','12 reactions'),listrow('Office hours Thursday','1 question open')])+mu('Ask me to dig into any of these.',13),'EV',True)+msg('sam_k','18:04',T('@Eve what changed in the launch plan?'))+msg('Eve','18:04',T('QA found a payment bug on Tuesday. Launch moved from Wednesday to Friday.')+ref(1,'Message by Maya Rossi, Tue 16:20'),'EV',True)
    return chanframe('Discord','#announcements thread',b,'I7','discord')
@scr('I8','Slack code channel: context bar and diff','Channel surfaces',route='slack')
def i8(m):
    bar=row(chip('acme/web','info')+chip('fix/checkout-padding')+chip('2 files')+spacer()+mu('main +3 behind',12),8,f'padding:8px 12px;border:1px solid {C["bm"]};border-radius:8px;flex-wrap:wrap')
    diff=code('checkout.css\n- padding: 8px 24px;\n+ padding: 12px 16px;\n  .btn-pay { width: 100%; }\n+ .btn-pay { min-height: 44px; }')
    b=bar+msg('Noah B.','14:10',T('@Eve make the pay button easier to tap on phones'))+msg('Eve','14:11',T('Changed spacing and set a 44px minimum height.')+diff+buttons(btn('Open PR','pri','height:34px'),btn('Show full diff','sec','height:34px')),'EV',True)
    return chanframe('Slack','#acme-code',b,'I8','slack')
@scr('I9','Customer channel: order update and specialist reply','Channel surfaces',route='channel')
def i9(m):
    b=msg('Acme Studio','09:12',T('Order 4471 shipped. Tracking: example.com/t/4471')+card(kv([('Items','2'),('Arrives','Thu 19 Dec')]),'4px 14'),'AS')+msg('You','09:30',T('Can I change the delivery address?'),'YO')+msg('Eve','09:30',T('The order has shipped, so the address cannot change here. I have asked a specialist to review options.')+buttons(chip('handed to a specialist','info')),'EV',True)+msg('Sofia (support)','09:41',T('Hi, I can redirect it to a pickup point. Which one would you like?'),'SO')
    return chanframe('Customer channel','Acme Studio support',b,'I9','channel')
@scr('I10','Pull request with screenshot or narrated video','Channel surfaces',route='github')
def i10(m):
    b=card(row(chip('Open','ok')+T('Update pricing page layout #491',15,500),8),14)+msg('eve-agent','20 min ago',T('Visual check after the change')+grid([col(mu('Before',12)+ph('screenshot',150)),col(mu('After',12)+ph('screenshot',150))],2,12,2)+card(row('<div style="width:34px;height:34px;border-radius:17px;background:'+C['fg']+';color:'+C['bg']+';display:flex;align-items:center;justify-content:center">▶</div>'+col(T('Narrated walkthrough',14,500)+mu('1:12, desktop and phone'),0),12),12),'EV',True)
    return chanframe('GitHub','acme/web pull request',b,'I10','github')

# ---------------- J
@scr('J1','Not found','Edges',route='/404')
def j1(m):
    return center(col(label('404')+H1('We could not find that page')+mu('The link may be old, or you may not have access to it.')+row(btn('Go to chat','pri')+btn('Back','sec'),8),14,'align-items:flex-start'),'J1','/404',480)
@scr('J2','Error page','Edges',route='/error')
def j2(m):
    return center(col(label('Error')+H1('Something went wrong')+mu('Eve could not load this page. Your work is saved. Reference: err_8f31c2 (example).')+banner('If it keeps happening, tell your admin and share the reference.','warn')+row(btn('Try again','pri')+btn('Report','sec'),8),14,'align-items:flex-start'),'J2','/error',480)

# ---------------- K
@scr('K1','Support console','Customer support',route='/support')
def k1(m):
    q=[('Order 4471 address','Sofia needs help','now',True,'err'),('Refund over limit','Waiting for policy','12 m',False,'warn'),('Login code not arriving','Eve answering','25 m',False,'ok'),('Damaged item photo','Needs specialist','1 h',False,'warn')]
    queue=col(label('Escalation queue')+''.join(card(col(row(T(a,13,500)+spacer()+chip(t),6)+mu(b,12),2),10,f'border-color:{C["fg"] if s else C["bm"]}') for a,b,t,s,_ in q),8)
    conv=col(row(avatar('CL')+col(T('client@example.com',14,500)+mu('Order 4471 · opened 09:30'),0)+spacer()+chip('escalated','warn'),10)+bubble('u','Can I change the delivery address?')+bubble('a','The order has shipped, so I cannot change it. I have asked a specialist.')+card(row(T('Takeover',14,500)+mu('Eve pauses while you reply',12)+spacer()+switch(True),10),12)+spacer()+card(row(T('Type a reply',14,400,C['mu'],'flex:1')+btn('Resolve','sec','height:36px')+btn('Send reply','pri','height:36px'),8),8)+mu('Also: loading skeleton, empty queue ("All caught up"), error banner if the ticket system is down.',12),12,'flex:1;min-height:0')
    body=conv if m else row(f'<div style="width:280px;flex:none">{queue}</div>'+f'<div style="flex:1;align-self:stretch;display:flex;flex-direction:column">{conv}</div>',20,'align-items:stretch;flex:1;min-height:0')
    if m: body=queue+conv
    return app('Chat','Support console',body,'' if m else chip('3 waiting','warn'),sid='K1',route='/support')
@scr('K2','Customer record','Customer support',route='/support/orders')
def k2(m):
    t=table(['Order','Date','Total','Status'],[['4471','3 Dec','$84.00',chip('shipped','info')],['4302','12 Nov','$129.00',chip('delivered','ok')],['4188','30 Oct','$42.00',chip('refunded','mu')]],[1,1,1,1])
    pol=card(col(label('What policy allows and why')+T('Refund: allowed',15,500)+mu('Order 4471 was paid 14 days ago. The refund window is 30 days.',13)+T('Address change: not allowed',15,500)+mu('Shipped orders cannot be edited. Offer a pickup point instead.',13)+row(chip('refund up to $100','ok')+chip('needs owner above','warn'),6,'flex-wrap:wrap'),10),16)
    return app('Chat','Customer record',grid([card(col(row(avatar('CL',40)+col(T('client@example.com',15,500)+mu('Customer since 2023'),0),12)+kv([('Orders','3'),('Lifetime','$255.00'),('Open tickets','1')]),10),16),pol],2,16,1)+t,'',sid='K2',route='/support/orders')
@scr('K3','Support settings','Customer support',route='/admin/support')
def k3(m):
    b=tabs(['Policy','Channels','Ticket system'])+grid([card(col(label('Policy')+field('Refund window','30 days')+field('Auto-refund limit','$100')+check('Escalate when over limit'),12),16),card(col(label('Channels and tickets')+listrow('Customer channel','Web chat',chip('on','ok'))+listrow('Email','support@example.com',chip('on','ok'))+select('Ticket system','Helpdesk (example)'),6),16)],2,16,1)+mu('Also: saved confirmation toast; error banner if the ticket system fails the test.',12)
    return app('Capabilities','Support settings',b,btn('Save','pri'),sid='K3',route='/admin/support')

# ---------------- L
def board(inner,sid,route):
    return f'<div style="position:relative;width:1440px;height:900px;overflow:hidden;background:{C["bg"]};padding:24px 40px;box-sizing:border-box;{FONT}color:{C["fg"]}">{inner}{kit._tag(sid,route)}</div>'
def _l1cells(small=False):
    ES=[('No chats','Start a chat to see it here.','New chat','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>'),('No memory yet','Eve saves things you ask it to remember.','Add a memory','<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l4-1 11-11-3-3L5 16z"/></svg>'),('No knowledge','Connect a source so Eve can cite it.','Add source','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16M10 10v9"/></svg>'),('No tasks','Tasks you hand to Eve appear here.','Create task','<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/></svg>'),('No connections','Connect Slack, GitHub or email.','Connect app','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 8h13l-3-3M19 16H6l3 3"/></svg>'),('No schedules','Nothing runs on a timer yet.','New schedule','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>'),('No approvals','Nothing is waiting for you.','View history','✓'),('No results','Try fewer words or another filter.','Clear filters','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/></svg>'),('No access','Ask an admin for access.','Request access','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M6 18L18 6"/></svg>'),('You are offline','Changes will sync when you reconnect.','Retry','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>')]
    return [card(empty(t,b,a,i).replace('padding:40px 16px','padding:22px 12px'),0) for t,b,a,i in ES]
@scr('L1','Empty-state catalogue','System states',route='component board')
def l1(m):
    cells=_l1cells()
    if m: cells=cells[:4]
    light=col(label('Light')+grid(cells,5,12,1 if False else 1),10)
    dk=with_theme('dark',lambda: f'<div style="background:{C["bg"]};border-radius:12px;padding:14px">'+col(label('Dark')+grid([card(empty('No chats','Start a chat to see it here.','New chat','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg>'),0),card(empty('You are offline','Changes will sync when you reconnect.','Retry','<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'),0),card(empty('No access','Ask an admin for access.','Request access','<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M6 18L18 6"/></svg>'),0)],3,12,1),10)+'</div>')
    inner=col(H1('Empty states')+light+(dk if not m else ''),16)
    return app('Chat','Empty states',light+dk if m else light+dk,sid='L1',route='component board') if m else board(col(H2("Empty states, one action each",26)+grid(cells,5,12)+dk,12),'L1','component board')
def _sk_chat(): return col(skel('60%',36,12)+skel('90%')+skel('80%')+skel('70%'),8)
def _sk_hist(): return col(''.join(row(skel('32px',32,16)+col(skel('70%')+skel('40%',10),4,'flex:1'),10) for _ in range(3)),10)
def _sk_table(): return col(skel('100%',12)+''.join(skel('100%',22) for _ in range(4)),8)
def _sk_cards(): return grid([skel('100%',54,10) for _ in range(4)],2,8)
def _sk_detail(): return col(skel('50%',24)+skel('100%',10)+skel('90%',10)+skel('100%',90,10),8)
def _sk_form(): return col(''.join(skel('30%',10)+skel('100%',38) for _ in range(2))+skel('40%',36),6)
def _sk_side(): return col(skel('50%',10)+''.join(skel('85%',22) for _ in range(4)),8)
def _sk_chart(): return row(''.join(f'<div style="flex:1;height:{h}px;border-radius:3px;background:{C["bm"]}"></div>' for h in (40,70,55,90,60,100)),6,'align-items:flex-end;height:100px')
@scr('L2','Skeleton catalogue','System states',route='component board')
def l2(m):
    items=[('Chat stream',_sk_chat),('History list',_sk_hist),('Table',_sk_table),('Card grid',_sk_cards),('Detail page',_sk_detail),('Form',_sk_form),('Sidebar',_sk_side),('Chart',_sk_chart)]
    cs=[card(col(label(n)+f(),10),14) for n,f in items]
    if m: return app('Chat','Skeletons',grid(cs[:6],2,10,2),sid='L2',route='component board')
    return board(col(H2("Loading skeletons",26)+grid(cs,4,16)+mu("Each skeleton has the same size and rhythm as the loaded content. Light theme shown.",13),16),'L2','component board')

# ---------------- M
def _sheet():
    roles=[('bg',C['bg']),('card',C['card']),('fg',C['fg']),('mu',C['mu']),('border',C['bd']),('pri',C['pri']),('ok',C['ok']),('warn',C['warn']),('err',C['err']),('info',C['info'])]
    sw_=wrap(''.join(col(f'<div style="width:48px;height:32px;border-radius:6px;background:{v};border:1px solid {C["bm"]}"></div>'+mu(n,10),2) for n,v in roles),8)
    ty=wrap(''.join(f'<div style="font-size:{z}px;line-height:1.1;font-weight:400;color:{C["fg"]}">{z}</div>' for z in ((64,40,28,24,18,14,12) if not M else (40,28,24,18,14,12))),9).replace('flex-wrap:wrap','flex-wrap:wrap;align-items:baseline')
    rad=row(''.join(f'<div style="width:44px;height:44px;border:1px solid {C["bd"]};border-radius:{r}px;font-size:10px;display:flex;align-items:center;justify-content:center;color:{C["mu"]}">{r}</div>' for r in (4,6,8,12)),8)
    btns=wrap(btn('Main action','pri')+btn('Secondary','sec')+btn('Ghost','ghost')+btn('Delete','des'),8)
    form=col(row(field('Name','Acme Studio',x='flex:1')+field('Email','maya@',err='Enter a full address',x='flex:1'),8,'align-items:flex-start')+select('Role','Member'),8)
    chips=wrap(chip('active','ok')+chip('waiting','warn')+chip('failed','err')+chip('running','info')+chip('draft'),6)
    bn=col(banner('Heads up: key expires soon.','warn')+banner('Saved.','ok'),6)
    tb=table(['Name','Status'],[['Northwind',chip('active','ok')],['Orbit',chip('draft')]],[2,1])
    ap=approval('Sends this message to client@example.com.')
    ch=col(bubble('u','Summarise this week')+bubble('a','Three tasks finished, two waiting.')+tool('search_orders','done'),8)
    g=lambda items: col(''.join(col(label(n)+x,6) for n,x in items),12)
    A=g([('Colour',sw_),('Type scale',ty),('Radii',rad),('Buttons',btns),('States',chips),('Banners',bn),('Card',card(col(T('Card title',15,500)+mu('Hairline border, 12px radius.'),4),12))])
    B=g([('Forms',form),('Table',tb),('Approval',ap),('Agent chat',ch)])
    return grid([A,B],2,16,1)
@scr('M1','Design system sheet','Design system',route='/design')
def m1(m):
    L=_sheet()
    D=with_theme('dark',lambda: f'<div style="background:{C["bg"]};color:{C["fg"]};border-radius:12px;padding:16px">'+_sheet()+'</div>')
    body=grid([f'<div>{L}</div>',D],2,20,2) if not m else col(L+D,16)
    if m: return app('Chat','Design system',f'<div style="overflow:hidden;flex:1">{L}</div>',sid='M1',route='/design')
    return f'<div style="position:relative;width:1440px;height:900px;overflow:hidden;background:{C["bg"]};padding:24px 40px;box-sizing:border-box;{FONT}color:{C["fg"]}">{col(H2("Design system, light and dark",26)+body,14)}{kit._tag("M1","/design")}</div>'
