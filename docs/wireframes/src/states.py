"""The other states of each app page, drawn beside it on the canvas: loading (a skeleton in the shape of the
loaded page, board L2), empty (board L1: icon, title, one line, one action) and error (what failed, that work is
saved, one way on). Which states a screen has comes from the States column of screen-inventory.md (L, E, Er);
every page that loads data also gets loading and error.

KIND picks the skeleton: chat (a conversation), home (the new chat), table, cards, list, form, detail, graph.
EMPTY is (title, line, action or None, icon). ASIDE_EMPTY: the empty state is the chat list beside the page,
not the page itself (B1, B3: a person with no chats yet still gets a working new chat)."""

KIND = {
    'A7': 'form', 'A10': 'list',
    'B1': 'home', 'B2': 'chat', 'B3': 'chat', 'B4': 'chat', 'B14': 'chat', 'B17': 'table',
    'C1': 'detail', 'C2': 'detail',
    'D1': 'chat', 'D2': 'detail',
    'E1': 'table', 'E2': 'detail', 'E12': 'detail', 'E3': 'list', 'E4': 'detail', 'E5': 'detail', 'E15': 'cards',
    'E16': 'cards', 'E13': 'table', 'E6': 'detail', 'E8': 'detail', 'E10': 'list',
    'F1': 'list', 'F2': 'list', 'F3': 'form', 'F4': 'list', 'F5': 'table', 'F6': 'list', 'F10': 'table',
    'F11': 'cards', 'F7': 'cards', 'F8': 'detail', 'F9': 'detail',
    'G1': 'form', 'G2': 'cards', 'G3': 'form', 'G4': 'form', 'G5': 'list', 'G6': 'detail', 'G8': 'list', 'G9': 'list',
    'H1': 'table', 'H2': 'cards', 'H3': 'list', 'H4': 'form', 'H5': 'table', 'H7': 'cards', 'H8': 'form',
    'H9': 'table', 'H10': 'list', 'H11': 'table', 'H12': 'table',
    'K1': 'chat', 'K2': 'table', 'K3': 'form',
    'N1': 'table', 'N3': 'detail', 'N5': 'table', 'N6': 'chat', 'N7': 'detail', 'N8': 'detail', 'N9': 'form',
    'N10': 'graph', 'N11': 'detail',
}

EMPTY = {
    'A10': ('No passkeys yet', 'Add one to sign in with your fingerprint, face or screen lock.', 'Add passkey', 'key'),
    'B1': ('No chats yet', 'Start a chat and it appears here.', None, 'message-square'),
    'B3': ('No chats yet', 'Start a chat and it appears here.', None, 'message-square'),
    'B17': ('No conversations yet', 'Chats from the web, Slack, voice and the browser show up here.', 'New chat', 'message-square'),
    'D1': ('No browser runs yet', 'Ask Eve to open a page and the capture shows here.', 'New browser task', 'globe'),
    'E1': ('No tasks', 'Tasks you hand to Eve appear here.', 'Create task', 'square-check'),
    'E3': ('No files yet', 'Files Eve saves or you upload appear here.', 'Upload file', 'folder'),
    'E15': ('No repositories yet', 'Onboard a repository and the factory starts on its issues.', 'Onboard a repo', 'factory'),
    'E16': ('No threads on the board', 'Threads from GitHub and Slack land here.', 'Connect GitHub', 'layout-grid'),
    'E13': ('No runs yet', 'Every run of the agent is listed here with its outcome.', None, 'play'),
    'E10': ('No watches', 'Eve checks a price, stock or page for you and tells you when it changes.', 'New watch', 'bell'),
    'F1': ('No memory yet', 'Eve saves things you ask it to remember.', 'Add a memory', 'brain'),
    'F2': ('No team memory yet', 'Shared facts for the team and its channels appear here.', 'Add a memory', 'brain'),
    'F4': ('No skills yet', 'Write down how the team does something and Eve follows it.', 'New skill', 'wrench'),
    'F5': ('No schedules', 'Nothing runs on a timer yet.', 'New schedule', 'clock'),
    'F6': ('No sources', 'Connect a source so Eve can cite it.', 'Add source', 'book'),
    'F10': ('No data models', 'Document a model so the analyst may query it.', 'Add model', 'database'),
    'F11': ('No ongoing work', 'Workstreams Eve keeps track of appear here.', None, 'briefcase'),
    'F7': ('No files yet', 'Generated files and assets appear here.', None, 'images'),
    'F8': ('No brand context', 'Write the brand document Eve uses for every draft.', 'Write brand context', 'palette'),
    'F9': ('No repository memory', 'The factory writes what it learns about a repository here.', None, 'code'),
    'G8': ('No saved identities', 'Logins the browser agent may use appear here.', 'Add identity', 'user'),
    'G9': ('The vault is empty', 'Add a login, a card or an address. It opens by link, never in chat.', 'Add item', 'lock'),
    'H1': ('Only you so far', 'Invite the people who will use Eve.', 'Invite member', 'users'),
    'H5': ('No changes yet', 'Every change Eve makes is listed here, with undo.', None, 'history'),
    'H9': ('No webhooks', 'Create a token so another system can start Eve.', 'New webhook', 'link'),
    'H10': ('No watched channels', 'Pick a channel and Eve follows it with a runbook.', 'Watch a channel', 'eye'),
    'H11': ('No eval runs yet', 'Run the evals of a module to see its results here.', 'Run evals', 'chart-column'),
    'H12': ('No data roles', 'Give people and channels a role before the analyst answers them.', 'Add role', 'shield-check'),
    'K1': ('No escalations', 'Nothing is waiting for a person.', None, 'inbox'),
    'K2': ('No customer selected', 'Search for a customer to see what policy lets you show.', None, 'search'),
    'N1': ('No documents yet', 'Upload files or connect Drive so Eve can answer from them.', 'Upload documents', 'file-text'),
    'N5': ('Nothing to index', 'New and changed documents queue here.', None, 'loader'),
    'N6': ('Ask your documents', 'Answers cite the passages they come from.', None, 'file-search'),
    'N7': ('No wiki pages yet', 'Start a page or let Eve draft one from your documents.', 'New page', 'wiki'),
    'N10': ('Nothing to map yet', 'The graph fills in as pages link to each other.', 'New page', 'graph'),
}

ASIDE_EMPTY = {'B1', 'B3'}

# The error a page shows when it is not "could not load": (title, line, action).
ERROR = {
    'B4': ('This link no longer works', 'Its owner stopped sharing it, or it expired.', 'Start a new chat'),
    'B14': ('This shared copy was removed', 'Its owner removed it. Ask them for a new link.', 'Go to Eve'),
}

# Screens also drawn in the dark theme (normal state): the ones being built or rebuilt now.
DARK = {'B1', 'B2', 'B3'}
