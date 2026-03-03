import { useState, useEffect, useCallback } from "react";
import { doc, onSnapshot, setDoc, getDoc } from "firebase/firestore";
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
    } catch { }
}

export function usePlayerStorage(userId?: string | null) {
    const [players, setPlayersState] = useState<Player[]>([]);
    const [hydrated, setHydrated] = useState(false);

    // Initial load from LocalStorage
    useEffect(() => {
        if (!userId) {
            const stored = loadFromStorage();
            setPlayersState(stored);
            setHydrated(true);
        }
    }, [userId]);

    // Firestore Sync
    useEffect(() => {
        if (!userId) return;

        setHydrated(false);
        const userDocRef = doc(db, "users", userId);

        // Listen for changes in Firestore
        const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
            if (docSnap.exists() && docSnap.data().players) {
                setPlayersState(docSnap.data().players);
            } else {
                // If it's a new user with empty firestore, we can migrate local data
                const local = loadFromStorage();
                if (local.length > 0) {
                    setDoc(userDocRef, { players: local }, { merge: true });
                    setPlayersState(local);
                }
            }
            setHydrated(true);
        });

        return () => unsubscribe();
    }, [userId]);

    const setPlayers = useCallback(
        (updater: Player[] | ((prev: Player[]) => Player[])) => {
            setPlayersState((prev) => {
                const next = typeof updater === "function" ? updater(prev) : updater;

                // Always save to LocalStorage for offline/fallback
                saveToStorage(next);

                // If logged in, save to Firestore
                if (userId) {
                    const userDocRef = doc(db, "users", userId);
                    setDoc(userDocRef, { players: next }, { merge: true }).catch(err => console.error("Error saving to Firestore:", err));
                }

                return next;
            });
        },
        [userId]
    );

    return { players, setPlayers, hydrated };
}
