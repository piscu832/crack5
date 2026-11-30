import { useState, useEffect, useCallback } from "react";
import { doc, onSnapshot, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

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

export interface GameSession {
    id: string;
    name: string;
    players: Player[];
    timestamp: number;
}

const MAX_STORAGE_BYTES = 32768; // Patovica: Tope anti-LocalStorage Bomb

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

export function usePlayerStorage(userId?: string | null) {
    const [players, setPlayersState] = useState<Player[]>([]);
    const [library, setLibraryState] = useState<LibraryEntry[]>([]);
    const [sessions, setSessionsState] = useState<GameSession[]>([]);
    const [hydrated, setHydrated] = useState(false);

    // Initial load from LocalStorage
    useEffect(() => {
        if (!userId) {
            const storedPlayers = loadFromStorage<Player>(STORAGE_KEY, isValidPlayer);
            const storedLibrary = loadFromStorage<LibraryEntry>(LIBRARY_KEY);
            const storedSessions = loadFromStorage<GameSession>(SESSIONS_KEY);
            setPlayersState(storedPlayers);
            setLibraryState(storedLibrary);
            setSessionsState(storedSessions);
            setHydrated(true);
        }
    }, [userId]);

    // Firestore Sync
    useEffect(() => {
        if (!userId) return;

        setHydrated(false);
        const userDocRef = doc(db, "users", userId);

        // Listen for changes in Firestore
        const unsubscribe = onSnapshot(
            userDocRef, 
            (docSnap) => {
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    if (data.players) setPlayersState(data.players);
                    if (data.library) setLibraryState(data.library);
                    if (data.sessions) setSessionsState(data.sessions);
                } else {
                    // If it's a new user with empty firestore, we can migrate local data
                    const localPlayers = loadFromStorage<Player>(STORAGE_KEY);
                    const localLibrary = loadFromStorage<LibraryEntry>(LIBRARY_KEY);
                    const localSessions = loadFromStorage<GameSession>(SESSIONS_KEY);
                    if (localPlayers.length > 0 || localLibrary.length > 0 || localSessions.length > 0) {
                        setDoc(userDocRef, {
                            players: localPlayers,
                            library: localLibrary,
                            sessions: localSessions
                        }, { merge: true }).catch(err => console.error("Error migrating to Firestore:", err));
                        setPlayersState(localPlayers);
                        setLibraryState(localLibrary);
                        setSessionsState(localSessions);
                    }
                }
                setHydrated(true);
            },
            (error) => {
                console.error("Firestore listener error:", error);
                // Ensure app still hydrates and works with local storage
                setHydrated(true);
            }
        );

        return () => unsubscribe();
    }, [userId]);

    const setPlayers = useCallback(
        (updater: Player[] | ((prev: Player[]) => Player[])) => {
            setPlayersState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;

                // Always save to LocalStorage for offline/fallback
                saveToStorage(STORAGE_KEY, next);

                // If logged in, save to Firestore
                if (userId) {
                    const userDocRef = doc(db, "users", userId);
                    setDoc(userDocRef, { players: next }, { merge: true }).catch(err => console.error("Error saving players to Firestore:", err));
                }

                return next;
            });
        },
        [userId]
    );

    const setLibrary = useCallback(
        (updater: LibraryEntry[] | ((prev: LibraryEntry[]) => LibraryEntry[])) => {
            setLibraryState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                saveToStorage(LIBRARY_KEY, next);
                if (userId) {
                    const userDocRef = doc(db, "users", userId);
                    setDoc(userDocRef, { library: next }, { merge: true }).catch(err => console.error("Error saving library to Firestore:", err));
                }
                return next;
            });
        },
        [userId]
    );

    const setSessions = useCallback(
        (updater: GameSession[] | ((prev: GameSession[]) => GameSession[])) => {
            setSessionsState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                saveToStorage(SESSIONS_KEY, next);
                if (userId) {
                    const userDocRef = doc(db, "users", userId);
                    setDoc(userDocRef, { sessions: next }, { merge: true }).catch(err => console.error("Error saving sessions:", err));
                }
                return next;
            });
        },
        [userId]
    );

    return { players, setPlayers, library, setLibrary, sessions, setSessions, hydrated };
}
