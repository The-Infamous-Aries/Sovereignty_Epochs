const passport = require('passport');
const LocalStrategy = require('passport-local').Strategy;
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const DiscordStrategy = require('passport-discord').Strategy;
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('node:crypto');

/**
 * Passport.js configuration for Empire.2 authentication
 * Supports local, Google OAuth, and Discord OAuth strategies
 */
class PassportConfig {
    constructor(databaseManager, world) {
        this.db = databaseManager;
        this.world = world || null;
        this.setupStrategies();
        this.setupSerialization();
    }

    /**
     * Look up the canonical username for an account ID.
     * If the account has completed nation setup, their chosen ruler name
     * is stored in world.state.accounts. Fall back to the DB username.
     */
    _resolveUsername(dbUser) {
        if (!this.world) return dbUser.username;
        const worldAccount = this.world.state?.accounts?.[dbUser.id];
        // Only use the world username if it was set during nation creation
        // (i.e. it doesn't look like our auto-generated placeholder)
        if (worldAccount?.username && worldAccount.username !== dbUser.username) {
            return worldAccount.username;
        }
        return dbUser.username;
    }

    setupStrategies() {
        // Local Strategy (username/password)
        passport.use(new LocalStrategy({
            usernameField: 'username',
            passwordField: 'password'
        }, async (username, password, done) => {
            try {
                const user = await this.db.findUserByUsername(username);
                
                if (!user) {
                    return done(null, false, { message: 'Username not found' });
                }

                if (!user.passwordHash) {
                    return done(null, false, { message: 'Account uses OAuth login' });
                }

                const validPassword = await bcrypt.compare(password, user.passwordHash);
                if (!validPassword) {
                    return done(null, false, { message: 'Invalid password' });
                }

                // Update last login
                await this.db.updateUser(user.id, { lastLogin: Date.now() });
                
                return done(null, user);
            } catch (error) {
                return done(error);
            }
        }));

        // Google OAuth Strategy (only register if credentials are configured)
        if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
            passport.use(new GoogleStrategy({
                clientID: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET,
                callbackURL: `${process.env.SERVER_URL}/auth/google/callback`
            }, async (accessToken, refreshToken, profile, done) => {
                try {
                    // Check if user exists with Google ID
                    let user = await this.db.findUserByGoogleId(profile.id);

                    if (user) {
                        // Returning Google user — update last login and avatar
                        await this.db.updateUser(user.id, {
                            lastLogin: Date.now(),
                            profilePicture: profile.photos[0]?.value || user.profilePicture
                        });
                        // Use the ruler name they set during nation creation if available
                        return done(null, { ...user, username: this._resolveUsername(user) });
                    }

                    // Check if email already exists (link Google to existing account)
                    user = await this.db.findUserByEmail(profile.emails[0].value);

                    if (user) {
                        await this.db.updateUser(user.id, {
                            googleId: profile.id,
                            profilePicture: profile.photos[0]?.value || user.profilePicture,
                            emailVerified: true,
                            lastLogin: Date.now()
                        });
                        return done(null, user);
                    }

                    // New Google user — create account with a temporary username.
                    // The user will choose their real ruler name in nation setup.
                    const newUser = {
                        id: randomUUID(),
                        username: this.generateUsername(profile.displayName),
                        email: profile.emails[0].value,
                        googleId: profile.id,
                        authProvider: 'google',
                        profilePicture: profile.photos[0]?.value,
                        emailVerified: true,
                        joinDate: Date.now(),
                        lastLogin: Date.now()
                    };

                    const userId = await this.db.createUser(newUser);
                    newUser.id = userId;

                    return done(null, newUser);
                } catch (error) {
                    return done(error);
                }
            }));
            console.log('Google OAuth strategy registered');
        } else {
            console.log('Google OAuth skipped — GOOGLE_CLIENT_ID/SECRET not set');
        }

        // Discord OAuth Strategy (only register if credentials are configured)
        if (process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET) {
            passport.use(new DiscordStrategy({
                clientID: process.env.DISCORD_CLIENT_ID,
                clientSecret: process.env.DISCORD_CLIENT_SECRET,
                callbackURL: `${process.env.SERVER_URL}/auth/discord/callback`,
                scope: ['identify', 'email']
            }, async (accessToken, refreshToken, profile, done) => {
                try {
                    // Check if user exists with Discord ID
                    let user = await this.db.findUserByDiscordId(profile.id);
                    
                    if (user) {
                        // Returning Discord user — update last login and avatar
                        await this.db.updateUser(user.id, {
                            lastLogin: Date.now(),
                            profilePicture: profile.avatar
                                ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
                                : user.profilePicture
                        });
                        return done(null, { ...user, username: this._resolveUsername(user) });
                    }

                    // Check if email already exists
                    if (profile.email) {
                        user = await this.db.findUserByEmail(profile.email);
                        
                        if (user) {
                            // Link Discord account to existing user
                            await this.db.updateUser(user.id, {
                                discordId: profile.id,
                                profilePicture: profile.avatar
                                    ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
                                    : user.profilePicture,
                                emailVerified: profile.verified || user.emailVerified,
                                lastLogin: Date.now()
                            });
                            return done(null, user);
                        }
                    }

                    // Create new user
                    const newUser = {
                        id: randomUUID(),
                        username: this.generateUsername(profile.username),
                        email: profile.email || '',
                        discordId: profile.id,
                        authProvider: 'discord',
                        profilePicture: profile.avatar
                            ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}.png`
                            : null,
                        emailVerified: profile.verified || false,
                        joinDate: Date.now(),
                        lastLogin: Date.now()
                    };

                    const userId = await this.db.createUser(newUser);
                    newUser.id = userId;
                    
                    return done(null, newUser);
                } catch (error) {
                    return done(error);
                }
            }));
            console.log('Discord OAuth strategy registered');
        } else {
            console.log('Discord OAuth skipped — DISCORD_CLIENT_ID/SECRET not set');
        }
    }

    setupSerialization() {
        passport.serializeUser((user, done) => {
            done(null, user.id);
        });

        passport.deserializeUser(async (id, done) => {
            try {
                const user = await this.db.findUserById(id);
                done(null, user);
            } catch (error) {
                done(error);
            }
        });
    }

    /**
     * Generate a temporary placeholder username for a new OAuth user.
     * This is only used internally until the user completes nation setup
     * and picks their real ruler name. It is never shown to the user.
     */
    generateUsername(displayName) {
        let base = String(displayName || '')
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '')
            .substring(0, 12);
        if (base.length < 2) base = 'player';
        return base + '_' + Math.random().toString(36).substring(2, 7);
    }

    /**
     * Generate JWT token for user
     */
    generateJWT(user) {
        const payload = {
            id: user.id,
            username: user.username,
            email: user.email,
            authProvider: user.authProvider
        };

        return jwt.sign(payload, process.env.JWT_SECRET, {
            expiresIn: '7d' // Token expires in 7 days
        });
    }

    /**
     * Verify JWT token
     */
    verifyJWT(token) {
        try {
            return jwt.verify(token, process.env.JWT_SECRET);
        } catch (error) {
            return null;
        }
    }

    /**
     * Hash password for local accounts
     */
    async hashPassword(password) {
        const saltRounds = 12;
        return await bcrypt.hash(password, saltRounds);
    }

    /**
     * Initialize passport middleware
     */
    initialize() {
        return passport.initialize();
    }

    /**
     * Session middleware
     */
    session() {
        return passport.session();
    }
}

module.exports = PassportConfig;