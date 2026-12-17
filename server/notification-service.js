/**
 * Notification Service - Central service for creating and delivering notifications
 * Handles persistence, Socket.IO push, and Discord DM delivery
 */
const { randomUUID } = require('node:crypto');

class NotificationService {
    constructor(world) {
        this.world = world;
        this.notificationDb = world.notificationDb;
        this.discordClient = null;
        this.discordQueue = [];
        this.discordProcessing = false;
    }

    setDiscordClient(client) {
        this.discordClient = client;
    }

    /**
     * Get notification preferences for an account
     */
    getPreferences(accountId) {
        const account = this.world.state.accounts?.[accountId];
        if (!account?.nationId) return null;
        
        const ruler = this.world.rules.get(account.nationId);
        if (!ruler?.player?.settings?.notifications) return null;
        
        return ruler.player.settings.notifications;
    }

    /**
     * Check if a notification type should be delivered to a specific channel
     */
    shouldDeliver(preferences, type, channel) {
        if (!preferences) return { inGame: true, discord: false };
        
        // Check legacy boolean toggles first
        if (preferences[type] === false) return { inGame: false, discord: false };
        
        // Check new channel-specific toggles
        if (preferences.channels && preferences.channels[type]) {
            return {
                inGame: preferences.channels[type].inGame !== false,
                discord: preferences.channels[type].discord === true
            };
        }
        
        // Default: in-game only
        return { inGame: true, discord: false };
    }

    /**
     * Create and deliver a notification
     */
    async create(accountId, type, data) {
        const account = this.world.state.accounts?.[accountId];
        if (!account) return null;

        const preferences = this.getPreferences(accountId);
        const channels = this.shouldDeliver(preferences, type, 'inGame');

        const notification = {
            id: randomUUID(),
            accountId,
            type,
            title: data.title,
            body: data.body || '',
            entityType: data.entityType || '',
            entityId: data.entityId || '',
            read: false,
            createdAt: Date.now(),
            discordSent: false
        };

        // Persist to database
        await this.notificationDb.createNotification(notification);

        // Deliver via enabled channels
        await this.deliver(notification, channels, account);

        return notification;
    }

    /**
     * Deliver notification via enabled channels
     */
    async deliver(notification, channels, account) {
        // In-game: push via Socket.IO
        if (channels.inGame) {
            this.pushToAccount(notification.accountId, notification);
        }

        // Discord DM: queue for rate-limited delivery
        if (channels.discord && account.discordId && account.discordDmEnabled !== false) {
            this.queueDiscordDM(account.discordId, notification);
        }
    }

    /**
     * Push notification to all SSE connections for an account
     */
    pushToAccount(accountId, notification) {
        if (this.world.pushNotificationToAccount) {
            this.world.pushNotificationToAccount(accountId, notification);
        }
    }

    /**
     * Emit unread count to all SSE connections for an account
     */
    async emitUnreadCount(accountId) {
        if (!this.world.pushNotificationToAccount) return;

        const count = await this.notificationDb.getUnreadCount(accountId);
        
        this.world.pushNotificationToAccount(accountId, { type: 'count', count });
    }

    /**
     * Queue Discord DM for rate-limited delivery
     */
    queueDiscordDM(discordId, notification) {
        this.discordQueue.push({ discordId, notification });
        this.processDiscordQueue();
    }

    /**
     * Process Discord DM queue with rate limiting
     * Discord limits: 50 DMs/sec global, 1 DM/user/5s
     */
    async processDiscordQueue() {
        if (this.discordProcessing || this.discordQueue.length === 0 || !this.discordClient) return;

        this.discordProcessing = true;

        while (this.discordQueue.length > 0) {
            const { discordId, notification } = this.discordQueue.shift();
            
            try {
                await this.sendDiscordDM(discordId, notification);
                await this.notificationDb.markDiscordSent(notification.id);
                
                // Rate limit: 1 DM per user per 5 seconds
                await new Promise(resolve => setTimeout(resolve, 5000));
            } catch (error) {
                console.error('Failed to send Discord DM:', error.message);
                // Re-queue on failure (with max retries)
                if (!notification._discordRetries) notification._discordRetries = 0;
                if (notification._discordRetries < 3) {
                    notification._discordRetries++;
                    this.discordQueue.unshift({ discordId, notification });
                }
            }
        }

        this.discordProcessing = false;
    }

    /**
     * Send Discord DM using discord.js
     */
    async sendDiscordDM(discordId, notification) {
        if (!this.discordClient) throw new Error('Discord client not initialized');

        const user = await this.discordClient.users.fetch(discordId).catch(() => null);
        if (!user) throw new Error(`Discord user ${discordId} not found`);

        const embed = {
            color: this.getNotificationColor(notification.type),
            title: notification.title,
            description: notification.body,
            timestamp: new Date(notification.createdAt).toISOString(),
            footer: { text: 'Sovereignty Epochs' }
        };

        await user.send({ embeds: [embed] });
    }

    /**
     * Get color for notification type
     */
    getNotificationColor(type) {
        const colors = {
            warDeclared: 0xdc2626,      // red
            warRoundEnd: 0xf97316,      // orange
            warEnded: 0x16a34a,         // green
            treatyProposed: 0x3b82f6,   // blue
            treatyDecided: 0x8b5cf6,    // purple
            aidReceived: 0x10b981,      // emerald
            aidDecided: 0x6366f1,       // indigo
            situationSpawned: 0xf59e0b, // amber
            situationResolved: 0x22c55e, // green
            researchCompleted: 0x06b6d4, // cyan
            electionEvent: 0xec4899,    // pink
            allianceEvent: 0x6366f1,    // indigo
            messageReceived: 0x64748b   // slate
        };
        return colors[type] || 0x64748b;
    }

    /**
     * Mark notifications as read
     */
    async markRead(accountId, notificationIds) {
        await this.notificationDb.markReadBatch(notificationIds);
        await this.emitUnreadCount(accountId);
    }

    /**
     * Mark all notifications as read
     */
    async markAllRead(accountId) {
        await this.notificationDb.markAllRead(accountId);
        await this.emitUnreadCount(accountId);
    }

    /**
     * Get notifications for an account (for API)
     */
    async getNotifications(accountId, options = {}) {
        return await this.notificationDb.getNotifications(accountId, options);
    }

    /**
     * Get unread count for an account
     */
    async getUnreadCount(accountId) {
        return await this.notificationDb.getUnreadCount(accountId);
    }

    /**
     * Cleanup old read notifications
     */
    async cleanup() {
        return await this.notificationDb.cleanupOldRead();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NotificationService };
}