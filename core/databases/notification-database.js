/**
 * Notification Database - Handles persistent notification records per account
 * Source of truth: server/notification-service.js
 * Persisted to: saves/db/notifications.json
 */
const { BaseDatabase } = require('./base-database');
const { randomUUID } = require('node:crypto');

class NotificationDatabase extends BaseDatabase {
    constructor(options = {}) {
        const schema = {
            id: { type: 'string', required: true, indexed: true },
            accountId: { type: 'string', required: true, indexed: true },
            type: { type: 'string', required: true, indexed: true },
            title: { type: 'string', required: true },
            body: { type: 'string' },
            entityType: { type: 'string' },
            entityId: { type: 'string', indexed: true },
            read: { type: 'boolean', default: false, indexed: true },
            createdAt: { type: 'number', required: true, indexed: true },
            discordSent: { type: 'boolean', default: false }
        };

        super('notifications', schema, options);
    }

    async createNotification(notificationData) {
        const id = notificationData.id || randomUUID();
        const notification = {
            id,
            accountId: notificationData.accountId,
            type: notificationData.type,
            title: notificationData.title,
            body: notificationData.body || '',
            entityType: notificationData.entityType || '',
            entityId: notificationData.entityId || '',
            read: false,
            createdAt: notificationData.createdAt || Date.now(),
            discordSent: false
        };
        return await this.insert(id, notification);
    }

    async getNotifications(accountId, options = {}) {
        const { limit = 50, offset = 0, unreadOnly = false, type } = options;
        
        let notifications = await this.findByIndex('accountId', accountId, ['admin']);
        
        if (unreadOnly) {
            notifications = notifications.filter(n => !n.read);
        }
        
        if (type) {
            notifications = notifications.filter(n => n.type === type);
        }
        
        notifications.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        
        return notifications.slice(offset, offset + limit);
    }

    async getUnreadCount(accountId) {
        const notifications = await this.findByIndex('accountId', accountId, ['admin']);
        return notifications.filter(n => !n.read).length;
    }

    async markRead(notificationId) {
        return await this.update(notificationId, { read: true });
    }

    async markReadBatch(notificationIds) {
        let count = 0;
        for (const id of notificationIds) {
            const result = await this.update(id, { read: true });
            if (result) count++;
        }
        return count;
    }

    async markAllRead(accountId) {
        const notifications = await this.findByIndex('accountId', accountId, ['admin']);
        let count = 0;
        for (const n of notifications) {
            if (!n.read) {
                await this.update(n.id, { read: true });
                count++;
            }
        }
        return count;
    }

    async markDiscordSent(notificationId) {
        return await this.update(notificationId, { discordSent: true });
    }

    async cleanupOldRead(maxAgeMs = 30 * 24 * 60 * 60 * 1000) {
        const cutoff = Date.now() - maxAgeMs;
        const allNotifications = Array.from(this.data.values());
        let deleted = 0;
        
        for (const n of allNotifications) {
            if (n.read && n.createdAt < cutoff) {
                await this.delete(n.id);
                deleted++;
            }
        }
        return deleted;
    }

    hasPermissionToView(record, permissions) {
        if (permissions.includes('admin')) return true;
        return false;
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { NotificationDatabase };
}