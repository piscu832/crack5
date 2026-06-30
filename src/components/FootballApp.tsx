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
    Save,
    History,
    Download,
    ClipboardPaste,
} from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { usePlayerStorage, type Player, type Team, type LibraryEntry, type GameSession } from "@/hooks/usePlayerStorage";
import { AuthModal, useAuth } from "@/components/AuthModal";
import { motion, AnimatePresence } from "framer-motion";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

// ─── Jersey SVG ───────────────────────────────────────────────────────────────
function JerseyIcon({ size = 28, isGK = false, team }: { size?: number, isGK?: boolean, team?: string }) {
    const clipId = `bodyClip-${Math.random().toString(36).substr(2, 9)}`;

    if (isGK) {
        return (
            <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <polygon points="0,18 28,10 26,42 0,46" fill="#f97316" opacity="0.9" />
                <polygon points="100,18 72,10 74,42 100,46" fill="#f97316" opacity="0.9" />
                <path d="M26 10 Q50 0 74 10 L80 100 H20 Z" fill="#fb923c" />
                <path d="M35 10 Q50 22 65 10 Q58 6 50 6 Q42 6 35 10Z" fill="black" opacity="0.85" />
                <path d="M15 80 L5 70 L5 60 L15 65 Z" fill="black" opacity="0.5" />
                <path d="M85 80 L95 70 L95 60 L85 65 Z" fill="black" opacity="0.5" />
            </svg>
        );
    }

    if (team === "red") {
        // Brazil
        return (
            <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <polygon points="0,18 28,10 26,42 0,46" fill="#FDE025" />
                <polygon points="0,42 26,42 26,46 0,46" fill="#118635" />
                <polygon points="100,18 72,10 74,42 100,46" fill="#FDE025" />
                <polygon points="100,42 74,42 74,46 100,46" fill="#118635" />
                <path d="M26 10 Q50 0 74 10 L80 100 H20 Z" fill="#FDE025" />
                <path d="M35 10 Q50 22 65 10 Q58 6 50 6 Q42 6 35 10Z" fill="#118635" />
                {/* Shield badge */}
                <path d="M68 36 Q72 33 76 36 L76 42 Q72 45 68 42 Z" fill="#118635" opacity="0.8" />
            </svg>
        );
    }

    if (team === "blue") {
        // Argentina
        return (
            <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                    <clipPath id={clipId}>
                        <path d="M26 10 Q50 0 74 10 L80 100 H20 Z" />
                    </clipPath>
                </defs>
                <polygon points="0,18 28,10 26,42 0,46" fill="#FFFFFF" />
                <polygon points="0,30 26,22 26,30 0,38" fill="#74ACDF" />
                <polygon points="100,18 72,10 74,42 100,46" fill="#FFFFFF" />
                <polygon points="100,30 74,22 74,30 100,38" fill="#74ACDF" />
                
                <path d="M26 10 Q50 0 74 10 L80 100 H20 Z" fill="#FFFFFF" />
                <g clipPath={`url(#${clipId})`}>
                    <rect x="30" y="0" width="12" height="100" fill="#74ACDF" />
                    <rect x="58" y="0" width="12" height="100" fill="#74ACDF" />
                </g>
                <path d="M35 10 Q50 22 65 10 Q58 6 50 6 Q42 6 35 10Z" fill="white" />
                {/* Shield badge AFA style */}
                <path d="M68 36 Q72 33 76 36 L76 42 Q72 45 68 42 Z" fill="#D4AF37" />
            </svg>
        );
    }

    // Fallback
    return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M26 10 Q50 0 74 10 L80 100 H20 Z" fill="currentColor" />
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
function PlayerToken({ player, onToggleTeam, onRemove, onChangeLevel, onToggleGK, onSaveToLibrary, onTogglePitch, isInPitch = false }:
    { player: Player; onToggleTeam: (id: string) => void; onRemove: (id: string) => void; onChangeLevel?: (id: string, level: number) => void; onToggleGK?: (id: string) => void; onSaveToLibrary?: (player: Player) => void; onTogglePitch?: (id: string) => void; isInPitch?: boolean; }) {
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
                    className={cn("flex items-center justify-center transition-transform group-hover:scale-110 drop-shadow-xl", jerseyColor)}>
                    <JerseyIcon size={46} isGK={player.isGoalkeeper} team={player.team} />
                </div>
                <StarRating
                    value={player.level}
                    onChange={onChangeLevel ? (v) => onChangeLevel(player.id, v) : undefined}
                    readOnly={!onChangeLevel}
                    size="xs"
                />
                <div className="flex flex-col items-center">
                    <span onClick={() => onTogglePitch?.(player.id)} className="whitespace-nowrap rounded-lg bg-black/70 border border-white/20 px-2 py-0.5 text-[9px] font-black uppercase italic text-white tracking-wide backdrop-blur-md shadow-lg flex items-center gap-1 cursor-pointer hover:bg-black/90 transition-colors">
                        {player.isGoalkeeper && <Shield size={8} className="text-yellow-400" />}
                        {player.name}
                    </span>
                </div>
                {/* Hover actions */}
                <div className="absolute -top-2 -right-8 hidden group-hover:flex flex-col gap-1 z-10">
                    <button onClick={(e) => { e.stopPropagation(); onToggleTeam(player.id); }}
                        className={cn("h-5 w-5 rounded-sm flex items-center justify-center text-white shadow text-[8px]",
                            player.team === "red" ? "bg-cyan-500" : "bg-yellow-500")} title="Cambiar a otro equipo">
                        <ArrowLeftRight size={9} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); onToggleGK?.(player.id); }}
                        className={cn("h-5 w-5 rounded-sm flex items-center justify-center text-white shadow transition-colors",
                            player.isGoalkeeper ? "bg-yellow-600" : "bg-zinc-700")} title="Toggle Arquero">
                        <Shield size={9} />
                    </button>
                    <button onClick={(e) => { e.stopPropagation(); onSaveToLibrary?.(player); }}
                        className="h-5 w-5 rounded-sm bg-cyan-600 text-white flex items-center justify-center shadow hover:bg-cyan-500 transition-colors" title="Guardar a Mis Cracks">
                        <Save size={9} />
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
        <div className="group relative flex items-center gap-3 rounded-xl border border-white/10 bg-black/40 backdrop-blur-md p-3 hover:border-fuchsia-500/50 hover:bg-fuchsia-900/20 transition-all shadow-lg">
            <div className={cn("absolute left-0 top-0 bottom-0 w-1 rounded-l-xl", player.isGoalkeeper ? "bg-yellow-500" : (player.team === "red" ? "bg-yellow-400" : "bg-cyan-400"))} />
            <div ref={setNodeRef} style={style} {...listeners} {...attributes}
                className={cn("flex h-12 w-12 shrink-0 cursor-grab items-center justify-center transition-transform group-hover:scale-105 active:cursor-grabbing drop-shadow-md", jerseyColor)}>
                <JerseyIcon size={40} isGK={player.isGoalkeeper} team={player.team} />
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 overflow-hidden">
                    <span onClick={() => onTogglePitch?.(player.id)} className="block truncate text-sm font-black uppercase italic tracking-wide text-white cursor-pointer hover:text-cyan-300 transition-colors">{player.name}</span>
                    {player.isGoalkeeper && <span className="bg-yellow-500/20 text-yellow-500 text-[8px] font-black uppercase px-1 rounded-px border border-yellow-500/30">GK</span>}
                </div>
                <StarRating value={player.level} onChange={onChangeLevel ? (v) => onChangeLevel(player.id, v) : undefined} readOnly={!onChangeLevel} size="xs" />
            </div>
            <div className="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <button onClick={() => onToggleTeam(player.id)} title="Cambiar equipo"
                    className={cn("flex h-7 w-7 items-center justify-center rounded-sm transition-colors",
                        player.team === "red" ? "bg-cyan-900/60 text-cyan-300 hover:bg-cyan-700" : "bg-yellow-900/60 text-yellow-300 hover:bg-yellow-700")}>
                    <ArrowLeftRight size={13} />
                </button>
                <button onClick={() => onToggleGK?.(player.id)} title="Arquero/Jugador"
                    className={cn("flex h-7 w-7 items-center justify-center rounded-sm transition-colors",
                        player.isGoalkeeper ? "bg-yellow-900/60 text-yellow-400" : "bg-zinc-800 text-zinc-500")}>
                    <Shield size={13} />
                </button>
                <button onClick={() => onSaveToLibrary?.(player)} title="Guardar a Mis Cracks"
                    className="flex h-7 w-7 items-center justify-center rounded-sm bg-cyan-900/60 text-cyan-300 hover:bg-cyan-700">
                    <Save size={13} />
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
            className={cn("relative w-full overflow-hidden shadow-[0_20px_50px_-12px_rgba(217,70,239,0.25)] transition-all", isOver && "brightness-110")}
            style={{ aspectRatio: "3/4", borderRadius: "16px", border: "2px solid rgba(255,255,255,0.15)" }}>
            <div className="absolute inset-0" style={{ background: "linear-gradient(170deg, #110524 0%, #200b3e 35%, #2a0e50 60%, #17082e 100%)" }} />
            <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "repeating-linear-gradient(170deg, rgba(255,0,255,0.03) 0px, rgba(255,0,255,0.03) 28px, transparent 28px, transparent 56px)" }} />
            <div className="absolute inset-[5%] border-2 border-cyan-400/60 pointer-events-none" style={{ borderRadius: "4px" }}>
                <div className="absolute top-1/2 left-0 right-0 h-px -translate-y-1/2 bg-cyan-400/60" />
                <div className="absolute top-1/2 left-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-cyan-400/60" />
                <div className="absolute top-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-t-0 border-cyan-400/60" />
                <div className="absolute bottom-0 left-1/2 h-[22%] w-[55%] -translate-x-1/2 border-2 border-b-0 border-cyan-400/60" />
            </div>
            {isOver && <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-fuchsia-500/10 backdrop-blur-[2px]"><p className="text-sm font-black uppercase italic text-fuchsia-300">¡Soltá aquí!</p></div>}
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
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 10 }} className="w-full max-w-md bg-[#111f08] border border-[#7BC742]/30 rounded-sm shadow-2xl flex flex-col max-h-[80vh]">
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
            </motion.div>
        </motion.div>
    );
}

// ─── Bulk Add Panel ──────────────────────────────────────────────────────────
function BulkAddPanel({ text, setText, onAdd, onClose }: { text: string; setText: (v: string) => void; onAdd: () => void; onClose: () => void }) {
    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 10 }} className="w-full max-w-md bg-[#110524] border border-fuchsia-500/30 rounded-lg shadow-2xl flex flex-col max-h-[80vh]">
                <div className="p-4 border-b border-fuchsia-500/20 flex justify-between items-center">
                    <h3 className="font-black italic uppercase text-white tracking-widest text-lg flex items-center gap-2">
                        <ClipboardPaste size={20} className="text-fuchsia-400" /> Pegar Lista
                    </h3>
                    <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
                        <Plus className="rotate-45" size={24} />
                    </button>
                </div>
                <div className="p-4 space-y-3">
                    <p className="text-[10px] text-fuchsia-300 uppercase font-bold">Pega tu lista de WhatsApp aquí (1 por línea)</p>
                    <textarea 
                        autoFocus
                        value={text} 
                        onChange={e => setText(e.target.value)} 
                        className="w-full h-48 bg-black/40 border border-fuchsia-500/30 rounded-lg p-3 text-white text-sm focus:outline-none focus:border-fuchsia-400 resize-none font-bold uppercase"
                        placeholder="1. Gonza&#10;2. Adolfo&#10;3. Tomy"
                    />
                    <button onClick={onAdd} className="w-full py-3 bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white font-black uppercase italic tracking-widest text-xs rounded-lg shadow-lg hover:brightness-110 active:scale-95 transition-all">
                        Importar Jugadores
                    </button>
                </div>
            </motion.div>
        </motion.div>
    );
}

// ─── Sessions Panel ──────────────────────────────────────────────────────────
function SessionsPanel({ sessions, onLoadSession, onRemoveSession, onClose }: {
    sessions: GameSession[];
    onLoadSession: (session: GameSession) => void;
    onRemoveSession: (id: string) => void;
    onClose: () => void;
}) {
    return (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0, y: 10 }} animate={{ scale: 1, opacity: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0, y: 10 }} className="w-full max-w-md bg-[#08181f] border border-cyan-500/30 rounded-sm shadow-2xl flex flex-col max-h-[80vh]">
                <div className="p-4 border-b border-cyan-500/20 flex justify-between items-center">
                    <h3 className="font-black italic uppercase text-white tracking-widest text-lg flex items-center gap-2">
                        <History size={20} className="text-cyan-400" /> Partidos Guardados
                    </h3>
                    <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
                        <Plus className="rotate-45" size={24} />
                    </button>
                </div>
                <div className="overflow-y-auto p-4 space-y-2">
                    {sessions.length === 0 ? (
                        <p className="text-center py-10 text-zinc-500 italic uppercase text-[10px] font-bold">No hay partidos guardados</p>
                    ) : (
                        sessions.sort((a, b) => b.timestamp - a.timestamp).map(session => (
                            <div key={session.id} className="flex items-center justify-between bg-black/40 p-3 rounded-sm border border-white/5 group">
                                <div className="flex flex-col min-w-0">
                                    <span className="text-sm font-black italic uppercase text-white leading-tight truncate">{session.name}</span>
                                    <span className="text-[8px] font-bold text-zinc-500 uppercase mt-1">{new Date(session.timestamp).toLocaleDateString()} · {session.players.length} Jugadores</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <button onClick={() => onLoadSession(session)} className="px-3 py-1.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-[9px] font-black uppercase italic rounded-sm hover:bg-cyan-500/20 transition-all">
                                        Cargar
                                    </button>
                                    <button onClick={() => onRemoveSession(session.id)} className="p-1.5 text-zinc-600 hover:text-red-500 transition-colors">
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
                <div className="p-4 bg-black/20 text-center text-[8px] font-bold text-zinc-600 uppercase tracking-widest border-t border-white/5">
                    Crack 5 - Historial de Partidos
                </div>
            </motion.div>
        </motion.div>
    );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function FootballApp() {
    const { user, loading: authLoading, signOut: handleSignOut } = useAuth();
    const { players, setPlayers, library, setLibrary, sessions, setSessions, hydrated } = usePlayerStorage(user?.uid);
    const [newName, setNewName] = useState("");
    const [selectedTeam, setSelectedTeam] = useState<Team>("red");
    const [selectedLevel, setSelectedLevel] = useState<number>(3);
    const [isGK, setIsGK] = useState(false);
    const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
    const [saveToLib, setSaveToLib] = useState(true);
    const [showLibrary, setShowLibrary] = useState(false);
    const [showSessions, setShowSessions] = useState(false);
    const [showAuth, setShowAuth] = useState(false);
    const [showBulkAdd, setShowBulkAdd] = useState(false);
    const [bulkText, setBulkText] = useState("");
    const [balanceResult, setBalanceResult] = useState<{ red: number; blue: number } | null>(null);
    const [saveMessage, setSaveMessage] = useState("");
    const [sessionName, setSessionName] = useState("");
    const pitchRef = React.useRef<HTMLDivElement>(null);
    const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);

    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

    const handleAddPlayer = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) return;
        const id = `p${Date.now()}`;
        const player: Player = { id, name: newName.trim(), team: selectedTeam, level: selectedLevel as any, isGoalkeeper: isGK, position: null };

        // Validation: No more than 1 GK per team
        if (isGK && players.some(p => p.isGoalkeeper && p.team === selectedTeam)) {
            alert(`Ya hay un arquero en el equipo de ${selectedTeam === "red" ? "Brasil" : "Argentina"}.`);
            return;
        }
        
        if (players.some(p => p.name.toLowerCase() === newName.trim().toLowerCase())) {
            alert("Ya existe un jugador con este nombre.");
            return;
        }

        const benchSize = players.filter(p => !p.position).length;
        if (benchSize >= 10) {
            alert("El banquillo ya tiene 10 jugadores. Mueve algunos a la cancha antes de agregar más.");
            return;
        }

        setPlayers(prev => [...prev, player]);
        if (saveToLib) {
            setLibrary(prev => {
                const filtered = prev.filter(e => e.name.toLowerCase() !== newName.trim().toLowerCase());
                return [...filtered, {
                    id: player.id,
                    name: player.name,
                    defaultTeam: player.team,
                    defaultLevel: player.level,
                    defaultIsGoalkeeper: player.isGoalkeeper
                }];
            });
        }
        setNewName("");
        setIsGK(false);
        try { Haptics.impact({ style: ImpactStyle.Light }); } catch (e) {}
    };

    const handleSaveToLibrary = (player: Player) => {
        setLibrary(prev => {
            const filtered = prev.filter(e => e.name.toLowerCase() !== player.name.toLowerCase());
            return [...filtered, {
                id: player.id,
                name: player.name,
                defaultTeam: player.team,
                defaultLevel: player.level,
                defaultIsGoalkeeper: player.isGoalkeeper
            }];
        });
        setSaveMessage(`¡${player.name} guardado!`);
        setTimeout(() => setSaveMessage(""), 3000);
    };

    const handleSaveAllToLibrary = () => {
        if (players.length === 0) return;
        setLibrary(prev => {
            let next = [...prev];
            players.forEach(p => {
                next = next.filter(e => e.name.toLowerCase() !== p.name.toLowerCase());
                next.push({
                    id: p.id,
                    name: p.name,
                    defaultTeam: p.team,
                    defaultLevel: p.level,
                    defaultIsGoalkeeper: p.isGoalkeeper
                });
            });
            return next;
        });
        setSaveMessage("¡Todos guardados!");
        setTimeout(() => setSaveMessage(""), 3000);
        try { Haptics.impact({ style: ImpactStyle.Medium }); } catch (e) {}
    };

    const handleClearBench = () => {
        if (players.length > 0) {
            handleSaveAllToLibrary();
        }
        setPlayers(prev => prev.filter(p => p.position));
        setSaveMessage("Banquillo guardado y vaciado");
        setTimeout(() => setSaveMessage(""), 3000);
    };

    const handleBulkAdd = () => {
        if (!bulkText.trim()) return;
        const lines = bulkText.split('\n');
        const newPlayers: Player[] = [];
        const newLibraryEntries: LibraryEntry[] = [];
        
        let teamToggle: Team = "red";
        
        lines.forEach(line => {
            const cleanName = line.replace(/^[\d.\-\s]+/, '').trim();
            if (cleanName) {
                if (players.some(p => p.name.toLowerCase() === cleanName.toLowerCase()) || newPlayers.some(p => p.name.toLowerCase() === cleanName.toLowerCase())) {
                    return;
                }
                
                const id = `p${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                const existing = library.find(e => e.name.toLowerCase() === cleanName.toLowerCase());
                
                const player: Player = {
                    id,
                    name: cleanName,
                    team: existing ? existing.defaultTeam : teamToggle,
                    level: existing ? existing.defaultLevel : 3 as any,
                    isGoalkeeper: existing ? existing.defaultIsGoalkeeper : false,
                    position: null
                };
                
                newPlayers.push(player);
                
                if (saveToLib && !existing) {
                    newLibraryEntries.push({
                        id: player.id,
                        name: player.name,
                        defaultTeam: player.team,
                        defaultLevel: player.level,
                        defaultIsGoalkeeper: player.isGoalkeeper
                    });
                }
                
                teamToggle = teamToggle === "red" ? "blue" : "red";
            }
        });
        
        if (newPlayers.length > 0) {
            const currentBenchSize = players.filter(p => !p.position).length;
            const availableSlots = Math.max(0, 10 - currentBenchSize);
            const playersToAdd = newPlayers.slice(0, availableSlots);
            
            if (playersToAdd.length > 0) {
                setPlayers(prev => [...prev, ...playersToAdd]);
            }
            
            if (newLibraryEntries.length > 0) {
                setLibrary(prev => {
                    let next = [...prev];
                    newLibraryEntries.forEach(nle => {
                        next = next.filter(e => e.name.toLowerCase() !== nle.name.toLowerCase());
                        next.push(nle);
                    });
                    return next;
                });
            }
            
            if (playersToAdd.length < newPlayers.length) {
                setSaveMessage(`¡${playersToAdd.length} al banquillo y ${newPlayers.length} a Mis Cracks!`);
            } else {
                setSaveMessage(`¡${newPlayers.length} jugadores agregados!`);
            }
            setTimeout(() => setSaveMessage(""), 3000);
            try { Haptics.impact({ style: ImpactStyle.Heavy }); } catch (e) {}
        }
        
        setBulkText("");
        setShowBulkAdd(false);
    };

    const handleSaveSession = (e: React.FormEvent) => {
        e.preventDefault();
        if (!sessionName.trim() || players.length === 0) return;
        const newSession = {
            id: `s${Date.now()}`,
            name: sessionName.trim(),
            players: [...players],
            timestamp: Date.now()
        };
        setSessions(prev => [...prev, newSession]);
        setSessionName("");
        setSaveMessage("✓ Partido Guardado");
        setTimeout(() => setSaveMessage(""), 3000);
    };

    const loadSession = (session: GameSession) => {
        setPlayers(session.players);
        setShowSessions(false);
        setSaveMessage(`✓ Cargado: ${session.name}`);
        setTimeout(() => setSaveMessage(""), 3000);
    };

    const handleAutoBalance = () => {
        const balanced = balanceTeams(players);
        const bluePlayers = balanced.filter(p => p.team === "blue");
        const redPlayers = balanced.filter(p => p.team === "red");
        
        const positioned = balanced.map(p => {
            if (p.team === "blue") {
                const index = bluePlayers.findIndex(x => x.id === p.id);
                if (index >= 5) return { ...p, position: null };
                return { ...p, position: { x: 20 + (index % 3) * 30, y: 15 + Math.floor(index / 3) * 15 } };
            } else {
                const index = redPlayers.findIndex(x => x.id === p.id);
                if (index >= 5) return { ...p, position: null };
                return { ...p, position: { x: 20 + (index % 3) * 30, y: 85 - Math.floor(index / 3) * 15 } };
            }
        });
        
        setPlayers(positioned);
        
        const redTotal = balanced.filter(p => p.team === "red").reduce((s, p) => s + p.level, 0);
        const blueTotal = balanced.filter(p => p.team === "blue").reduce((s, p) => s + p.level, 0);
        setBalanceResult({ red: redTotal, blue: blueTotal });
        setSaveMessage(`Equilibrio: 🇧🇷 ${redTotal}pts | 🇦🇷 ${blueTotal}pts`);
        setTimeout(() => {
            setBalanceResult(null);
            setSaveMessage("");
        }, 4000);
        try { Haptics.impact({ style: ImpactStyle.Heavy }); } catch (e) {}
    };

    const togglePitch = (id: string) => {
        setPlayers(prev => {
            const player = prev.find(p => p.id === id);
            if (!player) return prev;

            if (player.position) {
                // Send to bench
                const benchSize = prev.filter(x => !x.position).length;
                if (benchSize >= 10) {
                    alert("El banquillo ya está lleno (máximo 10).");
                    return prev;
                }
                return prev.map(p => p.id === id ? { ...p, position: null } : p);
            } else {
                // Send to pitch
                const teamPlayersOnPitch = prev.filter(x => x.position && x.team === player.team);
                if (teamPlayersOnPitch.length >= 5) {
                    alert(`El equipo de ${player.team === "red" ? "Brasil" : "Argentina"} ya tiene 5 jugadores en la cancha.`);
                    return prev;
                }
                
                const index = teamPlayersOnPitch.length;
                const position = player.team === "red" 
                    ? { x: 20 + (index % 3) * 30, y: 85 - Math.floor(index / 3) * 15 }
                    : { x: 20 + (index % 3) * 30, y: 15 + Math.floor(index / 3) * 15 };
                    
                return prev.map(p => p.id === id ? { ...p, position } : p);
            }
        });
        try { Haptics.impact({ style: ImpactStyle.Light }); } catch (e) {}
    };

    const handleDragEnd = async ({ active, over, activatorEvent, delta }: DragEndEvent) => {
        setActiveId(null);
        if (!over) return;
        if (over.id === "pitch" && pitchRef.current) {
            const rect = pitchRef.current.getBoundingClientRect();
            setPlayers(prev => prev.map(p => {
                if (p.id === active.id) {
                    let pctX, pctY;
                    if (p.position) {
                        pctX = p.position.x + (delta.x / rect.width) * 100;
                        pctY = p.position.y + (delta.y / rect.height) * 100;
                    } else {
                        const translated = active.rect?.current?.translated;
                        if (translated) {
                            const centerX = translated.left + translated.width / 2;
                            const centerY = translated.top + translated.height / 2;
                            pctX = ((centerX - rect.left) / rect.width) * 100;
                            pctY = ((centerY - rect.top) / rect.height) * 100;
                        } else {
                            let sx = 0, sy = 0; 
                            if ("clientX" in activatorEvent) { 
                                sx = (activatorEvent as MouseEvent).clientX; 
                                sy = (activatorEvent as MouseEvent).clientY; 
                            } else if ("changedTouches" in activatorEvent && (activatorEvent as any).changedTouches.length > 0) {
                                sx = (activatorEvent as any).changedTouches[0].clientX;
                                sy = (activatorEvent as any).changedTouches[0].clientY;
                            }
                            pctX = ((sx + delta.x - rect.left) / rect.width) * 100;
                            pctY = ((sy + delta.y - rect.top) / rect.height) * 100;
                        }
                    }
                    const finalX = Math.max(5, Math.min(95, pctX));
                    const finalY = Math.max(5, Math.min(95, pctY));
                    const newTeam = finalY < 50 ? "blue" : "red";
                    
                    const teamPlayersOnPitch = prev.filter(x => x.position && x.id !== p.id && x.team === newTeam);
                    if (teamPlayersOnPitch.length >= 5) {
                        alert(`El equipo de ${newTeam === "red" ? "Brasil" : "Argentina"} ya tiene 5 jugadores en la cancha.`);
                        return p;
                    }
                    
                    return { ...p, position: { x: finalX, y: finalY }, team: newTeam };
                }
                return p;
            }));
            try { await Haptics.impact({ style: ImpactStyle.Light }); } catch (e) { /* ignore on web */ }
        } else if (over.id === "sidebar") {
            setPlayers(prev => {
                const isAlreadyInBench = !prev.find(p => p.id === active.id)?.position;
                if (isAlreadyInBench) return prev;
                
                const benchSize = prev.filter(x => !x.position).length;
                if (benchSize >= 10) {
                    alert("El banquillo ya está lleno (máximo 10).");
                    return prev;
                }
                return prev.map(p => p.id === active.id ? { ...p, position: null } : p);
            });
            try { await Haptics.impact({ style: ImpactStyle.Light }); } catch (e) { /* ignore on web */ }
        }
    };

    const toggleTeam = (id: string) => {
        const player = players.find(p => p.id === id);
        if (!player) return;
        const targetTeam = player.team === "red" ? "blue" : "red";

        // Prevent 2 GKs in same team
        if (player.isGoalkeeper && players.some(p => p.isGoalkeeper && p.team === targetTeam)) {
            alert(`El equipo de ${targetTeam === "red" ? "Brasil" : "Argentina"} ya tiene un arquero.`);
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

    const resetPitch = () => setPlayers(prev => {
        const benchSize = prev.filter(p => !p.position).length;
        let available = Math.max(0, 10 - benchSize);
        return prev.map(p => {
            if (p.position && available > 0) {
                available--;
                return { ...p, position: null };
            }
            return p;
        });
    });

    const addFromLibrary = (entry: LibraryEntry) => {
        if (players.some(p => p.name === entry.name)) return;
        
        const benchSize = players.filter(p => !p.position).length;
        if (benchSize >= 10) {
            alert("El banquillo ya tiene 10 jugadores. Mueve algunos a la cancha antes de agregar más.");
            return;
        }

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
            <div className="flex min-h-screen bg-[#090310]">
                {/* --- DESKTOP VIEW --- */}
                <div className="hidden md:flex flex-row w-full">
                    <aside className="relative flex w-72 flex-col h-screen border-r border-fuchsia-500/20 p-5 overflow-y-auto z-10 shrink-0" style={{ background: "linear-gradient(160deg, #110524 0%, #090310 100%)" }}>
                    <div className="absolute inset-0 pointer-events-none opacity-30" style={{ backgroundImage: "repeating-linear-gradient(115deg, rgba(217,70,239,0.05) 0px, rgba(217,70,239,0.05) 12px, transparent 12px, transparent 30px)" }} />

                    <div className="relative space-y-5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <img src="/logo.png" alt="Logo" className="h-10 w-10 object-contain drop-shadow-[0_0_10px_rgba(217,70,239,0.8)]" />
                                <div>
                                    <h1 className="text-xl font-black italic text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 to-cyan-400 leading-none drop-shadow-sm">CRACK 5</h1>
                                    <p className="text-[9px] font-bold text-cyan-300/80 uppercase">EDICIÓN MUNDIAL '26</p>
                                </div>
                            </div>

                            {/* Auth Status */}
                            {user ? (
                                <button onClick={handleSignOut} title="Cerrar sesión" className="text-zinc-500 hover:text-red-500 transition-colors p-1">
                                    <LogOut size={16} />
                                </button>
                            ) : (
                                <button onClick={() => setShowAuth(true)} className="bg-fuchsia-500/10 border border-fuchsia-500/30 px-2.5 py-1 text-[9px] font-black italic uppercase text-fuchsia-400 hover:bg-fuchsia-500/20 transition-all rounded-lg flex items-center gap-1.5 backdrop-blur-sm">
                                    <LogIn size={11} /> INGRESAR
                                </button>
                            )}
                        </div>

                        {user && (
                            <div className="flex items-center gap-2 px-3 py-1.5 bg-fuchsia-500/5 border border-fuchsia-500/10 rounded-lg backdrop-blur-sm">
                                <div className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                                <span className="text-[8px] font-black text-cyan-400 uppercase tracking-widest truncate">{user.email}</span>
                            </div>
                        )}

                        <button onClick={() => setShowLibrary(true)} className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-black italic uppercase text-cyan-200 border border-cyan-500/30 bg-cyan-950/40 hover:bg-cyan-900/60 rounded-lg backdrop-blur-sm transition-all shadow-lg">
                            <div className="flex items-center gap-2"><BookUser size={14} /> Jugadores Guardados</div>
                            <span className="bg-cyan-500/20 px-1.5 rounded-sm">{library.length}</span>
                        </button>

                        <form onSubmit={handleAddPlayer} className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="text-[10px] font-black uppercase text-fuchsia-400 tracking-wider">▶ Agregar Jugador</label>
                                <button type="button" onClick={() => setShowBulkAdd(true)} className="flex items-center gap-1 text-[9px] font-black uppercase italic text-cyan-400 bg-cyan-500/10 hover:bg-cyan-500/20 px-2 py-1 rounded-sm transition-colors border border-cyan-500/30 shadow-md">
                                    <ClipboardPaste size={10} /> Pegar Lista
                                </button>
                            </div>
                            <div className="flex gap-2">
                                <input type="text" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Nombre..." className="flex-1 bg-black/40 border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus:border-fuchsia-500/60 uppercase font-bold rounded-lg backdrop-blur-sm transition-colors" />
                                <button type="submit" className="h-10 w-10 bg-gradient-to-br from-fuchsia-500 to-purple-600 text-white flex items-center justify-center rounded-lg shadow-lg shadow-fuchsia-500/30 hover:scale-105 active:scale-95 transition-all"><Plus size={20} strokeWidth={3} /></button>
                            </div>
                            <div className="flex items-center justify-between px-3 py-2 bg-black/30 border border-white/5 rounded-lg backdrop-blur-sm">
                                <span className="text-[10px] font-black uppercase text-white/50 italic">Nivel</span>
                                <StarRating value={selectedLevel} onChange={setSelectedLevel} />
                            </div>
                            <button type="button" onClick={() => setIsGK(!isGK)} className={cn("flex w-full items-center justify-center gap-2 py-2 text-[11px] font-black uppercase italic border transition-all rounded-lg", isGK ? "bg-orange-500/20 border-orange-500/50 text-orange-400" : "bg-black/20 border-white/5 text-white/40")}>
                                <Shield size={14} /> {isGK ? "Arquero Seleccionado" : "Es Arquero?"}
                            </button>
                            <div className="grid grid-cols-2 gap-2">
                                {(["red", "blue"] as Team[]).map(t => (
                                    <button key={t} type="button" onClick={() => setSelectedTeam(t)} className={cn("py-2 text-[10px] font-black uppercase italic rounded-lg transition-all border", selectedTeam === t ? (t === "red" ? "bg-yellow-500/20 border-yellow-500/50 text-yellow-400 shadow-[0_0_15px_rgba(234,179,8,0.2)]" : "bg-cyan-500/20 border-cyan-500/50 text-cyan-400 shadow-[0_0_15px_rgba(6,182,212,0.2)]") : "bg-black/20 border-white/5 text-white/30 hover:bg-black/40")}>
                                        {t === "red" ? "🇧🇷 Brasil" : "🇦🇷 Argentina"}
                                    </button>
                                ))}
                            </div>
                        </form>

                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={resetPitch} className="flex items-center justify-center gap-2 py-2 text-[10px] font-black uppercase italic bg-white/5 border border-white/10 text-[#7BC742] rounded-sm hover:bg-white/10"><RefreshCcw size={12} /> Limpiar Cancha</button>
                            <button onClick={handleClearBench} disabled={bench.length === 0} className="flex items-center justify-center gap-2 py-2 text-[10px] font-black uppercase italic bg-red-900/10 border border-red-900/20 text-red-500 rounded-sm hover:bg-red-900/20 disabled:opacity-30"><Trash2 size={12} /> Vaciar Banquillo</button>
                        </div>

                        <div className="space-y-4 pt-2 border-t border-white/5">
                            <label className="text-[10px] font-black uppercase text-cyan-400 block tracking-widest flex items-center gap-2">
                                <Database size={12} /> Gestión del Partido
                            </label>

                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    onClick={() => setShowSessions(true)}
                                    className="flex items-center justify-center gap-2 py-3 text-[10px] font-black uppercase italic bg-cyan-950/20 border border-cyan-500/30 text-cyan-400 rounded-sm hover:bg-cyan-500/10 transition-all shadow-lg shadow-cyan-950/20"
                                >
                                    <History size={14} /> CARGAR
                                </button>
                                <button
                                    onClick={() => {
                                        if (players.length === 0) return;
                                        setSessionName(`Partido ${new Date().toLocaleDateString()}`);
                                    }}
                                    disabled={players.length === 0}
                                    className="flex items-center justify-center gap-2 py-3 text-[10px] font-black uppercase italic bg-blue-950/20 border border-blue-500/30 text-blue-400 rounded-sm hover:bg-blue-500/10 transition-all shadow-lg shadow-blue-950/20 disabled:opacity-30"
                                >
                                    <Save size={14} /> GUARDAR
                                </button>
                            </div>

                            {sessionName && (
                                <form onSubmit={handleSaveSession} className="animate-in fade-in slide-in-from-top-2 duration-300">
                                    <div className="flex gap-1 p-1 bg-black/40 border border-cyan-500/20 rounded-sm">
                                        <input
                                            autoFocus
                                            type="text"
                                            value={sessionName}
                                            onChange={e => setSessionName(e.target.value)}
                                            placeholder="Nombre..."
                                            className="flex-1 bg-transparent px-2 py-1.5 text-[10px] text-white focus:outline-none uppercase font-bold"
                                        />
                                        <button type="submit" className="bg-cyan-600 text-white px-3 py-1.5 rounded-sm hover:bg-cyan-500 transition-all">
                                            <CheckCircle2 size={14} />
                                        </button>
                                        <button type="button" onClick={() => setSessionName("")} className="bg-black/40 text-zinc-500 px-2 rounded-sm">
                                            <Plus className="rotate-45" size={14} />
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>

                        <div className="space-y-3 pt-2 border-t border-white/5">
                            <label className="text-[10px] font-black uppercase text-[#7BC742]/70 block tracking-widest flex items-center gap-2">
                                <BookUser size={12} /> Mi Biblioteca
                            </label>

                            <button onClick={() => setShowLibrary(true)} className="flex w-full items-center justify-between px-3 py-3 text-[11px] font-black italic uppercase text-[#c8f07a] border border-[#7BC742]/25 bg-[#7BC742]/10 hover:bg-[#7BC742]/20 rounded-sm shadow-inner">
                                <div className="flex items-center gap-2">Abrir Mi Base de Datos</div>
                                <span className="bg-[#7BC742]/20 px-1.5 rounded-sm">{library.length}</span>
                            </button>

                            <div className="flex gap-2">
                                <button onClick={handleSaveAllToLibrary} disabled={players.length === 0} className="flex-1 py-2.5 bg-zinc-900/40 border border-[#7BC742]/10 text-zinc-400 font-black uppercase italic text-[9px] flex items-center justify-center gap-1.5 rounded-sm hover:border-[#7BC742]/30 hover:text-[#7BC742] transition-all disabled:opacity-30">
                                    <Save size={12} /> Registrar Todos
                                </button>
                                <button onClick={handleClearBench} disabled={bench.length === 0} className="flex-1 py-2.5 bg-red-900/40 border border-red-500/30 text-red-400 font-black uppercase italic text-[9px] flex items-center justify-center gap-1.5 rounded-sm hover:bg-red-900/60 transition-all disabled:opacity-30">
                                    <Trash2 size={12} /> Vaciar Banquillo
                                </button>
                            </div>
                        </div>

                        {saveMessage && (
                            <div className="bg-cyan-500/10 border border-cyan-500/30 px-2 py-2 text-center rounded-sm animate-pulse shadow-glow shadow-cyan-500/10">
                                <p className="text-[10px] font-black text-cyan-400 uppercase italic leading-none">{saveMessage}</p>
                            </div>
                        )}

                        <button onClick={handleAutoBalance} className="w-full py-3 bg-gradient-to-r from-fuchsia-600 to-purple-700 text-white font-black uppercase italic tracking-widest text-xs flex items-center justify-center gap-2 rounded-lg shadow-[0_0_20px_rgba(217,70,239,0.3)] hover:brightness-110 active:scale-95 transition-all">
                            <Shuffle size={16} strokeWidth={3} /> Equipos Equilibrados
                        </button>
                        {balanceResult && <div className="bg-fuchsia-500/10 border border-fuchsia-500/30 px-2 py-1.5 text-center rounded-lg animate-pulse"><p className="text-[9px] font-black text-fuchsia-300 uppercase italic">✓ Balance: 🇧🇷 {balanceResult.red}pts | 🇦🇷 {balanceResult.blue}pts</p></div>}

                        <div className="flex items-center justify-between text-[10px] font-black uppercase text-cyan-400 italic pt-2">
                            <span>▶ Banquillo</span><span className="bg-cyan-500/20 px-1.5 rounded-sm text-white">{bench.length}</span>
                        </div>
                        <div className="space-y-2 pb-5">
                            {bench.map(p => <PlayerToken key={p.id} player={p} onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} onSaveToLibrary={handleSaveToLibrary} onTogglePitch={togglePitch} />)}
                        </div>
                    </div>
                </aside>

                <main className="flex-1 flex flex-col items-center p-6 md:p-10 relative overflow-y-auto">
                    <div className="w-full max-w-[460px] space-y-6 relative z-10">
                        <div className="space-y-1">
                            <h2 className="text-3xl font-black italic uppercase text-white tracking-tight">La Cancha</h2>
                            <p className="text-[10px] font-bold text-[#7BC742]/60 uppercase tracking-widest">Arrastrá jugadores · Tocá el ícono para cambiar equipo</p>
                        </div>
                        <Pitch ref={pitchRef}>{onPitch.map(p => <PlayerToken key={p.id} player={p} isInPitch onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} onSaveToLibrary={handleSaveToLibrary} onTogglePitch={togglePitch} />)}</Pitch>

                        <div className="grid grid-cols-2 gap-4">
                            {(["red", "blue"] as Team[]).map(t => {
                                const isRed = t === "red";
                                const teamPlayers = players.filter(p => p.team === t);
                                const total = teamPlayers.reduce((s, p) => s + p.level, 0);
                                return (
                                    <div key={t} className={cn("relative p-4 rounded-xl border overflow-hidden backdrop-blur-sm", isRed ? "border-yellow-500/30 bg-yellow-500/5 shadow-[0_0_15px_rgba(234,179,8,0.1)]" : "border-cyan-500/30 bg-cyan-500/5 shadow-[0_0_15px_rgba(6,182,212,0.1)]")}>
                                        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: `repeating-linear-gradient(115deg, ${isRed ? '#eab308' : '#06b6d4'} 0px, ${isRed ? '#eab308' : '#06b6d4'} 8px, transparent 8px, transparent 20px)` }} />
                                        <div className="relative space-y-3">
                                            <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: isRed ? "rgba(234,179,8,0.2)" : "rgba(6,182,212,0.2)" }}>
                                                <span className={cn("text-[11px] font-black uppercase italic tracking-widest", isRed ? "text-yellow-400" : "text-cyan-400")}>{isRed ? "🇧🇷 Brasil" : "🇦🇷 Argentina"} ({teamPlayers.length})</span>
                                                <div className="bg-white/10 border border-white/20 px-1.5 py-0.5 rounded-md flex items-center gap-1"><Star size={8} className="text-yellow-400 fill-yellow-400" /><span className="text-[10px] font-black text-white">{total}</span></div>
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
                </div>

                {/* --- MOBILE WIZARD VIEW --- */}
                <div className="flex flex-col w-full min-h-screen md:hidden relative bg-[#090310]">
                    {/* Mobile Header */}
                    <div className="flex items-center justify-between p-4 border-b border-fuchsia-500/20 bg-[#110524]">
                        <div className="flex items-center gap-2">
                            <img src="/logo.png" alt="Logo" className="h-8 w-8 object-contain drop-shadow-[0_0_10px_rgba(217,70,239,0.8)]" />
                            <h1 className="text-xl font-black italic text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 to-cyan-400 leading-none">CRACK 5</h1>
                        </div>
                        <div className="flex gap-2">
                            {wizardStep > 1 && (
                                <button onClick={() => setWizardStep(wizardStep - 1 as any)} className="px-3 py-1.5 bg-black/40 border border-white/10 rounded-lg text-white text-[10px] font-black uppercase transition-colors hover:bg-white/10">Atrás</button>
                            )}
                            {wizardStep === 3 && (
                                <button onClick={() => { setWizardStep(1); setPlayers([]); setBulkText(""); }} className="px-3 py-1.5 bg-red-900/40 border border-red-500/30 text-red-400 rounded-lg text-[10px] font-black uppercase transition-colors hover:bg-red-900/60">Inicio</button>
                            )}
                        </div>
                    </div>

                    <div className="flex-1 p-4 overflow-y-auto overflow-x-hidden">
                        {wizardStep === 1 && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                                <h2 className="text-lg font-black italic text-white uppercase flex items-center gap-2"><ClipboardPaste size={18} className="text-fuchsia-400"/> 1. Cargar Jugadores</h2>
                                <p className="text-[10px] text-fuchsia-300 uppercase font-bold tracking-wide">Pega tu lista de WhatsApp aquí (1 por línea)</p>
                                <textarea 
                                    value={bulkText} 
                                    onChange={e => setBulkText(e.target.value)} 
                                    className="w-full h-64 bg-black/40 border border-fuchsia-500/30 rounded-lg p-4 text-white text-sm focus:outline-none focus:border-fuchsia-400 focus:ring-1 focus:ring-fuchsia-400 resize-none font-bold uppercase leading-relaxed shadow-inner"
                                    placeholder="1. Gonza&#10;2. Adolfo&#10;3. Tomy"
                                />
                                <button 
                                    onClick={() => { handleBulkAdd(); setWizardStep(2); }} 
                                    disabled={!bulkText.trim()} 
                                    className="w-full py-3.5 mt-4 bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white font-black uppercase italic tracking-widest text-xs rounded-lg shadow-[0_0_20px_rgba(217,70,239,0.4)] hover:brightness-110 active:scale-95 disabled:opacity-50 disabled:active:scale-100 disabled:hover:brightness-100 transition-all flex items-center justify-center gap-2"
                                >
                                    Continuar <span className="bg-white/20 px-1.5 rounded-sm">{bulkText.split('\n').filter(l => l.replace(/^[\d.\-\s]+/, '').trim()).length} Jugadores</span>
                                </button>
                            </div>
                        )}

                        {wizardStep === 2 && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                                <h2 className="text-lg font-black italic text-white uppercase flex items-center gap-2"><Star size={18} className="text-yellow-400"/> 2. Nivel de Jugadores</h2>
                                <p className="text-[10px] text-yellow-400/80 uppercase font-bold tracking-wide mb-4">Define las estrellas de cada crack</p>
                                
                                <div className="space-y-2.5 pb-24">
                                    {players.map(p => (
                                        <div key={p.id} className="flex items-center justify-between p-3.5 bg-black/40 border border-white/5 rounded-xl shadow-md">
                                            <span className="text-sm font-black uppercase italic text-white truncate pr-2">{p.name}</span>
                                            <StarRating value={p.level} onChange={(v) => updateLevel(p.id, v)} />
                                        </div>
                                    ))}
                                </div>
                                <div className="fixed bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-[#090310] via-[#090310] to-transparent z-20 md:hidden">
                                    <button onClick={() => setWizardStep(3)} className="w-full py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-black uppercase italic tracking-widest text-xs rounded-lg shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:brightness-110 active:scale-95 transition-all">
                                        Ir a la Cancha
                                    </button>
                                </div>
                            </div>
                        )}

                        {wizardStep === 3 && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300 h-full flex flex-col pb-6">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-lg font-black italic text-white uppercase leading-none">3. Armar Equipos</h2>
                                        <p className="text-[9px] font-bold text-cyan-400 uppercase mt-1">Arriba: 🇦🇷 · Abajo: 🇧🇷</p>
                                    </div>
                                    <div className="flex gap-1.5">
                                        <button onClick={resetPitch} className="bg-orange-900/60 text-orange-300 border border-orange-500/30 px-2.5 py-2 text-[10px] font-black uppercase italic rounded-lg flex items-center gap-1 active:scale-95 transition-all shadow-lg" title="Al Banco">
                                            <RefreshCcw size={14} /> <span className="hidden sm:inline">Banco</span>
                                        </button>
                                        <button onClick={handleAutoBalance} className="bg-fuchsia-900/60 text-fuchsia-300 border border-fuchsia-500/30 px-2.5 py-2 text-[10px] font-black uppercase italic rounded-lg flex items-center gap-1 active:scale-95 transition-all shadow-lg" title="Equilibrar">
                                            <Shuffle size={14} /> <span className="hidden sm:inline">Equilibrar</span>
                                        </button>
                                        <button onClick={() => {
                                            if (players.length === 0) return;
                                            setSessionName(`Partido ${new Date().toLocaleDateString()}`);
                                        }} className="bg-cyan-900/60 text-cyan-300 border border-cyan-500/30 px-2.5 py-2 text-[10px] font-black uppercase italic rounded-lg flex items-center gap-1 active:scale-95 transition-all shadow-lg" title="Guardar Formación">
                                            <Save size={14} /> <span className="hidden sm:inline">Guardar</span>
                                        </button>
                                    </div>
                                </div>
                                
                                {saveMessage && (
                                    <div className="bg-cyan-500/10 border border-cyan-500/30 px-2 py-2 text-center rounded-lg animate-pulse">
                                        <p className="text-[10px] font-black text-cyan-400 uppercase italic">{saveMessage}</p>
                                    </div>
                                )}

                                {sessionName && (
                                    <form onSubmit={handleSaveSession} className="animate-in fade-in slide-in-from-top-2 duration-300 mb-2 mt-2">
                                        <div className="flex gap-1 p-1 bg-black/40 border border-cyan-500/20 rounded-lg">
                                            <input
                                                autoFocus
                                                type="text"
                                                value={sessionName}
                                                onChange={e => setSessionName(e.target.value)}
                                                placeholder="Nombre..."
                                                className="flex-1 bg-transparent px-2 py-1.5 text-[10px] text-white focus:outline-none uppercase font-bold"
                                            />
                                            <button type="submit" className="bg-cyan-600 text-white px-3 py-1.5 rounded-sm hover:bg-cyan-500 transition-all">
                                                <CheckCircle2 size={14} />
                                            </button>
                                            <button type="button" onClick={() => setSessionName("")} className="bg-black/40 text-zinc-500 px-2 rounded-sm">
                                                <Plus className="rotate-45" size={14} />
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <div className="w-full max-w-[380px] mx-auto z-10 relative">
                                    <Pitch ref={pitchRef}>
                                        {onPitch.map(p => <PlayerToken key={p.id} player={p} isInPitch onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} onSaveToLibrary={handleSaveToLibrary} onTogglePitch={togglePitch} />)}
                                    </Pitch>
                                </div>

                                <div className="flex-1 mt-6">
                                    <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
                                        <h3 className="text-[11px] font-black uppercase text-white/70 tracking-widest flex items-center gap-1.5"><BookUser size={12}/> Banquillo</h3>
                                        <span className="bg-white/10 text-white px-2 py-0.5 rounded-md text-[10px] font-black">{bench.length}</span>
                                    </div>
                                    <div className="space-y-2.5">
                                         {bench.map(p => <PlayerToken key={p.id} player={p} onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} onSaveToLibrary={handleSaveToLibrary} onTogglePitch={togglePitch} />)}
                                         {bench.length === 0 && <p className="text-center text-[10px] font-bold uppercase text-zinc-600 mt-6">Todos en la cancha</p>}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                <DragOverlay>
                    {activeId && players.find(p => p.id === activeId) && (
                        <div className="flex flex-col items-center scale-110 pointer-events-none drop-shadow-2xl opacity-90">
                            <JerseyIcon size={52} isGK={players.find(p => p.id === activeId)?.isGoalkeeper} team={players.find(p => p.id === activeId)?.team} />
                            <span className="bg-black/80 border border-white/30 px-2 py-0.5 text-[9px] font-black text-white uppercase italic rounded-lg mt-1 shadow-lg backdrop-blur-md">{players.find(p => p.id === activeId)?.name}</span>
                        </div>
                    )}
                </DragOverlay>
            </div>

            <AnimatePresence>
                {showLibrary && <LibraryPanel library={library} activePlayers={players} onAddToSession={addFromLibrary} onRemoveFromLibrary={(id: string) => setLibrary(prev => prev.filter(e => e.id !== id))} onClose={() => setShowLibrary(false)} />}
                {showSessions && <SessionsPanel sessions={sessions} onLoadSession={loadSession} onRemoveSession={(id) => setSessions(prev => prev.filter(s => s.id !== id))} onClose={() => setShowSessions(false)} />}
                {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
                {showBulkAdd && <BulkAddPanel text={bulkText} setText={setBulkText} onAdd={handleBulkAdd} onClose={() => setShowBulkAdd(false)} />}
            </AnimatePresence>
        </DndContext>
    );
}
