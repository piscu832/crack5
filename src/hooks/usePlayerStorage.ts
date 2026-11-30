import { useState, useEffect, useCallback } from "react";

export type Team = "red" | "blue";

export interface Player {
    id: string;
    name: string;
    team: Team;
    level: 1 | 2 | 3 | 4 | 5;
    isGoalkeeper: boolean;
    position: { x: number; y: number } | null;
}

export interface LibraryEntry {
    id: string;
    name: string;
    defaultTeam: Team;
    defaultLevel: number;
    defaultIsGoalkeeper: boolean;
}

const STORAGE_KEY = "crack5_players";
const LIBRARY_KEY = "crack5_library";
const SESSIONS_KEY = "crack5_sessions";
const MAX_STORAGE_BYTES = 32768; // Patovica: Tope anti-LocalStorage Bomb

export interface GameSession {
    id: string;
    name: string;
    players: Player[];
    timestamp: number;
}

function loadFromStorage<T>(key: string, validator?: (item: unknown) => item is T): T[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > MAX_STORAGE_BYTES) return [];
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return [];
        return validator ? parsed.filter(validator) : (parsed as T[]);
    } catch {
        return [];
    }
}

const storageTimers: Record<string, ReturnType<typeof setTimeout>> = {};

function saveToStorage<T>(key: string, data: T[]) {
    if (typeof window === "undefined") return;
    if (storageTimers[key]) clearTimeout(storageTimers[key]);
    // Patovica: Debounce de 120ms para evitar flood de escritura
    storageTimers[key] = setTimeout(() => {
        try {
            const serialized = JSON.stringify(data);
            if (serialized.length <= MAX_STORAGE_BYTES) {
                localStorage.setItem(key, serialized);
            }
        } catch { }
    }, 120);
}

function isValidPlayer(item: unknown): item is Player {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const p = item as Record<string, unknown>;
    return typeof p.id === "string"
        && typeof p.name === "string"
        && (p.team === "red" || p.team === "blue")
        && typeof p.level === "number"
        && typeof p.isGoalkeeper === "boolean";
}

export function usePlayerStorage() {
    const [players, setPlayersState] = useState<Player[]>([]);
    const [library, setLibraryState] = useState<LibraryEntry[]>([]);
    const [sessions, setSessionsState] = useState<GameSession[]>([]);
    const [hydrated, setHydrated] = useState(false);

    useEffect(() => {
        setPlayersState(loadFromStorage<Player>(STORAGE_KEY, isValidPlayer));
        setLibraryState(loadFromStorage<LibraryEntry>(LIBRARY_KEY));
        setSessionsState(loadFromStorage<GameSession>(SESSIONS_KEY));
        setHydrated(true);
    }, []);

    const setPlayers = useCallback(
        (updater: Player[] | ((prev: Player[]) => Player[])) => {
            setPlayersState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                saveToStorage(STORAGE_KEY, next);
                return next;
            });
        },
        []
    );

    const setLibrary = useCallback(
        (updater: LibraryEntry[] | ((prev: LibraryEntry[]) => LibraryEntry[])) => {
            setLibraryState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                saveToStorage(LIBRARY_KEY, next);
                return next;
            });
        },
        []
    );

    const setSessions = useCallback(
        (updater: GameSession[] | ((prev: GameSession[]) => GameSession[])) => {
            setSessionsState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                saveToStorage(SESSIONS_KEY, next);
                return next;
            });
        },
        []
    );

    return { players, setPlayers, library, setLibrary, sessions, setSessions, hydrated };
}
