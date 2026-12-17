# Notification System Implementation Plan

## Goal
Add a comprehensive in-game notification system with Bell icon in top bar, real-time Socket.IO updates, server-persisted notifications with read status, and Discord DM delivery (using existing Discord OAuth + bot token). No email/SMS.

## Requirements Summary
- **Top Bar**: Bell icon (🔔) in `.ub-actions` (far right), before Tutorial (?) and Bug Report (🐛), with unread count badge
- **Dropdown**: Full history (read + unread), click navigates to relevant tab + highlights entity
- **Real-time**: Socket.IO push from server
- **Preferences**: Per-type × per-channel matrix (In-Game, Discord DM) in existing Settings → Notifications sub-tab
- **Discord**: DM via bot token when user has `discordId` and Discord toggle enabled for that type
- **Persistence**: Server-side notification store per account with read/unread status
- **Events**: Comprehensive coverage (wars, treaties, aid, situations, research, elections, alliances, messages, etc.)

---

## Data Model

### Account Database Extensions (`core/databases/account-database.js`)
Add to schema:
```javascript
// Notification channels linked to account
discordDmEnabled: { type: 'boolean', default: true },  // global Discord DM opt-in
phoneNumber: { type: 'string', indexed: true },        // reserved for future
phoneVerified: { type: 'boolean', default: false },    // reserved for future
```

### Player Settings Extensions (`entities/Player.js` → `ensureSettingsDefaults`)
Add to `player.settings.notifications`:
```javascript
notifications: {
  // Existing keys (keep)
  battles: true,
  trade: true,
  diplomacy: true,
  research: true,
  general: true,
  // New keys for comprehensive coverage
  warDeclared: true,
  warRoundEnd: true,
  warEnded: true,
  treatyProposed: true,
  treatyDecided: true,
  aidReceived: true,
  aidDecided: true,
  situationSpawned: true,
  situationResolved: true,
  researchCompleted: true,
  electionEvent: true,
  allianceEvent: true,
  messageReceived: true,
  // Per-type channel toggles (In-Game, Discord)
  channels: {
    warDeclared:       { inGame: true, discord: true },
    warRoundEnd:       { inGame: true, discord: false },
    warEnded:          { inGame: true, discord: true },
    treatyProposed:    { inGame: true, discord: true },
    treatyDecided:     { inGame: true, discord: true },
    aidReceived:       { inGame: true, discord: false },
    aidDecided:        { inGame: true, discord: false },
    situationSpawned:  { inGame: true, discord: false },
    situationResolved: { inGame: true, discord: false },
    researchCompleted: { inGame: true, discord: false },
    electionEvent:     { inGame: true, discord: false },
    allianceEvent:     { inGame: true, discord: true },
    messageReceived:   { inGame: true, discord: false },
  }
}
```

### Notification Record (Server-Side Persistence)
New database: `core/databases/notification-database.js` (extends `BaseDatabase`)
```javascript
{
  id: { type: 'string', required: true, indexed: true },        // UUID
  accountId: { type: 'string', required: true, indexed: true }, // recipient account
  type: { type: 'string', required: true, indexed: true },      // e.g., 'warDeclared'
  title: { type: 'string', required: true },
  body: { type: 'string' },
  entityType: { type: 'string' },    // 'war' | 'treaty' | 'aid' | 'situation' | 'research' | 'election' | 'alliance' | 'message'
  entityId: { type: 'string', indexed: true },  // warId, treatyId, aidId, situationId, etc.
  read: { type: 'boolean', default: false, indexed: true },
  createdAt: { type: 'number', required: true, indexed: true },
  discordSent: { type: 'boolean', default: false }
}
```

---

## Architecture

### 1. Server-Side Components

#### A. Notification Database (`core/databases/notification-database.js`)
- CRUD for notification records
- Query by accountId + read status + pagination
- Mark read / mark all read
- Cleanup old read notifications (e.g., >30 days)

#### B. Notification Service (`server/notification-service.js`)
Central service for creating and delivering notifications:
```javascript
class NotificationService {
  constructor(world) { this.world = world; }

  // Core creation
  async create(accountId, type, { title, body, entityType, entityId, channels }) { }

  // Delivery
  async deliver(notification) {
    // 1. Persist to notification DB
    // 2. If channels.inGame → push via Socket.IO to account's sockets
    // 3. If channels.discord && account.discordId && account.discordDmEnabled → send DM via Discord bot
  }

  // Socket.IO push
  pushToAccount(accountId, notification) { }

  // Discord DM
  async sendDiscordDM(discordId, notification) { }
}
```

#### C. Event Integration Points
Hook into existing systems to emit notifications (via `NotificationService.create`):
- **WarManager** (`server/world-war.js`): `declareWar` → `warDeclared` to defender; `round end` → `warRoundEnd` to participants; `war end` → `warEnded`
- **DiplomacyManager** (`server/world-diplomacy.js`): `treatyPropose` → `treatyProposed` to target; `treatyRespond` → `treatyDecided` to proposer; `treatyCancel` → `treatyDecided`
- **TradeManager/Aid** (`server/world-trade.js`): `proposeAid` → `aidReceived` to target; `aidRespond` → `aidDecided` to sender
- **EventsSystem** (`systems/Nation/events-system.js`): situation spawn/resolve → `situationSpawned`/`situationResolved`
- **ResearchSystem** (`server/world-research.js` / `systems/Nation/research-system.js`): completion → `researchCompleted`
- **ElectionManager** (`server/world-elect.js`): election events → `electionEvent`
- **AllianceSystem** (`server/world-alliance.js`): invites, kicks, etc. → `allianceEvent`
- **Chat/Forum** (`server/world-chat.js`, `systems/Chat/forum-system.js`): messages/mentions → `messageReceived`

#### D. API Routes (`server.js` additions)
```
GET    /api/notifications?limit=50&offset=0&unreadOnly=false
POST   /api/notifications/read           { ids: string[] }
POST   /api/notifications/read-all
GET    /api/notifications/unread-count
```

#### E. Socket.IO Events
- Server → Client: `notification:new` (single), `notification:count` (unread count)
- Client → Server: `notification:read` (ack read), `notification:read-all`

---

### 2. Client-Side Components

#### A. Top Bar Bell Icon (`index.html` + `ui/live/game/topbar.js`)
Add to `.ub-actions` in index.html (before tutorial button):
```html
<button class="ub-slot ub-bell-btn" id="ub-bell-btn" data-action="openNotifications" aria-label="Notifications" title="Notifications">
  <span class="ub-bell-icon">🔔</span>
  <span class="ub-bell-badge" id="ub-bell-badge" hidden>0</span>
</button>
```
CSS: `.ub-bell-badge` positioned top-right of bell, red background, white text, hidden when 0.

#### B. Notifications Dropdown (`ui/live/game/topbar.js` → `updateUserBar`)
- Render dropdown (`#ub-bell-drop`) with notification list
- Each item: icon by type, title, body, timestamp, read/unread styling
- Click action: `data-action="notificationClick"` with payload `{ entityType, entityId, notificationId }`
- Mark read on click (or on dropdown open for visible items)
- "Mark all read" button at bottom

#### C. Notification Click Handler (`ui/live/game/handlers/navigation.js` or new `notifications.js`)
```javascript
function handleNotificationClick(payload) {
  const { entityType, entityId, notificationId } = payload;
  // 1. Mark notification read via API
  // 2. Navigate to tab based on entityType:
  //    war → 'wars' tab, highlight war row
  //    treaty → 'alliance' tab (diplomacy sub-tab), highlight treaty
  //    aid → 'world' tab (trade sub-tab), highlight aid
  //    situation → 'nation' tab (situations panel)
  //    research → 'nation' tab (research panel)
  //    election → 'alliance' or 'nation' tab
  //    alliance → 'alliance' tab
  //    message → 'news' or 'alliance' tab
  // 3. Scroll/highlight entity (may need tab-specific coordination)
}
```

#### D. Settings Tab Extension (`ui/components/tabs/settings-tab.js`)
Extend `NOTIFICATION_KEYS` and `renderNotifications`:
- Group by category (War, Diplomacy, Aid, Situations, etc.)
- Each row: label, description, **two toggles** (In-Game, Discord)
- Discord toggle only enabled if account has `discordId` (show "Link Discord" prompt if not)
- Save via existing `settingsToggle` action (payload includes `group: 'notifications', key: 'warDeclared.channels.inGame'`)

#### E. Discord Link Status (`ui/components/tabs/settings-tab.js` → `renderImages` or `renderPrivacy`)
Show Discord linked status with "Link Discord" button (calls `/auth/link/discord`).

#### F. Socket.IO Client Listener (`ui/live/game.js` or new `notifications-client.js`)
```javascript
socket.on('notification:new', (notif) => {
  // Add to dropdown, update badge count, play sound if enabled
});
socket.on('notification:count', (count) => {
  // Update badge
});
```

---

## Implementation Tasks

### Phase 1: Server Foundation
1. **Create `core/databases/notification-database.js`** - Schema, CRUD, queries
2. **Create `server/notification-service.js`** - Create, persist, deliver (Socket.IO + Discord)
3. **Add Discord bot client** - Initialize `discord.js` client with bot token in `server.js`
4. **Add API routes** in `server.js` for notifications CRUD
5. **Add Socket.IO events** in `server.js` (authenticated socket gets `notification:new`, `notification:count`)

### Phase 2: Event Hooks
6. **Wire WarManager** → `warDeclared`, `warRoundEnd`, `warEnded`
7. **Wire DiplomacyManager** → `treatyProposed`, `treatyDecided`
8. **Wire TradeManager** → `aidReceived`, `aidDecided`
9. **Wire EventsSystem** → `situationSpawned`, `situationResolved`
10. **Wire ResearchSystem** → `researchCompleted`
11. **Wire ElectionManager** → `electionEvent`
12. **Wire Alliance/Chat** → `allianceEvent`, `messageReceived`

### Phase 3: Client UI
13. **Add bell icon + badge** to `index.html` and `ui/live/game/topbar.js`
14. **Build dropdown rendering** in `topbar.js` (`updateUserBar`)
15. **Add click handler** in `ui/live/game/handlers/navigation.js` (or new `notifications.js`)
16. **Add Socket.IO listeners** in `ui/live/game.js` for real-time updates
17. **Extend Settings → Notifications** in `ui/components/tabs/settings-tab.js` (per-type × channel toggles)
18. **Add Discord link status** in Settings → Images & Profile

### Phase 4: Preferences & Polish
19. **Extend `ensureSettingsDefaults`** in `entities/Player.js` with new keys + channels
20. **Add validation** in `server/world-actions.js` (settings action) for new keys
21. **Add account fields** `discordDmEnabled` to `account-database.js`
22. **Discord DM sender** in `notification-service.js` using `discord.js`
23. **Cleanup job** - periodic deletion of old read notifications

---

## Discord Bot Setup (User Action Required)
1. Create Discord Application at https://discord.com/developers/applications
2. Create Bot user, copy **Bot Token** → `.env` as `DISCORD_BOT_TOKEN`
3. Enable **Message Content Intent** and **Server Members Intent** in Bot settings
4. Install `discord.js`: `npm install discord.js`
5. Bot does NOT need to be in user's server; DMs work with just the user's Discord ID (from OAuth)

---

## Validation Plan

### Automated
- `npm test` - existing tests pass (baseline: 404 pass / 47 fail)
- `npm run check` - syntax check 282+ files

### Manual
1. **Top Bar**: Bell icon appears far right, badge shows count
2. **Dropdown**: Opens on click, shows notifications with correct icons/types
3. **Real-time**: Trigger war declare/treaty/aid → notification appears instantly without refresh
4. **Click Navigation**: Click war notification → Wars tab opens, war highlighted
5. **Read State**: Click marks read, badge decrements, "Mark all read" works
6. **Settings**: Notifications sub-tab shows In-Game + Discord toggles per type
7. **Discord DM**: Link Discord, enable Discord toggle for warDeclared, declare war → receive DM
8. **Persistence**: Restart server → notifications still there, read state preserved

---

## File Inventory (New / Modified)

### New Files
- `core/databases/notification-database.js`
- `server/notification-service.js`

### Modified Files
- `core/databases/account-database.js` - add `discordDmEnabled`, `phoneNumber`, `phoneVerified`
- `entities/Player.js` - extend `ensureSettingsDefaults` with new notification keys + channels
- `server/world-war.js` - emit notification events
- `server/world-diplomacy.js` - emit notification events
- `server/world-trade.js` - emit notification events
- `server/world-research.js` / `systems/Nation/research-system.js` - emit events
- `server/world-elect.js` - emit events
- `server/world-chat.js` / `systems/Chat/forum-system.js` - emit events
- `systems/Nation/events-system.js` - emit events
- `server.js` - Discord bot init, API routes, Socket.IO events
- `server/world-actions.js` - validate new settings keys
- `index.html` - bell button in `.ub-actions`
- `ui/live/game/topbar.js` - bell badge, dropdown rendering
- `ui/live/game/handlers/navigation.js` - notification click handler
- `ui/live/game.js` - Socket.IO listeners for notifications
- `ui/components/tabs/settings-tab.js` - extended Notifications sub-tab, Discord link status
- `ui/styles/components.css` - bell badge styles, dropdown styles

---

## Open Questions / Risks

1. **Tab Highlight Coordination**: Clicking notification → navigate to tab + highlight entity requires each tab to expose a "highlight entity" function. May need a registry pattern.

2. **Socket.IO Scale**: Each notification pushes to all sockets for an account. Fine for current scale; consider room-per-account if needed.

3. **Discord Rate Limits**: Discord DMs have strict rate limits (50 DMs/sec global, 1 DM/user/5s). Queue with backoff in `notification-service.js`.

4. **Notification Volume**: Comprehensive events = many notifications. Consider batching or "digest" mode for low-priority types.

5. **Cleanup Policy**: Define retention (e.g., unread forever, read >30 days auto-delete). Implement cron job.

6. **Account vs Nation**: Notifications stored per `accountId` (not `nationId`) since account links Discord/email. Nation changes don't lose notifications.

---

## Rollout
1. Deploy server changes (database migration auto-runs on load)
2. Deploy client changes
3. Test with admin account first
4. Enable for all users