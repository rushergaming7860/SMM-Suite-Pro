// ═══════════════════════════════════════════════════════════════════
// ACTIVITY LOG — Real-time activity tracking for Dashboard
// ═══════════════════════════════════════════════════════════════════

const STORAGE_KEY = 'smm_activity_log';
const MAX_ACTIVITIES = 50;

// Activity types with their icons, colors, and backgrounds
const ACTIVITY_TYPES = {
    'download_started': { icon: 'download', ibg: 'rgba(129,140,248,.1)', ic: '#a5b4fc', label: 'Download Started' },
    'download_complete': { icon: 'download', ibg: 'rgba(52,211,153,.1)', ic: '#34d399', label: 'Download Completed' },
    'download_failed': { icon: 'download', ibg: 'rgba(251,113,133,.1)', ic: '#fb7185', label: 'Download Failed' },
    'caption_generated': { icon: 'sparkle', ibg: 'rgba(129,140,248,.1)', ic: '#a5b4fc', label: 'Caption Generated' },
    'verdict_saved': { icon: 'activity', ibg: 'rgba(52,211,153,.1)', ic: '#34d399', label: 'Verdict Saved' },
    'workspace_opened': { icon: 'monitor', ibg: 'rgba(251,191,36,.1)', ic: '#fbbf24', label: 'Workspace Opened' },
    'agent_toggled': { icon: 'cpu', ibg: 'rgba(129,140,248,.1)', ic: '#a5b4fc', label: 'AI Agent Toggled' },
    'insights_scanned': { icon: 'activity', ibg: 'rgba(52,211,153,.1)', ic: '#34d399', label: 'Insights Scanned' },
    'session_added': { icon: 'terminal', ibg: 'rgba(251,191,36,.1)', ic: '#fbbf24', label: 'Session Added' },
    'brand_created': { icon: 'users', ibg: 'rgba(52,211,153,.1)', ic: '#34d399', label: 'Brand Created' },
    'brand_deleted': { icon: 'users', ibg: 'rgba(251,113,133,.1)', ic: '#fb7185', label: 'Brand Removed' },
    'settings_updated': { icon: 'settings', ibg: 'rgba(129,140,248,.1)', ic: '#a5b4fc', label: 'Settings Updated' },
    'post_analyzed': { icon: 'instagram', ibg: 'rgba(251,113,133,.1)', ic: '#fb7185', label: 'Post Analyzed' },
    'srt_exported': { icon: 'film', ibg: 'rgba(251,191,36,.1)', ic: '#fbbf24', label: 'SRT Exported' },
};

// Format relative time
function timeAgo(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    const seconds = Math.floor(diff / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (seconds < 60) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString();
}

// Get all activities
export function getActivities(limit = 20) {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const activities = raw ? JSON.parse(raw) : [];
        return activities.slice(0, limit).map(a => {
            const typeInfo = ACTIVITY_TYPES[a.type] || { icon: 'activity', ibg: 'rgba(129,140,248,.1)', ic: '#a5b4fc', label: a.type };
            return {
                ...a,
                icon: typeInfo.icon,
                ibg: typeInfo.ibg,
                ic: typeInfo.ic,
                ttl: a.title || typeInfo.label,
                sub: a.detail || '',
                ts: timeAgo(a.timestamp),
            };
        });
    } catch (e) {
        return [];
    }
}

// Add a new activity
export function logActivity(type, title, detail = '') {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const activities = raw ? JSON.parse(raw) : [];

        const newActivity = {
            id: Date.now() + Math.random().toString(36).substring(2, 6),
            type,
            title,
            detail,
            timestamp: Date.now(),
        };

        activities.unshift(newActivity);

        // Keep only latest MAX_ACTIVITIES
        if (activities.length > MAX_ACTIVITIES) {
            activities.length = MAX_ACTIVITIES;
        }

        localStorage.setItem(STORAGE_KEY, JSON.stringify(activities));

        // Dispatch custom event so Dashboard can listen
        window.dispatchEvent(new CustomEvent('activity-logged', { detail: newActivity }));

        return newActivity;
    } catch (e) {
        console.error('Failed to log activity:', e);
        return null;
    }
}

// Clear all activities
export function clearActivities() {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('activity-logged'));
}
