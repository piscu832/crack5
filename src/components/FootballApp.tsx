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
    ArrowUpCircle,
    ArrowDownCircle,
    X,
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

// Patovica: Sanitización de texto plano y control de flood
const MAX_PLAYER_NAME = 30;
const MAX_BULK_TEXT = 4000;
const MAX_SESSION_NAME = 50;

function sanitizePlainText(str: string, maxLen: number): string {
    if (typeof str !== "string") return "";
    return str.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").slice(0, maxLen);
}

let lastActionTs = 0;
function allowAction(minMs = 80): boolean {
    const now = Date.now();
    if (minMs > now - lastActionTs) return false;
    lastActionTs = now;
    return true;
}

// ─── Jersey SVG ───────────────────────────────────────────────────────────────
function JerseyIcon({ size = 28, isGK = false, team }: { size?: number, isGK?: boolean, team?: string }) {
    const clipId = React.useId();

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
    { value: number; onChange?: (v: number) => void; readOnly?: boolean; size?: "xs" | "sm" | "md" }) {
    const px = size === "xs" ? 11 : size === "md" ? 20 : 14;
    const btnPad = size === "md" ? "p-1" : "p-0.5";
    return (
        <div className="flex items-center gap-0.5">
            {[1, 2, 3, 4, 5].map(n => (
                <button key={n} type="button"
                    onClick={() => !readOnly && onChange?.(n)}
                    className={cn(btnPad, readOnly ? "cursor-default" : "cursor-pointer hover:scale-110 active:scale-95 transition-transform")}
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

// ─── Bench Drop Zone ──────────────────────────────────────────────────────────
function BenchDropZone({ children, className }: { children: React.ReactNode; className?: string }) {
    const { setNodeRef, isOver } = useDroppable({ id: "sidebar" });
    return (
        <div ref={setNodeRef} className={cn(className, isOver && "ring-2 ring-cyan-400/60 bg-cyan-950/20 rounded-xl transition-all")}>
            {children}
        </div>
    );
}

// ─── Player Token ──────────────────────────────────────────────────────────────
function PlayerToken({ player, onToggleTeam, onRemove, onChangeLevel, onToggleGK, onSaveToLibrary, onTogglePitch, onSelectPitchPlayer, isInPitch = false, isSelected = false }:
    { player: Player; onToggleTeam: (id: string) => void; onRemove: (id: string) => void; onChangeLevel?: (id: string, level: number) => void; onToggleGK?: (id: string) => void; onSaveToLibrary?: (player: Player) => void; onTogglePitch?: (id: string) => void; onSelectPitchPlayer?: (player: Player) => void; isInPitch?: boolean; isSelected?: boolean; }) {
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
        zIndex: isDragging ? 999 : isSelected ? 50 : "auto",
        opacity: isDragging ? 0.4 : 1,
        touchAction: "none",
    };

    const jerseyColor = player.isGoalkeeper ? "text-yellow-500" : (player.team === "red" ? "text-red-500" : "text-blue-500");

    if (isInPitch) {
        return (
            <div ref={setNodeRef} style={style} className="group flex flex-col items-center gap-0.5 cursor-grab active:cursor-grabbing">
                <div
                    {...listeners}
                    {...attributes}
                    onClick={(e) => {
                        if (!isDragging && onSelectPitchPlayer) {
                            e.stopPropagation();
                            onSelectPitchPlayer(player);
                        }
                    }}
                    className={cn(
                        "flex items-center justify-center transition-transform group-hover:scale-110 drop-shadow-xl rounded-full p-0.5",
                        jerseyColor,
                        isSelected && "ring-2 ring-fuchsia-400 bg-fuchsia-500/20 scale-110"
                    )}
                >
                    <JerseyIcon size={46} isGK={player.isGoalkeeper} team={player.team} />
                </div>
                <StarRating
                    value={player.level}
                    onChange={onChangeLevel ? (v) => onChangeLevel(player.id, v) : undefined}
                    readOnly={!onChangeLevel}
                    size="xs"
                />
                <div className="flex flex-col items-center">
                    <span
                        onClick={(e) => {
                            e.stopPropagation();
                            if (onSelectPitchPlayer) {
                                onSelectPitchPlayer(player);
                            } else {
                                onTogglePitch?.(player.id);
                            }
                        }}
                        className={cn(
                            "whitespace-nowrap rounded-lg bg-black/75 border px-2 py-0.5 text-[10px] font-black uppercase italic text-white tracking-wide backdrop-blur-md shadow-lg flex items-center gap-1 cursor-pointer hover:bg-black/90 transition-colors",
                            isSelected ? "border-fuchsia-400" : "border-white/20"
                        )}
                    >
                        {player.isGoalkeeper && <Shield size={8} className="text-yellow-400" />}
                        {player.name}
                    </span>
                </div>
                {/* Desktop hover actions */}
                <div className="absolute -top-2 -right-8 hidden md:group-hover:flex flex-col gap-1 z-10">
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
        <div className="group relative flex items-center gap-2.5 rounded-xl border border-white/10 bg-black/40 backdrop-blur-md p-2.5 md:p-3 hover:border-fuchsia-500/50 hover:bg-fuchsia-900/20 transition-all shadow-lg">
            <div className={cn("absolute left-0 top-0 bottom-0 w-1 rounded-l-xl", player.isGoalkeeper ? "bg-yellow-500" : (player.team === "red" ? "bg-yellow-400" : "bg-cyan-400"))} />
            <div ref={setNodeRef} style={style} {...listeners} {...attributes}
                className={cn("flex h-11 w-11 md:h-12 md:w-12 shrink-0 cursor-grab items-center justify-center transition-transform group-hover:scale-105 active:cursor-grabbing drop-shadow-md", jerseyColor)}>
                <JerseyIcon size={38} isGK={player.isGoalkeeper} team={player.team} />
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 overflow-hidden">
                    <span onClick={() => onTogglePitch?.(player.id)} className="block truncate text-sm font-black uppercase italic tracking-wide text-white cursor-pointer hover:text-cyan-300 transition-colors">{player.name}</span>
                    {player.isGoalkeeper && <span className="bg-yellow-500/20 text-yellow-500 text-[8px] font-black uppercase px-1 rounded-px border border-yellow-500/30 shrink-0">GK</span>}
                </div>
                <StarRating value={player.level} onChange={onChangeLevel ? (v) => onChangeLevel(player.id, v) : undefined} readOnly={!onChangeLevel} size="xs" />
            </div>
            <div className="flex shrink-0 items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                {onTogglePitch && (
                    <button onClick={() => onTogglePitch(player.id)} title="Enviar a la cancha"
                        className="flex md:hidden h-8 w-8 items-center justify-center rounded-lg bg-fuchsia-600/30 border border-fuchsia-500/40 text-fuchsia-300 active:scale-95 transition-all">
                        <ArrowUpCircle size={15} />
                    </button>
                )}
                <button onClick={() => onToggleTeam(player.id)} title="Cambiar equipo"
                    className={cn("flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-lg md:rounded-sm transition-colors active:scale-95",
                        player.team === "red" ? "bg-cyan-900/60 text-cyan-300 hover:bg-cyan-700" : "bg-yellow-900/60 text-yellow-300 hover:bg-yellow-700")}>
                    <ArrowLeftRight size={14} />
                </button>
                <button onClick={() => onToggleGK?.(player.id)} title="Arquero/Jugador"
                    className={cn("flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-lg md:rounded-sm transition-colors active:scale-95",
                        player.isGoalkeeper ? "bg-yellow-900/60 text-yellow-400" : "bg-zinc-800 text-zinc-400")}>
                    <Shield size={14} />
                </button>
                <button onClick={() => onSaveToLibrary?.(player)} title="Guardar a Mis Cracks"
                    className="hidden sm:flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-lg md:rounded-sm bg-cyan-900/60 text-cyan-300 hover:bg-cyan-700 active:scale-95">
                    <Save size={14} />
                </button>
                <button onClick={() => onRemove(player.id)} title="Eliminar"
                    className="flex h-8 w-8 md:h-7 md:w-7 items-center justify-center rounded-lg md:rounded-sm bg-black/40 text-zinc-400 hover:bg-red-900/60 hover:text-red-400 active:scale-95">
                    <Trash2 size={14} />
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
                        maxLength={MAX_BULK_TEXT}
                        value={text}
                        onChange={e => setText(sanitizePlainText(e.target.value, MAX_BULK_TEXT))}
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
    const [toast, setToast] = useState<{ text: string; type: "info" | "error" | "success" } | null>(null);
    const [sessionName, setSessionName] = useState("");
    const desktopPitchRef = React.useRef<HTMLDivElement>(null);
    const mobilePitchRef = React.useRef<HTMLDivElement>(null);
    const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
    const [selectedPitchPlayerId, setSelectedPitchPlayerId] = useState<string | null>(null);
    const [confirmResetOpen, setConfirmResetOpen] = useState(false);

    const showToast = (text: string, type: "info" | "error" | "success" = "info") => {
        setToast({ text, type });
        setTimeout(() => {
            setToast(prev => (prev?.text === text ? null : prev));
        }, 3200);
    };

    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

    const handleAddPlayer = (e: React.FormEvent) => {
        e.preventDefault();
        if (!allowAction()) return;
        const cleanName = sanitizePlainText(newName, MAX_PLAYER_NAME).trim();
        if (!cleanName) return;
        const id = `p${Date.now()}`;
        const player: Player = { id, name: cleanName, team: selectedTeam, level: selectedLevel as any, isGoalkeeper: isGK, position: null };

        // Validation: No more than 1 GK per team
        if (isGK && players.some(p => p.isGoalkeeper && p.team === selectedTeam)) {
            showToast(`Ya hay un arquero en ${selectedTeam === "red" ? "Brasil" : "Argentina"}.`, "error");
            return;
        }

        if (players.some(p => p.name.toLowerCase() === cleanName.toLowerCase())) {
            showToast("Ya existe un jugador con este nombre.", "error");
            return;
        }

        const benchSize = players.filter(p => !p.position).length;
        if (benchSize >= 10) {
            showToast("El banquillo ya tiene 10 jugadores. Mové algunos a la cancha.", "error");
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
        try { Haptics.impact({ style: ImpactStyle.Light }); } catch (e) { }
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
        try { Haptics.impact({ style: ImpactStyle.Medium }); } catch (e) { }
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
        if (!allowAction()) return;
        const safeBulk = sanitizePlainText(bulkText, MAX_BULK_TEXT);
        if (!safeBulk.trim()) return;
        const lines = safeBulk.split('\n').slice(0, 30);
        const newPlayers: Player[] = [];
        const newLibraryEntries: LibraryEntry[] = [];

        let teamToggle: Team = "red";

        lines.forEach(line => {
            const cleanName = sanitizePlainText(line.replace(/^[\d.\-\s]+/, ''), MAX_PLAYER_NAME).trim();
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
            try { Haptics.impact({ style: ImpactStyle.Heavy }); } catch (e) { }
        }

        setBulkText("");
        setShowBulkAdd(false);
    };

    const handleSaveSession = (e: React.FormEvent) => {
        e.preventDefault();
        if (!allowAction()) return;
        const cleanSessionName = sanitizePlainText(sessionName, MAX_SESSION_NAME).trim();
        if (!cleanSessionName || players.length === 0) return;
        const newSession = {
            id: `s${Date.now()}`,
            name: cleanSessionName,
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
        if (!allowAction(150)) return;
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
        try { Haptics.impact({ style: ImpactStyle.Heavy }); } catch (e) { }
    };

    const togglePitch = (id: string) => {
        setPlayers(prev => {
            const player = prev.find(p => p.id === id);
            if (!player) return prev;

            if (player.position) {
                // Send to bench
                const benchSize = prev.filter(x => !x.position).length;
                if (benchSize >= 10) {
                    showToast("El banquillo ya está lleno (máximo 10).", "error");
                    return prev;
                }
                return prev.map(p => p.id === id ? { ...p, position: null } : p);
            } else {
                // Send to pitch
                const teamPlayersOnPitch = prev.filter(x => x.position && x.team === player.team);
                if (teamPlayersOnPitch.length >= 5) {
                    showToast(`${player.team === "red" ? "Brasil" : "Argentina"} ya tiene 5 en cancha.`, "error");
                    return prev;
                }

                const index = teamPlayersOnPitch.length;
                const position = player.team === "red"
                    ? { x: 20 + (index % 3) * 30, y: 85 - Math.floor(index / 3) * 15 }
                    : { x: 20 + (index % 3) * 30, y: 15 + Math.floor(index / 3) * 15 };

                return prev.map(p => p.id === id ? { ...p, position } : p);
            }
        });
        try { Haptics.impact({ style: ImpactStyle.Light }); } catch (e) { }
    };

    const handleDragEnd = async ({ active, over, activatorEvent, delta }: DragEndEvent) => {
        setActiveId(null);
        if (!over) return;
        const mobileRect = mobilePitchRef.current?.getBoundingClientRect();
        const activePitchNode = mobileRect && mobileRect.width > 0 ? mobilePitchRef.current : desktopPitchRef.current;

        if (over.id === "pitch" && activePitchNode) {
            const rect = activePitchNode.getBoundingClientRect();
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
                    const finalX = Math.max(6, Math.min(94, pctX));
                    const finalY = Math.max(6, Math.min(94, pctY));
                    const newTeam = finalY < 50 ? "blue" : "red";

                    const teamPlayersOnPitch = prev.filter(x => x.position && x.id !== p.id && x.team === newTeam);
                    if (teamPlayersOnPitch.length >= 5) {
                        showToast(`${newTeam === "red" ? "Brasil" : "Argentina"} ya tiene 5 en cancha.`, "error");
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
                    showToast("El banquillo ya está lleno (máximo 10).", "error");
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
            showToast(`${targetTeam === "red" ? "Brasil" : "Argentina"} ya tiene un arquero.`, "error");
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
            showToast("Ya hay un arquero en este equipo.", "error");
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
            showToast("El banquillo ya tiene 10 jugadores.", "error");
            return;
        }

        // GK Constraint check for library players
        if (entry.defaultIsGoalkeeper && players.some(p => p.isGoalkeeper && p.team === entry.defaultTeam)) {
            showToast(`${entry.defaultTeam === "red" ? "Brasil" : "Argentina"} ya tiene arquero.`, "error");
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
                                    <img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/logo.png`} alt="Logo" className="h-10 w-10 object-contain drop-shadow-[0_0_10px_rgba(217,70,239,0.8)]" />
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
                                    <input type="text" maxLength={MAX_PLAYER_NAME} value={newName} onChange={e => setNewName(sanitizePlainText(e.target.value, MAX_PLAYER_NAME))} placeholder="Nombre..." className="flex-1 bg-black/40 border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus:border-fuchsia-500/60 uppercase font-bold rounded-lg backdrop-blur-sm transition-colors" />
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
                                                maxLength={MAX_SESSION_NAME}
                                                value={sessionName}
                                                onChange={e => setSessionName(sanitizePlainText(e.target.value, MAX_SESSION_NAME))}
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
                            <BenchDropZone className="space-y-2 pb-5 min-h-[60px]">
                                {bench.map(p => <PlayerToken key={p.id} player={p} onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} onSaveToLibrary={handleSaveToLibrary} onTogglePitch={togglePitch} />)}
                            </BenchDropZone>
                        </div>
                    </aside>

                    <main className="flex-1 flex flex-col items-center p-6 md:p-10 relative overflow-y-auto">
                        <div className="w-full max-w-[460px] space-y-6 relative z-10">
                            <div className="space-y-1">
                                <h2 className="text-3xl font-black italic uppercase text-white tracking-tight">La Cancha</h2>
                                <p className="text-[10px] font-bold text-[#7BC742]/60 uppercase tracking-widest">Arrastrá jugadores · Tocá el ícono para cambiar equipo</p>
                            </div>
                            <Pitch ref={desktopPitchRef}>{onPitch.map(p => <PlayerToken key={p.id} player={p} isInPitch onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} onSaveToLibrary={handleSaveToLibrary} onTogglePitch={togglePitch} />)}</Pitch>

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
                    <header className="sticky top-0 z-30 border-b border-fuchsia-500/20 bg-[#110524]/95 backdrop-blur-md">
                        <div className="flex items-center justify-between px-4 py-3">
                            <div className="flex items-center gap-2">
                                <img src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/logo.png`} alt="Logo" className="h-8 w-8 object-contain drop-shadow-[0_0_10px_rgba(217,70,239,0.8)]" />
                                <div>
                                    <h1 className="text-lg font-black italic text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 to-cyan-400 leading-none">CRACK 5</h1>
                                    <p className="text-[8px] font-bold text-cyan-300/70 uppercase tracking-wider">FÚTBOL 5</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-1.5">
                                <button
                                    onClick={() => setShowLibrary(true)}
                                    className="relative flex items-center gap-1 px-2.5 py-2 bg-cyan-950/50 border border-cyan-500/30 rounded-lg text-cyan-300 text-[10px] font-black uppercase active:scale-95 transition-all"
                                    title="Mis Cracks"
                                >
                                    <BookUser size={14} />
                                    <span className="bg-cyan-500/20 px-1 rounded text-[9px]">{library.length}</span>
                                </button>
                                <button
                                    onClick={() => setShowSessions(true)}
                                    className="relative flex items-center gap-1 px-2.5 py-2 bg-white/5 border border-white/10 rounded-lg text-zinc-300 text-[10px] font-black uppercase active:scale-95 transition-all"
                                    title="Partidos Guardados"
                                >
                                    <History size={14} />
                                    {sessions.length > 0 && <span className="bg-white/10 px-1 rounded text-[9px]">{sessions.length}</span>}
                                </button>
                                {user ? (
                                    <button
                                        onClick={handleSignOut}
                                        className="flex items-center gap-1 px-2.5 py-2 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-400 text-[10px] font-black uppercase active:scale-95 transition-all"
                                        title={`Conectado: ${user.email}`}
                                    >
                                        <LogOut size={14} />
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => setShowAuth(true)}
                                        className="flex items-center gap-1 px-2.5 py-2 bg-fuchsia-500/15 border border-fuchsia-500/30 rounded-lg text-fuchsia-300 text-[10px] font-black uppercase active:scale-95 transition-all"
                                        title="Ingresar"
                                    >
                                        <LogIn size={14} />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Interactive Stepper */}
                        <div className="grid grid-cols-3 gap-1 px-4 pb-2.5">
                            {[
                                { step: 1 as const, label: "1. Jugadores" },
                                { step: 2 as const, label: "2. Nivel & GK" },
                                { step: 3 as const, label: "3. Cancha" },
                            ].map(item => {
                                const active = wizardStep === item.step;
                                const disabled = item.step > 1 && players.length === 0 && !bulkText.trim();
                                return (
                                    <button
                                        key={item.step}
                                        type="button"
                                        disabled={disabled}
                                        onClick={() => setWizardStep(item.step)}
                                        className={cn(
                                            "py-1.5 px-2 rounded-lg text-[10px] font-black uppercase italic tracking-wide transition-all border text-center",
                                            active
                                                ? "bg-fuchsia-600/25 border-fuchsia-400 text-white shadow-[0_0_12px_rgba(217,70,239,0.25)]"
                                                : "bg-black/30 border-white/5 text-zinc-400 hover:text-white disabled:opacity-35"
                                        )}
                                    >
                                        {item.label}
                                    </button>
                                );
                            })}
                        </div>
                    </header>

                    <div className="flex-1 p-4 overflow-y-auto overflow-x-hidden pb-28">
                        {wizardStep === 1 && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                                {players.length > 0 && (
                                    <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 shadow-lg">
                                        <div className="min-w-0">
                                            <p className="text-xs font-black uppercase italic text-cyan-300">Partido en curso</p>
                                            <p className="text-[10px] font-bold text-white/70 uppercase">{players.length} jugadores cargados</p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setWizardStep(3)}
                                            className="shrink-0 px-3.5 py-2 bg-gradient-to-r from-cyan-600 to-blue-600 text-white text-[10px] font-black uppercase italic rounded-lg shadow-md active:scale-95 transition-all"
                                        >
                                            Ir a Cancha →
                                        </button>
                                    </div>
                                )}

                                {/* Quick single player add */}
                                <form onSubmit={handleAddPlayer} className="p-3.5 rounded-xl bg-black/40 border border-white/10 space-y-2.5">
                                    <label className="text-[10px] font-black uppercase text-fuchsia-400 tracking-wider block">▶ Agregar de a uno</label>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            maxLength={MAX_PLAYER_NAME}
                                            value={newName}
                                            onChange={e => setNewName(sanitizePlainText(e.target.value, MAX_PLAYER_NAME))}
                                            placeholder="Nombre del crack..."
                                            className="flex-1 bg-black/50 border border-white/15 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-fuchsia-500/60 uppercase font-bold rounded-lg"
                                        />
                                        <button
                                            type="submit"
                                            className="h-11 w-11 shrink-0 bg-gradient-to-br from-fuchsia-500 to-purple-600 text-white flex items-center justify-center rounded-lg shadow-lg active:scale-95 transition-all"
                                        >
                                            <Plus size={20} strokeWidth={3} />
                                        </button>
                                    </div>
                                </form>

                                {/* Bulk paste */}
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <h2 className="text-sm font-black italic text-white uppercase flex items-center gap-2">
                                            <ClipboardPaste size={16} className="text-fuchsia-400" /> Pegar lista de WhatsApp
                                        </h2>
                                        <button
                                            type="button"
                                            onClick={() => setShowLibrary(true)}
                                            className="text-[10px] font-black uppercase italic text-cyan-400 bg-cyan-500/10 border border-cyan-500/30 px-2.5 py-1 rounded-lg active:scale-95"
                                        >
                                            + Mis Cracks
                                        </button>
                                    </div>
                                    <textarea
                                        maxLength={MAX_BULK_TEXT}
                                        value={bulkText}
                                        onChange={e => setBulkText(sanitizePlainText(e.target.value, MAX_BULK_TEXT))}
                                        className="w-full h-44 bg-black/40 border border-fuchsia-500/30 rounded-xl p-3.5 text-white text-sm focus:outline-none focus:border-fuchsia-400 focus:ring-1 focus:ring-fuchsia-400 resize-none font-bold uppercase leading-relaxed shadow-inner"
                                        placeholder="1. Gonza&#10;2. Adolfo&#10;3. Tomy"
                                    />
                                </div>

                                <div className="fixed bottom-0 left-0 right-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-gradient-to-t from-[#090310] via-[#090310]/95 to-transparent z-20 md:hidden">
                                    <button
                                        onClick={() => {
                                            if (bulkText.trim()) handleBulkAdd();
                                            setWizardStep(2);
                                        }}
                                        disabled={!bulkText.trim() && players.length === 0}
                                        className="w-full py-3.5 bg-gradient-to-r from-fuchsia-600 to-purple-600 text-white font-black uppercase italic tracking-widest text-xs rounded-xl shadow-[0_0_20px_rgba(217,70,239,0.4)] hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:active:scale-100 transition-all flex items-center justify-center gap-2"
                                    >
                                        Continuar a Niveles
                                        <span className="bg-white/20 px-2 py-0.5 rounded-md text-[10px]">
                                            {players.length + bulkText.split('\n').filter(l => l.replace(/^[\d.\-\s]+/, '').trim()).length} Jugadores
                                        </span>
                                    </button>
                                </div>
                            </div>
                        )}

                        {wizardStep === 2 && (
                            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-lg font-black italic text-white uppercase flex items-center gap-2">
                                            <Star size={18} className="text-yellow-400" /> Nivel y Roles
                                        </h2>
                                        <p className="text-[10px] text-yellow-400/80 uppercase font-bold tracking-wide">
                                            Tocá las estrellas, equipo o arquero
                                        </p>
                                    </div>
                                    <span className="bg-white/10 text-white px-2.5 py-1 rounded-lg text-[10px] font-black uppercase">
                                        {players.length} Jug.
                                    </span>
                                </div>

                                {/* Inline quick add */}
                                <form onSubmit={handleAddPlayer} className="flex gap-2">
                                    <input
                                        type="text"
                                        maxLength={MAX_PLAYER_NAME}
                                        value={newName}
                                        onChange={e => setNewName(sanitizePlainText(e.target.value, MAX_PLAYER_NAME))}
                                        placeholder="Agregar otro jugador..."
                                        className="flex-1 bg-black/40 border border-white/10 px-3 py-2 text-sm text-white focus:outline-none focus:border-fuchsia-500/60 uppercase font-bold rounded-lg"
                                    />
                                    <button type="submit" className="h-10 w-10 shrink-0 bg-fuchsia-600 text-white flex items-center justify-center rounded-lg active:scale-95">
                                        <Plus size={18} strokeWidth={3} />
                                    </button>
                                </form>

                                <div className="space-y-2.5">
                                    {players.length === 0 ? (
                                        <p className="text-center py-10 text-zinc-500 text-xs font-bold uppercase italic">
                                            Todavía no cargaste jugadores
                                        </p>
                                    ) : (
                                        players.map(p => (
                                            <div key={p.id} className="flex flex-col gap-2.5 p-3.5 bg-black/40 border border-white/10 rounded-xl shadow-md">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-sm font-black uppercase italic text-white truncate">{p.name}</span>
                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleTeam(p.id)}
                                                            className={cn(
                                                                "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border active:scale-95 transition-all",
                                                                p.team === "red"
                                                                    ? "bg-yellow-500/15 border-yellow-500/40 text-yellow-300"
                                                                    : "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                                                            )}
                                                        >
                                                            {p.team === "red" ? "🇧🇷 BRA" : "🇦🇷 ARG"}
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => toggleGK(p.id)}
                                                            className={cn(
                                                                "px-2 py-1 rounded-lg text-[10px] font-black uppercase border flex items-center gap-1 active:scale-95 transition-all",
                                                                p.isGoalkeeper
                                                                    ? "bg-orange-500/20 border-orange-400/50 text-orange-300"
                                                                    : "bg-zinc-900 border-white/10 text-zinc-500"
                                                            )}
                                                        >
                                                            <Shield size={11} /> GK
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setPlayers(prev => prev.filter(x => x.id !== p.id))}
                                                            className="p-1.5 rounded-lg bg-black/40 text-zinc-500 hover:text-red-400 active:scale-95"
                                                            title="Eliminar"
                                                        >
                                                            <Trash2 size={14} />
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-between pt-1 border-t border-white/5">
                                                    <span className="text-[10px] font-bold uppercase text-zinc-500 italic">Nivel</span>
                                                    <StarRating value={p.level} onChange={(v) => updateLevel(p.id, v)} size="md" />
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>

                                <div className="fixed bottom-0 left-0 right-0 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-gradient-to-t from-[#090310] via-[#090310]/95 to-transparent z-20 md:hidden">
                                    <button
                                        onClick={() => setWizardStep(3)}
                                        disabled={players.length === 0}
                                        className="w-full py-3.5 bg-gradient-to-r from-cyan-600 to-blue-600 text-white font-black uppercase italic tracking-widest text-xs rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:brightness-110 active:scale-95 disabled:opacity-40 transition-all"
                                    >
                                        Ir a la Cancha ({players.length})
                                    </button>
                                </div>
                            </div>
                        )}

                        {wizardStep === 3 && (
                            <div className="space-y-3.5 animate-in fade-in slide-in-from-bottom-4 duration-300 flex flex-col">
                                {/* Compact Scoreboard */}
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                                        <span className="text-[11px] font-black uppercase italic text-cyan-300">
                                            🇦🇷 ARG ({players.filter(p => p.team === "blue").length})
                                        </span>
                                        <span className="flex items-center gap-1 text-xs font-black text-white">
                                            <Star size={11} className="text-yellow-400 fill-yellow-400" /> {blueTotal}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-yellow-500/10 border border-yellow-500/30">
                                        <span className="text-[11px] font-black uppercase italic text-yellow-300">
                                            🇧🇷 BRA ({players.filter(p => p.team === "red").length})
                                        </span>
                                        <span className="flex items-center gap-1 text-xs font-black text-white">
                                            <Star size={11} className="text-yellow-400 fill-yellow-400" /> {redTotal}
                                        </span>
                                    </div>
                                </div>

                                {/* Action Toolbar with visible labels */}
                                <div className="grid grid-cols-4 gap-1.5">
                                    <button onClick={resetPitch} className="bg-orange-950/60 text-orange-300 border border-orange-500/30 py-2 px-1.5 text-[10px] font-black uppercase italic rounded-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-all">
                                        <RefreshCcw size={14} />
                                        <span>Al Banco</span>
                                    </button>
                                    <button onClick={handleAutoBalance} className="bg-fuchsia-950/60 text-fuchsia-300 border border-fuchsia-500/30 py-2 px-1.5 text-[10px] font-black uppercase italic rounded-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-all">
                                        <Shuffle size={14} />
                                        <span>Equilibrar</span>
                                    </button>
                                    <button onClick={() => {
                                        if (players.length === 0) return;
                                        setSessionName(`Partido ${new Date().toLocaleDateString()}`);
                                    }} className="bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 py-2 px-1.5 text-[10px] font-black uppercase italic rounded-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-all">
                                        <Save size={14} />
                                        <span>Guardar</span>
                                    </button>
                                    <button onClick={() => setConfirmResetOpen(true)} className="bg-red-950/50 text-red-400 border border-red-500/30 py-2 px-1.5 text-[10px] font-black uppercase italic rounded-xl flex flex-col items-center justify-center gap-1 active:scale-95 transition-all">
                                        <Trash2 size={14} />
                                        <span>Nuevo</span>
                                    </button>
                                </div>

                                {confirmResetOpen && (
                                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-red-950/60 border border-red-500/40">
                                        <span className="text-[10px] font-black uppercase text-red-200">¿Empezar partido de cero?</span>
                                        <div className="flex gap-1.5 shrink-0">
                                            <button
                                                onClick={() => { setConfirmResetOpen(false); setPlayers([]); setBulkText(""); setSelectedPitchPlayerId(null); setWizardStep(1); }}
                                                className="px-2.5 py-1 bg-red-600 text-white text-[10px] font-black uppercase rounded-lg active:scale-95"
                                            >
                                                Sí, limpiar
                                            </button>
                                            <button
                                                onClick={() => setConfirmResetOpen(false)}
                                                className="px-2.5 py-1 bg-black/40 text-zinc-300 text-[10px] font-black uppercase rounded-lg"
                                            >
                                                No
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {saveMessage && (
                                    <div className="bg-cyan-500/10 border border-cyan-500/30 px-2 py-2 text-center rounded-xl animate-pulse">
                                        <p className="text-[10px] font-black text-cyan-400 uppercase italic">{saveMessage}</p>
                                    </div>
                                )}

                                {sessionName && (
                                    <form onSubmit={handleSaveSession} className="animate-in fade-in slide-in-from-top-2 duration-300">
                                        <div className="flex gap-1.5 p-1.5 bg-black/40 border border-cyan-500/30 rounded-xl">
                                            <input
                                                autoFocus
                                                type="text"
                                                maxLength={MAX_SESSION_NAME}
                                                value={sessionName}
                                                onChange={e => setSessionName(sanitizePlainText(e.target.value, MAX_SESSION_NAME))}
                                                placeholder="Nombre del partido..."
                                                className="flex-1 bg-transparent px-2 py-1.5 text-xs text-white focus:outline-none uppercase font-bold"
                                            />
                                            <button type="submit" className="bg-cyan-600 text-white px-3 py-1.5 rounded-lg hover:bg-cyan-500 transition-all">
                                                <CheckCircle2 size={16} />
                                            </button>
                                            <button type="button" onClick={() => setSessionName("")} className="bg-black/40 text-zinc-400 px-2.5 rounded-lg">
                                                <X size={16} />
                                            </button>
                                        </div>
                                    </form>
                                )}

                                <p className="text-center text-[10px] font-bold text-white/50 uppercase tracking-wide">
                                    Arriba 🇦🇷 · Abajo 🇧🇷 · Tocá un jugador para editar
                                </p>

                                <div className="w-full max-w-[400px] mx-auto z-10 relative" onClick={() => setSelectedPitchPlayerId(null)}>
                                    <Pitch ref={mobilePitchRef}>
                                        {onPitch.map(p => (
                                            <PlayerToken
                                                key={p.id}
                                                player={p}
                                                isInPitch
                                                isSelected={selectedPitchPlayerId === p.id}
                                                onSelectPitchPlayer={(pl) => setSelectedPitchPlayerId(prev => prev === pl.id ? null : pl.id)}
                                                onToggleTeam={toggleTeam}
                                                onRemove={id => { setPlayers(prev => prev.filter(x => x.id !== id)); setSelectedPitchPlayerId(null); }}
                                                onChangeLevel={updateLevel}
                                                onToggleGK={toggleGK}
                                                onSaveToLibrary={handleSaveToLibrary}
                                                onTogglePitch={togglePitch}
                                            />
                                        ))}
                                    </Pitch>
                                </div>

                                <div className="flex-1 mt-4">
                                    <div className="flex items-center justify-between mb-2.5 border-b border-white/10 pb-2">
                                        <h3 className="text-[11px] font-black uppercase text-white/70 tracking-widest flex items-center gap-1.5">
                                            <BookUser size={13} /> Banquillo (tocá ↑ para subir)
                                        </h3>
                                        <span className="bg-white/10 text-white px-2 py-0.5 rounded-md text-[10px] font-black">{bench.length}</span>
                                    </div>
                                    <BenchDropZone className="space-y-2.5 min-h-[70px]">
                                        {bench.map(p => <PlayerToken key={p.id} player={p} onToggleTeam={toggleTeam} onRemove={id => setPlayers(prev => prev.filter(x => x.id !== id))} onChangeLevel={updateLevel} onToggleGK={toggleGK} onSaveToLibrary={handleSaveToLibrary} onTogglePitch={togglePitch} />)}
                                        {bench.length === 0 && <p className="text-center text-[10px] font-bold uppercase text-zinc-600 py-6">Todos en la cancha</p>}
                                    </BenchDropZone>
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

            {/* Mobile Quick Action Sheet for selected pitch player */}
            <AnimatePresence>
                {selectedPitchPlayerId && (() => {
                    const sp = players.find(p => p.id === selectedPitchPlayerId && p.position);
                    if (!sp) return null;
                    return (
                        <motion.div
                            initial={{ y: 120, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            exit={{ y: 120, opacity: 0 }}
                            className="fixed bottom-0 left-0 right-0 z-50 md:hidden p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] bg-[#140729]/95 border-t border-fuchsia-500/40 backdrop-blur-xl shadow-[0_-10px_40px_rgba(0,0,0,0.7)] rounded-t-2xl"
                        >
                            <div className="max-w-md mx-auto space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <JerseyIcon size={32} isGK={sp.isGoalkeeper} team={sp.team} />
                                        <div className="min-w-0">
                                            <p className="text-sm font-black uppercase italic text-white truncate">{sp.name}</p>
                                            <p className="text-[10px] font-bold uppercase text-cyan-400">
                                                {sp.team === "red" ? "🇧🇷 Brasil" : "🇦🇷 Argentina"} {sp.isGoalkeeper ? "· Arquero" : ""}
                                            </p>
                                        </div>
                                    </div>
                                    <button onClick={() => setSelectedPitchPlayerId(null)} className="p-2 text-zinc-400 hover:text-white rounded-lg bg-white/5">
                                        <X size={18} />
                                    </button>
                                </div>

                                <div className="flex items-center justify-between px-3 py-2 bg-black/40 rounded-xl border border-white/10">
                                    <span className="text-[10px] font-black uppercase text-white/60">Nivel</span>
                                    <StarRating value={sp.level} onChange={(v) => updateLevel(sp.id, v)} size="md" />
                                </div>

                                <div className="grid grid-cols-4 gap-2">
                                    <button
                                        onClick={() => toggleTeam(sp.id)}
                                        className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-cyan-950/60 border border-cyan-500/30 text-cyan-300 text-[10px] font-black uppercase active:scale-95"
                                    >
                                        <ArrowLeftRight size={15} />
                                        <span>Equipo</span>
                                    </button>
                                    <button
                                        onClick={() => toggleGK(sp.id)}
                                        className={cn(
                                            "flex flex-col items-center gap-1 py-2.5 rounded-xl border text-[10px] font-black uppercase active:scale-95",
                                            sp.isGoalkeeper
                                                ? "bg-orange-500/20 border-orange-400/50 text-orange-300"
                                                : "bg-zinc-900 border-white/10 text-zinc-300"
                                        )}
                                    >
                                        <Shield size={15} />
                                        <span>Arquero</span>
                                    </button>
                                    <button
                                        onClick={() => { togglePitch(sp.id); setSelectedPitchPlayerId(null); }}
                                        className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-purple-950/60 border border-purple-500/30 text-purple-300 text-[10px] font-black uppercase active:scale-95"
                                    >
                                        <ArrowDownCircle size={15} />
                                        <span>Al Banco</span>
                                    </button>
                                    <button
                                        onClick={() => { setPlayers(prev => prev.filter(x => x.id !== sp.id)); setSelectedPitchPlayerId(null); }}
                                        className="flex flex-col items-center gap-1 py-2.5 rounded-xl bg-red-950/60 border border-red-500/30 text-red-400 text-[10px] font-black uppercase active:scale-95"
                                    >
                                        <Trash2 size={15} />
                                        <span>Quitar</span>
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    );
                })()}
            </AnimatePresence>

            {/* Non-blocking Toast */}
            <AnimatePresence>
                {toast && (
                    <motion.div
                        initial={{ y: -30, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: -30, opacity: 0 }}
                        className="fixed top-4 left-1/2 -translate-x-1/2 z-[120] w-[90%] max-w-sm pointer-events-none"
                    >
                        <div className={cn(
                            "px-4 py-3 rounded-xl border backdrop-blur-md shadow-2xl text-center text-xs font-black uppercase italic",
                            toast.type === "error"
                                ? "bg-red-950/90 border-red-500/50 text-red-200"
                                : "bg-cyan-950/90 border-cyan-500/50 text-cyan-200"
                        )}>
                            {toast.text}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            <AnimatePresence>
                {showLibrary && <LibraryPanel library={library} activePlayers={players} onAddToSession={addFromLibrary} onRemoveFromLibrary={(id: string) => setLibrary(prev => prev.filter(e => e.id !== id))} onClose={() => setShowLibrary(false)} />}
                {showSessions && <SessionsPanel sessions={sessions} onLoadSession={loadSession} onRemoveSession={(id) => setSessions(prev => prev.filter(s => s.id !== id))} onClose={() => setShowSessions(false)} />}
                {showAuth && <AuthModal onClose={() => setShowAuth(false)} />}
                {showBulkAdd && <BulkAddPanel text={bulkText} setText={setBulkText} onAdd={handleBulkAdd} onClose={() => setShowBulkAdd(false)} />}
            </AnimatePresence>
        </DndContext>
    );
}
