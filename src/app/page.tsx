"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowUpRight, BookOpen, BriefcaseBusiness, FileText, FolderOpen, LoaderCircle, LogOut, MessageCircle, Plus, Search, Send, ShieldCheck, Sparkles, X } from "lucide-react";

type User = { id: string; role: "employee" | "admin"; name: string; employeeNumber?: string };
type Doc = { id: string; title: string; description?: string; category: string; file_name: string; mime_type: string; file_size: number; version: number };
type Message = { id?: string; sender_type: "employee" | "demian"; content: string; created_at?: string; documents?: Doc[]; document_title?: string; document_category?: string; file_name?: string; mime_type?: string; file_size?: number; version?: number; document_id?: string | null };

const quickRequests = ["Carta de fondo fijo", "Formatos de operación", "Presentación de inducción", "Procedimientos"];

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [downloadBusy, setDownloadBusy] = useState<string | null>(null);
  const [showResources, setShowResources] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const loadChat = useCallback(async () => {
    const response = await fetch("/api/chat", { cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    setMessages(data.messages.length ? data.messages.map((m: Message) => ({ ...m, documents: Array.isArray(m.documents) ? m.documents : [] })) : [{ sender_type: "demian", content: "¡Hola! Soy DEMIAN, tu asistente de Calidad Operativa. ¿Qué documento necesitas hoy?" }]);
  }, []);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    fetch("/api/auth/session").then(r => r.json()).then(async data => {
      if (data.authenticated && data.user?.role === "employee") {
        setUser(data.user);
        await loadChat();
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, [loadChat]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [messages, sending]);

  async function login(event: FormEvent) {
    event.preventDefault(); setLoginError(""); setSigningIn(true);
    try {
      const response = await fetch("/api/auth/employee", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ employeeNumber }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No fue posible iniciar sesión.");
      setUser({ id: "", role: "employee", name: data.employee.name, employeeNumber: data.employee.employeeNumber });
      setMessages([{ sender_type: "demian", content: `¡Hola, ${data.employee.name}! Soy DEMIAN, tu asistente de Calidad Operativa. ¿Qué documento necesitas hoy?` }]);
      await loadChat();
    } catch (error) { setLoginError(error instanceof Error ? error.message : "No fue posible iniciar sesión."); }
    finally { setSigningIn(false); }
  }

  async function sendMessage(text = draft) {
    const value = text.trim(); if (!value || sending) return;
    setDraft(""); setSending(true);
    setMessages(prev => [...prev, { sender_type: "employee", content: value }]);
    try {
      const response = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: value }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo enviar el mensaje.");
      setMessages(prev => [...prev, { sender_type: "demian", content: data.reply, documents: data.documents || [] }]);
    } catch (error) {
      setMessages(prev => [...prev, { sender_type: "demian", content: error instanceof Error ? error.message : "No pude procesar tu solicitud." }]);
    } finally { setSending(false); }
  }

  async function downloadDocument(id: string) {
    setDownloadBusy(id);
    try {
      const response = await fetch(`/api/documents/${id}/download`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo abrir el archivo.");
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch (error) { alert(error instanceof Error ? error.message : "No se pudo abrir el archivo."); }
    finally { setDownloadBusy(null); }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null); setMessages([]); setEmployeeNumber("");
  }

  if (loading) return <main className="app-shell center-screen"><div className="loader-orb"><LoaderCircle className="spin" /></div></main>;

  if (!user) return (
    <main className="login-shell">
      <div className="login-glow glow-a" /><div className="login-glow glow-b" />
      <header className="top-brand">
        <div className="brand-lockup"><span className="brand-neto">NETO</span><span className="brand-co">C.O.</span></div>
        <span className="brand-sub">CALIDAD OPERATIVA</span>
      </header>
      <section className="login-content">
        <div className="demian-intro">
          <div className="avatar-halo"><img src="/images/demian-avatar.png" alt="DEMIAN, asistente de Calidad Operativa" /></div>
          <div className="intro-label"><span className="status-dot" /> ASISTENTE INTELIGENTE</div>
          <h1>Hola, soy <span>DEMIAN</span></h1>
          <p>Tu centro de documentos, formatos y herramientas de Calidad Operativa.</p>
        </div>
        <form className="glass-panel login-card" onSubmit={login}>
          <div className="card-heading"><ShieldCheck size={19} /><div><strong>Acceso de colaborador</strong><small>Ingresa con tu número de empleado</small></div></div>
          <label className="field-label" htmlFor="employeeNumber">Número de empleado</label>
          <input id="employeeNumber" className="glass-input" value={employeeNumber} onChange={e => setEmployeeNumber(e.target.value)} inputMode="numeric" autoComplete="username" placeholder="Escribe tu número" maxLength={32} required />
          {loginError && <div className="error-note">{loginError}</div>}
          <button className="primary-button blue-button" disabled={signingIn || !employeeNumber.trim()}>{signingIn ? <LoaderCircle size={18} className="spin" /> : <ArrowUpRight size={18} />} Entrar a NETO C.O.</button>
          <div className="privacy-note">Acceso exclusivo para colaboradores activos.</div>
        </form>
        <a className="admin-link" href="/admin">Acceso de administración <ArrowUpRight size={13} /></a>
      </section>
      <footer className="login-footer">NETO C.O. <span>·</span> Calidad Operativa</footer>
    </main>
  );

  return (
    <main className="chat-shell">
      <header className="chat-header">
        <div className="header-brand">
          <div className="mini-avatar"><img src="/images/demian.png" alt="" /></div>
          <div className="header-text"><div className="brand-lockup compact"><span className="brand-neto">NETO</span><span className="brand-co">C.O.</span></div><span>CALIDAD OPERATIVA</span></div>
        </div>
        <div className="header-actions"><span className="online-indicator"><i /> DEMIAN en línea</span><button className="icon-button" aria-label="Cerrar sesión" onClick={logout}><LogOut size={18}/></button></div>
      </header>

      <div className="welcome-strip"><div><span className="hello-kicker">BUEN DÍA</span><h2>¡Hola, {user.name.split(" ")[0]}!</h2><p>¿Qué documento necesitas hoy?</p></div><button className="resource-shortcut" onClick={() => setShowResources(v => !v)}><FolderOpen size={18}/><span>Explorar</span></button></div>

      <section className="conversation-area">
        {messages.length === 0 && <div className="empty-state"><div className="empty-avatar"><img src="/images/demian.png" alt="DEMIAN" /></div><span className="pill-label blue-pill"><Sparkles size={13}/> DEMIAN</span><h3>¿Cómo te puedo ayudar?</h3><p>Pídeme un formato, una presentación o un documento de Calidad Operativa.</p><div className="quick-grid">{quickRequests.map(item => <button key={item} onClick={() => sendMessage(item)}>{item}<ArrowUpRight size={14}/></button>)}</div></div>}
        {messages.map((message, index) => (
          <div key={message.id || index} className={`message-row ${message.sender_type === "employee" ? "from-user" : "from-demian"}`}>
            {message.sender_type === "demian" && <div className="message-avatar"><img src="/images/demian.png" alt="DEMIAN" /></div>}
            <div className={`message-bubble ${message.sender_type === "employee" ? "user-bubble" : "demian-bubble"}`}>
              <div className="bubble-author">{message.sender_type === "employee" ? "TÚ" : "DEMIAN"}</div>
              <p>{message.content}</p>
              {message.documents?.map(doc => <div className="document-card" key={doc.id}><div className="file-icon"><FileText size={22}/></div><div className="file-meta"><strong>{doc.title}</strong><span>{doc.category} · v{doc.version} · {doc.file_name}</span></div><button onClick={() => downloadDocument(doc.id)} aria-label={`Descargar ${doc.title}`} disabled={downloadBusy === doc.id}>{downloadBusy === doc.id ? <LoaderCircle className="spin" size={19}/> : <ArrowDownToLine size={20}/>}</button></div>)}
              <span className="message-time">{message.created_at ? new Date(message.created_at).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }) : "ahora"}</span>
            </div>
          </div>
        ))}
        {sending && <div className="message-row from-demian"><div className="message-avatar"><img src="/images/demian.png" alt="" /></div><div className="message-bubble demian-bubble typing-bubble"><span/><span/><span/></div></div>}
        <div ref={endRef}/>
      </section>

      {showResources && <section className="resource-drawer glass-panel"><div className="drawer-head"><strong>Explorar recursos</strong><button className="icon-button" onClick={() => setShowResources(false)}><X size={17}/></button></div><div className="resource-grid"><button onClick={() => { setShowResources(false); sendMessage("Formatos de Calidad Operativa"); }}><FileText/><span>Formatos</span></button><button onClick={() => { setShowResources(false); sendMessage("Presentaciones de inducción"); }}><BookOpen/><span>Presentaciones</span></button><button onClick={() => { setShowResources(false); sendMessage("Procedimientos vigentes"); }}><BriefcaseBusiness/><span>Procedimientos</span></button><button onClick={() => { setShowResources(false); sendMessage("Documentos de Calidad Operativa"); }}><FolderOpen/><span>Documentos</span></button></div></section>}

      <footer className="composer-wrap"><div className="composer glass-panel"><button className="composer-plus" aria-label="Explorar recursos" onClick={() => setShowResources(v => !v)}><Plus size={21}/></button><input value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(); } }} placeholder="Escribe qué documento necesitas..." maxLength={1500}/><button className="send-button" aria-label="Enviar mensaje" onClick={() => void sendMessage()} disabled={!draft.trim() || sending}><Send size={19}/></button></div><div className="composer-caption">DEMIAN localiza documentos vigentes; no inventa formatos.</div></footer>
    </main>
  );
}
