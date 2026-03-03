"use client";

import React, { useState } from "react";
import {
    DndContext,
    useDraggable,
    useDroppable,
    PointerSensor,
    useSensor,
    useSensors,
    DragEndEvent,
    DragOverlay,
    DragStartEvent,
    UniqueIdentifier,
} from "@dnd-kit/core";
import {
    Plus,
    Trash2,
    ArrowLeftRight,
    RefreshCcw,
    Database,
    BookUser,
    CheckCircle2,
    Circle,
    Shuffle,
    Star,
    Shield,
    LogIn,
    LogOut,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { usePlayerStorage, type Player, type Team } from "@/hooks/usePlayerStorage";
import { AuthModal, useAuth } from "@/components/AuthModal";

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

// ─── Jersey SVG ───────────────────────────────────────────────────────────────
function JerseyIcon({ size = 28, isGK = false }: { size?: number, isGK?: boolean }) {
    // Goalkeepers wear a distinct color from the team
    const mainColor = isGK ? "#FACC15" : "currentColor"; // Yellow for GK
    const sleeveColor = isGK ? "#EAB308" : "currentColor";

    return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Left sleeve */}
            <polygon points="0,18 28,10 26,42 0,46" fill={sleeveColor} opacity="0.9" />
            <polygon points="0,42 26,42 26,46 0,46" fill="white" opacity="0.7" />
            {/* Right sleeve */}
            <polygon points="100,18 72,10 74,42 100,46" fill={sleeveColor} opacity="0.9" />
            <polygon points="100,42 74,42 74,46 100,46" fill="white" opacity="0.7" />
            {/* Body */}
            <path d="M26 10 Q50 0 74 10 L80 100 H20 Z" fill={mainColor} />
            {/* Collar */}
            <path d="M35 10 Q50 22 65 10 Q58 6 50 6 Q42 6 35 10Z" fill="white" opacity="0.85" />
            {/* Shield badge */}
            <path d="M42 36 Q50 33 58 36 L58 46 Q50 51 42 46 Z" fill="white" opacity="0.22" />
            <circle cx="50" cy="42" r="4" fill="white" opacity="0.30" />
            {/* GK Gloves indicator */}
            {isGK && (
                <>
                    <path d="M15 80 L5 70 L5 60 L15 65 Z" fill="black" opacity="0.3" />
                    <path d="M85 80 L95 70 L95 60 L85 65 Z" fill="black" opacity="0.3" />
                </>
            )}
        </svg>
    );
}

// ─── Star Rating ──────────────────────────────────────────────────────────────
function StarRating({ value, onChange, readOnly = false, size = "sm" }:
    { value: number; onChange?: (v: number) => void; readOnly?: boolean; size?: "xs" | "sm" }) {
    const px = size === "xs" ? 10 : 13;
    return (
        <div className="flex gap-0.5">
            {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button"
                    onClick={() => !readOnly && onChange?.(n)}
                    className={readOnly ? "cursor-default" : "cursor-pointer hover:scale-110 transition-transform"}
                    tabIndex={readOnly ? -1 : 0}>
                    <Star size={px}
                        className={n <= value ? "text-yellow-400 fill-yellow-400" : "text-zinc-600"}
                        strokeWidth={1.5} />
                </button>
            ))}
        </div>
    );
}

// ─── Library helpers ──────────────────────────────────────────────────────────
const LIBRARY_KEY = "crack5_library";
interface LibraryEntry { id: string; name: string; defaultTeam: Team; defaultLevel: number; defaultIsGoalkeeper: boolean; }
function loadLibrary(): LibraryEntry[] {
    if (typeof window === "undefined") return [];
    try { const r = localStorage.getItem(LIBRARY_KEY); return r ? JSON.parse(r) : []; } catch { return []; }
}
function saveLibrary(lib: LibraryEntry[]) {
    if (typeof window === "undefined") return;
    try { localStorage.setItem(LIBRARY_KEY, JSON.stringify(lib)); } catch { }
}

// ─── Balance algorithm ────────────────────────────────────────────────────────
function balanceTeams(players: Player[]): Player[] {
    const gks = players.filter(p => p.isGoalkeeper).sort((a, b) => b.level - a.level);
    const fieldPlayers = players.filter(p => !p.isGoalkeeper).sort((a, b) => b.level - a.level);

    const result: Player[] = [];
    let redTotal = 0, blueTotal = 0;

    // First assign goalkeepers (ensure they are split if there are 2)
    gks.forEach((gk, idx) => {
        const team: Team = idx % 2 === 0 ? "red" : "blue";
        result.push({ ...gk, team });
        if (team === "red") redTotal += gk.level; else blueTotal += gk.level;
    });

    // Then partition field players
    fieldPlayers.forEach(p => {
        const team: Team = redTotal <= blueTotal ? "red" : "blue";
        result.push({ ...p, team });
        if (team === "red") redTotal += p.level; else blueTotal += p.level;
    });

    return result;
}

// ─── Player Token ──────────────────────────────────────────────────────────────
function PlayerToken({ player, onToggleTeam, onRemove, onChangeLevel, onToggleGK, isInPitch = false }:
    { player: Player; onToggleTeam: (id: string) => void; onRemove: (id: string) => void; onChangeLevel?: (id: string, level: number) => void; onToggleGK?: (id: string) => void; isInPitch?: boolean; }) {
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: player.id });

    const style: React.CSSProperties = {
        ...(isInPitch && player.position
            ? {
                position: "absolute",
                left: `${player.position.x}%`,
                top: `${player.position.y}%`,
                transform: `translate(-50%, -50%)${transform ? ` translate(${transform.x}px, ${transform.y}px)` : ""}`,
            }
            : { transform: transform ? `translate(${transform.x}px, ${transform.y}px)` : undefined }),
        zIndex: isDragging ? 999 : "auto",
        opacity: isDragging ? 0.4 : 1,
        touchAction: "none",
    };

    const jerseyColor = player.isGoalkeeper ? "text-yellow-500" : (player.team === "red" ? "text-red-500" : "text-blue-500");

    if (isInPitch) {
        return (
            <div ref={setNodeRef} style={style} className="group flex flex-col items-center gap-0.5 cursor-grab active:cursor-grabbing">
                <div {...listeners} {...attributes}
                    className={cn("flex items-center justify-center transition-transform group-hover:scale-110 drop-shadow-lg", jerseyColor)}>
                    <JerseyIcon size={46} isGK={player.isGoalkeeper} />
                </div>
                <StarRating
                    value={player.level}
                    onChange={onChangeLevel ? (v) => onChangeLevel(player.id, v) : undefined}
                    readOnly={!onChangeLevel}
                    size="xs"
                />
                <div className="flex flex-col items-center">
                    <span className="whitespace-nowrap rounded-sm bg-[#1a2a10]/90 border border-[#7BC742]/30 px-2 py-0.5 text-[9px] font-black uppercase italic text-[#c8f07a] tracking-wide backdrop-blur-sm shadow flex items-center gap-1">
                        {player.isGoalkeeper && <Shield size={8} className="text-yellow-400" />}
                        {player.name}
                    </span>
                </div>
                {/* Hover actions */}
                <div className="absolute -top-2 -right-2 hidden group-hover:flex flex-col gap-1 z-10">
                    <button onClick={(e) => { e.stopPropagation(); onToggleTeam(player.id); }}
                        className={cn("h-5 w-5 rounded-sm flex items-center justify-center text-white shadow text-[8px]",
                            player.team === "red" ? "bg-blue-500" : "bg-red-500")}>
                        <ArrowLeftRight size={9} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); onToggleGK?.(player.id); }}
                        className={cn("h-5 w-5 rounded-sm flex items-center justify-center text-white shadow transition-colors",
                            player.isGoalkeeper ? "bg-yellow-600" : "bg-zinc-700")} title="Toggle Arquero">
                        <Shield size={9} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); onRemove(player.id); }}
                        className="h-5 w-5 rounded-sm bg-black/80 text-white flex items-center justify-center shadow">
                        <Trash2 size={9} />
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="group relative flex items-center gap-3 rounded-sm border border-[#7BC742]/20 bg-[#1e2d12]/80 p-3 hover:border-[#7BC742]/60 hover:bg-[#243614]/90 transition-all">
            <div className={cn("absolute left-0 top-0 bottom-0 w-1 rounded-l-sm", player.isGoalkeeper ? "bg-yellow-500" : (player.team === "red" ? "bg-red-500" : "bg-blue-500"))} />
            <div ref={setNodeRef} style={style} {...listeners} {...attributes}
                className={cn("flex h-12 w-12 shrink-0 cursor-grab items-center justify-center transition-transform group-hover:scale-105 active:cursor-grabbing", jerseyColor)}>
                <JerseyIcon size={40} isGK={player.isGoalkeeper} />
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 overflow-hidden">
                    <span className="block truncate text-sm font-black uppercase italic tracking-wide text-white">{player.name}</span>
                    {player.isGoalkeeper && <span className="bg-yellow-500/20 text-yellow-500 text-[8px] font-black uppercase px-1 rounded-px border border-yellow-500/30">GK</span>}
                </div>
                <StarRating value={player.level} onChange={onChangeLevel ? (v) => onChangeLevel(player.id, v) : undefined} readOnly={!onChangeLevel} size="xs" />
            </div>
            <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button onClick={() => onToggleTeam(player.id)} title="Cambiar equipo"
                    className={cn("flex h-7 w-7 items-center justify-center rounded-sm transition-colors",
                        player.team === "red" ? "bg-blue-900/60 text-blue-300 hover:bg-blue-700" : "bg-red-900/60 text-red-300 hover:bg-red-700")}>
                    <ArrowLeftRight size={13} />
                </button>
                <button onClick={() => onToggleGK?.(player.id)} title="Arquero/Jugador"
                    className={cn("flex h-7 w-7 items-center justify-center rounded-sm transition-colors",
                        player.isGoalkeeper ? "bg-yellow-900/60 text-yellow-400" : "bg-zinc-800 text-zinc-500")}>
                    <Shield size={13} />
                </button>
                <button onClick={() => onRemove(player.id)} title="Eliminar"
                    className="flex h-7 w-7 items-center justify-center rounded-sm bg-black/40 text-zinc-500 hover:bg-red-900/60 hover:text-red-400">
                    <Trash2 size={13} />
                </button>
            </div>
        </div>
    );
}

// ─── Pitch ────────────────────────────────────────────────────────────────────
const Pitch = React.forwardRef<HTMLDivElement, { children: React.ReactNode }>(({ children }, ref) => {
    const { setNodeRef, isOver } = useDroppable({ id: "pitch" });
    return (
        <div ref={(node) => { setNodeRef(node); if (typeof ref === "function") ref(node); else if (ref) (ref as any).current = node; }}
            className={cn("relative w-full overflow-hidden shadow-2xl transition-all", isOver && "brightness-110")}
            style={{ aspectRatio: "3/4", borderRadius: "4px", border: "2px solid rgba(123,199,66,0.35)" }}>
            <div className="absolute inset-0" style={{ background: "linear-gradient(170deg, #2d7a2d 0%, #1e5c1e 35%, #256225 60%, #1a4f1a 100%)" }} />
            <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "repeating-linear-gradient(170deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 28px, transparent 28px, transparent 56px)" }} />
            <div className="absolute inset-[5%] border-2 border-white/60 pointer-events-none" style={{ borderRadius: "2px" }}>
                <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-white/60" />
                <div className="absolute top-1/2 left-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/60" />
                <div className="absolute top-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-t-0 border-white/60" />
                <div className="absolute bottom-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-b-0 border-white/60" />
            </div>
            {isOver && <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-[#7BC742]/10"><p className="text-sm font-black uppercase italic text-[#c8f07a]">¡Soltá aquí!</p></div>}
            {children}
        </div>
    );
});
Pitch.displayName = "Pitch";

// ─── Library Modal ───────────────────────────────────────────────────────────
function LibraryPanel({ library, activePlayers, onAddToSession, onRemoveFromLibrary, onClose }: {
    library: LibraryEntry[];
    activePlayers: Player[];
    onAddToSession: (entry: LibraryEntry) => void;
    onRemoveFromLibrary: (id: string) => void;
    onClose: () => void;
}) {
    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="w-full max-w-md bg-[#111f08] border border-[#7BC742]/30 rounded-sm shadow-2xl flex flex-col max-h-[80vh]">
                <div className="p-4 border-b border-[#7BC742]/20 flex justify-between items-center">
                    <h3 className="font-black italic uppercase text-white tracking-widest text-lg flex items-center gap-2">
                        <BookUser size={20} className="text-[#7BC742]" /> Mis Cracks
                    </h3>
                    <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
                        <Plus className="rotate-45" size={24} />
                    </button>
                </div>
                <div className="overflow-y-auto p-4 space-y-2">
                    {library.length === 0 ? (
                        <p className="text-center py-10 text-zinc-500 italic uppercase text-[10px] font-bold">No hay jugadores guardados todavía</p>
                    ) : (
                        library.map(entry => {
                            const isInSession = activePlayers.some(p => p.name === entry.name);
                            return (
                                <div key={entry.id} className="flex items-center justify-between bg-black/40 p-3 rounded-sm border border-white/5 group">
                                    <div className="flex flex-col">
                                        <span className="text-sm font-black italic uppercase text-white leading-tight">{entry.name}</span>
                                        <div className="flex items-center gap-2 mt-1">
                                            <StarRating value={entry.defaultLevel} readOnly size="xs" />
                                            {entry.defaultIsGoalkeeper && <Shield size={8} className="text-yellow-500" />}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <button
                                            onClick={() => onAddToSession(entry)}
                                            disabled={isInSession}
                                            className={cn("px-3 py-1.5 text-[9px] font-black uppercase italic rounded-sm transition-all",
                                                isInSession ? "bg-zinc-800 text-zinc-600 border border-transparent cursor-not-allowed" : "bg-[#7BC742]/10 text-[#7BC742] border border-[#7BC742]/30 hover:bg-[#7BC742]/20")}
                                        >
                                            {isInSession ? "En Cancha" : "Agregar"}
                                        </button>
                                        <button onClick={() => onRemoveFromLibrary(entry.id)} className="p-1.5 text-zinc-600 hover:text-red-500 transition-colors">
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
                <div className="p-4 bg-black/20 text-center text-[8px] font-bold text-zinc-600 uppercase tracking-widest border-t border-white/5">
                    Crack 5 - Base de Datos Local
                </div>
            </div>
        </div>
    );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function FootballApp() {
    const { user, loading: authLoading, signOut: handleSignOut } = useAuth();
    const { players, setPlayers, hydrated } = usePlayerStorage(user?.uid);
    const [newName, setNewName] = useState("");
    const [selectedTeam, setSelectedTeam] = useState<Team>("red");
    const [selectedLevel, setSelectedLevel] = useState<number>(3);
    const [isGK, setIsGK] = useState(false);
    const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
    const [saveToLib, setSaveToLib] = useState(true);
    const [showLibrary, setShowLibrary] = useState(false);
    const [showAuth, setShowAuth] = useState(false);
    const [library, setLibraryState] = useState<LibraryEntry[]>([]);
    const [balanceResult, setBalanceResult] = useState<{ red: number; blue: number } | null>(null);
    const pitchRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => { setLibraryState(loadLibrary()); }, []);

    const persistLibrary = (lib: LibraryEntry[]) => { setLibraryState(lib); saveLibrary(lib); };
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

    const handleAddPlayer = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) return;
        const id = `p${Date.now()}`;
        const player: Player = { id, name: newName.trim(), team: selectedTeam, level: selectedLevel as any, isGoalkeeper: isGK, position: null };

        // Validation: No more than 1 GK per team
        if (isGK && players.some(p => p.isGoalkeeper && p.team === selectedTeam)) {
            alert(`Ya hay un arquero en el equipo ${selectedTeam === "red" ? "Rojo" : "Azul"}.`);
            return;
        }

        setPlayers(prev => [...prev, player]);
        if (saveToLib) persistLibrary([...library.filter(e => e.name !== newName.trim()), { id, name: newName.trim(), defaultTeam: selectedTeam, defaultLevel: selectedLevel, defaultIsGoalkeeper: isGK }]);
        setNewName("");
        setIsGK(false);
    };

    const handleAutoBalance = () => {
        const balanced = balanceTeams(players);
        setPlayers(balanced);
        const redTotal = balanced.filter(p => p.team === "red").reduce((s, p) => s + p.level, 0);
        const blueTotal = balanced.filter(p => p.team === "blue").reduce((s, p) => s + p.level, 0);
        setBalanceResult({ red: redTotal, blue: blueTotal });
        setTimeout(() => setBalanceResult(null), 4000);
    };

    const handleDragEnd = ({ active, over, activatorEvent, delta }: DragEndEvent) => {
        setActiveId(null);
        if (!over) return;
        if (over.id === "pitch" && pitchRef.current) {
            const rect = pitchRef.current.getBoundingClientRect();
            let sx = 0, sy = 0; if ("clientX" in activatorEvent) { sx = (activatorEvent as MouseEvent).clientX; sy = (activatorEvent as MouseEvent).clientY; }
            const pctX = ((sx + delta.x - rect.left) / rect.width) * 100;
            const pctY = ((sy + delta.y - rect.top) / rect.height) * 100;
            setPlayers(prev => prev.map(p => p.id === active.id ? { ...p, position: { x: Math.max(5, Math.min(95, pctX)), y: Math.max(5, Math.min(95, pctY)) } } : p));
        } else if (over.id === "sidebar") {
            setPlayers(prev => prev.map(p => p.id === active.id ? { ...p, position: null } : p));
        }
    };

    const toggleTeam = (id: string) => {
        const player = players.find(p => p.id === id);
        if (!player) return;
        const targetTeam = player.team === "red" ? "blue" : "red";

        // Prevent 2 GKs in same team
        if (player.isGoalkeeper && players.some(p => p.isGoalkeeper && p.team === targetTeam)) {
            alert(`El equipo ${targetTeam === "red" ? "Rojo" : "Azul"} ya tiene un arquero.`);
            return;
        }

        setPlayers(prev => prev.map(p => p.id === id ? { ...p, team: targetTeam } : p));
    };

    const toggleGK = (id: string) => {
        const player = players.find(p => p.id === id);
        if (!player) return;
        const newState = !player.isGoalkeeper;

        // Check if destination team already has a GK when turning a player into GK
        if (newState && players.some(p => p.isGoalkeeper && p.team === player.team)) {
            alert("Ya hay un arquero en este equipo. Cambialo o desliberalo primero.");
            return;
        }

        setPlayers(prev => prev.map(p => p.id === id ? { ...p, isGoalkeeper: newState } : p));
    };

    const updateLevel = (id: string, level: number) => {
        setPlayers(prev => prev.map(p => p.id === id ? { ...p, level: level as any } : p));
    };

    const resetPitch = () => setPlayers(prev => prev.map(p => ({ ...p, position: null })));

    const addFromLibrary = (entry: LibraryEntry) => {
        if (players.some(p => p.name === entry.name)) return;

        // GK Constraint check for library players
        if (entry.defaultIsGoalkeeper && players.some(p => p.isGoalkeeper && p.team === entry.defaultTeam)) {
            // Pick other team or warn
            alert(`No se pudo cargar a ${entry.name} como arquero en el equipo ${entry.defaultTeam} porque ya hay uno.`);
            return;
        }

        setPlayers(prev => [...prev, { id: entry.id, name: entry.name, team: entry.defaultTeam, level: entry.defaultLevel as any, isGoalkeeper: entry.defaultIsGoalkeeper, position: null }]);
    };

    const bench = players.filter(p => !p.position);
    const onPitch = players.filter(p => p.position);
    const redTotal = players.filter(p => p.team === "red").reduce((s, p) => s + p.level, 0);
    const blueTotal = players.filter(p => p.team === "blue").reduce((s, p) => s + p.level, 0);

    if (!hydrated) return <div className="flex min-h-screen items-center justify-center bg-[#0c1a06] text-[#7BC742] font-black uppercase italic">Cargando...</div>;

    return (
        <DndContext sensors={sensors} onDragStart={({ active }) => setActiveId(active.id)} onDragEnd={handleDragEnd}>
            <div className="flex min-h-screen flex-col md:flex-row bg-[#0e1a09]">
                <aside className="relative flex w-full flex-col border-b border-[#7BC742]/20 md:h-screen md:w-72 md:border-b-0 md:border-r p-5 overflow-y-auto z-10" style={{ background: "linear-gradient(160deg, #111f08 0%, #0c1606 100%)" }}>
                    <div className="absolute inset-0 pointer-events-none opacity-30" style={{ backgroundImage: "repeating-linear-gradient(115deg, rgba(123,199,66,0.07) 0px, rgba(123,199,66,0.07) 12px, transparent 12px, transparent 30px)" }} />

                    <div className="relative space-y-5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <img src="/logo.png" alt="Logo" className="h-10 w-10 object-contain" />
                                <div>
                                    <h1 className="text-xl font-black italic text-white leading-none">CRACK 5</h1>
                                    <p className="text-[9px] font-bold text-[#7BC742]/70 uppercase">PRO EDITION</p>
                                </div>
                            </div>

                            {/* Auth Status */}
                            {user ? (
                                <button onClick={handleSignOut} title="Cerrar sesión" className="text-zinc-500 hover:text-red-500 transition-colors p-1">
                                    <LogOut size={16} />
                                </button>
                            ) : (
                                <button onClick={() => setShowAuth(true)} className="bg-[#7BC742]/10 border border-[#7BC742]/30 px-2.5 py-1 text-[9px] font-black italic uppercase text-[#7BC742] hover:bg-[#7BC742]/20 transition-all rounded-sm flex items-center gap-1.5">
                                    <LogIn size={11} /> INGRESAR
                                </button>
                            )}
                        </div>

                        {user && (
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#7BC742]/5 border border-[#7BC742]/10 rounded-sm">
                                <div className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                                <span className="text-[8px] font-black text-cyan-400 uppercase tracking-widest truncate">{user.email}</span>
                            </div>
                        )}

                        <button onClick={() => setShowLibrary(true)} className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-black italic uppercase text-[#c8f07a] border border-[#7BC742]/25 bg-[#7BC742]/10 hover:bg-[#7BC742]/20 rounded-sm">
                            <div className="flex items-center gap-2"><BookUser size={14} /> Jugadores Guardados</div>
                            <span className="bg-[#7BC742]/20 px-1.5 rounded-sm">{library.length}</span>
                        </button>

                        <form onSubmit={handleAddPlayer} className="space-y-3">
                            <label className="text-[10px] font-black uppercase text-[#7BC742] block">▶ Agregar Jugador</label>
                            <div className="flex gap-2">
                                <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nombre..." className="flex-1 bg-black/40 border border-[#7BC742]/20 px-3 py-2 text-sm text-white focus:outline-none focus:border-[#7BC742]/60 uppercase font-bold" />
                                <button type="submit" className="h-10 w-10 bg-gradient-to-br from-[#7BC742] to-[#4a8f20] text-white flex items-center justify-center rounded-sm shadow-lg shadow-[#7BC742]/30"><Plus size={20} strokeWidth={3} /></button>
                            </div>
                            <div className="flex items-center justify-between px-3 py-2 bg-black/30 border border-[#7BC742]/10 rounded-sm">
                                <span className="text-[10px] font-black uppercase text-[#7BC742]/70 italic">Nivel</span>
                                <StarRating value={selectedLevel} onChange={setSelectedLevel} />
                            </div>
                            <button type="button" onClick={() => setIsGK(!isGK)} className={cn("flex w-full items-center justify-center gap-2 py-2 text-[11px] font-black uppercase italic border transition-all rounded-sm", isGK ? "bg-yellow-500/20 border-yellow-500 text-yellow-500" : "bg-black/20 border-white/10 text-white/40")}>
                                <Shield size={14} /> {isGK ? "Arquero Seleccionado" : "Es Arquero?"}
                            </button>
                            <div className="grid grid-cols-2 gap-2">
                                {(["red", "blue"] as Team[]).map(t => (
                                    <button key={t} type="button" onClick={() => setSelectedTeam(t)} className={cn("py-2 text-[10px] font-black uppercase italic rounded-sm transition-all", selectedTeam === t ? (t === "red" ? "bg-red-600 text-white shadow-lg shadow-red-500/30" : "bg-blue-600 text-white shadow-lg shadow-blue-500/30") : "bg-white/5 text-white/30 border border-white/10")}>
                                        {t === "red" ? "🔴 Rojo" : "🔵 Azul"}
                                    </button>
                                ))}
                            </div>
                        </form>

                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={resetPitch} className="flex items-center justify-center gap-2 py-2 text-[10px] font-black uppercase italic bg-white/5 border border-white/10 text-[#7BC742] rounded-sm hover:bg-white/10"><RefreshCcw size={12} /> Limpiar</button>
                            <button onClick={() => setPlayers([])} className="flex items-center justify-center gap-2 py-2 text-[10px] font-black uppercase italic bg-red-900/10 border border-red-900/20 text-red-500 rounded-sm hover:bg-red-900/20"><Trash2 size={12} /> Vaciar</button>
                        </div>

                        <button onClick={handleAutoBalance} className="w-full py-3 bg-gradient-to-r from-[#4a8f20] to-[#2d5c14] text-white font-black uppercase italic tracking-widest text-xs flex items-center justify-center gap-2 rounded-sm shadow-xl shadow-black/40 hover:brightness-110 active:scale-95 transition-all">
                            <Shuffle size={16} strokeWidth={3} /> Equipos Equilibrados
                        </button>
                        {balanceResult && <div className="bg-[#7BC742]/10 border border-[#7BC742]/30 px-2 py-1.5 text-center rounded-sm animate-pulse"><p className="text-[9px] font-black text-[#c8f07a] uppercase italic">✓ Balance: R:{balanceResult.red}pts | A:{balanceResult.blue}pts</p></div>}

                        <div className="flex items-center justify-between text-[10px] font-black uppercase text-[#7BC742] italic pt-2">
                            <span>▶ Banquillo</span><span className="bg-[#7BC742]/20 px-1.5 rounded-sm text-white">{bench.length}</span>
                        </div>
                        <div className="space-y-2 pb-5">
                            {bench.map(p => <PlayerToken key={p.id} player={p} onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} />)}
                        </div>
                    </div>
                </aside>

                <main className="flex-1 flex flex-col items-center p-6 md:p-10 relative overflow-y-auto">
                    <div className="w-full max-w-[460px] space-y-6 relative z-10">
                        <div className="space-y-1">
                            <h2 className="text-3xl font-black italic uppercase text-white tracking-tight">La Cancha</h2>
                            <p className="text-[10px] font-bold text-[#7BC742]/60 uppercase tracking-widest">Arrastrá jugadores · Tocá el ícono para cambiar equipo</p>
                        </div>
                        <Pitch ref={pitchRef}>{onPitch.map(p => <PlayerToken key={p.id} player={p} isInPitch onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} />)}</Pitch>

                        <div className="grid grid-cols-2 gap-4">
                            {(["red", "blue"] as Team[]).map(t => {
                                const isRed = t === "red";
                                const teamPlayers = players.filter(p => p.team === t);
                                const total = teamPlayers.reduce((s, p) => s + p.level, 0);
                                return (
                                    <div key={t} className={cn("relative p-4 rounded-sm border overflow-hidden", isRed ? "border-red-500/30 bg-red-500/5" : "border-blue-500/30 bg-blue-500/5")}>
                                        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: `repeating-linear-gradient(115deg, ${isRed ? 'red' : 'blue'} 0px, ${isRed ? 'red' : 'blue'} 8px, transparent 8px, transparent 20px)` }} />
                                        <div className="relative space-y-3">
                                            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: isRed ? "rgba(220,38,38,0.2)" : "rgba(37,99,235,0.2)" }}>
                                                <span className={cn("text-[10px] font-black uppercase italic", isRed ? "text-red-400" : "text-blue-400")}>{isRed ? "Rojo" : "Azul"} ({teamPlayers.length})</span>
                                                <div className="bg-yellow-400/10 border border-yellow-400/30 px-1.5 py-0.5 rounded-sm flex items-center gap-1"><Star size={8} className="text-yellow-400 fill-yellow-400" /><span className="text-[10px] font-black text-yellow-400">{total}</span></div>
                                            </div>
                                            <ul className="space-y-1.5">
                                                {teamPlayers.map(p => (
                                                    <li key={p.id} className="flex items-center justify-between text-[11px] font-bold italic uppercase group">
                                                        <div className="flex items-center gap-1.5 truncate">
                                                            <div className={cn("h-1.5 w-1.5 rounded-full", p.position ? "bg-[#7BC742]" : "bg-white/20")} />
                                                            <span className="text-white/70 truncate">{p.name}</span>
                                                            {p.isGoalkeeper && <span className="text-yellow-500 text-[8px] bg-yellow-500/10 px-1 rounded-px">GK</span>}
                                                        </div>
                                                        <StarRating value={p.level} readOnly size="xs" />
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </main>

                <DragOverlay>
                    {activeId && players.find(p => p.id === activeId) && (
                        <div className="flex flex-col items-center scale-110 pointer-events-none drop-shadow-2xl opacity-90">
                            <JerseyIcon size={52} isGK={players.find(p => p.id === activeId)?.isGoalkeeper} />
                            <span className="bg-[#1a2a10] border border-[#7BC742]/50 px-2 py-0.5 text-[9px] font-black text-[#c8f07a] uppercase italic rounded-sm mt-1">{players.find(p => p.id === activeId)?.name}</span>
                        </div>
                    )}
                </DragOverlay>
            </div>

            {showLibrary && <LibraryPanel library={library} activePlayers={players} onAddToSession={addFromLibrary} onRemoveFromLibrary={(id: string) => persistLibrary(library.filter(e => e.id !== id))} onClose={() => setShowLibrary(false)} />}
            {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
        </DndContext>
    );
}
