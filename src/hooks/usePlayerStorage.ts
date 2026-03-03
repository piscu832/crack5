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

const STORAGE_KEY = "crack5_players";

function loadFromStorage(): Player[] {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return [];
        return JSON.parse(raw) as Player[];
    } catch {
        return [];
    }
}

function saveToStorage(players: Player[]) {
    if (typeof window === "undefined") return;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(players));
    } catch {
        // storage full or unavailable
    }
}

export function usePlayerStorage() {
    const [players, setPlayersState] = useState<Player[]>([]);
    const [hydrated, setHydrated] = useState(false);

    // Load from localStorage on mount (client-side only)
    useEffect(() => {
        const stored = loadFromStorage();
        setPlayersState(stored);
        setHydrated(true);
    }, []);

    // Wrap setState so we always persist to localStorage
    const setPlayers = useCallback(
        (updater: Player[] | ((prev: Player[]) => Player[])) => {
            setPlayersState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;
                saveToStorage(next);
                return next;
            });
        },
        []
    );

    return { players, setPlayers, hydrated };
}
