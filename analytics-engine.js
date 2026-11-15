/**
 * SMM Suite Pro - Analytics Engine
 * Handles data storage, scheduled snapshots, and insight correlation
 */

const fs = require('fs');
const path = require('path');
const { app } = require('electron');

const USER_DATA_DIR = app ? app.getPath('userData') : process.env.APPDATA || __dirname;
const ANALYTICS_DB_FILE = path.join(USER_DATA_DIR, 'analytics.json');

// Migrate old data if it exists
const oldPath = path.join(__dirname, 'analytics.json');
if (fs.existsSync(oldPath) && !fs.existsSync(ANALYTICS_DB_FILE)) {
    try { fs.copyFileSync(oldPath, ANALYTICS_DB_FILE); } catch (e) { }
}
// =====================================================
// DATABASE LAYER
// =====================================================

function loadAnalyticsDB() {
    const defaultDB = {
        snapshots: [],           // Daily/6-hourly follower snapshots
        contentPerformance: [],  // Per-post/reel analytics
        youtubeAnalytics: [],    // YouTube Studio data
        correlations: [],        // Churn/Growth correlations
        lastSyncTime: null
    };

    if (!fs.existsSync(ANALYTICS_DB_FILE)) {
        fs.writeFileSync(ANALYTICS_DB_FILE, JSON.stringify(defaultDB, null, 2));
        return defaultDB;
    }
    try {
        const data = JSON.parse(fs.readFileSync(ANALYTICS_DB_FILE, 'utf-8'));
        // Ensure all arrays exist (in case of corrupted/partial data)
        return {
            snapshots: data.snapshots || [],
            contentPerformance: data.contentPerformance || [],
            youtubeAnalytics: data.youtubeAnalytics || [],
            correlations: data.correlations || [],
            lastSyncTime: data.lastSyncTime || null
        };
    } catch (e) {
        console.error('[Analytics] Failed to load DB:', e);
        return defaultDB;
    }
}

function saveAnalyticsDB(data) {
    try {
        fs.writeFileSync(ANALYTICS_DB_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (e) {
        console.error('[Analytics] Failed to save DB:', e);
        return false;
    }
}

// =====================================================
// SNAPSHOT SYSTEM (Follower Tracking)
// =====================================================

function addSnapshot(platform, brandId, data) {
    const db = loadAnalyticsDB();
    const now = new Date();

    // Find previous snapshot for this platform/brand
    const previousSnapshots = db.snapshots.filter(
        s => s.platform === platform && s.brandId === brandId
    ).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    const lastSnapshot = previousSnapshots[0];
    const change = lastSnapshot ? data.followers - lastSnapshot.followers : 0;

    const snapshot = {
        id: `snap-${Date.now()}`,
        platform,
        brandId,
        timestamp: now.toISOString(),
        date: now.toISOString().split('T')[0],
        time: now.toTimeString().split(' ')[0].substring(0, 5),
        followers: data.followers || 0,
        following: data.following || 0,
        posts: data.posts || 0,
        reach: data.reach || 0,
        engagement: data.engagement || 0,
        change: change,
        changePercent: lastSnapshot ? ((change / lastSnapshot.followers) * 100).toFixed(2) : 0
    };

    db.snapshots.push(snapshot);
    db.lastSyncTime = now.toISOString();

    // Auto-correlate if negative change detected
    if (change < 0 && Math.abs(change) >= 3) {
        // Find recent content posted
        const recentContent = db.contentPerformance
            .filter(c => c.platform === platform && c.brandId === brandId)
            .filter(c => {
                const contentDate = new Date(c.postedAt || c.scrapedAt);
                const snapshotDate = new Date(snapshot.timestamp);
                const hoursDiff = (snapshotDate - contentDate) / (1000 * 60 * 60);
                return hoursDiff >= 0 && hoursDiff <= 24;
            });

        if (recentContent.length > 0) {
            db.correlations.push({
                id: `corr-${Date.now()}`,
                type: 'churn',
                platform,
                brandId,
                timestamp: now.toISOString(),
                followerChange: change,
                probableCause: recentContent[0].title || recentContent[0].id,
                contentId: recentContent[0].id,
                confidence: 'medium'
            });
        }
    }

    saveAnalyticsDB(db);
    return snapshot;
}

// =====================================================
// CONTENT PERFORMANCE STORAGE (Time Series)
// =====================================================

function addContentPerformance(platform, brandId, contentData) {
    const db = loadAnalyticsDB();
    const now = new Date();

    // TIME SERIES: Always create new entry for each scan
    // This allows tracking growth over time for the same content
    // contentId groups entries, timestamp makes each unique

    const record = {
        id: `content-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        platform,
        brandId,
        contentId: contentData.contentId,
        type: contentData.type || 'post', // 'post', 'reel', 'story', 'video'
        title: contentData.title || '',
        thumbnail: contentData.thumbnail || '',
        postedAt: contentData.postedAt || null,
        scrapedAt: now.toISOString(),
        date: now.toISOString().split('T')[0], // For grouping by date

        // Metrics at this point in time
        views: contentData.views || 0,
        likes: contentData.likes || 0,
        comments: contentData.comments || 0,
        shares: contentData.shares || 0,
        saves: contentData.saves || 0,
        reach: contentData.reach || 0,
        reachFollowers: contentData.reachFollowers || 0,
        reachNonFollowers: contentData.reachNonFollowers || 0,

        // Retention (Video specific)
        avgWatchTime: contentData.avgWatchTime || null,
        avgPercentViewed: contentData.avgPercentViewed || null,
        retentionDropPoint: contentData.retentionDropPoint || null,

        // YouTube specific
        ctr: contentData.ctr || null,
        impressions: contentData.impressions || 0,
        subscribersGained: contentData.subscribersGained || 0,
        subscribersLost: contentData.subscribersLost || 0
    };

    // Calculate growth from previous scan of same content
    const previousScans = db.contentPerformance
        .filter(c => c.contentId === contentData.contentId && c.platform === platform)
        .sort((a, b) => new Date(b.scrapedAt) - new Date(a.scrapedAt));

    if (previousScans.length > 0) {
        const prev = previousScans[0];
        record.viewsGrowth = record.views - (prev.views || 0);
        record.likesGrowth = record.likes - (prev.likes || 0);
        record.reachGrowth = record.reach - (prev.reach || 0);
        record.timeSinceLastScan = Math.round((now - new Date(prev.scrapedAt)) / (1000 * 60 * 60)); // hours
    }

    db.contentPerformance.push(record);
    saveAnalyticsDB(db);
    return record;
}

// =====================================================
// YOUTUBE ANALYTICS STORAGE
// =====================================================

function addYouTubeAnalytics(brandId, data) {
    const db = loadAnalyticsDB();

    const record = {
        id: `yt-${Date.now()}`,
        brandId,
        scrapedAt: new Date().toISOString(),

        // Channel Overview
        subscribers: data.subscribers || 0,
        totalViews: data.totalViews || 0,
        watchTimeHours: data.watchTimeHours || 0,

        // Realtime
        realtimeViews: data.realtimeViews || 0,
        realtimeSubs: data.realtimeSubs || 0,

        // Top Content
        topVideos: data.topVideos || []
    };

    db.youtubeAnalytics.push(record);
    saveAnalyticsDB(db);
    return record;
}

// =====================================================
// QUERY FUNCTIONS
// =====================================================

function getSnapshots(platform, brandId, limit = 100) {
    const db = loadAnalyticsDB();
    return db.snapshots
        .filter(s => (!platform || s.platform === platform) && (!brandId || s.brandId === brandId))
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
        .slice(0, limit);
}

function getContentPerformance(platform, brandId, options = {}) {
    const db = loadAnalyticsDB();
    let results = db.contentPerformance
        .filter(c => (!platform || c.platform === platform) && (!brandId || c.brandId === brandId));

    // Sorting
    if (options.sortBy) {
        results.sort((a, b) => {
            const aVal = a[options.sortBy] || 0;
            const bVal = b[options.sortBy] || 0;
            return options.sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
        });
    }

    // Limit
    if (options.limit) {
        results = results.slice(0, options.limit);
    }

    return results;
}

function getCorrelations(platform, brandId) {
    const db = loadAnalyticsDB();
    return db.correlations
        .filter(c => (!platform || c.platform === platform) && (!brandId || c.brandId === brandId))
        .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
}

function getFollowerGrowthChart(platform, brandId, days = 30) {
    const db = loadAnalyticsDB();
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);

    return db.snapshots
        .filter(s =>
            (!platform || s.platform === platform) &&
            (!brandId || s.brandId === brandId) &&
            new Date(s.timestamp) >= cutoff
        )
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
        .map(s => ({
            date: s.date,
            time: s.time,
            followers: s.followers,
            change: s.change
        }));
}

function getDashboardSummary(brandId) {
    const db = loadAnalyticsDB();

    // Get latest snapshots for each platform
    const platforms = ['instagram', 'facebook', 'youtube'];
    const summaries = {};

    platforms.forEach(platform => {
        const snapshots = db.snapshots
            .filter(s => s.platform === platform && (!brandId || s.brandId === brandId))
            .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        const latest = snapshots[0];
        const weekAgo = snapshots.find(s => {
            const diff = (new Date() - new Date(s.timestamp)) / (1000 * 60 * 60 * 24);
            return diff >= 7;
        });

        summaries[platform] = {
            currentFollowers: latest?.followers || 0,
            weeklyChange: latest && weekAgo ? latest.followers - weekAgo.followers : 0,
            lastSync: latest?.timestamp || null,
            totalContent: db.contentPerformance.filter(c => c.platform === platform && (!brandId || c.brandId === brandId)).length
        };
    });

    // Top performing content (by engagement)
    const topContent = db.contentPerformance
        .filter(c => !brandId || c.brandId === brandId)
        .sort((a, b) => (b.likes + b.comments + b.shares) - (a.likes + a.comments + a.shares))
        .slice(0, 5);

    // Worst retention content
    const worstRetention = db.contentPerformance
        .filter(c => c.avgPercentViewed && (!brandId || c.brandId === brandId))
        .sort((a, b) => a.avgPercentViewed - b.avgPercentViewed)
        .slice(0, 5);

    // Recent correlations (insights)
    const recentCorrelations = db.correlations
        .filter(c => !brandId || c.brandId === brandId)
        .slice(0, 5);

    return {
        platforms: summaries,
        topContent,
        worstRetention,
        insights: recentCorrelations,
        lastSyncTime: db.lastSyncTime
    };
}

// =====================================================
// EXPORTS
// =====================================================

module.exports = {
    loadAnalyticsDB,
    saveAnalyticsDB,
    addSnapshot,
    addContentPerformance,
    addYouTubeAnalytics,
    getSnapshots,
    getContentPerformance,
    getCorrelations,
    getFollowerGrowthChart,
    getDashboardSummary
};
