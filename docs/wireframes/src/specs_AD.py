from kit import *
from reg import scr

def V(lab,inner,x=''): return col(label(lab)+inner,8,x)
def board(sid,route,title,items,n=2,actions=''):
    return app('Chat',title,grid([V(a,b) for a,b in items],n,16,1),actions,sid=sid,route=route)
def chatpage(sid,route,title,body,actions='',comp=None,aside=''):
    return app('Chat',title,col(body,14,'flex:1;overflow:hidden')+(comp or composer()),actions,aside,sid=sid,route=route)
def hist_aside(active=0):
    items=[('Q3 launch plan','Today'),('Customer email draft','Yesterday'),('Metrics definitions','Mon'),('Invoice reconciliation','Last week')]
    return f'<div style="width:300px;flex:none;border-right:1px solid {C["bm"]};padding:20px 14px;box-sizing:border-box">{btn("New chat","sec",full=True)}<div style="height:12px"></div>{label("Chats")}{lst([listrow(a,b) for a,b in items])}</div>'
def back(): return mu('← Back to sign in',13,'text-align:center')

# ---------------- A: Access
@scr('A2','Password gate (starter mode)','Access',route='/access')
def a2(m):
    return split(authcard(col(H2('Acme Studio is private')+mu('Enter the shared password to open this workspace.')+field('Shared password','••••••••••')+btn('Continue','pri',full=True)+banner('That password is not right. Try again, or ask the workspace owner.','err')+mu('Also: locked after 5 wrong tries for 10 minutes.',12),14)),'A2','/access')
@scr('A3','Sign up and create workspace','Access',route='/sign-up')
def a3(m):
    return split(authcard(col(H2('Create your workspace')+mu('You become the owner. Invite your team afterwards.')+field('Your name','Maya Rossi')+field('Email','maya@example.com')+field('Workspace name','Acme Studio',hint='eve.example.com/acme-studio')+check('I accept the terms and privacy notice')+btn('Create workspace','pri',full=True)+mu('Already have an account? Sign in',13,'text-align:center')+banner('That workspace address is taken. Try acme-studio-2.','err'),14)),'A3','/sign-up')
@scr('A4','Phone and OTP sign-in','Access',route='/sign-in/phone')
def a4(m):
    return split(authcard(col(H2('Sign in with your phone')+mu('We send a six-digit code by text message.')+row(select('Country','+00')+field('Phone number','000 000 0000',x='flex:2'),8,'align-items:flex-end')+btn('Send code','pri',full=True)+banner('No text arrived? Text "START" to the Eve number first, then try again.','info')+banner('We could not send a code to this number.','err')+back(),14)),'A4','/sign-in/phone')
@scr('A5','Accept invite','Access',route='/invite/[token]')
def a5(m):
    ok=authcard(col(row(avatar('AS',44)+col(T('Acme Studio',16,500)+mu('Maya Rossi invited you as Member'),2),12)+H2('Join Acme Studio')+field('Email','sam@example.com')+btn('Accept invite','pri',full=True)+mu('Already a member? Sign in',13,'text-align:center'),14))
    bad=banner('This invite has expired or was already used. Ask Maya Rossi for a new one.','err')
    return split(col(ok+bad,16),'A5','/invite/[token]')
@scr('A6','Auth error','Access',route='/auth/error')
def a6(m):
    return split(authcard(col(chip('error','err')+H2('We could not sign you in')+mu('The sign-in link expired or was already used. Links work once and last 10 minutes.')+kv([('Reference','auth_expired_link'),('Time','17 Dec, 09:41')])+btn('Back to sign in','pri',full=True)+btn('Contact the workspace owner','ghost',full=True),14)),'A6','/auth/error')
@scr('A7','Link Slack and phone by code','Access',route='/settings/channels')
def a7(m):
    slack=card(col(row(T('Slack',16,500)+spacer()+chip('not linked'),8)+mu('Run /eve link in Slack and enter the code it shows.')+field('Code from Slack','EVE-4F7K')+btn('Link Slack','pri')+banner('Slack linked to workspace Acme Studio.','ok'),12))
    ph=card(col(row(T('Phone',16,500)+spacer()+chip('verifying','warn'),8)+mu('We texted a code to +00 ••• ••• 0000.')+otp(6,3)+row(btn('Verify phone','sec')+mu('Resend in 0:24'),12)+banner('That code is wrong or expired.','err'),12))
    return app('Settings','Channels',grid([slack,ph],2,16,1),sid='A7',route='/settings/channels')
@scr('A8','One-time code entry','Access',route='/sign-in/code')
def a8(m):
    return split(authcard(col(H2('Enter your code')+mu('We sent a six-digit code to maya@example.com.')+otp(6,0)+btn('Verify','pri',full=True)+row(mu('Resend code in 0:42')+spacer()+T('Use another email',13,500),8)+banner('Wrong code. 2 tries left.','err')+banner('This code has expired. Request a new one.','warn')+mu('Also: verifying shows a spinner on the button; success goes to the chat.',12),14)),'A8','/sign-in/code')
@scr('A9','Create a passkey','Access',route='/sign-in/passkey')
def a9(m):
    main=authcard(col(f'<div style="width:56px;height:56px;border:1px solid {C["bd"]};border-radius:28px;display:flex;align-items:center;justify-content:center;font-size:24px"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/></svg></div>'+H2('Sign in faster with a passkey')+mu('Use your fingerprint, face or screen lock instead of a code. Nothing to remember.')+btn('Create passkey','pri',full=True)+btn('Not now','ghost',full=True)+banner('Passkey created. You can sign in with it next time.','ok')+banner('Cancelled on the device. Try again or skip.','err')+banner('This device does not support passkeys. You can keep using email codes.','warn'),14))
    return split(main,'A9','/sign-in/passkey')
@scr('A10','Passkeys and sign-in methods','Access',route='/settings/security')
def a10(m):
    pk=card(col(row(T('Passkeys',16,500)+spacer()+btn('Add passkey','pri','height:34px'),8)+lst([listrow('MacBook Pro','Added 3 Dec · used today',row(btn('Rename','ghost','height:32px')+btn('Remove','ghost','height:32px'),0)),listrow('Phone','Added 10 Dec · used 2 days ago',row(btn('Rename','ghost','height:32px')+btn('Remove','ghost','height:32px'),0))]),8))
    me=card(col(T('Other methods',16,500)+lst([listrow('Email code','maya@example.com',chip('on','ok')),listrow('Phone code','+00 ••• ••• 0000',chip('off')),listrow('Vercel','Not linked',chip('off'))]),8))
    ban=banner('Your only sign-in method is one passkey. Add another method before removing it.','warn')
    sk=card(col(skel('40%',16)+skel('70%')+skel('55%'),10))
    return app('Security','Passkeys and sign-in methods',col(ban+grid([pk,me],2,16,1)+mu('Also: loading shows rows as skeletons; a failed list shows an error banner with Retry.',12),16),sid='A10',route='/settings/security')
@scr('A11','Lost passkey recovery','Access',route='/sign-in/recover')
def a11(m):
    return split(authcard(col(H2('Lost your passkey?')+mu('Confirm your email with a code, then add a new passkey.')+row(chip('1 Email code','ok')+chip('2 New passkey')+'',6,'flex-wrap:wrap')+field('Email','maya@example.com')+btn('Email me a code','pri',full=True)+banner('The code does not match. Request a new one.','err')+banner('Recovered. Add a new passkey to finish.','ok')+back(),14)),'A11','/sign-in/recover')

# ---------------- B: Chat
@scr('B1','New chat home','Chat',route='/chat')
def b1(m):
    body=col(col(H2('Good morning, Maya')+mu('What should Eve work on for Acme Studio?'),6)+suggestions(['Summarise this week\'s orders','Draft a reply to a customer','Plan the Q3 launch'])+row(btn('Attach file','sec','height:34px')+btn('Run a task','sec','height:34px'),8,'flex-wrap:wrap')+mu('Also: loading shows skeleton prompts; with no history the sidebar says "No chats yet".',12),16,'flex:1')
    dev=row(chip('Device: Auto','info')+chip('Browser')+chip('Desktop'),6,'flex-wrap:wrap')
    return app('Chat','New chat',body+dev+composer('Ask Eve anything'),sid='B1',route='/chat',aside='' if m else hist_aside())
@scr('B3','History sidebar (collapsed rail) and delete','Chat',route='layout')
def b3(m):
    items=[('Q3 launch plan','Today'),('Customer email draft','Yesterday'),('Metrics definitions','Mon')]
    lst_=col(btn('New chat','sec',full=True)+label('Chats')+lst([listrow(a,b,'⋯') for a,b in items])+empty('No chats yet','Start a chat and it appears here.'),8)
    dlg=col(H2('Delete this chat?')+mu('"Customer email draft" and its files will be removed. This cannot be undone.')+row(spacer()+btn('Cancel','sec')+btn('Delete','des'),8),14)
    base=app('Chat','Customer email draft',col(bubble('u','Draft a reply to the customer.')+bubble('a','Here is a draft reply.'),12,'flex:1')+composer(),collapsed=True,aside='' if m else f'<div style="width:300px;flex:none;border-right:1px solid {C["bm"]};padding:20px 14px;box-sizing:border-box">{lst_}</div>',sid='B3',route='layout')
    return overlay(base,dlg,'B3','layout')
@scr('B4','Shared link resumes the session','Chat',route='/s/[id]')
def b4(m):
    body=banner('Resuming the shared session from Noah B. You can continue it.','info')+bubble('u','Compare supplier quotes for the studio lights.')+bubble('a','I found three quotes. Quote B is cheapest at 1,240 EUR.')+skel('60%')+banner('This link is no longer valid.','err')
    return chatpage('B4','/s/[id]','Supplier quotes',body)
@scr('B14','Read-only shared copy','Chat',route='/share/[id]')
def b14(m):
    body=banner('Read-only copy shared by Maya Rossi on 15 Dec. You cannot reply.','info')+bubble('u','Summarise the Q3 launch plan.')+bubble('a','Launch is set for 14 Oct. Three open risks: lead time, copy review, pricing sign-off.')+evidence(['Launch plan v3','Risk register'])+banner('This shared copy was removed by its owner.','err')
    return chatpage('B14','/share/[id]','Q3 launch plan (shared)',body,comp=btn('Start your own chat from this','pri',full=True)+'')
@scr('B5','Message parts','Chat',route='component')
def b5(m):
    return board('B5','component','Message parts',[('Reasoning',reasoning('Thought for 4 seconds')+reasoning('Thinking...')),('Grouped tool rows',col(tool('search_orders','done','order 4471')+tool('read_file','run','refund-policy.md')+tool('send_email','err','smtp refused'),6)),('Evidence list',evidence(['Order 4471, paid 3 Dec','Refund policy, section 2','Customer email, 16 Dec'])),('Loading',col(skel('80%')+skel('60%')+skel('70%'),8))])
@scr('B6','Approval card','Chat',route='component')
def b6(m):
    s='Sends this message to client@example.com from your workspace. It cannot be recalled.'
    done=card(col(row(label('Approval')+chip('approved','ok'),8)+mu('Sent to client@example.com at 09:42.'),8),16)
    rej=card(col(row(label('Approval')+chip('rejected','err'),8)+mu('You rejected this. Eve will not send it.'),8),16)
    return board('B6','component','Approval card',[('Waiting',approval(s)),('Approved',done),('Rejected',rej),('Error',card(col(row(label('Approval')+chip('failed','err'),8)+banner('Could not send: mail server unreachable.','err')+btn('Retry','sec'),10),16))])
@scr('B7','Connection authorization prompt','Chat',route='component')
def b7(m):
    p=card(col(row(label('Connection needed')+chip('waiting','warn'),8)+T('Eve needs access to Google Calendar to find a free slot.',14)+mu('Read events only. You can disconnect any time.')+row(btn('Skip','sec')+btn('Connect Google Calendar','pri'),8,'flex-wrap:wrap'),12),16)
    e=card(col(row(label('Connection needed')+chip('failed','err'),8)+banner('Authorization was cancelled. Connect again or skip.','err')+row(btn('Skip','sec')+btn('Try again','sec'),8),12),16)
    return board('B7','component','Connection authorization',[('Default',p),('Error',e)])
@scr('B8','Ask-question form','Chat',route='component')
def b8(m):
    ch=card(col(label('Eve asks')+T('Which supplier quote should I use?',15,500)+check('Quote A, 1,420 EUR',False)+check('Quote B, 1,240 EUR',True)+check('Quote C, 1,310 EUR',False)+btn('Send answer','pri'),10),16)
    tx=card(col(label('Eve asks')+T('What tone should the reply have?',15,500)+field('','Friendly and brief')+row(btn('Skip','sec')+btn('Send answer','pri'),8),10),16)
    return board('B8','component','Ask-question form',[('Choices',ch),('Typed answer',tx)])
@scr('B9','Generative UI card','Chat',route='component')
def b9(m):
    c=card(col(row(T('Orders this week',15,500)+spacer()+chip('+12%','ok'),8)+bars([4,6,5,8,7,9,11],90)+mu('Acme Studio, 10 to 16 Dec'),10),16)
    t=card(col(T('Top products',15,500)+lst([listrow('Studio lamp','212 sold',T('4,240 EUR',13)),listrow('Tripod','148 sold',T('2,960 EUR',13))]),4),16)
    l=card(col(skel('50%',16)+skel('100%',80)+skel('70%'),10),16)
    e=card(col(banner('This card could not be drawn. Showing the plain answer instead.','err')+mu('Orders rose 12% to 9 per day.'),10),16)
    return board('B9','component','Generative UI card',[('Chart',c),('Table',t),('Loading',l),('Error',e)])
@scr('B10','Composer connections menu','Chat',route='popover')
def b10(m):
    pop=card(col(label('Connections')+lst([listrow('Google Drive','Files',switch(True)),listrow('Gmail','Mail',switch(True)),listrow('Slack','Channels',switch(False)),listrow('GitHub','Not connected',btn('Connect','sec','height:30px'))])+btn('Manage connections','ghost'),6),12,f'width:{"100%" if m else "320px"};box-shadow:0 8px 24px rgba(0,0,0,.12)')
    body=col(bubble('u','Find the brand guide.')+bubble('a','Which source should I search?')+'<div style="flex:1"></div>'+pop,12,'flex:1;justify-content:flex-end')
    return app('Chat','New chat',body+composer('Ask Eve anything',row('<span style="font-size:13px;font-weight:500">+ Connections</span>')),sid='B10',route='popover')
@scr('B11','Setup-blocker state','Chat',route='state')
def b11(m):
    body=col(banner('Chat is paused: no model provider is set up for Acme Studio. Ask an admin to add one in Admin, Providers.','warn')+'<div style="flex:1"></div>'+btn('Open Providers','sec','align-self:flex-start')+f'<div style="opacity:.6">{composer("Chat is disabled until a provider is set up")}</div>',14,'flex:1')
    return app('Chat','New chat',body,sid='B11',route='state')
@scr('B12','Save-memory card','Chat',route='component')
def b12(m):
    c=card(col(row(label('Save to memory?')+chip('waiting','warn'),8)+T('"Maya prefers short replies, in English, signed with her first name."',14)+row(btn('Skip','sec')+btn('Save memory','pri'),8),12),16)
    d=card(col(row(label('Memory')+chip('saved','ok'),8)+mu('Saved. Edit it any time in Memory.'),8),16)
    return board('B12','component','Save-memory card',[('Waiting',c),('Saved',d)])
@scr('B13','Error toast','Chat',route='component')
def b13(m):
    base=app('Chat','Customer email draft',col(bubble('u','Draft a reply to the customer.')+bubble('a','Working on it...')+skel('50%'),12,'flex:1')+composer(),sid='B13',route='component')
    t=toast(row(col(T('Message failed',14,500)+mu('The model did not answer. Check your connection.',12),2)+spacer()+T('Retry',13,500),8),'err')
    return base[:-6]+t+'</div>' if False else base.replace(f'<div style="position:absolute;right:10px;bottom:6px',t+f'<div style="position:absolute;right:10px;bottom:6px',1)
@scr('B15','Result cards','Chat',route='component')
def b15(m):
    tl=card(col(T('Tasks',15,500)+lst([listrow('Send invoice to client','Due Fri',chip('open','info')),listrow('Review quote B','Due Mon',chip('done','ok'))]),4),16)
    tk=card(col(row(T('Reconcile invoices',15,500)+spacer()+chip('running','info'),8)+progress(60)+mu('Step 3 of 5, started 09:12'),10),16)
    st=card(col(T('Statistics',15,500)+row(stat('Orders','128')+stat('Refunds','3'),12),8),16)
    ta=card(col(T('Text analysis',15,500)+row(chip('positive','ok')+chip('refund request','warn'),6,'flex-wrap:wrap')+mu('Tone is polite. The customer asks for money back within the 30-day window.'),10),16)
    return board('B15','component','Result cards',[('Task list',tl),('Task',tk),('Statistics',st),('Text analysis',ta)])
@scr('B16','Stream inspector','Chat',route='component')
def b16(m):
    ins=card(col(row(label('Stream inspector')+chip('admin','vio')+spacer()+chip('streaming','info'),8)+code('00:00.00 start  msg_91f3\n00:00.41 tool   search_orders {"id":4471}\n00:01.20 result search_orders ok 212ms\n00:01.38 text   "The order was paid..."\n00:03.02 finish stop  tokens=1,204')+kv([('Model','example-model'),('Latency','3.0 s'),('Tokens','1,204')]),12),16)
    return app('Chat','Customer email draft',col(bubble('u','Check order 4471.')+bubble('a','The order was paid 14 days ago.')+ins,12,'flex:1'),sid='B16',route='component')
@scr('B17','All conversations with usage','Chat',route='/chat/history')
def b17(m):
    t=table(['Conversation','Channel','Messages','Usage'],[['Q3 launch plan','Web','42','18k tokens'],['Customer email draft','Slack','12','4k tokens'],['Refund call recap','Voice','27','9k tokens'],['Invoice check','Browser','9','6k tokens']],[3,1,1,1])
    return app('Chat','All conversations',row(field('','Search conversations',True,x='flex:1')+select('','All channels'),8)+t+skel('100%',44)+mu('Also: empty shows "No conversations yet".',12),sid='B17',route='/chat/history')

# ---------------- C: Voice
def wave(n=24,h=40): 
    import random; r=random.Random(3)
    return row(''.join(f'<div style="width:4px;height:{r.randint(6,h)}px;border-radius:2px;background:{C["fg"]}"></div>' for _ in range(n)),3,f'height:{h}px;justify-content:center')
def call(sid,extra,title='Voice call'):
    tr=card(col(label('Live transcript')+row(T('You',13,500)+mu('Where is order 4471?'),8,'align-items:flex-start')+row(T('Eve',13,500)+T('It shipped on 15 Dec and arrives tomorrow.',14),8,'align-items:flex-start'),8),14)
    ctl=row(btn('Mute','sec')+btn('End call','des'),8,'justify-content:center')
    return app('Voice',title,col(row(chip('connected','ok')+mu('02:41 of 10:00'),8)+card(col(wave(),16),20)+tr+extra+ctl,16),sid=sid,route='/voice')
@scr('C1','Call screen','Voice',route='/voice')
def c1(m):
    pre=card(col(T('Start a call with Eve',16,500)+mu('Eve needs your microphone. Calls last up to 10 minutes.')+row(btn('Start call','pri')+btn('Allow microphone','sec'),8,'flex-wrap:wrap')+banner('Microphone blocked. Allow it in the browser address bar.','err'),10),16)
    cn=row(chip('connecting','info')+mu('Setting up the call...'),8)
    cap=banner('Muted. Eve cannot hear you.','warn')
    return app('Voice','Voice call',col(pre+cn+cap+card(col(label('Live transcript')+row(T('You',13,500)+mu('Where is order 4471?'),8)+row(T('Eve',13,500)+T('It shipped on 15 Dec.',14),8)+mu('Time left 07:19',12),8),14)+mu('Also: not configured shows "Voice is not set up. Ask an admin."',12),14),btn('End call','des','height:34px'),sid='C1',route='/voice')
@scr('C2','Call with approval prompt','Voice',route='/voice')
def c2(m):
    ap=approval('Eve wants to send the delivery update to client@example.com. Say "approve" or tap a button.','Approve','Reject','waiting by voice','warn',mu('Listening for your answer...',12))
    ok=banner('Approved by voice. Message sent.','ok')
    return call('C2',ap+ok)

# ---------------- D: Browser agent
def shotbox(h=300,cap='Checkout page'): return ph(f'screenshot · {cap}',h)
@scr('D1','Chat with browser capture panel','Browser',route='/browser/[id]')
def d1(m):
    panel=card(col(row(field('','https://example.com/orders',x='flex:1')+chip('running','info'),8)+shotbox(180 if m else 360)+row(''.join(ph('prev',40,'64px') for _ in range(4)),8)+mu('Also: empty shows "No page open yet"; device Browser or Desktop.',12),10),14)
    chat=col(bubble('u','Check the status of order 4471.')+tool('open_page','done','example.com/orders')+tool('click','run','Track order')+bubble('a','Opening the tracking page now.'),12,'flex:1')
    body=col(chat,12,'flex:1') if m else ''
    if m: return app('Browser','Order check',panel+chat+composer(),sid='D1',route='/browser/[id]')
    return app('Browser','Order check',f'<div style="display:flex;gap:20px;flex:1;min-height:0"><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:12px">{chat}{composer()}</div><div style="width:520px;flex:none">{panel}</div></div>',sid='D1',route='/browser/[id]')
@scr('D2','Human handoff and live view','Browser',route='/handoff/[token]')
def d2(m):
    live=card(col(row(chip('you have control','warn')+mu('Live view'),8)+shotbox(200 if m else 360,'Bank sign-in page')+banner('Eve paused: this page needs you to sign in. Nothing you type is shown to Eve.','warn'),10),14)
    act=row(btn('Hand back to Eve','pri')+btn('Cancel task','sec'),8,'flex-wrap:wrap')
    err=banner('This handoff link expired. Ask Eve for a new one.','err')
    return app('Browser','Handoff',col(live+act+err,14),sid='D2',route='/handoff/[token]')
@scr('D3','Interaction prompt','Browser',route='component')
def d3(m):
    o=card(col(label('Eve asks')+T('Which shipping option should I choose?',15,500)+check('Standard, 3 days',False)+check('Express, next day',True)+btn('Continue','pri'),10),16)
    t=card(col(label('Eve asks')+T('Enter the promo code printed on the invoice.',15,500)+field('','EXAMPLE10')+row(btn('Skip','sec')+btn('Send','pri'),8),10),16)
    return board('D3','component','Interaction prompt',[('Options',o),('Free text',t)])
