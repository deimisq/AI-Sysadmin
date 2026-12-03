export interface ConnectionActivity {
    favorites: string[];
    recent: string[];
}

export const emptyConnectionActivity = (): ConnectionActivity => ({ favorites: [], recent: [] });

function cleanIds(value: unknown, validIds: Set<string>, limit: number): string[] {
    if (!Array.isArray(value)) return [];
    const result: string[] = [];
    for (const id of value) {
        if (typeof id !== 'string' || !/^\d+$/.test(id) || !validIds.has(id) || result.includes(id)) continue;
        result.push(id);
        if (result.length >= limit) break;
    }
    return result;
}

export function readConnectionActivity(raw: string | null, validIds: Set<string>): ConnectionActivity {
    try {
        const value = JSON.parse(raw || 'null');
        if (!value || typeof value !== 'object') return emptyConnectionActivity();
        return {
            favorites: cleanIds(value.favorites, validIds, 500),
            recent: cleanIds(value.recent, validIds, 12),
        };
    } catch {
        return emptyConnectionActivity();
    }
}

export function toggleFavorite(activity: ConnectionActivity, id: string): ConnectionActivity {
    return activity.favorites.includes(id)
        ? { ...activity, favorites: activity.favorites.filter(item => item !== id) }
        : { ...activity, favorites: [...activity.favorites, id] };
}

export function rememberConnection(activity: ConnectionActivity, id: string): ConnectionActivity {
    return { ...activity, recent: [id, ...activity.recent.filter(item => item !== id)].slice(0, 12) };
}
