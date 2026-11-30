"use client";

import React, { useState } from "react";
import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut,
    onAuthStateChanged,
    User
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { LogIn, UserPlus, Mail, Lock, X, LogOut, CheckCircle2 } from "lucide-react";

interface AuthModalProps {
    onClose: () => void;
}

export function AuthModal({ onClose }: AuthModalProps) {
    const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");
        setMessage("");
        setLoading(true);

        try {
            if (mode === "login") {
                const userCredential = await signInWithEmailAndPassword(auth, email, password);
                if (!userCredential.user.emailVerified) {
                    setError("Por favor, verifica tu email antes de entrar.");
                    await signOut(auth);
                } else {
                    onClose();
                }
            } else if (mode === "register") {
                const userCredential = await createUserWithEmailAndPassword(auth, email, password);
                await sendEmailVerification(userCredential.user);
                setMessage("¡Registro exitoso! Te enviamos un email para verificar tu cuenta.");
                await signOut(auth);
                setTimeout(() => setMode("login"), 4000);
            } else if (mode === "forgot") {
                await sendPasswordResetEmail(auth, email);
                setMessage("Se envió un email para restablecer tu contraseña.");
                setTimeout(() => setMode("login"), 4000);
            }
        } catch (err: any) {
            console.error(err);
            if (err.code === "auth/email-already-in-use") setError("El email ya está en uso.");
            else if (err.code === "auth/wrong-password" || err.code === "auth/user-not-found" || err.code === "auth/invalid-credential") setError("Credenciales incorrectas.");
            else if (err.code === "auth/invalid-email") setError("Email inválido.");
            else if (err.code === "auth/too-many-requests") setError("Demasiados intentos. Intentá más tarde.");
            else setError("Ocurrió un error. Intentá de nuevo.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
            <div className="w-full max-w-sm bg-[#111f08] border border-[#7BC742]/30 rounded-sm shadow-2xl relative overflow-hidden">
                {/* Diagonal stripes background */}
                <div className="absolute inset-0 pointer-events-none opacity-5" style={{ backgroundImage: "repeating-linear-gradient(115deg, #7BC742 0px, #7BC742 12px, transparent 12px, transparent 30px)" }} />

                <div className="relative p-6 space-y-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-2xl font-black italic uppercase italic text-white tracking-widest leading-none">
                            {mode === "login" ? "INGRESAR" : mode === "register" ? "REGISTRARME" : "RECUPERAR"}
                        </h2>
                        <button onClick={onClose} className="text-zinc-500 hover:text-white transition-colors">
                            <X size={24} />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase text-[#7BC742]/70 italic block">Email</label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                                <input
                                    type="email"
                                    required
                                    maxLength={120}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    className="w-full bg-black/40 border border-[#7BC742]/20 pl-10 pr-4 py-3 text-sm text-white focus:outline-none focus:border-[#7BC742]/60 uppercase font-bold"
                                    placeholder="TU@EMAIL.COM"
                                />
                            </div>
                        </div>

                        {mode !== "forgot" && (
                            <div className="space-y-1.5">
                                <div className="flex justify-between">
                                    <label className="text-[10px] font-black uppercase text-[#7BC742]/70 italic block">Contraseña</label>
                                    {mode === "login" && (
                                        <button
                                            type="button"
                                            onClick={() => setMode("forgot")}
                                            className="text-[10px] font-black text-zinc-600 hover:text-[#7BC742] uppercase italic transition-colors"
                                        >
                                            ¿Olvidaste?
                                        </button>
                                    )}
                                </div>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" size={16} />
                                    <input
                                        type="password"
                                        required
                                        maxLength={128}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="w-full bg-black/40 border border-[#7BC742]/20 pl-10 pr-4 py-3 text-sm text-white focus:outline-none focus:border-[#7BC742]/60 uppercase font-bold"
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>
                        )}

                        {error && (
                            <p className="text-[10px] font-bold text-red-500 uppercase italic bg-red-500/10 border border-red-500/20 px-3 py-2 rounded-sm">
                                ⚠ {error}
                            </p>
                        )}

                        {message && (
                            <p className="text-[10px] font-bold text-cyan-400 uppercase italic bg-cyan-500/10 border border-cyan-500/20 px-3 py-2 rounded-sm flex items-center gap-2">
                                <CheckCircle2 size={12} /> {message}
                            </p>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full py-4 bg-gradient-to-r from-[#7BC742] to-[#4a8f20] text-white font-black uppercase italic tracking-widest text-sm flex items-center justify-center gap-2 rounded-sm shadow-xl shadow-[#7BC742]/20 hover:brightness-110 active:scale-[0.98] transition-all disabled:opacity-50"
                        >
                            {loading ? (
                                <span className="animate-pulse">CARGANDO...</span>
                            ) : (
                                <>
                                    {mode === "login" ? <LogIn size={18} /> : mode === "register" ? <UserPlus size={18} /> : <Mail size={18} />}
                                    {mode === "login" ? "ENTRAR" : mode === "register" ? "CREAR CUENTA" : "ENVIAR EMAIL"}
                                </>
                            )}
                        </button>
                    </form>

                    <div className="pt-2 text-center">
                        {mode !== "login" ? (
                            <button
                                onClick={() => setMode("login")}
                                className="text-[10px] font-black text-zinc-500 hover:text-[#7BC742] uppercase italic transition-colors"
                            >
                                ← Volver al ingreso
                            </button>
                        ) : (
                            <button
                                onClick={() => setMode("register")}
                                className="text-[10px] font-black text-zinc-500 hover:text-[#7BC742] uppercase italic transition-colors"
                            >
                                ¿No tenés cuenta? Registrate
                            </button>
                        )}
                    </div>
                </div>

                <div className="bg-black/40 p-4 text-center border-t border-white/5">
                    <p className="text-[9px] font-bold text-zinc-600 uppercase tracking-[0.2em]">
                        CRACK 5 - SISTEMA DE AUTENTICACION
                    </p>
                </div>
            </div>
        </div>
    );
}

export function useAuth() {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    React.useEffect(() => {
        return onAuthStateChanged(auth, (u) => {
            setUser(u);
            setLoading(false);
        });
    }, []);

    return { user, loading, signOut: () => signOut(auth) };
}
