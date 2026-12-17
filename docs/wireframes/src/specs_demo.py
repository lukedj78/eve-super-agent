from kit import *
from reg import scr
@scr('A1','Sign in and sign up','Access',route='/sign-in')
def a1(m):
    inner=authcard(col(H2('Sign in to Eve')+mu('Use a passkey, or get a one-time code by email or phone.')+btn('Continue with passkey','pri',full=True)+row('<div style="flex:1;height:1px;background:'+C['bm']+'"></div>'+mu('or')+'<div style="flex:1;height:1px;background:'+C['bm']+'"></div>',10)+field('Email','maya@example.com')+btn('Email me a code','sec',full=True)+btn('Use phone number','sec',full=True)+btn('Sign in with Vercel','ghost',full=True)+mu('No account yet? Sign up',13,'text-align:center'),14))
    return center(inner,'A1','/sign-in')
@scr('B2','Conversation','Chat',route='/chat/[id]')
def b2(m):
    msgs=col(bubble('u','Draft a reply to the customer asking for a refund.')+reasoning()+tool('search_orders','done','order 4471')+bubble('a','The order was paid 14 days ago, inside the refund window. Here is a draft.')+evidence(['Order 4471, paid 3 Dec','Refund policy, section 2'])+approval('Sends this message to client@example.com from your workspace. It cannot be recalled.'),14,'flex:1;overflow:hidden')
    return app('Chat','Customer email draft',msgs+composer(),row(btn('Share','sec','height:32px'),8),'' if M else f'<div style="width:300px;border-right:1px solid {C["bm"]};padding:20px 14px;box-sizing:border-box">{label("Chats")}{lst([listrow("Q3 launch plan","Today"),listrow("Customer email draft","Yesterday"),listrow("Metrics definitions","Mon")])}</div>',sid='B2',route='/chat/[id]')
@scr('H1','Members and invites','Admin',route='/admin/members')
def h1(m):
    t=table(['Member','Role','Last active','Status'],[['Maya Rossi','Owner','Today',chip('active','ok')],['Noah B.','Member','Yesterday',chip('active','ok')],['sam@example.com','Member','—',chip('invited','warn')]],[3,1,1,1])
    return app('Members','Members and invites',tabs(['Members','Invites','Roles'])+t,btn('Invite member','pri'),sid='H1',route='/admin/members')
