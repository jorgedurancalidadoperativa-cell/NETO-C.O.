"use client";

import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { ArrowLeft, CheckCircle2, FileSpreadsheet, FileText, LoaderCircle, LogOut, Plus, ShieldCheck, Upload, Users, X } from "lucide-react";

type Employee = { id: string; employee_number: string; full_name: string; region?: string; store_or_area?: string; position?: string; status: string };
type DocumentItem = { id: string; title: string; category: string; file_name: string; version: number; status: string; is_current: boolean };

function parseCSV(text: string) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim());
  if (lines.length < 2) return [];
  const delimiter = lines[0].includes(";") ? ";" : ",";
  const parseLine = (line: string) => {
    const values: string[] = []; let current = ""; let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"' && line[i + 1] === '"' && quoted) { current += '"'; i++; }
      else if (char === '"') quoted = !quoted;
      else if (char === delimiter && !quoted) { values.push(current.trim()); current = ""; }
      else current += char;
    }
    values.push(current.trim()); return values;
  };
  const headers = parseLine(lines[0]).map(h => h.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.]/g, "").replace(/[\s-]+/g, "_") );
  const find = (keys: string[]) => headers.findIndex(h => keys.includes(h));
  const iNumber = find(["numero_empleado", "numero_de_empleado", "no_empleado", "no_de_empleado", "employee_number", "numero", "num_empleado", "id_empleado", "numero_colaborador"]);
  const iName = find(["nombre_completo", "nombre_y_apellidos", "nombre", "full_name", "colaborador", "empleado"]);
  if (iNumber < 0 || iName < 0) throw new Error("El CSV debe incluir columnas numero_empleado y nombre_completo.");
  const iRegion = find(["region", "zona"]), iStore = find(["tienda", "sucursal", "unidad", "store_or_area"]), iPosition = find(["puesto", "cargo", "position"]), iStatus = find(["status", "estatus", "estado"]);
  return lines.slice(1).map(line => parseLine(line)).map(row => ({ employeeNumber: row[iNumber] || "", fullName: row[iName] || "", region: iRegion >= 0 ? row[iRegion] : "", storeOrArea: iStore >= 0 ? row[iStore] : "", position: iPosition >= 0 ? row[iPosition] : "", status: iStatus >= 0 && ["inactive", "inactivo", "baja"].includes((row[iStatus] || "").toLowerCase()) ? "inactive" : (iStatus >= 0 && row[iStatus] ? "active" : null) })).filter(row => row.employeeNumber && row.fullName);
}

export default function AdminPage() {
  const [loading, setLoading] = useState(true);
  const [hasAdmin, setHasAdmin] = useState(false);
  const [admin, setAdmin] = useState<{ name: string; email?: string | null; employeeNumber?: string | null } | null>(null);
  const [setupKey, setSetupKey] = useState("");
  const [adminEmployeeNumber, setAdminEmployeeNumber] = useState("01180069");
  const [adminIdentifier, setAdminIdentifier] = useState("01180069");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"documents" | "employees">("documents");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [notice, setNotice] = useState("");
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [employeeName, setEmployeeName] = useState("");
  const [employeeRegion, setEmployeeRegion] = useState("");
  const [employeeStore, setEmployeeStore] = useState("");
  const [employeePosition, setEmployeePosition] = useState("");
  const [docTitle, setDocTitle] = useState("");
  const [docDescription, setDocDescription] = useState("");
  const [docCategory, setDocCategory] = useState("Formatos");
  const [docTags, setDocTags] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);

  async function refreshStatus() {
    const response = await fetch("/api/admin/status", { cache: "no-store" });
    const data = await response.json();
    setHasAdmin(Boolean(data.hasAdmin));
    if (data.authenticated) { setAdmin(data.admin); await loadData(); }
  }
  async function loadData() {
    const [e, d] = await Promise.all([fetch("/api/admin/employees"), fetch("/api/admin/documents")]);
    if (e.ok) setEmployees((await e.json()).employees || []);
    if (d.ok) setDocuments((await d.json()).documents || []);
  }
  useEffect(() => { refreshStatus().catch(err => setError(err.message || "No se pudo conectar." )).finally(() => setLoading(false)); }, []);

  async function authSubmit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const endpoint = hasAdmin ? "/api/admin/login" : "/api/admin/setup";
      const body = hasAdmin
        ? { identifier: adminIdentifier, password }
        : { setupKey, employeeNumber: adminEmployeeNumber, email: email || null, fullName, password };
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo validar el acceso.");
      setAdmin(data.admin); setHasAdmin(true); await loadData();
    } catch (err) { setError(err instanceof Error ? err.message : "Error de acceso."); }
    finally { setBusy(false); }
  }

  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); setAdmin(null); }

  async function addEmployee(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/employees", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ employeeNumber, fullName: employeeName, region: employeeRegion, storeOrArea: employeeStore, position: employeePosition, status: "active" }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo guardar.");
      setEmployeeNumber(""); setEmployeeName(""); setEmployeeRegion(""); setEmployeeStore(""); setEmployeePosition("");
      setNotice("Colaborador guardado correctamente."); await loadData();
    } catch (err) { setError(err instanceof Error ? err.message : "Error al guardar."); }
    finally { setBusy(false); }
  }

  async function toggleEmployee(employee: Employee) {
    setBusy(true); setError(""); setNotice("");
    try {
      const status = employee.status === "active" ? "inactive" : "active";
      const response = await fetch("/api/admin/employees", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: employee.id, status }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo actualizar el acceso.");
      setNotice(`${employee.full_name}: acceso ${status === "active" ? "activado" : "desactivado"}.`); await loadData();
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo actualizar."); }
    finally { setBusy(false); }
  }

  async function importCSV(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const rows = parseCSV(await file.text()); if (!rows.length) throw new Error("No se encontraron colaboradores válidos en el archivo.");
      const response = await fetch("/api/admin/employees", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ employees: rows }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "No se pudo importar el padrón.");
      setNotice(`Importación terminada: ${data.saved} colaboradores procesados.`); await loadData();
    } catch (err) { setError(err instanceof Error ? err.message : "No se pudo leer el CSV."); }
    finally { setBusy(false); event.target.value = ""; }
  }

  async function uploadDocument(event: FormEvent) {
    event.preventDefault(); if (!docFile) { setError("Selecciona un archivo."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const presignResponse = await fetch("/api/admin/documents/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileName: docFile.name, contentType: docFile.type || "application/octet-stream", size: docFile.size }) });
      const presign = await presignResponse.json(); if (!presignResponse.ok) throw new Error(presign.error || "No se pudo preparar la carga.");
      const put = await fetch(presign.uploadUrl, { method: "PUT", headers: { "Content-Type": docFile.type }, body: docFile });
      if (!put.ok) throw new Error("El archivo no pudo subirse al almacenamiento privado.");
      const confirm = await fetch("/api/admin/documents/confirm", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: docTitle, description: docDescription, category: docCategory, tags: docTags.split(",").map(x => x.trim()).filter(Boolean), storageKey: presign.storageKey, fileName: docFile.name, mimeType: docFile.type, fileSize: docFile.size }) });
      const saved = await confirm.json(); if (!confirm.ok) throw new Error(saved.error || "No se pudo registrar el documento.");
      setNotice(`Documento cargado. Versión ${saved.document.version} registrada como vigente.`); setDocTitle(""); setDocDescription(""); setDocTags(""); setDocFile(null); await loadData();
    } catch (err) { setError(err instanceof Error ? err.message : "Error al cargar documento."); }
    finally { setBusy(false); }
  }

  if (loading) return <main className="app-shell center-screen"><LoaderCircle className="spin" size={28}/></main>;
  if (!admin) return (
    <main className="admin-login-shell">
      <a href="/" className="back-link"><ArrowLeft size={15}/> Regresar a NETO C.O.</a>
      <section className="glass-panel admin-auth-card">
        <div className="admin-shield"><ShieldCheck size={25}/></div>
        <div className="brand-lockup"><span className="brand-neto">NETO</span><span className="brand-co">C.O.</span></div>
        <span className="brand-sub">PANEL DE ADMINISTRACIÓN</span>
        <h1>{hasAdmin ? "Acceso administrativo" : "Configuración inicial"}</h1>
        <p>{hasAdmin ? "Ingresa con tu cuenta de administrador." : "Crea la única cuenta administradora inicial de NETO C.O."}</p>
        <form onSubmit={authSubmit} className="admin-auth-form">
          {!hasAdmin && <><label className="field-label">Clave inicial de configuración</label><input className="glass-input" value={setupKey} onChange={e => setSetupKey(e.target.value)} required placeholder="Clave de configuración" autoComplete="off"/><label className="field-label">Número de empleado del administrador</label><input className="glass-input" value={adminEmployeeNumber} onChange={e => setAdminEmployeeNumber(e.target.value.replace(/\s/g, ""))} inputMode="numeric" pattern="[0-9]{5,32}" maxLength={32} required placeholder="01180069" autoComplete="off"/><label className="field-label">Nombre completo</label><input className="glass-input" value={fullName} onChange={e => setFullName(e.target.value)} required placeholder="Nombre del administrador"/><label className="field-label">Correo electrónico (opcional)</label><input className="glass-input" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="correo@empresa.com" autoComplete="email"/></>}
          {hasAdmin && <><label className="field-label">Número de empleado o correo electrónico</label><input className="glass-input" type="text" value={adminIdentifier} onChange={e => setAdminIdentifier(e.target.value)} required placeholder="01180069" autoComplete="username"/></>}
          <label className="field-label">{hasAdmin ? "Contraseña" : "Contraseña (mínimo 12 caracteres)"}</label><input className="glass-input" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={hasAdmin ? 1 : 12} placeholder="••••••••••••" autoComplete={hasAdmin ? "current-password" : "new-password"}/>
          {error && <div className="error-note">{error}</div>}
          <button className="primary-button blue-button" disabled={busy}>{busy ? <LoaderCircle className="spin" size={18}/> : <ShieldCheck size={18}/>} {hasAdmin ? "Entrar al panel" : "Crear administrador"}</button>
        </form>
        {!hasAdmin && <small className="admin-warning">La cuenta inicial se crea una sola vez. Conserva tu contraseña en un lugar seguro.</small>}
      </section>
    </main>
  );

  return (
    <main className="admin-shell">
      <header className="admin-topbar"><a href="/" className="brand-lockup compact"><span className="brand-neto">NETO</span><span className="brand-co">C.O.</span></a><div className="admin-user"><span>{admin.name}</span><button className="icon-button" onClick={logout} title="Cerrar sesión"><LogOut size={17}/></button></div></header>
      <div className="admin-heading"><span className="pill-label blue-pill"><ShieldCheck size={13}/> ADMINISTRACIÓN</span><h1>Centro de control</h1><p>Gestiona el padrón de colaboradores y los documentos vigentes.</p></div>
      <div className="admin-tabs"><button className={tab === "documents" ? "active" : ""} onClick={() => setTab("documents")}><FileText size={17}/> Documentos</button><button className={tab === "employees" ? "active" : ""} onClick={() => setTab("employees")}><Users size={17}/> Colaboradores</button></div>
      {notice && <div className="success-note"><CheckCircle2 size={17}/>{notice}</div>}{error && <div className="error-note admin-error">{error}<button onClick={() => setError("")}><X size={14}/></button></div>}
      {tab === "employees" ? <div className="admin-grid">
        <section className="glass-panel admin-panel"><div className="panel-title"><div className="panel-icon orange-icon"><Users size={19}/></div><div><h2>Padrón de colaboradores</h2><p>Alta, actualización y baja lógica de accesos.</p></div></div>
          <form onSubmit={addEmployee} className="admin-form-grid"><label>Número de empleado<input className="glass-input" value={employeeNumber} onChange={e => setEmployeeNumber(e.target.value)} required/></label><label>Nombre completo<input className="glass-input" value={employeeName} onChange={e => setEmployeeName(e.target.value)} required/></label><label>Región<input className="glass-input" value={employeeRegion} onChange={e => setEmployeeRegion(e.target.value)}/></label><label>Tienda / área<input className="glass-input" value={employeeStore} onChange={e => setEmployeeStore(e.target.value)}/></label><label className="wide-field">Puesto<input className="glass-input" value={employeePosition} onChange={e => setEmployeePosition(e.target.value)}/></label><button className="primary-button orange-button wide-field" disabled={busy}><Plus size={17}/> Registrar colaborador</button></form>
        </section>
        <section className="glass-panel admin-panel"><div className="panel-title"><div className="panel-icon blue-icon"><FileSpreadsheet size={19}/></div><div><h2>Importar padrón CSV</h2><p>Agrega o actualiza varios colaboradores a la vez.</p></div></div><label className="upload-drop"><Upload size={22}/><strong>Seleccionar archivo CSV</strong><span>Columnas requeridas: numero_empleado, nombre_completo</span><input type="file" accept=".csv,text/csv" onChange={importCSV} disabled={busy}/></label><div className="csv-hint">También admite region, tienda y puesto. Los números existentes se actualizan, no se duplican.</div></section>
        <section className="glass-panel admin-panel list-panel"><div className="panel-title"><div><h2>Colaboradores registrados</h2><p>{employees.length} registros · acceso permitido solo a activos</p></div></div><div className="table-wrap"><table><thead><tr><th>Número</th><th>Nombre</th><th>Región / tienda</th><th>Estado</th><th>Acceso</th></tr></thead><tbody>{employees.map(e => <tr key={e.id}><td>{e.employee_number}</td><td>{e.full_name}</td><td>{[e.region,e.store_or_area].filter(Boolean).join(" · ") || "—"}</td><td><span className={`state-tag ${e.status === "active" ? "is-active" : "is-inactive"}`}>{e.status === "active" ? "Activo" : "Inactivo"}</span></td><td><button className="table-action" disabled={busy} onClick={() => toggleEmployee(e)}>{e.status === "active" ? "Dar de baja" : "Reactivar"}</button></td></tr>)}</tbody></table></div></section>
      </div> : <div className="admin-grid">
        <section className="glass-panel admin-panel"><div className="panel-title"><div className="panel-icon blue-icon"><Upload size={19}/></div><div><h2>Publicar documento</h2><p>El archivo original se conserva en almacenamiento privado.</p></div></div>
          <form className="admin-form-grid" onSubmit={uploadDocument}><label className="wide-field">Nombre del documento<input className="glass-input" value={docTitle} onChange={e => setDocTitle(e.target.value)} placeholder="Ej. Carta de Fondo Fijo" required/></label><label>Categoría<select className="glass-input" value={docCategory} onChange={e => setDocCategory(e.target.value)}><option>Formatos</option><option>Presentaciones</option><option>Procedimientos</option><option>Políticas</option><option>Manuales</option><option>Otros documentos</option></select></label><label>Palabras clave<input className="glass-input" value={docTags} onChange={e => setDocTags(e.target.value)} placeholder="fondo fijo, caja, efectivo"/></label><label className="wide-field">Descripción<textarea className="glass-input textarea-input" value={docDescription} onChange={e => setDocDescription(e.target.value)} placeholder="Describe para qué sirve este documento." rows={3}/></label><label className="upload-drop wide-field"><Upload size={22}/><strong>{docFile ? docFile.name : "Seleccionar archivo"}</strong><span>PDF, Word, Excel, PowerPoint, PNG, JPG o TXT · máximo 25 MB</span><input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt" onChange={e => setDocFile(e.target.files?.[0] || null)}/></label><button className="primary-button blue-button wide-field" disabled={busy || !docFile || !docTitle.trim()}>{busy ? <LoaderCircle size={18} className="spin"/> : <Upload size={17}/>} Cargar y publicar versión vigente</button></form>
        </section>
        <section className="glass-panel admin-panel"><div className="panel-title"><div><h2>Biblioteca documental</h2><p>{documents.length} versiones registradas</p></div></div><div className="document-list-admin">{documents.map(doc => <div className="document-list-row" key={doc.id}><div className="file-icon"><FileText size={19}/></div><div className="file-meta"><strong>{doc.title}</strong><span>{doc.category} · v{doc.version} · {doc.file_name}</span></div><span className={`state-tag ${doc.is_current && doc.status === "active" ? "is-active" : "is-inactive"}`}>{doc.is_current && doc.status === "active" ? "Vigente" : "Anterior"}</span></div>)}{documents.length === 0 && <div className="empty-list">Todavía no hay documentos cargados.</div>}</div></section>
      </div>}
      <footer className="admin-footer">NETO C.O. <span>·</span> Calidad Operativa</footer>
    </main>
  );
}
