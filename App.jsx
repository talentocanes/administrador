import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Briefcase,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  Copy,
  GripVertical,
  History,
  ImagePlus,
  KeyRound,
  ListChecks,
  LogOut,
  Pencil,
  Plus,
  Power,
  Save,
  ShieldCheck,
  Trash2,
  TrendingUp,
  User,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";

/* =====================================================================
   Talento Canes — App unificada: Operaciones Diarias + Staff
   Un solo inicio de sesión, un solo menú superior, mismo proyecto de
   Supabase para ambos módulos.

   ⚠️ Requiere haber corrido, en este orden, en el SQL Editor de tu
   proyecto de Supabase:
     1. talento-canes-modulo-operaciones.sql
     2. talento-canes-staff.sql
   Y haber creado el bucket público "fotos-colaboradores" en Storage.

   Pendiente (próxima fase): traer también los módulos de Talento Canes
   (Alumnos, Actividades, Vacunas, Clientes, Tienda) a esta misma app —
   hoy siguen viviendo en el archivo separado talento-canes.jsx con su
   propio almacenamiento local.
===================================================================== */

const SUPABASE_URL = "https://hytiilqzldtwflqnvohe.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh5dGlpbHF6bGR0d2ZscW52b2hlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODUyMDU0MzUsImV4cCI6MjEwMDc4MTQzNX0.T0GrEM7Z_COUZT4rQSaKDakRd_J_tMeakv0Z0mMGRv0";

const PRIORIDADES = [
  { value: "baja", label: "Baja", color: "#57544A" },
  { value: "media", label: "Media", color: "#8A6A1F" },
  { value: "alta", label: "Alta", color: "#B5562E" },
  { value: "critica", label: "Crítica", color: "#7A3B3B" },
];

const MOTIVOS_NO_LABORAL = [
  { value: "fin_de_semana", label: "Fin de semana" },
  { value: "festivo", label: "Festivo" },
  { value: "vacaciones", label: "Vacaciones" },
  { value: "capacitacion", label: "Capacitación" },
  { value: "mantenimiento", label: "Mantenimiento" },
  { value: "otro", label: "Otro" },
];

const ESTADOS_COLABORADOR = [
  { value: "activo", label: "Activo" },
  { value: "vacaciones", label: "Vacaciones" },
  { value: "incapacidad", label: "Incapacidad" },
  { value: "licencia", label: "Licencia" },
  { value: "suspendido", label: "Suspendido" },
  { value: "retirado", label: "Retirado" },
];

const TIPOS_HISTORIAL = [
  { value: "evaluacion", label: "Evaluación" },
  { value: "llamado_atencion", label: "Llamado de atención" },
  { value: "reconocimiento", label: "Reconocimiento" },
  { value: "accidente", label: "Accidente" },
  { value: "capacitacion", label: "Capacitación" },
  { value: "observacion", label: "Observación" },
  { value: "tarea", label: "Tarea realizada" },
  { value: "cumplimiento_diario", label: "Cumplimiento diario" },
  { value: "cumplimiento_mensual", label: "Cumplimiento mensual" },
];

const ACCIONES = [
  { key: "puede_crear", label: "Crear" },
  { key: "puede_editar", label: "Editar" },
  { key: "puede_consultar", label: "Consultar" },
  { key: "puede_imprimir", label: "Imprimir" },
  { key: "puede_exportar", label: "Exportar" },
  { key: "puede_aprobar", label: "Aprobar" },
  { key: "puede_eliminar", label: "Eliminar" },
  { key: "puede_administrar", label: "Administrar" },
];

const BUCKET_FOTOS = "fotos-colaboradores";

const prioridadColor = (v) => (PRIORIDADES.find((p) => p.value === v) || PRIORIDADES[1]).color;
const todayISO = () => new Date().toISOString().slice(0, 10);


function verificarConfiguracion() {
  if (SUPABASE_URL.includes("TU-PROYECTO") || SUPABASE_ANON_KEY.includes("TU_ANON_KEY")) {
    throw new Error(
      "Este módulo todavía no está conectado a tu proyecto de Supabase. Reemplaza SUPABASE_URL y SUPABASE_ANON_KEY al inicio del archivo con los datos reales de tu proyecto."
    );
  }
}

async function sbRequest(path, { method = "GET", body, token, prefer } = {}) {
  verificarConfiguracion();
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token || SUPABASE_ANON_KEY}`,
    "Content-Type": "application/json",
  };
  if (prefer) headers["Prefer"] = prefer;
  else if (method !== "GET") headers["Prefer"] = "return=representation";

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    throw new Error(
      `No se pudo conectar con Supabase (${e.message}). Revisa que SUPABASE_URL sea correcto y que tengas conexión a internet.`
    );
  }

  if (!res.ok) {
    let detail = "";
    try {
      const errJson = await res.json();
      detail = errJson.message || errJson.error_description || JSON.stringify(errJson);
    } catch (e) {
      detail = await res.text();
    }
    throw new Error(`Supabase (${res.status}): ${detail}`);
  }
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function sbSignIn(email, password) {
  verificarConfiguracion();
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch (e) {
    throw new Error(`No se pudo conectar con Supabase (${e.message}). Revisa SUPABASE_URL y tu conexión a internet.`);
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || "No se pudo iniciar sesión.");
  return data;
}

async function sbSignUp(email, password, nombre) {
  verificarConfiguracion();
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
      method: "POST",
      headers: { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, data: { nombre } }),
    });
  } catch (e) {
    throw new Error(`No se pudo conectar con Supabase (${e.message}). Revisa SUPABASE_URL y tu conexión a internet.`);
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || "No se pudo crear la cuenta.");
  return data;
}


async function sbUpload(bucket, path, file, token) {
  verificarConfiguracion();
  const res = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": file.type || "application/octet-stream",
      "x-upsert": "true",
    },
    body: file,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(
      `No se pudo subir la foto (${res.status}): ${text}. Verifica que exista el bucket "${bucket}" en Supabase Storage y que sea público.`
    );
  }
  return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
}


/* ---------------------------------------------------------------------
   Plantillas de formularios: listas comunes en un colegio canino para
   no tener que armar cada formulario desde cero. Al aplicarlas se crea
   el formulario y todas sus tareas de una sola vez; después se pueden
   editar, renombrar, reordenar o borrar como cualquier otro.
--------------------------------------------------------------------- */
const PLANTILLAS_FORMULARIOS = [
  {
    id: "apertura",
    nombre: "Apertura del colegio",
    area: "Logística",
    descripcion: "Revisión antes de recibir a los perros y clientes.",
    tareas: [
      { nombre: "Abrir y ventilar las instalaciones", prioridad: "alta", obligatoria: true },
      { nombre: "Revisar cercas, portones y seguros", prioridad: "alta", obligatoria: true, requiere_evidencia: true },
      { nombre: "Encender sistemas (agua, luces, cámaras)", prioridad: "media", obligatoria: true },
      { nombre: "Revisar botiquín de primeros auxilios", prioridad: "media", obligatoria: false },
      { nombre: "Preparar agenda de actividades del día", prioridad: "media", obligatoria: true },
    ],
  },
  {
    id: "cierre",
    nombre: "Cierre del colegio",
    area: "Logística",
    descripcion: "Revisión antes de cerrar las instalaciones al final del día.",
    tareas: [
      { nombre: "Confirmar que todos los perros fueron entregados", prioridad: "critica", obligatoria: true },
      { nombre: "Guardar juguetes y equipos de entrenamiento", prioridad: "media", obligatoria: true },
      { nombre: "Revisar y cerrar portones y seguros", prioridad: "alta", obligatoria: true, requiere_evidencia: true },
      { nombre: "Apagar luces y sistemas no esenciales", prioridad: "media", obligatoria: true },
      { nombre: "Dejar reporte de novedades del día", prioridad: "media", obligatoria: false },
    ],
  },
  {
    id: "alimentacion",
    nombre: "Alimentación y cuidado de los perros",
    area: "Cuidado animal",
    descripcion: "Rutina diaria de alimentación, agua e higiene de cada perro.",
    tareas: [
      { nombre: "Servir alimento según la dieta de cada perro", prioridad: "critica", obligatoria: true },
      { nombre: "Revisar y rellenar bebederos de agua", prioridad: "alta", obligatoria: true },
      { nombre: "Registrar perros con signos de malestar", prioridad: "alta", obligatoria: true, requiere_evidencia: true },
      { nombre: "Sacar a los perros a su paseo/recreo programado", prioridad: "media", obligatoria: true },
      { nombre: "Cepillado o aseo básico si corresponde", prioridad: "baja", obligatoria: false },
    ],
  },
  {
    id: "aseo",
    nombre: "Aseo e higiene de instalaciones",
    area: "Aseo",
    descripcion: "Limpieza de jaulas, patios y zonas comunes.",
    tareas: [
      { nombre: "Limpiar y desinfectar jaulas o zonas de descanso", prioridad: "alta", obligatoria: true, requiere_evidencia: true },
      { nombre: "Recoger heces de patios y zonas de juego", prioridad: "critica", obligatoria: true },
      { nombre: "Trapear y desinfectar pisos internos", prioridad: "media", obligatoria: true },
      { nombre: "Vaciar canecas de basura", prioridad: "media", obligatoria: true },
      { nombre: "Revisar y reponer insumos de aseo", prioridad: "baja", obligatoria: false },
    ],
  },
  {
    id: "recepcion",
    nombre: "Atención al cliente / recepción",
    area: "Recepción",
    descripcion: "Tareas del mostrador y comunicación con los dueños.",
    tareas: [
      { nombre: "Confirmar entregas y recogidas del día", prioridad: "alta", obligatoria: true },
      { nombre: "Actualizar datos de contacto de clientes nuevos", prioridad: "media", obligatoria: false },
      { nombre: "Responder mensajes y llamadas pendientes", prioridad: "media", obligatoria: true },
      { nombre: "Registrar pagos y saldos pendientes del día", prioridad: "alta", obligatoria: true },
    ],
  },
  {
    id: "seguridad",
    nombre: "Seguridad y mantenimiento",
    area: "Mantenimiento",
    descripcion: "Revisión de infraestructura y condiciones de seguridad.",
    tareas: [
      { nombre: "Revisar extintores y salidas de emergencia", prioridad: "critica", obligatoria: true, requiere_evidencia: true },
      { nombre: "Inspeccionar cercas, mallas y candados", prioridad: "alta", obligatoria: true },
      { nombre: "Revisar instalación eléctrica visible", prioridad: "media", obligatoria: false },
      { nombre: "Reportar daños o reparaciones pendientes", prioridad: "media", obligatoria: false },
    ],
  },
];


/* ---------------------------------------------------------------------
   App principal — login compartido + selector de sección
--------------------------------------------------------------------- */
export default function App() {
  const [session, setSession] = useState(null); // { access_token, user }
  const [profile, setProfile] = useState(null); // fila de "perfiles"
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authMode, setAuthMode] = useState("signin"); // 'signin' | 'signup'
  const [seccion, setSeccion] = useState("escuela"); // 'escuela' | 'operaciones' | 'staff'

  const token = session?.access_token;

  const cssVars = {
    "--paper": "#EFE8D6",
    "--paper-deep": "#E4DBC4",
    "--ink": "#2B2A25",
    "--ink-soft": "#57544A",
    "--pine": "#3F6249",
    "--rust": "#B5562E",
    "--mustard": "#8A6A1F",
    "--line": "#C9BFA5",
    "--card": "#F7F3E8",
  };

  const handleSignIn = async (email, password) => {
    setAuthBusy(true);
    setAuthError("");
    try {
      const data = await sbSignIn(email, password);
      setSession({ access_token: data.access_token, user: data.user });
      const rows = await sbRequest(`perfiles?id=eq.${data.user.id}&select=*`, {
        token: data.access_token,
      });
      setProfile(rows?.[0] || null);
    } catch (e) {
      setAuthError(e.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignUp = async (email, password, nombre) => {
    setAuthBusy(true);
    setAuthError("");
    try {
      await sbSignUp(email, password, nombre);
      setAuthError("");
      setAuthMode("signin");
      alert(
        "Cuenta creada. Revisa tu correo si tu proyecto exige confirmación, e inicia sesión. Un administrador debe asignarte un rol y un cargo antes de que puedas usar la app."
      );
    } catch (e) {
      setAuthError(e.message);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = () => {
    setSession(null);
    setProfile(null);
  };

  if (!session || !profile) {
    return (
      <AuthScreen
        cssVars={cssVars}
        mode={authMode}
        setMode={setAuthMode}
        busy={authBusy}
        error={authError}
        needsProfile={!!session && !profile}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
        onSignOut={handleSignOut}
      />
    );
  }

  if (profile.rol === "sin_asignar" || !["administrador", "jefe_logistico", "operario"].includes(profile.rol)) {
    return (
      <div className="op-root" style={{ ...cssVars, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <UnifiedStyles />
        <div className="op-card" style={{ maxWidth: 380, textAlign: "center" }}>
          <AlertTriangle size={28} color="var(--mustard)" style={{ marginBottom: 10 }} />
          <h2 className="op-display" style={{ fontSize: 18 }}>Tu cuenta está pendiente de rol</h2>
          <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>
            Un Administrador o Jefe Logístico debe asignarte un rol y, en el
            módulo Staff, un cargo antes de que puedas entrar a la app.
          </p>
          <button className="op-btn-secondary" onClick={handleSignOut} style={{ marginTop: 10 }}>
            <LogOut size={13} /> Cerrar sesión
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="op-root" style={cssVars}>
      <UnifiedStyles />
      <div className="op-shell">
        <header className="op-header">
          <div className="op-header-left">
            <ClipboardList size={22} color="var(--pine)" />
            <div>
              <h1 className="op-display" style={{ fontSize: 19, margin: 0 }}>Talento Canes</h1>
              <p style={{ fontSize: 11.5, color: "var(--ink-soft)", margin: 0 }}>Operaciones y Staff</p>
            </div>
          </div>
          <div className="op-header-right">
            <span className="op-session-pill">
              <ShieldCheck size={12} /> {profile.nombre}
              <span className="mono" style={{ opacity: 0.7 }}> · {profile.rol}</span>
            </span>
            <button className="op-icon-btn" onClick={handleSignOut}>
              <LogOut size={13} /> Salir
            </button>
          </div>
        </header>

        <nav className="op-nav op-nav-seccion">
          <button className={`op-tab op-tab-seccion ${seccion === "escuela" ? "active" : ""}`} onClick={() => setSeccion("escuela")}>
            <PawIcon /> Escuela
          </button>
          <button className={`op-tab op-tab-seccion ${seccion === "operaciones" ? "active" : ""}`} onClick={() => setSeccion("operaciones")}>
            <ClipboardList size={14} /> Operaciones Diarias
          </button>
          <button className={`op-tab op-tab-seccion ${seccion === "staff" ? "active" : ""}`} onClick={() => setSeccion("staff")}>
            <Users size={14} /> Staff
          </button>
        </nav>

        {seccion === "escuela" && <EscuelaModule token={token} profile={profile} />}
        {seccion === "operaciones" && <OperacionesModule token={token} profile={profile} />}
        {seccion === "staff" && <StaffModule token={token} profile={profile} />}
      </div>
    </div>
  );
}


/* ---------------------------------------------------------------------
   Módulo: Operaciones Diarias
--------------------------------------------------------------------- */
function OperacionesModule({ token, profile }) {

  const [view, setView] = useState("hoy"); // 'admin' | 'hoy'
  const [formularios, setFormularios] = useState([]);
  const [tareasPorFormulario, setTareasPorFormulario] = useState({}); // { formularioId: [tareas] }
  const [operarios, setOperarios] = useState([]); // perfiles con rol operario, para asignar responsables
  const [diaOperacion, setDiaOperacion] = useState(null);
  const [registros, setRegistros] = useState({}); // { tareaId: registro }
  const [fecha, setFecha] = useState(todayISO());
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState("");

  const isAdminOrJefe = profile && ["administrador", "jefe_logistico"].includes(profile.rol);
  const isOperario = profile?.rol === "operario";

  useEffect(() => {
    if (!isAdminOrJefe && ["admin", "alertas"].includes(view)) setView("hoy");
  }, [isAdminOrJefe, view]);

  /* --------------------- carga de datos --------------------- */
  const loadAll = useCallback(async () => {
    if (!token || !profile) return;
    setLoadingData(true);
    setDataError("");
    try {
      const forms = await sbRequest("formularios?select=*&order=orden.asc", { token });
      setFormularios(forms || []);

      const allTareas = await sbRequest("tareas?select=*&order=orden.asc", { token });
      const grouped = {};
      (allTareas || []).forEach((t) => {
        grouped[t.formulario_id] = grouped[t.formulario_id] || [];
        grouped[t.formulario_id].push(t);
      });
      setTareasPorFormulario(grouped);

      if (isAdminOrJefe) {
        const perfilesOperarios = await sbRequest(
          `perfiles?select=id,nombre,rol&rol=eq.operario`,
          { token }
        );
        setOperarios(perfilesOperarios || []);
      }

      const diaRows = await sbRequest(`dias_operacion?fecha=eq.${fecha}&select=*`, { token });
      setDiaOperacion(diaRows?.[0] || null);

      const tareaIds = (allTareas || []).map((t) => t.id);
      if (tareaIds.length > 0) {
        const regRows = await sbRequest(
          `registros_tarea?fecha=eq.${fecha}&tarea_id=in.(${tareaIds.join(",")})&select=*`,
          { token }
        );
        const regMap = {};
        (regRows || []).forEach((r) => (regMap[r.tarea_id] = r));

        // Sembrar registros "pendiente" para tareas del día de hoy que nunca se
        // han abierto, para que los indicadores de cumplimiento las cuenten
        // (si no, una tarea nunca tocada no aparece ni en el numerador ni en
        // el denominador y el % se ve mejor de lo que es en realidad).
        if (isAdminOrJefe && fecha === todayISO()) {
          const formulariosActivosIds = new Set((forms || []).filter((f) => f.activo !== false).map((f) => f.id));
          const faltantes = (allTareas || []).filter(
            (t) => t.activo !== false && formulariosActivosIds.has(t.formulario_id) && !regMap[t.id]
          );
          if (faltantes.length > 0) {
            const nuevos = await sbRequest("registros_tarea?on_conflict=tarea_id,fecha", {
              method: "POST",
              token,
              prefer: "resolution=merge-duplicates,return=representation",
              body: faltantes.map((t) => ({ tarea_id: t.id, fecha, estado: "pendiente" })),
            });
            (nuevos || []).forEach((r) => (regMap[r.tarea_id] = r));
          }
        }

        setRegistros(regMap);
      } else {
        setRegistros({});
      }
    } catch (e) {
      setDataError(e.message);
    } finally {
      setLoadingData(false);
    }
  }, [token, profile, isAdminOrJefe, fecha]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  /* --------------------- alerta automática de cierre --------------------- */
  // Nota importante: esto solo se dispara mientras alguien (administrador o
  // jefe logístico) tiene la app abierta después de la hora de cierre. Una
  // alerta 100% automática (aunque nadie tenga la app abierta) requeriría un
  // Edge Function programado con pg_cron en Supabase — lo dejamos anotado
  // como siguiente paso si lo necesitan.
  const alertaVerificadaRef = useRef(null);

  useEffect(() => {
    if (loadingData || !isAdminOrJefe || fecha !== todayISO()) return;
    if (diaOperacion && diaOperacion.es_laboral === false) return;
    if (alertaVerificadaRef.current === fecha) return;

    const horaCierre = diaOperacion?.hora_cierre || "18:00:00";
    const [hh, mm] = horaCierre.split(":").map(Number);
    const ahora = new Date();
    const cierre = new Date(ahora);
    cierre.setHours(hh, mm, 0, 0);
    if (ahora < cierre) return;

    alertaVerificadaRef.current = fecha;

    const verificarYGenerarAlerta = async () => {
      try {
        const pendientes = [];
        let pesoTotal = 0;
        let pesoCumplido = 0;

        Object.values(tareasPorFormulario).forEach((lista) => {
          const activas = (lista || []).filter((t) => t.activo !== false);
          const definido = activas.filter((t) => t.peso != null).reduce((s, t) => s + Number(t.peso), 0);
          const sinPeso = activas.filter((t) => t.peso == null).length;
          const automatico = sinPeso > 0 ? Math.max(0, 100 - definido) / sinPeso : 0;

          activas.forEach((t) => {
            const formularioActivo = formularios.find((f) => f.id === t.formulario_id)?.activo !== false;
            if (!formularioActivo) return;
            const peso = t.peso != null ? Number(t.peso) : automatico;
            pesoTotal += peso;
            const reg = registros[t.id];
            const finalizada = reg?.estado === "finalizada";
            if (finalizada) pesoCumplido += peso;
            const justificada = !!(reg?.justificacion && reg.justificacion.trim() !== "");
            if (t.obligatoria && !finalizada && !justificada) {
              pendientes.push({ nombre: t.nombre, prioridad: t.prioridad, responsable_id: t.responsable_id || null });
            }
          });
        });

        if (pendientes.length === 0) return;

        const existentes = await sbRequest(
          `alertas_operacion?fecha=eq.${fecha}&operario_id=is.null&select=id`,
          { token }
        );
        if (existentes && existentes.length > 0) return;

        const minutosRetraso = Math.max(0, Math.round((ahora - cierre) / 60000));
        const porcentaje = pesoTotal > 0 ? Math.round((pesoCumplido / pesoTotal) * 100) : 100;

        await sbRequest("alertas_operacion", {
          method: "POST",
          token,
          body: {
            fecha,
            operario_id: null,
            tareas_pendientes: pendientes.length,
            porcentaje_cumplimiento: porcentaje,
            minutos_retraso: minutosRetraso,
            detalle: pendientes,
          },
        });
      } catch (e) {
        console.error("No se pudo generar la alerta de cierre:", e.message);
      }
    };

    verificarYGenerarAlerta();
  }, [loadingData, isAdminOrJefe, fecha, diaOperacion, tareasPorFormulario, registros, formularios, token]);

  const autorizarJustificacion = async (registro) => {
    const [row] = await sbRequest(`registros_tarea?id=eq.${registro.id}`, {
      method: "PATCH",
      token,
      body: { justificado_por: profile.id, justificado_en: new Date().toISOString() },
    });
    return row;
  };

  const rechazarJustificacion = async (registro) => {
    const [row] = await sbRequest(`registros_tarea?id=eq.${registro.id}`, {
      method: "PATCH",
      token,
      body: { justificacion: null, justificado_por: null, justificado_en: null },
    });
    return row;
  };

  const marcarAlertaAtendida = async (alerta) => {
    const [row] = await sbRequest(`alertas_operacion?id=eq.${alerta.id}`, {
      method: "PATCH",
      token,
      body: { atendida: true },
    });
    return row;
  };

  /* --------------------- formularios CRUD --------------------- */
  const refreshFormularios = async () => {
    const forms = await sbRequest("formularios?select=*&order=orden.asc", { token });
    setFormularios(forms || []);
  };

  const saveFormulario = async (data) => {
    if (data.id) {
      const [row] = await sbRequest(`formularios?id=eq.${data.id}`, {
        method: "PATCH",
        token,
        body: { nombre: data.nombre, descripcion: data.descripcion, area: data.area },
      });
      setFormularios((prev) => prev.map((f) => (f.id === row.id ? row : f)));
    } else {
      const orden = formularios.length;
      const [row] = await sbRequest("formularios", {
        method: "POST",
        token,
        body: {
          nombre: data.nombre,
          descripcion: data.descripcion,
          area: data.area,
          orden,
          created_by: profile.id,
        },
      });
      setFormularios((prev) => [...prev, row]);
      setTareasPorFormulario((prev) => ({ ...prev, [row.id]: [] }));
    }
  };

  const toggleFormularioActivo = async (f) => {
    const [row] = await sbRequest(`formularios?id=eq.${f.id}`, {
      method: "PATCH",
      token,
      body: { activo: !f.activo },
    });
    setFormularios((prev) => prev.map((x) => (x.id === row.id ? row : x)));
  };

  const deleteFormulario = async (id) => {
    await sbRequest(`formularios?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setFormularios((prev) => prev.filter((f) => f.id !== id));
    setTareasPorFormulario((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const duplicateFormulario = async (f) => {
    const orden = formularios.length;
    const [nuevo] = await sbRequest("formularios", {
      method: "POST",
      token,
      body: {
        nombre: `${f.nombre} (copia)`,
        descripcion: f.descripcion,
        area: f.area,
        orden,
        created_by: profile.id,
      },
    });
    const tareasOriginales = tareasPorFormulario[f.id] || [];
    let copiasNuevas = [];
    if (tareasOriginales.length > 0) {
      const payload = tareasOriginales.map((t) => ({
        formulario_id: nuevo.id,
        nombre: t.nombre,
        descripcion: t.descripcion,
        area: t.area,
        responsable_id: t.responsable_id,
        responsable_rol: t.responsable_rol,
        prioridad: t.prioridad,
        obligatoria: t.obligatoria,
        peso: t.peso,
        requiere_evidencia: t.requiere_evidencia,
        orden: t.orden,
        activo: t.activo,
      }));
      copiasNuevas = await sbRequest("tareas", { method: "POST", token, body: payload });
    }
    setFormularios((prev) => [...prev, nuevo]);
    setTareasPorFormulario((prev) => ({ ...prev, [nuevo.id]: copiasNuevas || [] }));
  };

  const reorderFormularios = async (nuevaLista) => {
    setFormularios(nuevaLista);
    await Promise.all(
      nuevaLista.map((f, i) =>
        f.orden === i
          ? null
          : sbRequest(`formularios?id=eq.${f.id}`, { method: "PATCH", token, body: { orden: i } })
      )
    );
  };

  const aplicarPlantilla = async (plantilla) => {
    const orden = formularios.length;
    const [nuevo] = await sbRequest("formularios", {
      method: "POST",
      token,
      body: {
        nombre: plantilla.nombre,
        descripcion: plantilla.descripcion,
        area: plantilla.area,
        orden,
        created_by: profile.id,
      },
    });
    const payload = plantilla.tareas.map((t, i) => ({
      formulario_id: nuevo.id,
      nombre: t.nombre,
      descripcion: t.descripcion || "",
      area: t.area || plantilla.area,
      prioridad: t.prioridad || "media",
      obligatoria: t.obligatoria !== false,
      requiere_evidencia: !!t.requiere_evidencia,
      orden: i,
    }));
    const nuevasTareas = await sbRequest("tareas", { method: "POST", token, body: payload });
    setFormularios((prev) => [...prev, nuevo]);
    setTareasPorFormulario((prev) => ({ ...prev, [nuevo.id]: nuevasTareas || [] }));
    return nuevo;
  };


  /* --------------------- tareas CRUD --------------------- */
  const saveTarea = async (formularioId, data) => {
    if (data.id) {
      const [row] = await sbRequest(`tareas?id=eq.${data.id}`, {
        method: "PATCH",
        token,
        body: {
          nombre: data.nombre,
          descripcion: data.descripcion,
          area: data.area,
          responsable_id: data.responsable_id || null,
          prioridad: data.prioridad,
          obligatoria: data.obligatoria,
          peso: data.peso === "" ? null : Number(data.peso),
          requiere_evidencia: data.requiere_evidencia,
        },
      });
      setTareasPorFormulario((prev) => ({
        ...prev,
        [formularioId]: (prev[formularioId] || []).map((t) => (t.id === row.id ? row : t)),
      }));
    } else {
      const orden = (tareasPorFormulario[formularioId] || []).length;
      const [row] = await sbRequest("tareas", {
        method: "POST",
        token,
        body: {
          formulario_id: formularioId,
          nombre: data.nombre,
          descripcion: data.descripcion,
          area: data.area,
          responsable_id: data.responsable_id || null,
          prioridad: data.prioridad,
          obligatoria: data.obligatoria,
          peso: data.peso === "" ? null : Number(data.peso),
          requiere_evidencia: data.requiere_evidencia,
          orden,
        },
      });
      setTareasPorFormulario((prev) => ({
        ...prev,
        [formularioId]: [...(prev[formularioId] || []), row],
      }));
    }
  };

  const toggleTareaActiva = async (t) => {
    const [row] = await sbRequest(`tareas?id=eq.${t.id}`, {
      method: "PATCH",
      token,
      body: { activo: !t.activo },
    });
    setTareasPorFormulario((prev) => ({
      ...prev,
      [t.formulario_id]: (prev[t.formulario_id] || []).map((x) => (x.id === row.id ? row : x)),
    }));
  };

  const deleteTarea = async (t) => {
    await sbRequest(`tareas?id=eq.${t.id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setTareasPorFormulario((prev) => ({
      ...prev,
      [t.formulario_id]: (prev[t.formulario_id] || []).filter((x) => x.id !== t.id),
    }));
  };

  const reorderTareas = async (formularioId, nuevaLista) => {
    setTareasPorFormulario((prev) => ({ ...prev, [formularioId]: nuevaLista }));
    await Promise.all(
      nuevaLista.map((t, i) =>
        t.orden === i
          ? null
          : sbRequest(`tareas?id=eq.${t.id}`, { method: "PATCH", token, body: { orden: i } })
      )
    );
  };

  /* --------------------- día de operación --------------------- */
  const saveDiaOperacion = async (data) => {
    const body = {
      fecha,
      es_laboral: data.es_laboral,
      motivo_no_laboral: data.es_laboral ? null : data.motivo_no_laboral,
      hora_cierre: data.hora_cierre,
      configurado_por: profile.id,
    };
    const [row] = await sbRequest(`dias_operacion?on_conflict=fecha`, {
      method: "POST",
      token,
      prefer: "resolution=merge-duplicates,return=representation",
      body,
    });
    setDiaOperacion(row);
  };

  /* --------------------- avance de tareas (registros) --------------------- */
  const marcarAvance = async (tarea, cambios) => {
    const existente = registros[tarea.id];
    const body = {
      tarea_id: tarea.id,
      fecha,
      estado: existente?.estado || "pendiente",
      observaciones: existente?.observaciones || "",
      evidencia_url: existente?.evidencia_url || "",
      justificacion: existente?.justificacion || "",
      ...cambios,
    };
    if (body.estado === "finalizada" && !body.completado_por) {
      body.completado_por = profile.id;
      body.completado_en = new Date().toISOString();
    }
    const [row] = await sbRequest(`registros_tarea?on_conflict=tarea_id,fecha`, {
      method: "POST",
      token,
      prefer: "resolution=merge-duplicates,return=representation",
      body,
    });
    setRegistros((prev) => ({ ...prev, [tarea.id]: row }));
  };

return (
    <>
      <nav className="op-nav">
          <button className={`op-tab ${view === "hoy" ? "active" : ""}`} onClick={() => setView("hoy")}>
            <ListChecks size={14} /> Tareas de hoy
          </button>
          <button className={`op-tab ${view === "cumplimiento" ? "active" : ""}`} onClick={() => setView("cumplimiento")}>
            <BarChart3 size={14} /> Cumplimiento
          </button>
          {isAdminOrJefe && (
            <button className={`op-tab ${view === "alertas" ? "active" : ""}`} onClick={() => setView("alertas")}>
              <Bell size={14} /> Alertas
            </button>
          )}
          {isAdminOrJefe && (
            <button className={`op-tab ${view === "admin" ? "active" : ""}`} onClick={() => setView("admin")}>
              <ClipboardList size={14} /> Panel de administración
            </button>
          )}
          {view !== "cumplimiento" && (
            <div className="op-date-picker">
              <Calendar size={14} color="var(--ink-soft)" />
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
          )}
        </nav>

        {dataError && (
          <div className="op-alert-box">
            <AlertTriangle size={14} /> {dataError}
          </div>
        )}
        {loadingData && <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Cargando…</p>}

        {!loadingData && view === "admin" && isAdminOrJefe && (
          <AdminPanel
            formularios={formularios}
            tareasPorFormulario={tareasPorFormulario}
            operarios={operarios}
            diaOperacion={diaOperacion}
            fecha={fecha}
            onSaveFormulario={saveFormulario}
            onToggleFormularioActivo={toggleFormularioActivo}
            onDeleteFormulario={deleteFormulario}
            onDuplicateFormulario={duplicateFormulario}
            onReorderFormularios={reorderFormularios}
            onSaveTarea={saveTarea}
            onToggleTareaActiva={toggleTareaActiva}
            onDeleteTarea={deleteTarea}
            onReorderTareas={reorderTareas}
            onSaveDiaOperacion={saveDiaOperacion}
            onAplicarPlantilla={aplicarPlantilla}
          />
        )}

        {!loadingData && view === "hoy" && (
          <VistaHoy
            formularios={formularios}
            tareasPorFormulario={tareasPorFormulario}
            registros={registros}
            diaOperacion={diaOperacion}
            fecha={fecha}
            profile={profile}
            isAdminOrJefe={isAdminOrJefe}
            operarios={operarios}
            onMarcarAvance={marcarAvance}
          />
        )}

        {!loadingData && view === "cumplimiento" && (
          <PanelCumplimiento
            token={token}
            formularios={formularios}
            operarios={operarios}
            profile={profile}
            isAdminOrJefe={isAdminOrJefe}
          />
        )}

        {!loadingData && view === "alertas" && isAdminOrJefe && (
          <PanelAlertas
            token={token}
            operarios={operarios}
            onAutorizar={autorizarJustificacion}
            onRechazar={rechazarJustificacion}
            onMarcarAtendida={marcarAlertaAtendida}
          />
        )}
    </>
  );
}

/* ---------------------------------------------------------------------
   Módulo: Staff
--------------------------------------------------------------------- */
function StaffModule({ token, profile }) {

  const [view, setView] = useState("colaboradores");
  const [cargos, setCargos] = useState([]);
  const [perfilesPermiso, setPerfilesPermiso] = useState([]);
  const [permisosPerfil, setPermisosPerfil] = useState([]);
  const [modulos, setModulos] = useState([]);
  const [colaboradores, setColaboradores] = useState([]);
  const [perfilesSinFicha, setPerfilesSinFicha] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState("");

  const loadAll = useCallback(async () => {
    if (!token || !profile) return;
    setLoadingData(true);
    setDataError("");
    try {
      const [cargosRows, perfilesRows, permisosRows, modulosRows, colabRows, todosPerfiles] = await Promise.all([
        sbRequest("cargos?select=*&order=nombre.asc", { token }),
        sbRequest("perfiles_permiso?select=*&order=nombre.asc", { token }),
        sbRequest("permisos_perfil?select=*", { token }),
        sbRequest("modulos_app?select=*&order=orden.asc", { token }),
        sbRequest("colaboradores?select=*&order=nombres.asc", { token }),
        sbRequest("perfiles?select=id,nombre,rol", { token }),
      ]);
      setCargos(cargosRows || []);
      setPerfilesPermiso(perfilesRows || []);
      setPermisosPerfil(permisosRows || []);
      setModulos(modulosRows || []);
      setColaboradores(colabRows || []);
      const idsConFicha = new Set((colabRows || []).map((c) => c.id));
      setPerfilesSinFicha((todosPerfiles || []).filter((p) => !idsConFicha.has(p.id)));
    } catch (e) {
      setDataError(e.message);
    } finally {
      setLoadingData(false);
    }
  }, [token, profile]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  /* --------------------- colaboradores --------------------- */
  /* --------------------- crear cuenta nueva (Edge Function) --------------------- */
  const crearCuentaNueva = async (email, password, nombreCuenta) => {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/crear-usuario`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password, nombre: nombreCuenta }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(
        data.error ||
          "No se pudo crear la cuenta. Verifica que la función 'crear-usuario' esté desplegada en Supabase Edge Functions."
      );
    }
    return data.usuario;
  };

  const crearColaborador = async (data, fotoFile) => {
    let fotografia_url = null;
    if (fotoFile) {
      const ext = fotoFile.name.split(".").pop();
      fotografia_url = await sbUpload(BUCKET_FOTOS, `${data.id}.${ext}`, fotoFile, token);
    }
    const [row] = await sbRequest("colaboradores", {
      method: "POST",
      token,
      body: { ...data, fotografia_url },
    });
    setColaboradores((prev) => [...prev, row].sort((a, b) => a.nombres.localeCompare(b.nombres)));
    setPerfilesSinFicha((prev) => prev.filter((p) => p.id !== data.id));
    return row;
  };

  const editarColaborador = async (id, data, fotoFile) => {
    let fotografia_url = data.fotografia_url;
    if (fotoFile) {
      const ext = fotoFile.name.split(".").pop();
      fotografia_url = await sbUpload(BUCKET_FOTOS, `${id}.${ext}`, fotoFile, token);
    }
    const [row] = await sbRequest(`colaboradores?id=eq.${id}`, {
      method: "PATCH",
      token,
      body: { ...data, fotografia_url },
    });
    setColaboradores((prev) => prev.map((c) => (c.id === row.id ? row : c)));
    return row;
  };

  const eliminarColaborador = async (id) => {
    await sbRequest(`colaboradores?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setColaboradores((prev) => prev.filter((c) => c.id !== id));
  };

  /* --------------------- cargos --------------------- */
  const guardarCargo = async (data) => {
    if (data.id) {
      const [row] = await sbRequest(`cargos?id=eq.${data.id}`, { method: "PATCH", token, body: data });
      setCargos((prev) => prev.map((c) => (c.id === row.id ? row : c)));
    } else {
      const [row] = await sbRequest("cargos", { method: "POST", token, body: data });
      setCargos((prev) => [...prev, row].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    }
  };

  const toggleCargoActivo = async (cargo) => {
    const [row] = await sbRequest(`cargos?id=eq.${cargo.id}`, {
      method: "PATCH",
      token,
      body: { activo: !cargo.activo },
    });
    setCargos((prev) => prev.map((c) => (c.id === row.id ? row : c)));
  };

  /* --------------------- perfiles de permiso --------------------- */
  const crearPerfilPermiso = async (nombre, descripcion) => {
    const [row] = await sbRequest("perfiles_permiso", { method: "POST", token, body: { nombre, descripcion } });
    setPerfilesPermiso((prev) => [...prev, row].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    return row;
  };

  const guardarMatrizPermisos = async (perfilId, filas) => {
    const payload = filas.map((f) => ({ perfil_id: perfilId, modulo_id: f.modulo_id, ...f.acciones }));
    const nuevas = await sbRequest("permisos_perfil?on_conflict=perfil_id,modulo_id", {
      method: "POST",
      token,
      prefer: "resolution=merge-duplicates,return=representation",
      body: payload,
    });
    setPermisosPerfil((prev) => {
      const otros = prev.filter((p) => p.perfil_id !== perfilId);
      return [...otros, ...(nuevas || [])];
    });
  };

  return (
    <>
      <nav className="op-nav">
          <button className={`op-tab ${view === "colaboradores" ? "active" : ""}`} onClick={() => setView("colaboradores")}>
            <Users size={14} /> Colaboradores
          </button>
          <button className={`op-tab ${view === "cargos" ? "active" : ""}`} onClick={() => setView("cargos")}>
            <Briefcase size={14} /> Cargos
          </button>
          <button className={`op-tab ${view === "permisos" ? "active" : ""}`} onClick={() => setView("permisos")}>
            <KeyRound size={14} /> Permisos
          </button>
          <button className={`op-tab ${view === "auditoria" ? "active" : ""}`} onClick={() => setView("auditoria")}>
            <History size={14} /> Auditoría
          </button>
        </nav>

        {dataError && (
          <div className="op-alert-box">
            <AlertTriangle size={14} /> {dataError}
          </div>
        )}
        {loadingData && <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Cargando…</p>}

        {!loadingData && view === "colaboradores" && (
          <ColaboradoresPanel
            colaboradores={colaboradores}
            cargos={cargos}
            perfilesSinFicha={perfilesSinFicha}
            token={token}
            onCrear={crearColaborador}
            onEditar={editarColaborador}
            onEliminar={eliminarColaborador}
            onCrearCuentaNueva={crearCuentaNueva}
          />
        )}

        {!loadingData && view === "cargos" && (
          <CargosPanel
            cargos={cargos}
            perfilesPermiso={perfilesPermiso}
            onGuardar={guardarCargo}
            onToggleActivo={toggleCargoActivo}
          />
        )}

        {!loadingData && view === "permisos" && (
          <PermisosPanel
            perfilesPermiso={perfilesPermiso}
            permisosPerfil={permisosPerfil}
            modulos={modulos}
            onCrearPerfil={crearPerfilPermiso}
            onGuardarMatriz={guardarMatrizPermisos}
          />
        )}

        {!loadingData && view === "auditoria" && <PanelAuditoria token={token} />}
    </>
  );
}

/* ---------------------------------------------------------------------
   Módulo: Escuela (Alumnos, Clientes, Actividades, Vacunas, Tienda)
   Migrado desde talento-canes.jsx (antes usaba almacenamiento local).
--------------------------------------------------------------------- */
function EscuelaModule({ token, profile }) {
  const [view, setView] = useState("alumnos");
  const [alumnos, setAlumnos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [clienteAlumnos, setClienteAlumnos] = useState([]);
  const [actividades, setActividades] = useState([]);
  const [vacunas, setVacunas] = useState([]);
  const [productos, setProductos] = useState([]);
  const [compras, setCompras] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState("");

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoadingData(true);
    setDataError("");
    try {
      const [a, c, ca, act, v, p, co] = await Promise.all([
        sbRequest("alumnos?select=*&order=nombre.asc", { token }),
        sbRequest("clientes?select=*&order=nombre.asc", { token }),
        sbRequest("cliente_alumnos?select=*", { token }),
        sbRequest("actividades?select=*&order=fecha.desc&limit=200", { token }),
        sbRequest("vacunas?select=*&order=fecha_revacunacion.asc", { token }),
        sbRequest("productos?select=*&order=nombre.asc", { token }),
        sbRequest("compras?select=*&order=fecha.desc&limit=200", { token }),
      ]);
      setAlumnos(a || []);
      setClientes(c || []);
      setClienteAlumnos(ca || []);
      setActividades(act || []);
      setVacunas(v || []);
      setProductos(p || []);
      setCompras(co || []);
    } catch (e) {
      setDataError(e.message);
    } finally {
      setLoadingData(false);
    }
  }, [token]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  /* --------------------- alumnos --------------------- */
  const guardarAlumno = async (data) => {
    if (data.id) {
      const [row] = await sbRequest(`alumnos?id=eq.${data.id}`, { method: "PATCH", token, body: data });
      setAlumnos((prev) => prev.map((a) => (a.id === row.id ? row : a)));
    } else {
      const [row] = await sbRequest("alumnos", { method: "POST", token, body: data });
      setAlumnos((prev) => [...prev, row].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    }
  };
  const eliminarAlumno = async (id) => {
    await sbRequest(`alumnos?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setAlumnos((prev) => prev.filter((a) => a.id !== id));
  };

  /* --------------------- clientes --------------------- */
  const guardarCliente = async (data) => {
    if (data.id) {
      const [row] = await sbRequest(`clientes?id=eq.${data.id}`, { method: "PATCH", token, body: data });
      setClientes((prev) => prev.map((c) => (c.id === row.id ? row : c)));
    } else {
      const [row] = await sbRequest("clientes", { method: "POST", token, body: data });
      setClientes((prev) => [...prev, row].sort((a, b) => a.nombre.localeCompare(b.nombre)));
    }
  };
  const eliminarCliente = async (id) => {
    await sbRequest(`clientes?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setClientes((prev) => prev.filter((c) => c.id !== id));
  };
  const vincularClienteAlumno = async (clienteId, alumnoId) => {
    const [row] = await sbRequest("cliente_alumnos", { method: "POST", token, body: { cliente_id: clienteId, alumno_id: alumnoId } });
    setClienteAlumnos((prev) => [...prev, row]);
  };
  const desvincularClienteAlumno = async (id) => {
    await sbRequest(`cliente_alumnos?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setClienteAlumnos((prev) => prev.filter((x) => x.id !== id));
  };

  /* --------------------- actividades --------------------- */
  const guardarActividad = async (data) => {
    const [row] = await sbRequest("actividades", { method: "POST", token, body: data });
    setActividades((prev) => [row, ...prev]);
  };
  const eliminarActividad = async (id) => {
    await sbRequest(`actividades?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setActividades((prev) => prev.filter((a) => a.id !== id));
  };

  /* --------------------- vacunas --------------------- */
  const guardarVacuna = async (data) => {
    const [row] = await sbRequest("vacunas", { method: "POST", token, body: data });
    setVacunas((prev) => [...prev, row].sort((a, b) => (a.fecha_revacunacion || "").localeCompare(b.fecha_revacunacion || "")));
  };
  const eliminarVacuna = async (id) => {
    await sbRequest(`vacunas?id=eq.${id}`, { method: "DELETE", token, prefer: "return=minimal" });
    setVacunas((prev) => prev.filter((v) => v.id !== id));
  };

  /* --------------------- tienda --------------------- */
  const guardarProducto = async (data) => {
    if (data.id) {
      const [row] = await sbRequest(`productos?id=eq.${data.id}`, { method: "PATCH", token, body: data });
      setProductos((prev) => prev.map((p) => (p.id === row.id ? row : p)));
    } else {
      const [row] = await sbRequest("productos", { method: "POST", token, body: data });
      setProductos((prev) => [...prev, row]);
    }
  };
  const guardarCompra = async (data) => {
    const [row] = await sbRequest("compras", { method: "POST", token, body: data });
    setCompras((prev) => [row, ...prev]);
  };
  const marcarCompraPagada = async (id) => {
    const [row] = await sbRequest(`compras?id=eq.${id}`, { method: "PATCH", token, body: { pagado: true } });
    setCompras((prev) => prev.map((c) => (c.id === row.id ? row : c)));
  };

  return (
    <>
      <nav className="op-nav">
        <button className={`op-tab ${view === "alumnos" ? "active" : ""}`} onClick={() => setView("alumnos")}>
          <PawIcon /> Alumnos
        </button>
        <button className={`op-tab ${view === "clientes" ? "active" : ""}`} onClick={() => setView("clientes")}>
          <Users size={14} /> Clientes
        </button>
        <button className={`op-tab ${view === "actividades" ? "active" : ""}`} onClick={() => setView("actividades")}>
          <ListChecks size={14} /> Actividades
        </button>
        <button className={`op-tab ${view === "vacunas" ? "active" : ""}`} onClick={() => setView("vacunas")}>
          <AlertCircle size={14} /> Vacunas
        </button>
        <button className={`op-tab ${view === "tienda" ? "active" : ""}`} onClick={() => setView("tienda")}>
          <Briefcase size={14} /> Tienda
        </button>
      </nav>

      {dataError && <div className="op-alert-box"><AlertTriangle size={14} /> {dataError}</div>}
      {loadingData && <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Cargando…</p>}

      {!loadingData && view === "alumnos" && (
        <AlumnosPanel
          alumnos={alumnos}
          clientes={clientes}
          clienteAlumnos={clienteAlumnos}
          onGuardar={guardarAlumno}
          onEliminar={eliminarAlumno}
          onVincular={vincularClienteAlumno}
          onDesvincular={desvincularClienteAlumno}
        />
      )}

      {!loadingData && view === "clientes" && (
        <ClientesPanel
          clientes={clientes}
          alumnos={alumnos}
          clienteAlumnos={clienteAlumnos}
          onGuardar={guardarCliente}
          onEliminar={eliminarCliente}
        />
      )}

      {!loadingData && view === "actividades" && (
        <ActividadesPanel alumnos={alumnos} actividades={actividades} onGuardar={guardarActividad} onEliminar={eliminarActividad} />
      )}

      {!loadingData && view === "vacunas" && (
        <VacunasPanel alumnos={alumnos} vacunas={vacunas} onGuardar={guardarVacuna} onEliminar={eliminarVacuna} />
      )}

      {!loadingData && view === "tienda" && (
        <TiendaPanel
          productos={productos}
          compras={compras}
          clientes={clientes}
          alumnos={alumnos}
          onGuardarProducto={guardarProducto}
          onGuardarCompra={guardarCompra}
          onMarcarPagada={marcarCompraPagada}
        />
      )}
    </>
  );
}

function PawIcon() {
  return <span style={{ fontSize: 13 }}>🐾</span>;
}

/* --------------------- Alumnos --------------------- */
function AlumnosPanel({ alumnos, clientes, clienteAlumnos, onGuardar, onEliminar, onVincular, onDesvincular }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [vincularSel, setVincularSel] = useState("");

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Alumnos</h3>
        {!showForm && (
          <button className="op-btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={14} /> Nuevo alumno
          </button>
        )}
      </div>

      {showForm && (
        <form className="op-card" onSubmit={async (e) => {
          e.preventDefault();
          const form = e.target;
          await onGuardar({
            id: editing?.id,
            nombre: form.nombre.value.trim(),
            raza: form.raza.value.trim(),
            edad: form.edad.value.trim(),
            notas: form.notas.value.trim(),
          });
          setShowForm(false);
          setEditing(null);
        }}>
          <div className="op-form-grid">
            <div className="op-field"><label>Nombre *</label><input name="nombre" defaultValue={editing?.nombre} required /></div>
            <div className="op-field"><label>Raza</label><input name="raza" defaultValue={editing?.raza} /></div>
            <div className="op-field"><label>Edad</label><input name="edad" defaultValue={editing?.edad} /></div>
            <div className="op-field full"><label>Notas</label><textarea name="notas" defaultValue={editing?.notas} /></div>
          </div>
          <div className="op-form-actions">
            <button type="button" className="op-btn-secondary" onClick={() => { setShowForm(false); setEditing(null); }}>Cancelar</button>
            <button type="submit" className="op-btn-primary"><Check size={14} /> Guardar</button>
          </div>
        </form>
      )}

      {alumnos.map((a) => {
        const dueñosIds = clienteAlumnos.filter((x) => x.alumno_id === a.id);
        return (
          <div key={a.id} className="op-form-row">
            <div className="op-form-row-top">
              <button className="op-mini-btn" onClick={() => setExpandedId(expandedId === a.id ? null : a.id)}>
                {expandedId === a.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{a.nombre}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>{a.raza || "—"} · {a.edad || "—"}</div>
              </div>
              <button className="op-mini-btn" onClick={() => { setEditing(a); setShowForm(true); }}><Pencil size={15} /></button>
              <button className="op-mini-btn" onClick={() => setConfirmDelete(a.id)}><Trash2 size={15} /></button>
            </div>
            {confirmDelete === a.id && (
              <div className="op-confirm-box">
                <span>¿Eliminar a {a.nombre}?</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="op-confirm-yes" onClick={async () => { await onEliminar(a.id); setConfirmDelete(null); }}>Eliminar</button>
                  <button className="op-confirm-no" onClick={() => setConfirmDelete(null)}>Cancelar</button>
                </div>
              </div>
            )}
            {expandedId === a.id && (
              <div className="op-tareas-panel">
                {a.notas && <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>{a.notas}</p>}
                <div style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)", marginBottom: 6 }}>Dueños vinculados</div>
                {dueñosIds.length === 0 ? (
                  <p style={{ fontSize: 12, color: "var(--ink-soft)" }}>Ninguno todavía.</p>
                ) : (
                  dueñosIds.map((x) => (
                    <div key={x.id} className="op-incumplida-row">
                      <span style={{ flex: 1, fontSize: 12.5 }}>{clientes.find((c) => c.id === x.cliente_id)?.nombre || "—"}</span>
                      <button className="op-mini-btn" onClick={() => onDesvincular(x.id)}><X size={13} /></button>
                    </div>
                  ))
                )}
                <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                  <select value={vincularSel} onChange={(e) => setVincularSel(e.target.value)} style={{ flex: 1 }}>
                    <option value="">Vincular cliente…</option>
                    {clientes.map((c) => (
                      <option key={c.id} value={c.id}>{c.nombre}</option>
                    ))}
                  </select>
                  <button
                    className="op-mini-btn-text"
                    onClick={() => { if (vincularSel) { onVincular(vincularSel, a.id); setVincularSel(""); } }}
                  >
                    <Plus size={13} /> Vincular
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* --------------------- Clientes --------------------- */
function ClientesPanel({ clientes, alumnos, clienteAlumnos, onGuardar, onEliminar }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Clientes</h3>
        {!showForm && (
          <button className="op-btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={14} /> Nuevo cliente
          </button>
        )}
      </div>

      {showForm && (
        <form className="op-card" onSubmit={async (e) => {
          e.preventDefault();
          const f = e.target;
          await onGuardar({
            id: editing?.id,
            nombre: f.nombre.value.trim(),
            telefono: f.telefono.value.trim(),
            email: f.email.value.trim(),
            direccion: f.direccion.value.trim(),
            documento: f.documento.value.trim(),
            notas: f.notas.value.trim(),
          });
          setShowForm(false);
          setEditing(null);
        }}>
          <div className="op-form-grid">
            <div className="op-field"><label>Nombre *</label><input name="nombre" defaultValue={editing?.nombre} required /></div>
            <div className="op-field"><label>Teléfono</label><input name="telefono" defaultValue={editing?.telefono} /></div>
            <div className="op-field"><label>Correo</label><input name="email" defaultValue={editing?.email} /></div>
            <div className="op-field"><label>Documento</label><input name="documento" defaultValue={editing?.documento} /></div>
            <div className="op-field full"><label>Dirección</label><input name="direccion" defaultValue={editing?.direccion} /></div>
            <div className="op-field full"><label>Notas</label><textarea name="notas" defaultValue={editing?.notas} /></div>
          </div>
          <div className="op-form-actions">
            <button type="button" className="op-btn-secondary" onClick={() => { setShowForm(false); setEditing(null); }}>Cancelar</button>
            <button type="submit" className="op-btn-primary"><Check size={14} /> Guardar</button>
          </div>
        </form>
      )}

      {clientes.map((c) => {
        const perros = clienteAlumnos.filter((x) => x.cliente_id === c.id).map((x) => alumnos.find((a) => a.id === x.alumno_id)?.nombre).filter(Boolean);
        return (
          <div key={c.id} className="op-form-row">
            <div className="op-form-row-top">
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{c.nombre}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
                  {c.telefono || "—"} · {perros.length > 0 ? perros.join(", ") : "sin perros vinculados"}
                </div>
              </div>
              <button className="op-mini-btn" onClick={() => { setEditing(c); setShowForm(true); }}><Pencil size={15} /></button>
              <button className="op-mini-btn" onClick={() => setConfirmDelete(c.id)}><Trash2 size={15} /></button>
            </div>
            {confirmDelete === c.id && (
              <div className="op-confirm-box">
                <span>¿Eliminar a {c.nombre}?</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="op-confirm-yes" onClick={async () => { await onEliminar(c.id); setConfirmDelete(null); }}>Eliminar</button>
                  <button className="op-confirm-no" onClick={() => setConfirmDelete(null)}>Cancelar</button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* --------------------- Actividades --------------------- */
function ActividadesPanel({ alumnos, actividades, onGuardar, onEliminar }) {
  const [showForm, setShowForm] = useState(false);

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Actividades</h3>
        {!showForm && alumnos.length > 0 && (
          <button className="op-btn-primary" onClick={() => setShowForm(true)}>
            <Plus size={14} /> Nueva actividad
          </button>
        )}
      </div>

      {alumnos.length === 0 && <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>Crea primero un alumno.</p>}

      {showForm && (
        <form className="op-card" onSubmit={async (e) => {
          e.preventDefault();
          const f = e.target;
          await onGuardar({
            alumno_id: f.alumno_id.value,
            fecha: f.fecha.value,
            tipo: f.tipo.value,
            duracion_minutos: f.duracion.value ? Number(f.duracion.value) : null,
            entrenador: f.entrenador.value.trim(),
            notas: f.notas.value.trim(),
          });
          setShowForm(false);
        }}>
          <div className="op-form-grid">
            <div className="op-field">
              <label>Alumno *</label>
              <select name="alumno_id" required>
                {alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </div>
            <div className="op-field"><label>Fecha *</label><input type="date" name="fecha" defaultValue={todayISO()} required /></div>
            <div className="op-field">
              <label>Tipo *</label>
              <select name="tipo" required>
                {["Obediencia", "Socialización", "Agility", "Paseo", "Juego", "Aseo", "Veterinario", "Otro"].map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
            <div className="op-field"><label>Duración (minutos)</label><input type="number" name="duracion" /></div>
            <div className="op-field"><label>Entrenador</label><input name="entrenador" /></div>
            <div className="op-field full"><label>Notas</label><textarea name="notas" /></div>
          </div>
          <div className="op-form-actions">
            <button type="button" className="op-btn-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
            <button type="submit" className="op-btn-primary"><Check size={14} /> Guardar</button>
          </div>
        </form>
      )}

      {actividades.map((act) => (
        <div key={act.id} className="op-incumplida-row">
          <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>{act.fecha}</span>
          <span style={{ flex: 1, fontSize: 13 }}>
            <strong>{alumnos.find((a) => a.id === act.alumno_id)?.nombre || "—"}</strong> — {act.tipo}
            {act.entrenador ? ` · ${act.entrenador}` : ""}
          </span>
          <button className="op-mini-btn" onClick={() => onEliminar(act.id)}><Trash2 size={13} /></button>
        </div>
      ))}
    </div>
  );
}

/* --------------------- Vacunas --------------------- */
function VacunasPanel({ alumnos, vacunas, onGuardar, onEliminar }) {
  const [showForm, setShowForm] = useState(false);

  const estadoVacuna = (fechaRevacunacion) => {
    if (!fechaRevacunacion) return { label: "Sin fecha", color: "var(--ink-soft)" };
    const hoy = new Date();
    const rev = new Date(fechaRevacunacion);
    const dias = Math.round((rev - hoy) / 86400000);
    if (dias < 0) return { label: "Vencida", color: "var(--rust)" };
    if (dias <= 30) return { label: "Próxima", color: "var(--mustard)" };
    return { label: "Al día", color: "var(--pine)" };
  };

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Vacunas</h3>
        {!showForm && alumnos.length > 0 && (
          <button className="op-btn-primary" onClick={() => setShowForm(true)}>
            <Plus size={14} /> Nueva vacuna
          </button>
        )}
      </div>

      {alumnos.length === 0 && <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>Crea primero un alumno.</p>}

      {showForm && (
        <form className="op-card" onSubmit={async (e) => {
          e.preventDefault();
          const f = e.target;
          await onGuardar({
            alumno_id: f.alumno_id.value,
            nombre: f.nombre.value.trim(),
            fecha_aplicacion: f.fecha_aplicacion.value,
            fecha_revacunacion: f.fecha_revacunacion.value || null,
          });
          setShowForm(false);
        }}>
          <div className="op-form-grid">
            <div className="op-field">
              <label>Alumno *</label>
              <select name="alumno_id" required>
                {alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select>
            </div>
            <div className="op-field"><label>Vacuna *</label><input name="nombre" required /></div>
            <div className="op-field"><label>Fecha de aplicación *</label><input type="date" name="fecha_aplicacion" defaultValue={todayISO()} required /></div>
            <div className="op-field"><label>Próxima revacunación</label><input type="date" name="fecha_revacunacion" /></div>
          </div>
          <div className="op-form-actions">
            <button type="button" className="op-btn-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
            <button type="submit" className="op-btn-primary"><Check size={14} /> Guardar</button>
          </div>
        </form>
      )}

      {vacunas.map((v) => {
        const est = estadoVacuna(v.fecha_revacunacion);
        return (
          <div key={v.id} className="op-incumplida-row">
            <span className="op-badge" style={{ background: est.color }}>{est.label}</span>
            <span style={{ flex: 1, fontSize: 13 }}>
              <strong>{alumnos.find((a) => a.id === v.alumno_id)?.nombre || "—"}</strong> — {v.nombre}
              {v.fecha_revacunacion ? ` · revacunar ${v.fecha_revacunacion}` : ""}
            </span>
            <button className="op-mini-btn" onClick={() => onEliminar(v.id)}><Trash2 size={13} /></button>
          </div>
        );
      })}
    </div>
  );
}

/* --------------------- Tienda --------------------- */
function TiendaPanel({ productos, compras, clientes, alumnos, onGuardarProducto, onGuardarCompra, onMarcarPagada }) {
  const [tab, setTab] = useState("compras");
  const [showProductoForm, setShowProductoForm] = useState(false);
  const [showCompraForm, setShowCompraForm] = useState(false);

  const saldoPorCliente = useMemo(() => {
    const saldos = {};
    compras.filter((c) => !c.pagado).forEach((c) => {
      const total = Number(c.precio_unitario) * Number(c.cantidad);
      saldos[c.cliente_id] = (saldos[c.cliente_id] || 0) + total;
    });
    return saldos;
  }, [compras]);

  return (
    <div>
      <div className="op-range-tabs">
        <button className={`op-range-tab ${tab === "compras" ? "active" : ""}`} onClick={() => setTab("compras")}>Compras</button>
        <button className={`op-range-tab ${tab === "productos" ? "active" : ""}`} onClick={() => setTab("productos")}>Productos y servicios</button>
      </div>

      {tab === "productos" && (
        <div>
          <div className="op-row-between" style={{ marginBottom: 12 }}>
            <h3 className="op-section-title" style={{ margin: 0 }}>Catálogo</h3>
            {!showProductoForm && (
              <button className="op-btn-primary" onClick={() => setShowProductoForm(true)}><Plus size={14} /> Nuevo producto</button>
            )}
          </div>
          {showProductoForm && (
            <form className="op-card" onSubmit={async (e) => {
              e.preventDefault();
              const f = e.target;
              await onGuardarProducto({
                nombre: f.nombre.value.trim(),
                emoji: f.emoji.value.trim() || "🛍️",
                precio: Number(f.precio.value || 0),
                tipo: f.tipo.value,
              });
              setShowProductoForm(false);
            }}>
              <div className="op-form-grid">
                <div className="op-field"><label>Nombre *</label><input name="nombre" required /></div>
                <div className="op-field"><label>Emoji</label><input name="emoji" placeholder="🦴" /></div>
                <div className="op-field"><label>Precio *</label><input type="number" name="precio" required /></div>
                <div className="op-field">
                  <label>Tipo</label>
                  <select name="tipo"><option value="producto">Producto</option><option value="servicio">Servicio</option></select>
                </div>
              </div>
              <div className="op-form-actions">
                <button type="button" className="op-btn-secondary" onClick={() => setShowProductoForm(false)}>Cancelar</button>
                <button type="submit" className="op-btn-primary"><Check size={14} /> Guardar</button>
              </div>
            </form>
          )}
          {productos.map((p) => (
            <div key={p.id} className="op-form-row">
              <div className="op-form-row-top">
                <span style={{ fontSize: 20 }}>{p.emoji}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{p.nombre}</div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>${Number(p.precio).toLocaleString()} · {p.tipo}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "compras" && (
        <div>
          <div className="op-row-between" style={{ marginBottom: 12 }}>
            <h3 className="op-section-title" style={{ margin: 0 }}>Compras</h3>
            {!showCompraForm && productos.length > 0 && (
              <button className="op-btn-primary" onClick={() => setShowCompraForm(true)}><Plus size={14} /> Nueva compra</button>
            )}
          </div>
          {productos.length === 0 && <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>Crea primero un producto.</p>}

          {showCompraForm && (
            <form className="op-card" onSubmit={async (e) => {
              e.preventDefault();
              const f = e.target;
              const producto = productos.find((p) => p.id === f.producto_id.value);
              await onGuardarCompra({
                cliente_id: f.cliente_id.value || null,
                alumno_id: f.alumno_id.value || null,
                producto_id: f.producto_id.value,
                cantidad: Number(f.cantidad.value || 1),
                precio_unitario: producto?.precio || 0,
                pagado: f.pagado.checked,
              });
              setShowCompraForm(false);
            }}>
              <div className="op-form-grid">
                <div className="op-field">
                  <label>Cliente</label>
                  <select name="cliente_id"><option value="">Sin cliente</option>{clientes.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
                </div>
                <div className="op-field">
                  <label>Alumno</label>
                  <select name="alumno_id"><option value="">Sin alumno</option>{alumnos.map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}</select>
                </div>
                <div className="op-field">
                  <label>Producto *</label>
                  <select name="producto_id" required>{productos.map((p) => <option key={p.id} value={p.id}>{p.nombre} (${Number(p.precio).toLocaleString()})</option>)}</select>
                </div>
                <div className="op-field"><label>Cantidad</label><input type="number" name="cantidad" defaultValue={1} /></div>
                <div className="op-field full" style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <label style={{ textTransform: "none", fontSize: 13 }}><input type="checkbox" name="pagado" style={{ width: "auto", marginRight: 6 }} />Ya pagó</label>
                </div>
              </div>
              <div className="op-form-actions">
                <button type="button" className="op-btn-secondary" onClick={() => setShowCompraForm(false)}>Cancelar</button>
                <button type="submit" className="op-btn-primary"><Check size={14} /> Registrar</button>
              </div>
            </form>
          )}

          {compras.map((c) => (
            <div key={c.id} className="op-incumplida-row">
              <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>{c.fecha}</span>
              <span style={{ flex: 1, fontSize: 13 }}>
                {productos.find((p) => p.id === c.producto_id)?.nombre || "—"} × {c.cantidad}
                {c.cliente_id ? ` · ${clientes.find((cl) => cl.id === c.cliente_id)?.nombre || ""}` : ""}
                {" — $"}{(Number(c.precio_unitario) * Number(c.cantidad)).toLocaleString()}
              </span>
              {c.pagado ? (
                <span className="op-estado-tag finalizada">Pagado</span>
              ) : (
                <button className="op-mini-btn-text" onClick={() => onMarcarPagada(c.id)}>Marcar pagado</button>
              )}
            </div>
          ))}

          {Object.keys(saldoPorCliente).length > 0 && (
            <div className="op-card" style={{ marginTop: 14 }}>
              <h3 className="op-section-title" style={{ marginTop: 0 }}>Saldos pendientes</h3>
              {Object.entries(saldoPorCliente).map(([clienteId, saldo]) => (
                <div key={clienteId} className="op-barra-row">
                  <span className="op-barra-nombre">{clientes.find((c) => c.id === clienteId)?.nombre || "Sin cliente"}</span>
                  <span style={{ fontWeight: 700, color: "var(--rust)" }}>${saldo.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}


function AdminPanel({
  formularios,
  tareasPorFormulario,
  operarios,
  diaOperacion,
  fecha,
  onSaveFormulario,
  onToggleFormularioActivo,
  onDeleteFormulario,
  onDuplicateFormulario,
  onReorderFormularios,
  onSaveTarea,
  onToggleTareaActiva,
  onDeleteTarea,
  onReorderTareas,
  onSaveDiaOperacion,
  onAplicarPlantilla,
}) {
  const [showFormForm, setShowFormForm] = useState(false);
  const [editingForm, setEditingForm] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [showPlantillas, setShowPlantillas] = useState(false);
  const [aplicando, setAplicando] = useState(null);
  const [errorPlantilla, setErrorPlantilla] = useState("");
  const dragIndex = useRef(null);

  const handleDragStart = (i) => (e) => {
    dragIndex.current = i;
    e.dataTransfer.effectAllowed = "move";
  };
  const handleDragOver = (e) => e.preventDefault();
  const handleDrop = (i) => () => {
    if (dragIndex.current === null || dragIndex.current === i) return;
    const next = [...formularios];
    const [moved] = next.splice(dragIndex.current, 1);
    next.splice(i, 0, moved);
    dragIndex.current = null;
    onReorderFormularios(next);
  };

  return (
    <div>
      <DiaOperacionCard diaOperacion={diaOperacion} fecha={fecha} onSave={onSaveDiaOperacion} />

      <div className="op-row-between" style={{ margin: "18px 0 12px" }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Formularios diarios</h3>
        {!showFormForm && (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="op-btn-secondary" onClick={() => setShowPlantillas(!showPlantillas)}>
              <ListChecks size={14} /> Usar una plantilla
            </button>
            <button className="op-btn-primary" onClick={() => { setEditingForm(null); setShowFormForm(true); }}>
              <Plus size={14} /> Nuevo formulario
            </button>
          </div>
        )}
      </div>

      {showPlantillas && (
        <div className="op-card">
          <h3 className="op-section-title" style={{ marginTop: 0 }}>
            Plantillas listas para un colegio canino
          </h3>
          <p style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: -6 }}>
            Elige una y se crea el formulario con sus tareas ya armadas. Después puedes editar,
            renombrar, agregar o quitar tareas como cualquier otro formulario.
          </p>
          {errorPlantilla && <div className="op-error">{errorPlantilla}</div>}
          <div className="op-plantillas-grid">
            {PLANTILLAS_FORMULARIOS.map((p) => (
              <div key={p.id} className="op-plantilla-card">
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{p.nombre}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-soft)", margin: "4px 0 8px" }}>
                  {p.descripcion}
                </div>
                <div style={{ fontSize: 11, color: "var(--ink-soft)", marginBottom: 10 }}>
                  {p.tareas.length} tareas incluidas
                </div>
                <button
                  className="op-btn-primary"
                  style={{ width: "100%", justifyContent: "center" }}
                  disabled={aplicando === p.id}
                  onClick={async () => {
                    setAplicando(p.id);
                    setErrorPlantilla("");
                    try {
                      await onAplicarPlantilla(p);
                      setShowPlantillas(false);
                    } catch (e) {
                      setErrorPlantilla(e.message);
                    } finally {
                      setAplicando(null);
                    }
                  }}
                >
                  {aplicando === p.id ? "Creando…" : "Usar esta plantilla"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {showFormForm && (
        <FormularioForm
          initial={editingForm}
          onCancel={() => { setShowFormForm(false); setEditingForm(null); }}
          onSave={async (data) => {
            await onSaveFormulario(data);
            setShowFormForm(false);
            setEditingForm(null);
          }}
        />
      )}

      {formularios.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>
          Aún no hay formularios. Crea el primero para empezar a definir las
          tareas diarias.
        </p>
      ) : (
        formularios.map((f, i) => (
          <div
            key={f.id}
            className={`op-form-row ${f.activo === false ? "inactive" : ""}`}
            draggable
            onDragStart={handleDragStart(i)}
            onDragOver={handleDragOver}
            onDrop={handleDrop(i)}
          >
            <div className="op-form-row-top">
              <GripVertical size={16} color="var(--ink-soft)" style={{ cursor: "grab" }} />
              <button className="op-mini-btn" onClick={() => setExpandedId(expandedId === f.id ? null : f.id)}>
                {expandedId === f.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{f.nombre}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
                  {f.area ? `${f.area} · ` : ""}
                  {(tareasPorFormulario[f.id] || []).length} tareas
                  {f.activo === false ? " · inactivo" : ""}
                </div>
              </div>
              <button className="op-mini-btn" title="Duplicar" onClick={() => onDuplicateFormulario(f)}>
                <Copy size={15} />
              </button>
              <button className="op-mini-btn" title={f.activo === false ? "Activar" : "Desactivar"} onClick={() => onToggleFormularioActivo(f)}>
                <Power size={15} color={f.activo === false ? "var(--ink-soft)" : "var(--pine)"} />
              </button>
              <button className="op-mini-btn" onClick={() => { setEditingForm(f); setShowFormForm(true); }}>
                <Pencil size={15} />
              </button>
              <button className="op-mini-btn" onClick={() => setConfirmDelete(f.id)}>
                <Trash2 size={15} />
              </button>
            </div>

            {confirmDelete === f.id && (
              <div className="op-confirm-box">
                <span>¿Eliminar "{f.nombre}" y todas sus tareas?</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="op-confirm-yes" onClick={() => { onDeleteFormulario(f.id); setConfirmDelete(null); }}>Eliminar</button>
                  <button className="op-confirm-no" onClick={() => setConfirmDelete(null)}>Cancelar</button>
                </div>
              </div>
            )}

            {expandedId === f.id && (
              <TareasPanel
                formulario={f}
                tareas={tareasPorFormulario[f.id] || []}
                operarios={operarios}
                onSaveTarea={onSaveTarea}
                onToggleTareaActiva={onToggleTareaActiva}
                onDeleteTarea={onDeleteTarea}
                onReorderTareas={onReorderTareas}
              />
            )}
          </div>
        ))
      )}
    </div>
  );
}

function DiaOperacionCard({ diaOperacion, fecha, onSave }) {
  const [esLaboral, setEsLaboral] = useState(diaOperacion ? diaOperacion.es_laboral : true);
  const [motivo, setMotivo] = useState(diaOperacion?.motivo_no_laboral || "fin_de_semana");
  const [horaCierre, setHoraCierre] = useState(diaOperacion?.hora_cierre?.slice(0, 5) || "18:00");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setEsLaboral(diaOperacion ? diaOperacion.es_laboral : true);
    setMotivo(diaOperacion?.motivo_no_laboral || "fin_de_semana");
    setHoraCierre(diaOperacion?.hora_cierre?.slice(0, 5) || "18:00");
  }, [diaOperacion, fecha]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave({ es_laboral: esLaboral, motivo_no_laboral: motivo, hora_cierre: horaCierre });
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="op-card" onSubmit={submit}>
      <h3 className="op-section-title" style={{ marginTop: 0 }}>Día de operación — {fecha}</h3>
      <div className="op-form-grid">
        <div className="op-field">
          <label>Tipo de día</label>
          <select value={esLaboral ? "laboral" : "no_laboral"} onChange={(e) => setEsLaboral(e.target.value === "laboral")}>
            <option value="laboral">Día laboral</option>
            <option value="no_laboral">Día sin operación</option>
          </select>
        </div>
        {!esLaboral && (
          <div className="op-field">
            <label>Motivo</label>
            <select value={motivo} onChange={(e) => setMotivo(e.target.value)}>
              {MOTIVOS_NO_LABORAL.map((m) => (
                <option key={m.value} value={m.value}>{m.label}</option>
              ))}
            </select>
          </div>
        )}
        <div className="op-field">
          <label>Hora límite de cierre</label>
          <input type="time" value={horaCierre} onChange={(e) => setHoraCierre(e.target.value)} />
        </div>
      </div>
      {error && <div className="op-error">{error}</div>}
      <button type="submit" className="op-btn-primary" style={{ marginTop: 10 }} disabled={saving}>
        <Save size={14} /> {saving ? "Guardando…" : "Guardar configuración del día"}
      </button>
    </form>
  );
}

function FormularioForm({ initial, onCancel, onSave }) {
  const [nombre, setNombre] = useState(initial?.nombre || "");
  const [area, setArea] = useState(initial?.area || "");
  const [descripcion, setDescripcion] = useState(initial?.descripcion || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) { setError("El nombre es obligatorio."); return; }
    setSaving(true);
    try {
      await onSave({ id: initial?.id, nombre: nombre.trim(), area: area.trim(), descripcion: descripcion.trim() });
    } catch (e2) {
      setError(e2.message);
      setSaving(false);
    }
  };

  return (
    <form className="op-card" onSubmit={submit}>
      <h3 className="op-section-title" style={{ marginTop: 0 }}>{initial ? "Editar formulario" : "Nuevo formulario"}</h3>
      <div className="op-form-grid">
        <div className="op-field">
          <label>Nombre *</label>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Apertura del colegio" />
        </div>
        <div className="op-field">
          <label>Área</label>
          <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Ej. Logística" />
        </div>
        <div className="op-field full">
          <label>Descripción</label>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
      </div>
      {error && <div className="op-error">{error}</div>}
      <div className="op-form-actions">
        <button type="button" className="op-btn-secondary" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="op-btn-primary" disabled={saving}>
          <Check size={14} /> Guardar
        </button>
      </div>
    </form>
  );
}

function TareasPanel({ formulario, tareas, operarios, onSaveTarea, onToggleTareaActiva, onDeleteTarea, onReorderTareas }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const dragIndex = useRef(null);

  const handleDragStart = (i) => (e) => { dragIndex.current = i; e.dataTransfer.effectAllowed = "move"; };
  const handleDragOver = (e) => e.preventDefault();
  const handleDrop = (i) => () => {
    if (dragIndex.current === null || dragIndex.current === i) return;
    const next = [...tareas];
    const [moved] = next.splice(dragIndex.current, 1);
    next.splice(i, 0, moved);
    dragIndex.current = null;
    onReorderTareas(formulario.id, next);
  };

  const pesoTotalDefinido = tareas.filter((t) => t.peso != null).reduce((s, t) => s + Number(t.peso), 0);
  const sinPeso = tareas.filter((t) => t.peso == null).length;

  return (
    <div className="op-tareas-panel">
      <div className="op-row-between">
        <span style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
          {sinPeso > 0
            ? `${sinPeso} tarea(s) sin peso reparten ${Math.max(0, 100 - pesoTotalDefinido).toFixed(0)}% en partes iguales`
            : `Peso total definido: ${pesoTotalDefinido}%`}
        </span>
        {!showForm && (
          <button className="op-mini-btn-text" onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={13} /> Agregar tarea
          </button>
        )}
      </div>

      {showForm && (
        <TareaForm
          initial={editing}
          operarios={operarios}
          onCancel={() => { setShowForm(false); setEditing(null); }}
          onSave={async (data) => { await onSaveTarea(formulario.id, data); setShowForm(false); setEditing(null); }}
        />
      )}

      {tareas.length === 0 ? (
        <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Sin tareas todavía.</p>
      ) : (
        tareas.map((t, i) => (
          <div
            key={t.id}
            className={`op-tarea-row ${t.activo === false ? "inactive" : ""}`}
            draggable
            onDragStart={handleDragStart(i)}
            onDragOver={handleDragOver}
            onDrop={handleDrop(i)}
          >
            <GripVertical size={14} color="var(--ink-soft)" style={{ cursor: "grab" }} />
            <span className="op-badge" style={{ background: prioridadColor(t.prioridad) }}>
              {PRIORIDADES.find((p) => p.value === t.prioridad)?.label || t.prioridad}
            </span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                {t.nombre} {t.obligatoria ? "" : <span style={{ fontWeight: 400, color: "var(--ink-soft)" }}>(opcional)</span>}
              </div>
              <div style={{ fontSize: 11, color: "var(--ink-soft)" }}>
                {t.area ? `${t.area} · ` : ""}
                {operarios.find((o) => o.id === t.responsable_id)?.nombre || "sin asignar"}
                {t.peso != null ? ` · peso ${t.peso}%` : ""}
                {t.requiere_evidencia ? " · requiere evidencia" : ""}
              </div>
            </div>
            <button className="op-mini-btn" onClick={() => onToggleTareaActiva(t)} title={t.activo === false ? "Activar" : "Desactivar"}>
              <Power size={14} color={t.activo === false ? "var(--ink-soft)" : "var(--pine)"} />
            </button>
            <button className="op-mini-btn" onClick={() => { setEditing(t); setShowForm(true); }}>
              <Pencil size={14} />
            </button>
            <button className="op-mini-btn" onClick={() => setConfirmDelete(t.id)}>
              <Trash2 size={14} />
            </button>
            {confirmDelete === t.id && (
              <div className="op-confirm-box" style={{ width: "100%" }}>
                <span>¿Eliminar esta tarea?</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="op-confirm-yes" onClick={() => { onDeleteTarea(t); setConfirmDelete(null); }}>Eliminar</button>
                  <button className="op-confirm-no" onClick={() => setConfirmDelete(null)}>Cancelar</button>
                </div>
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

function TareaForm({ initial, operarios, onCancel, onSave }) {
  const [nombre, setNombre] = useState(initial?.nombre || "");
  const [area, setArea] = useState(initial?.area || "");
  const [descripcion, setDescripcion] = useState(initial?.descripcion || "");
  const [responsableId, setResponsableId] = useState(initial?.responsable_id || "");
  const [prioridad, setPrioridad] = useState(initial?.prioridad || "media");
  const [obligatoria, setObligatoria] = useState(initial?.obligatoria !== false);
  const [peso, setPeso] = useState(initial?.peso ?? "");
  const [requiereEvidencia, setRequiereEvidencia] = useState(!!initial?.requiere_evidencia);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) { setError("El nombre es obligatorio."); return; }
    setSaving(true);
    try {
      await onSave({
        id: initial?.id,
        nombre: nombre.trim(),
        area: area.trim(),
        descripcion: descripcion.trim(),
        responsable_id: responsableId,
        prioridad,
        obligatoria,
        peso,
        requiere_evidencia: requiereEvidencia,
      });
    } catch (e2) {
      setError(e2.message);
      setSaving(false);
    }
  };

  return (
    <form className="op-card" style={{ background: "var(--paper)" }} onSubmit={submit}>
      <div className="op-form-grid">
        <div className="op-field full">
          <label>Nombre de la tarea *</label>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Área</label>
          <input value={area} onChange={(e) => setArea(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Responsable (operario)</label>
          <select value={responsableId} onChange={(e) => setResponsableId(e.target.value)}>
            <option value="">Sin asignar</option>
            {operarios.map((o) => (
              <option key={o.id} value={o.id}>{o.nombre}</option>
            ))}
          </select>
        </div>
        <div className="op-field">
          <label>Prioridad</label>
          <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)}>
            {PRIORIDADES.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
        </div>
        <div className="op-field">
          <label>Peso personalizado % (opcional)</label>
          <input type="number" min="0" max="100" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="Automático" />
        </div>
        <div className="op-field full" style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <label style={{ display: "flex", alignItems: "center", gap: 6, textTransform: "none", fontSize: 13 }}>
            <input type="checkbox" checked={obligatoria} onChange={(e) => setObligatoria(e.target.checked)} style={{ width: "auto" }} />
            Obligatoria
          </label>
          <label style={{ display: "flex", alignItems: "center", gap: 6, textTransform: "none", fontSize: 13 }}>
            <input type="checkbox" checked={requiereEvidencia} onChange={(e) => setRequiereEvidencia(e.target.checked)} style={{ width: "auto" }} />
            Requiere evidencia fotográfica
          </label>
        </div>
        <div className="op-field full">
          <label>Descripción</label>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
      </div>
      {error && <div className="op-error">{error}</div>}
      <div className="op-form-actions">
        <button type="button" className="op-btn-secondary" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="op-btn-primary" disabled={saving}>
          <Check size={14} /> Guardar tarea
        </button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------------
   Vista operativa diaria (Fase 2)
--------------------------------------------------------------------- */
function VistaHoy({ formularios, tareasPorFormulario, registros, diaOperacion, fecha, profile, isAdminOrJefe, operarios, onMarcarAvance }) {
  if (diaOperacion && !diaOperacion.es_laboral) {
    const motivo = MOTIVOS_NO_LABORAL.find((m) => m.value === diaOperacion.motivo_no_laboral)?.label || "—";
    return (
      <div className="op-card" style={{ textAlign: "center" }}>
        <Calendar size={26} color="var(--ink-soft)" style={{ marginBottom: 8 }} />
        <h3 className="op-display" style={{ fontSize: 16 }}>Día sin operación</h3>
        <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>Motivo: {motivo}. No afecta los indicadores de cumplimiento.</p>
      </div>
    );
  }

  const formulariosActivos = formularios.filter((f) => f.activo !== false);

  return (
    <div>
      {diaOperacion?.hora_cierre && (
        <div className="op-alert-box" style={{ background: "#EAF1EC", borderColor: "var(--pine)", color: "var(--ink)" }}>
          <Clock size={14} /> Hora límite de cierre para hoy: <strong style={{ marginLeft: 4 }}>{diaOperacion.hora_cierre.slice(0, 5)}</strong>
        </div>
      )}

      {formulariosActivos.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>No hay formularios activos configurados.</p>
      ) : (
        formulariosActivos.map((f) => (
          <FormularioHoyCard
            key={f.id}
            formulario={f}
            tareas={(tareasPorFormulario[f.id] || []).filter((t) => t.activo !== false)}
            registros={registros}
            profile={profile}
            isAdminOrJefe={isAdminOrJefe}
            operarios={operarios}
            onMarcarAvance={onMarcarAvance}
          />
        ))
      )}
    </div>
  );
}

function FormularioHoyCard({ formulario, tareas, registros, profile, isAdminOrJefe, operarios, onMarcarAvance }) {
  const misTareas = isAdminOrJefe ? tareas : tareas.filter((t) => t.responsable_id === profile.id);

  const pesos = tareas.map((t) => (t.peso != null ? Number(t.peso) : null));
  const definido = pesos.filter((p) => p !== null).reduce((s, p) => s + p, 0);
  const sinPesoCount = pesos.filter((p) => p === null).length;
  const pesoAutomatico = sinPesoCount > 0 ? Math.max(0, 100 - definido) / sinPesoCount : 0;

  const pesoEfectivo = (t) => (t.peso != null ? Number(t.peso) : pesoAutomatico);
  const totalPeso = tareas.reduce((s, t) => s + pesoEfectivo(t), 0) || 1;
  const cumplido = tareas
    .filter((t) => registros[t.id]?.estado === "finalizada")
    .reduce((s, t) => s + pesoEfectivo(t), 0);
  const porcentaje = Math.round((cumplido / totalPeso) * 100);

  if (misTareas.length === 0) return null;

  return (
    <div className="op-card" style={{ marginBottom: 16 }}>
      <div className="op-row-between" style={{ marginBottom: 8 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>{formulario.nombre}</h3>
          {formulario.area && <span style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>{formulario.area}</span>}
        </div>
        <span style={{ fontSize: 13, fontWeight: 700, color: porcentaje === 100 ? "var(--pine)" : "var(--ink)" }}>
          {porcentaje}%
        </span>
      </div>
      <div className="op-progress-track">
        <div className="op-progress-fill" style={{ width: `${porcentaje}%`, background: porcentaje === 100 ? "var(--pine)" : "var(--mustard)" }} />
      </div>

      <div style={{ marginTop: 12 }}>
        {misTareas.map((t) => (
          <TareaHoyRow
            key={t.id}
            tarea={t}
            registro={registros[t.id]}
            responsableNombre={operarios.find((o) => o.id === t.responsable_id)?.nombre}
            onMarcarAvance={onMarcarAvance}
          />
        ))}
      </div>
    </div>
  );
}

function TareaHoyRow({ tarea, registro, responsableNombre, onMarcarAvance }) {
  const [obs, setObs] = useState(registro?.observaciones || "");
  const [evidencia, setEvidencia] = useState(registro?.evidencia_url || "");
  const [justificacion, setJustificacion] = useState(registro?.justificacion || "");
  const [showDetalle, setShowDetalle] = useState(false);
  const estado = registro?.estado || "pendiente";

  return (
    <div className="op-tarea-hoy-row">
      <div className="op-row-between">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="op-badge" style={{ background: prioridadColor(tarea.prioridad) }}>
            {PRIORIDADES.find((p) => p.value === tarea.prioridad)?.label}
          </span>
          <strong style={{ fontSize: 13.5 }}>{tarea.nombre}</strong>
          {!tarea.obligatoria && <span style={{ fontSize: 11, color: "var(--ink-soft)" }}>(opcional)</span>}
        </div>
        <span className={`op-estado-tag ${estado}`}>
          {estado === "finalizada" ? "Finalizada" : estado === "en_proceso" ? "En proceso" : "Pendiente"}
        </span>
      </div>
      {responsableNombre && (
        <div style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 2 }}>
          <User size={10} style={{ verticalAlign: -1 }} /> {responsableNombre}
        </div>
      )}

      <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
        <button
          className={`op-state-btn ${estado === "en_proceso" ? "active" : ""}`}
          onClick={() => onMarcarAvance(tarea, { estado: "en_proceso" })}
        >
          En proceso
        </button>
        <button
          className={`op-state-btn ok ${estado === "finalizada" ? "active" : ""}`}
          onClick={() => onMarcarAvance(tarea, { estado: "finalizada" })}
        >
          <Check size={13} /> OK — Finalizar
        </button>
        <button className="op-mini-btn-text" onClick={() => setShowDetalle(!showDetalle)}>
          {showDetalle ? "Ocultar detalle" : "Observaciones / evidencia"}
        </button>
      </div>

      {showDetalle && (
        <div style={{ marginTop: 8, display: "grid", gap: 6 }}>
          <textarea
            className="op-textarea"
            placeholder="Observaciones…"
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            onBlur={() => onMarcarAvance(tarea, { observaciones: obs })}
          />
          {tarea.requiere_evidencia && (
            <div className="op-field" style={{ margin: 0 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <ImagePlus size={12} /> Enlace de evidencia (foto/documento)
              </label>
              <input
                value={evidencia}
                onChange={(e) => setEvidencia(e.target.value)}
                onBlur={() => onMarcarAvance(tarea, { evidencia_url: evidencia })}
                placeholder="https://…"
              />
            </div>
          )}
          {tarea.obligatoria && estado !== "finalizada" && (
            <div className="op-field" style={{ margin: 0 }}>
              <label>Justificación si no se puede finalizar</label>
              <input
                value={justificacion}
                onChange={(e) => setJustificacion(e.target.value)}
                onBlur={() => onMarcarAvance(tarea, { justificacion })}
                placeholder="Explica por qué queda pendiente…"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------
   Panel de cumplimiento (Fase 3)
--------------------------------------------------------------------- */
function rangoFechas(rango) {
  const hoy = new Date();
  const toISO = (d) => d.toISOString().slice(0, 10);
  if (rango === "hoy") {
    const iso = toISO(hoy);
    return { desde: iso, hasta: iso };
  }
  if (rango === "semana") {
    const hace6 = new Date(hoy);
    hace6.setDate(hoy.getDate() - 6);
    return { desde: toISO(hace6), hasta: toISO(hoy) };
  }
  if (rango === "mes") {
    const inicio = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    return { desde: toISO(inicio), hasta: toISO(hoy) };
  }
  const inicio = new Date(hoy.getFullYear(), 0, 1);
  return { desde: toISO(inicio), hasta: toISO(hoy) };
}

function PanelCumplimiento({ token, formularios, operarios, profile, isAdminOrJefe }) {
  const [rango, setRango] = useState("semana");
  const [filas, setFilas] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      setLoading(true);
      setError("");
      try {
        const { desde, hasta } = rangoFechas(rango);
        let path = `v_cumplimiento_tarea?fecha=gte.${desde}&fecha=lte.${hasta}&select=*`;
        if (!isAdminOrJefe) path += `&responsable_id=eq.${profile.id}`;
        const rows = await sbRequest(path, { token });
        if (!cancelado) setFilas(rows || []);
      } catch (e) {
        if (!cancelado) setError(e.message);
      } finally {
        if (!cancelado) setLoading(false);
      }
    };
    cargar();
    return () => { cancelado = true; };
  }, [rango, token, isAdminOrJefe, profile.id]);

  const resumen = useMemo(() => {
    const pesoTotal = filas.reduce((s, f) => s + Number(f.peso_efectivo || 0), 0);
    const pesoCumplido = filas
      .filter((f) => f.estado === "finalizada")
      .reduce((s, f) => s + Number(f.peso_efectivo || 0), 0);
    return { porcentaje: pesoTotal > 0 ? Math.round((pesoCumplido / pesoTotal) * 100) : 0 };
  }, [filas]);

  const agrupar = (keyFn) => {
    const grupos = {};
    filas.forEach((f) => {
      const key = keyFn(f);
      grupos[key] = grupos[key] || { pesoTotal: 0, pesoCumplido: 0 };
      grupos[key].pesoTotal += Number(f.peso_efectivo || 0);
      if (f.estado === "finalizada") grupos[key].pesoCumplido += Number(f.peso_efectivo || 0);
    });
    return grupos;
  };

  const porFormulario = useMemo(() => {
    const grupos = agrupar((f) => f.formulario_id);
    return Object.entries(grupos)
      .map(([id, v]) => ({
        id,
        nombre: formularios.find((x) => x.id === id)?.nombre || "—",
        porcentaje: v.pesoTotal > 0 ? Math.round((v.pesoCumplido / v.pesoTotal) * 100) : 0,
      }))
      .sort((a, b) => a.porcentaje - b.porcentaje);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, formularios]);

  const porOperario = useMemo(() => {
    if (!isAdminOrJefe) return [];
    const grupos = agrupar((f) => f.responsable_id || "sin_asignar");
    return Object.entries(grupos)
      .map(([id, v]) => ({
        id,
        nombre: id === "sin_asignar" ? "Sin asignar" : operarios.find((o) => o.id === id)?.nombre || "—",
        porcentaje: v.pesoTotal > 0 ? Math.round((v.pesoCumplido / v.pesoTotal) * 100) : 0,
      }))
      .sort((a, b) => a.porcentaje - b.porcentaje);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, operarios, isAdminOrJefe]);

  const serieTemporal = useMemo(() => {
    const keyFn = rango === "año" ? (f) => f.fecha.slice(0, 7) : (f) => f.fecha;
    const grupos = agrupar(keyFn);
    return Object.entries(grupos)
      .map(([key, v]) => ({
        key,
        porcentaje: v.pesoTotal > 0 ? Math.round((v.pesoCumplido / v.pesoTotal) * 100) : 0,
      }))
      .sort((a, b) => (a.key < b.key ? -1 : 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filas, rango]);

  const incumplidas = useMemo(() => {
    return filas
      .filter((f) => f.obligatoria && f.estado !== "finalizada")
      .sort((a, b) => (a.fecha < b.fecha ? 1 : -1))
      .slice(0, 15);
  }, [filas]);

  const colorPct = (p) => (p >= 90 ? "var(--pine)" : p >= 60 ? "var(--mustard)" : "var(--rust)");

  return (
    <div>
      <div className="op-range-tabs">
        {[
          { v: "hoy", label: "Hoy" },
          { v: "semana", label: "Últimos 7 días" },
          { v: "mes", label: "Este mes" },
          { v: "año", label: "Este año" },
        ].map((r) => (
          <button key={r.v} className={`op-range-tab ${rango === r.v ? "active" : ""}`} onClick={() => setRango(r.v)}>
            {r.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="op-alert-box">
          <AlertTriangle size={14} /> {error}
        </div>
      )}
      {loading && <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Calculando…</p>}

      {!loading && (
        <>
          <div className="op-card op-resumen-card">
            <div>
              <span className="op-section-title" style={{ margin: 0 }}>Cumplimiento general</span>
              <div className="op-resumen-numero" style={{ color: colorPct(resumen.porcentaje) }}>
                {resumen.porcentaje}%
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <div className="op-progress-track" style={{ height: 12 }}>
                <div
                  className="op-progress-fill"
                  style={{ width: `${resumen.porcentaje}%`, background: colorPct(resumen.porcentaje) }}
                />
              </div>
              <div style={{ fontSize: 11.5, color: "var(--ink-soft)", marginTop: 6 }}>
                {filas.filter((f) => f.estado === "finalizada").length} de {filas.length} tareas finalizadas en este periodo
              </div>
            </div>
          </div>

          {serieTemporal.length > 1 && (
            <div className="op-card">
              <h3 className="op-section-title" style={{ marginTop: 0 }}>
                <TrendingUp size={13} style={{ marginRight: 2 }} />
                {rango === "año" ? "Cumplimiento por mes" : "Cumplimiento por día"}
              </h3>
              <div className="op-serie">
                {serieTemporal.map((s) => (
                  <div key={s.key} className="op-serie-col" title={`${s.key}: ${s.porcentaje}%`}>
                    <div className="op-serie-bar-track">
                      <div
                        className="op-serie-bar-fill"
                        style={{ height: `${Math.max(4, s.porcentaje)}%`, background: colorPct(s.porcentaje) }}
                      />
                    </div>
                    <span className="op-serie-label">{rango === "año" ? s.key.slice(5, 7) : s.key.slice(8, 10)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="op-card">
            <h3 className="op-section-title" style={{ marginTop: 0 }}>Por formulario</h3>
            {porFormulario.length === 0 ? (
              <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Sin datos en este periodo.</p>
            ) : (
              porFormulario.map((f) => <BarraCumplimiento key={f.id} nombre={f.nombre} porcentaje={f.porcentaje} />)
            )}
          </div>

          {isAdminOrJefe && (
            <div className="op-card">
              <h3 className="op-section-title" style={{ marginTop: 0 }}>Por operario</h3>
              {porOperario.length === 0 ? (
                <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Sin datos en este periodo.</p>
              ) : (
                porOperario.map((o) => <BarraCumplimiento key={o.id} nombre={o.nombre} porcentaje={o.porcentaje} />)
              )}
            </div>
          )}

          <div className="op-card">
            <h3 className="op-section-title" style={{ marginTop: 0 }}>
              <AlertCircle size={13} style={{ marginRight: 2 }} />
              Tareas obligatorias sin finalizar
            </h3>
            {incumplidas.length === 0 ? (
              <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Ninguna — todo al día en este periodo.</p>
            ) : (
              incumplidas.map((f, i) => (
                <div key={i} className="op-incumplida-row">
                  <span className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>{f.fecha}</span>
                  <span style={{ fontSize: 13, fontWeight: 600, flex: 1 }}>{f.tarea_nombre}</span>
                  {isAdminOrJefe && (
                    <span style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
                      {operarios.find((o) => o.id === f.responsable_id)?.nombre || "sin asignar"}
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

function BarraCumplimiento({ nombre, porcentaje }) {
  const color = porcentaje >= 90 ? "var(--pine)" : porcentaje >= 60 ? "var(--mustard)" : "var(--rust)";
  return (
    <div className="op-barra-row">
      <span className="op-barra-nombre">{nombre}</span>
      <div className="op-progress-track" style={{ flex: 1 }}>
        <div className="op-progress-fill" style={{ width: `${porcentaje}%`, background: color }} />
      </div>
      <span className="op-barra-pct" style={{ color }}>{porcentaje}%</span>
    </div>
  );
}

/* ---------------------------------------------------------------------
   Panel de alertas y autorización de justificaciones (Fase 4)
--------------------------------------------------------------------- */
function PanelAlertas({ token, operarios, onAutorizar, onRechazar, onMarcarAtendida }) {
  const [alertas, setAlertas] = useState([]);
  const [justificaciones, setJustificaciones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [procesando, setProcesando] = useState(null);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const alertasRows = await sbRequest(
        "alertas_operacion?select=*&order=fecha.desc,created_at.desc&limit=30",
        { token }
      );
      setAlertas(alertasRows || []);

      const justRows = await sbRequest(
        "registros_tarea?select=*,tareas(nombre,prioridad,formulario_id,responsable_id)&justificacion=not.is.null&justificado_por=is.null&estado=neq.finalizada&order=fecha.desc",
        { token }
      );
      setJustificaciones((justRows || []).filter((r) => r.justificacion && r.justificacion.trim() !== ""));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const autorizar = async (r) => {
    setProcesando(r.id);
    try {
      await onAutorizar(r);
      setJustificaciones((prev) => prev.filter((x) => x.id !== r.id));
    } catch (e) {
      setError(e.message);
    } finally {
      setProcesando(null);
    }
  };

  const rechazar = async (r) => {
    setProcesando(r.id);
    try {
      await onRechazar(r);
      setJustificaciones((prev) => prev.filter((x) => x.id !== r.id));
    } catch (e) {
      setError(e.message);
    } finally {
      setProcesando(null);
    }
  };

  const atender = async (a) => {
    setProcesando(a.id);
    try {
      await onMarcarAtendida(a);
      setAlertas((prev) => prev.map((x) => (x.id === a.id ? { ...x, atendida: true } : x)));
    } catch (e) {
      setError(e.message);
    } finally {
      setProcesando(null);
    }
  };

  return (
    <div>
      <div className="op-alert-box" style={{ background: "#EAF1EC", borderColor: "var(--pine)", color: "var(--ink)" }}>
        <Bell size={14} /> Estas alertas se generan cuando alguien del equipo administrativo tiene la
        app abierta después de la hora de cierre y quedan tareas obligatorias sin finalizar ni
        justificar. Para alertas 100% automáticas (aunque nadie tenga la app abierta) se necesita
        configurar un proceso programado en Supabase — avísame si quieres que lo dejemos listo.
      </div>

      {error && (
        <div className="op-alert-box">
          <AlertTriangle size={14} /> {error}
        </div>
      )}
      {loading && <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Cargando…</p>}

      {!loading && (
        <>
          <div className="op-card">
            <h3 className="op-section-title" style={{ marginTop: 0 }}>
              <ShieldCheck size={13} style={{ marginRight: 2 }} />
              Justificaciones pendientes de autorizar
            </h3>
            {justificaciones.length === 0 ? (
              <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>No hay justificaciones esperando autorización.</p>
            ) : (
              justificaciones.map((r) => (
                <div key={r.id} className="op-justificacion-row">
                  <div className="op-row-between">
                    <strong style={{ fontSize: 13.5 }}>{r.tareas?.nombre || "Tarea"}</strong>
                    <span className="mono" style={{ fontSize: 11, color: "var(--ink-soft)" }}>{r.fecha}</span>
                  </div>
                  <div style={{ fontSize: 11.5, color: "var(--ink-soft)", marginBottom: 4 }}>
                    {operarios.find((o) => o.id === r.tareas?.responsable_id)?.nombre || "sin asignar"}
                  </div>
                  <p style={{ fontSize: 13, margin: "4px 0 8px" }}>"{r.justificacion}"</p>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      className="op-state-btn ok"
                      disabled={procesando === r.id}
                      onClick={() => autorizar(r)}
                    >
                      <CheckCircle2 size={13} /> Autorizar
                    </button>
                    <button
                      className="op-state-btn"
                      disabled={procesando === r.id}
                      onClick={() => rechazar(r)}
                      style={{ color: "var(--rust)" }}
                    >
                      <XCircle size={13} /> Rechazar
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="op-card">
            <h3 className="op-section-title" style={{ marginTop: 0 }}>
              <Bell size={13} style={{ marginRight: 2 }} />
              Alertas de cierre recientes
            </h3>
            {alertas.length === 0 ? (
              <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Sin alertas registradas todavía.</p>
            ) : (
              alertas.map((a) => (
                <div key={a.id} className={`op-alerta-row ${a.atendida ? "atendida" : ""}`}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>
                      {a.fecha} — {a.tareas_pendientes} tarea(s) obligatoria(s) sin cerrar
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
                      Cumplimiento del día: {a.porcentaje_cumplimiento}% · {a.minutos_retraso} min después del cierre
                    </div>
                  </div>
                  {a.atendida ? (
                    <span className="op-estado-tag finalizada">Atendida</span>
                  ) : (
                    <button className="op-mini-btn-text" disabled={procesando === a.id} onClick={() => atender(a)}>
                      Marcar atendida
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}


function ColaboradoresPanel({ colaboradores, cargos, perfilesSinFicha, token, onCrear, onEditar, onEliminar, onCrearCuentaNueva }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [errorDelete, setErrorDelete] = useState("");

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Colaboradores</h3>
        {!showForm && (
          <button className="op-btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
            <UserPlus size={14} /> Nuevo colaborador
          </button>
        )}
      </div>

      {showForm && (
        <ColaboradorForm
          initial={editing}
          cargos={cargos}
          perfilesSinFicha={perfilesSinFicha}
          onCrearCuentaNueva={onCrearCuentaNueva}
          onCancel={() => { setShowForm(false); setEditing(null); }}
          onSave={async (data, fotoFile) => {
            if (editing) await onEditar(editing.id, data, fotoFile);
            else await onCrear(data, fotoFile);
            setShowForm(false);
            setEditing(null);
          }}
        />
      )}

      {colaboradores.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>
          Aún no hay colaboradores con ficha. Para crear uno, la persona debe
          primero tener una cuenta (correo/contraseña) en el sistema —
          puedes pedirle que se registre en Operaciones Diarias, y luego
          completas aquí su ficha.
        </p>
      ) : (
        colaboradores.map((c) => (
          <div key={c.id} className="op-form-row">
            <div className="op-form-row-top">
              <button className="op-mini-btn" onClick={() => setExpandedId(expandedId === c.id ? null : c.id)}>
                {expandedId === c.id ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
              {c.fotografia_url ? (
                <img src={c.fotografia_url} alt="" className="op-avatar" />
              ) : (
                <div className="op-avatar op-avatar-placeholder">{c.nombres?.[0] || "?"}</div>
              )}
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{c.nombres} {c.apellidos}</div>
                <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
                  {cargos.find((cg) => cg.id === c.cargo_id)?.nombre || "Sin cargo"} · {c.area || "—"}
                </div>
              </div>
              <span className={`op-estado-tag ${c.estado === "activo" ? "finalizada" : c.estado === "retirado" ? "" : "en_proceso"}`}>
                {ESTADOS_COLABORADOR.find((e) => e.value === c.estado)?.label || c.estado}
              </span>
              <button className="op-mini-btn" onClick={() => { setEditing(c); setShowForm(true); }}>
                <Pencil size={15} />
              </button>
              <button className="op-mini-btn" onClick={() => { setConfirmDelete(c.id); setErrorDelete(""); }}>
                <Trash2 size={15} />
              </button>
            </div>

            {confirmDelete === c.id && (
              <div className="op-confirm-box">
                <span>¿Eliminar la ficha de {c.nombres}? Solo funciona si no tiene historial asociado.</span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    className="op-confirm-yes"
                    onClick={async () => {
                      try {
                        await onEliminar(c.id);
                        setConfirmDelete(null);
                      } catch (e) {
                        setErrorDelete("No se pudo eliminar: probablemente tiene historial u otra información asociada. Puedes marcarlo como 'Retirado' en su lugar.");
                      }
                    }}
                  >
                    Eliminar
                  </button>
                  <button className="op-confirm-no" onClick={() => setConfirmDelete(null)}>Cancelar</button>
                </div>
              </div>
            )}
            {errorDelete && confirmDelete === null && <div className="op-error">{errorDelete}</div>}

            {expandedId === c.id && (
              <div className="op-tareas-panel">
                <div style={{ fontSize: 12.5, color: "var(--ink-soft)", marginBottom: 8 }}>
                  <div><strong>Documento:</strong> {c.documento_identidad || "—"}</div>
                  <div><strong>Teléfono:</strong> {c.telefono || "—"} · <strong>Correo:</strong> {c.correo || "—"}</div>
                  <div><strong>Dirección:</strong> {c.direccion || "—"}</div>
                  <div><strong>Ingreso:</strong> {c.fecha_ingreso || "—"} · <strong>Contrato:</strong> {c.tipo_contrato || "—"}</div>
                  {c.observaciones && <div><strong>Observaciones:</strong> {c.observaciones}</div>}
                </div>
                <HistorialColaborador colaboradorId={c.id} token={token} />
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}

function ColaboradorForm({ initial, cargos, perfilesSinFicha, onCrearCuentaNueva, onCancel, onSave }) {
  const [modoCuenta, setModoCuenta] = useState("existente"); // 'existente' | 'nueva'
  const [perfilId, setPerfilId] = useState(initial?.id || "");
  const [nuevoEmail, setNuevoEmail] = useState("");
  const [nuevaClave, setNuevaClave] = useState("");
  const [nuevoNombreCuenta, setNuevoNombreCuenta] = useState("");
  const [creandoCuenta, setCreandoCuenta] = useState(false);
  const [nombres, setNombres] = useState(initial?.nombres || "");
  const [apellidos, setApellidos] = useState(initial?.apellidos || "");
  const [documento, setDocumento] = useState(initial?.documento_identidad || "");
  const [fechaNacimiento, setFechaNacimiento] = useState(initial?.fecha_nacimiento || "");
  const [direccion, setDireccion] = useState(initial?.direccion || "");
  const [telefono, setTelefono] = useState(initial?.telefono || "");
  const [correo, setCorreo] = useState(initial?.correo || "");
  const [cargoId, setCargoId] = useState(initial?.cargo_id || "");
  const [area, setArea] = useState(initial?.area || "");
  const [fechaIngreso, setFechaIngreso] = useState(initial?.fecha_ingreso || "");
  const [tipoContrato, setTipoContrato] = useState(initial?.tipo_contrato || "");
  const [estado, setEstado] = useState(initial?.estado || "activo");
  const [observaciones, setObservaciones] = useState(initial?.observaciones || "");
  const [fotoFile, setFotoFile] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const crearCuenta = async () => {
    if (!nuevoEmail.trim() || !nuevaClave.trim() || !nuevoNombreCuenta.trim()) {
      setError("Completa nombre, correo y contraseña para la nueva cuenta.");
      return;
    }
    if (nuevaClave.trim().length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    setCreandoCuenta(true);
    setError("");
    try {
      const usuario = await onCrearCuentaNueva(nuevoEmail.trim(), nuevaClave.trim(), nuevoNombreCuenta.trim());
      setPerfilId(usuario.id);
      setNombres(nombres || nuevoNombreCuenta.trim());
      setCorreo(nuevoEmail.trim());
      setModoCuenta("lista");
    } catch (e) {
      setError(e.message);
    } finally {
      setCreandoCuenta(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!initial && !perfilId) { setError("Selecciona o crea la cuenta de este colaborador."); return; }
    if (!nombres.trim() || !apellidos.trim()) { setError("Nombres y apellidos son obligatorios."); return; }
    setSaving(true);
    setError("");
    try {
      const data = {
        id: initial ? undefined : perfilId,
        nombres: nombres.trim(),
        apellidos: apellidos.trim(),
        documento_identidad: documento.trim(),
        fecha_nacimiento: fechaNacimiento || null,
        direccion: direccion.trim(),
        telefono: telefono.trim(),
        correo: correo.trim(),
        cargo_id: cargoId || null,
        area: area.trim(),
        fecha_ingreso: fechaIngreso || null,
        tipo_contrato: tipoContrato.trim(),
        estado,
        observaciones: observaciones.trim(),
      };
      await onSave(data, fotoFile);
    } catch (e2) {
      setError(e2.message);
      setSaving(false);
    }
  };

  return (
    <form className="op-card" onSubmit={submit}>
      <h3 className="op-section-title" style={{ marginTop: 0 }}>
        {initial ? `Editar a ${initial.nombres}` : "Nuevo colaborador"}
      </h3>

      {!initial && modoCuenta !== "lista" && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ display: "flex", gap: 6, marginBottom: 10 }}>
            <button
              type="button"
              className={`op-btn-secondary ${modoCuenta === "existente" ? "op-modo-activo" : ""}`}
              onClick={() => setModoCuenta("existente")}
            >
              Cuenta ya registrada
            </button>
            <button
              type="button"
              className={`op-btn-secondary ${modoCuenta === "nueva" ? "op-modo-activo" : ""}`}
              onClick={() => setModoCuenta("nueva")}
            >
              <UserPlus size={13} /> Crear cuenta nueva
            </button>
          </div>

          {modoCuenta === "existente" && (
            <div className="op-field">
              <label>Cuenta (correo ya registrado) *</label>
              <select value={perfilId} onChange={(e) => setPerfilId(e.target.value)}>
                <option value="">Selecciona…</option>
                {perfilesSinFicha.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
              {perfilesSinFicha.length === 0 && (
                <p style={{ fontSize: 11.5, color: "var(--ink-soft)", marginTop: 4 }}>
                  No hay cuentas sin ficha todavía. Puedes crear una nueva con el botón de arriba.
                </p>
              )}
            </div>
          )}

          {modoCuenta === "nueva" && (
            <div className="op-form-grid">
              <div className="op-field">
                <label>Nombre para la cuenta</label>
                <input value={nuevoNombreCuenta} onChange={(e) => setNuevoNombreCuenta(e.target.value)} />
              </div>
              <div className="op-field">
                <label>Correo</label>
                <input value={nuevoEmail} onChange={(e) => setNuevoEmail(e.target.value)} />
              </div>
              <div className="op-field full">
                <label>Contraseña (mínimo 6 caracteres)</label>
                <input type="password" value={nuevaClave} onChange={(e) => setNuevaClave(e.target.value)} />
              </div>
              <div className="op-field full">
                <button type="button" className="op-btn-primary" disabled={creandoCuenta} onClick={crearCuenta}>
                  {creandoCuenta ? "Creando…" : "Crear la cuenta"}
                </button>
                <p style={{ fontSize: 11, color: "var(--ink-soft)", marginTop: 6 }}>
                  Requiere tener desplegada la Edge Function "crear-usuario" en tu proyecto de Supabase.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {!initial && modoCuenta === "lista" && (
        <div className="op-alert-box" style={{ background: "#EAF1EC", borderColor: "var(--pine)", color: "var(--ink)" }}>
          Cuenta creada para {correo}. Completa el resto de la ficha abajo.
        </div>
      )}


      <div className="op-field" style={{ marginBottom: 12 }}>
        <label>Fotografía</label>
        <input type="file" accept="image/*" onChange={(e) => setFotoFile(e.target.files?.[0] || null)} />
      </div>

      <div className="op-form-grid">
        <div className="op-field">
          <label>Nombres *</label>
          <input value={nombres} onChange={(e) => setNombres(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Apellidos *</label>
          <input value={apellidos} onChange={(e) => setApellidos(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Documento de identidad</label>
          <input value={documento} onChange={(e) => setDocumento(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Fecha de nacimiento</label>
          <input type="date" value={fechaNacimiento} onChange={(e) => setFechaNacimiento(e.target.value)} />
        </div>
        <div className="op-field full">
          <label>Dirección</label>
          <input value={direccion} onChange={(e) => setDireccion(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Teléfono</label>
          <input value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Correo</label>
          <input value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Cargo</label>
          <select value={cargoId} onChange={(e) => setCargoId(e.target.value)}>
            <option value="">Sin cargo</option>
            {cargos.map((c) => (
              <option key={c.id} value={c.id}>{c.nombre}</option>
            ))}
          </select>
        </div>
        <div className="op-field">
          <label>Área</label>
          <input value={area} onChange={(e) => setArea(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Fecha de ingreso</label>
          <input type="date" value={fechaIngreso} onChange={(e) => setFechaIngreso(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Tipo de contrato</label>
          <input value={tipoContrato} onChange={(e) => setTipoContrato(e.target.value)} placeholder="Ej. Término indefinido" />
        </div>
        <div className="op-field">
          <label>Estado</label>
          <select value={estado} onChange={(e) => setEstado(e.target.value)}>
            {ESTADOS_COLABORADOR.map((e2) => (
              <option key={e2.value} value={e2.value}>{e2.label}</option>
            ))}
          </select>
        </div>
        <div className="op-field full">
          <label>Observaciones</label>
          <textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} />
        </div>
      </div>

      {error && <div className="op-error">{error}</div>}
      <div className="op-form-actions">
        <button type="button" className="op-btn-secondary" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="op-btn-primary" disabled={saving}>
          <Check size={14} /> {saving ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}

function HistorialColaborador({ colaboradorId, token }) {
  const [entradas, setEntradas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [tipo, setTipo] = useState("observacion");
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const [fecha, setFecha] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await sbRequest(
        `historial_colaborador?colaborador_id=eq.${colaboradorId}&select=*&order=fecha.desc`,
        { token }
      );
      setEntradas(rows || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [colaboradorId, token]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const agregar = async (e) => {
    e.preventDefault();
    if (!titulo.trim()) { setError("El título es obligatorio."); return; }
    setSaving(true);
    setError("");
    try {
      const [row] = await sbRequest("historial_colaborador", {
        method: "POST",
        token,
        body: { colaborador_id: colaboradorId, tipo, titulo: titulo.trim(), descripcion: descripcion.trim(), fecha },
      });
      setEntradas((prev) => [row, ...prev]);
      setTitulo("");
      setDescripcion("");
      setShowForm(false);
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px dashed var(--line)" }}>
      <div className="op-row-between" style={{ marginBottom: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "var(--ink-soft)", display: "flex", alignItems: "center", gap: 4 }}>
          <History size={13} /> Historial
        </span>
        {!showForm && (
          <button className="op-mini-btn-text" onClick={() => setShowForm(true)}>
            <Plus size={12} /> Agregar
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={agregar} style={{ marginBottom: 10, display: "grid", gap: 6 }}>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={{ flex: 1, minWidth: 140 }}>
              {TIPOS_HISTORIAL.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          <input placeholder="Título" value={titulo} onChange={(e) => setTitulo(e.target.value)} />
          <textarea placeholder="Descripción (opcional)" className="op-textarea" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          {error && <div className="op-error">{error}</div>}
          <div style={{ display: "flex", gap: 6 }}>
            <button type="submit" className="op-btn-primary" disabled={saving}>{saving ? "Guardando…" : "Guardar"}</button>
            <button type="button" className="op-btn-secondary" onClick={() => setShowForm(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {loading ? (
        <p style={{ fontSize: 12, color: "var(--ink-soft)" }}>Cargando historial…</p>
      ) : entradas.length === 0 ? (
        <p style={{ fontSize: 12, color: "var(--ink-soft)" }}>Sin entradas todavía.</p>
      ) : (
        entradas.map((h) => (
          <div key={h.id} className="op-incumplida-row">
            <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>{h.fecha}</span>
            <span style={{ fontSize: 12.5, fontWeight: 600, flex: 1 }}>
              {TIPOS_HISTORIAL.find((t) => t.value === h.tipo)?.label}: {h.titulo}
            </span>
          </div>
        ))
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------
   Cargos
--------------------------------------------------------------------- */
function CargosPanel({ cargos, perfilesPermiso, onGuardar, onToggleActivo }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Cargos</h3>
        {!showForm && (
          <button className="op-btn-primary" onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={14} /> Nuevo cargo
          </button>
        )}
      </div>

      {showForm && (
        <CargoForm
          initial={editing}
          perfilesPermiso={perfilesPermiso}
          onCancel={() => { setShowForm(false); setEditing(null); }}
          onSave={async (data) => { await onGuardar(data); setShowForm(false); setEditing(null); }}
        />
      )}

      {cargos.map((c) => (
        <div key={c.id} className={`op-form-row ${c.activo === false ? "inactive" : ""}`}>
          <div className="op-form-row-top">
            <Briefcase size={16} color="var(--ink-soft)" />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{c.nombre}</div>
              <div style={{ fontSize: 11.5, color: "var(--ink-soft)" }}>
                {perfilesPermiso.find((p) => p.id === c.perfil_permiso_id)?.nombre || "Sin perfil de permiso"}
              </div>
            </div>
            <button className="op-mini-btn" onClick={() => onToggleActivo(c)} title={c.activo === false ? "Activar" : "Desactivar"}>
              <Power size={15} color={c.activo === false ? "var(--ink-soft)" : "var(--pine)"} />
            </button>
            <button className="op-mini-btn" onClick={() => { setEditing(c); setShowForm(true); }}>
              <Pencil size={15} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

function CargoForm({ initial, perfilesPermiso, onCancel, onSave }) {
  const [nombre, setNombre] = useState(initial?.nombre || "");
  const [descripcion, setDescripcion] = useState(initial?.descripcion || "");
  const [perfilPermisoId, setPerfilPermisoId] = useState(initial?.perfil_permiso_id || "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!nombre.trim()) { setError("El nombre es obligatorio."); return; }
    setSaving(true);
    try {
      await onSave({
        id: initial?.id,
        nombre: nombre.trim(),
        descripcion: descripcion.trim(),
        perfil_permiso_id: perfilPermisoId || null,
      });
    } catch (e2) {
      setError(e2.message);
      setSaving(false);
    }
  };

  return (
    <form className="op-card" onSubmit={submit}>
      <div className="op-form-grid">
        <div className="op-field">
          <label>Nombre del cargo *</label>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
        </div>
        <div className="op-field">
          <label>Perfil de permiso</label>
          <select value={perfilPermisoId} onChange={(e) => setPerfilPermisoId(e.target.value)}>
            <option value="">Sin perfil asignado</option>
            {perfilesPermiso.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
        <div className="op-field full">
          <label>Descripción</label>
          <textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </div>
      </div>
      {error && <div className="op-error">{error}</div>}
      <div className="op-form-actions">
        <button type="button" className="op-btn-secondary" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="op-btn-primary" disabled={saving}>
          <Check size={14} /> Guardar
        </button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------------
   Permisos (matriz por perfil)
--------------------------------------------------------------------- */
function PermisosPanel({ perfilesPermiso, permisosPerfil, modulos, onCrearPerfil, onGuardarMatriz }) {
  const [perfilId, setPerfilId] = useState(perfilesPermiso[0]?.id || "");
  const [showNuevo, setShowNuevo] = useState(false);
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [descNuevo, setDescNuevo] = useState("");
  const [matriz, setMatriz] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!perfilId && perfilesPermiso.length > 0) setPerfilId(perfilesPermiso[0].id);
  }, [perfilesPermiso, perfilId]);

  useEffect(() => {
    const inicial = {};
    modulos.forEach((m) => {
      const existente = permisosPerfil.find((p) => p.perfil_id === perfilId && p.modulo_id === m.id);
      inicial[m.id] = {
        puede_crear: existente?.puede_crear || false,
        puede_editar: existente?.puede_editar || false,
        puede_consultar: existente?.puede_consultar || false,
        puede_imprimir: existente?.puede_imprimir || false,
        puede_exportar: existente?.puede_exportar || false,
        puede_aprobar: existente?.puede_aprobar || false,
        puede_eliminar: existente?.puede_eliminar || false,
        puede_administrar: existente?.puede_administrar || false,
      };
    });
    setMatriz(inicial);
  }, [perfilId, modulos, permisosPerfil]);

  const toggle = (moduloId, accionKey) => {
    setMatriz((prev) => ({
      ...prev,
      [moduloId]: { ...prev[moduloId], [accionKey]: !prev[moduloId]?.[accionKey] },
    }));
  };

  const guardar = async () => {
    setSaving(true);
    setError("");
    try {
      const filas = modulos.map((m) => ({ modulo_id: m.id, acciones: matriz[m.id] }));
      await onGuardarMatriz(perfilId, filas);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const crearPerfil = async (e) => {
    e.preventDefault();
    if (!nombreNuevo.trim()) return;
    try {
      const nuevo = await onCrearPerfil(nombreNuevo.trim(), descNuevo.trim());
      setPerfilId(nuevo.id);
      setShowNuevo(false);
      setNombreNuevo("");
      setDescNuevo("");
    } catch (e2) {
      setError(e2.message);
    }
  };

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Perfiles de permiso</h3>
        {!showNuevo && (
          <button className="op-btn-secondary" onClick={() => setShowNuevo(true)}>
            <Plus size={14} /> Nuevo perfil
          </button>
        )}
      </div>

      {showNuevo && (
        <form className="op-card" onSubmit={crearPerfil}>
          <div className="op-form-grid">
            <div className="op-field">
              <label>Nombre del perfil *</label>
              <input value={nombreNuevo} onChange={(e) => setNombreNuevo(e.target.value)} />
            </div>
            <div className="op-field full">
              <label>Descripción</label>
              <input value={descNuevo} onChange={(e) => setDescNuevo(e.target.value)} />
            </div>
          </div>
          <div className="op-form-actions">
            <button type="button" className="op-btn-secondary" onClick={() => setShowNuevo(false)}>Cancelar</button>
            <button type="submit" className="op-btn-primary">Crear</button>
          </div>
        </form>
      )}

      <div className="op-field" style={{ marginBottom: 14, maxWidth: 320 }}>
        <label>Editando el perfil</label>
        <select value={perfilId} onChange={(e) => setPerfilId(e.target.value)}>
          {perfilesPermiso.map((p) => (
            <option key={p.id} value={p.id}>{p.nombre}</option>
          ))}
        </select>
      </div>

      {perfilId && (
        <div className="op-card" style={{ overflowX: "auto" }}>
          <table className="op-matriz">
            <thead>
              <tr>
                <th>Módulo</th>
                {ACCIONES.map((a) => (
                  <th key={a.key}>{a.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {modulos.map((m) => (
                <tr key={m.id}>
                  <td>{m.nombre}</td>
                  {ACCIONES.map((a) => (
                    <td key={a.key} style={{ textAlign: "center" }}>
                      <input
                        type="checkbox"
                        checked={!!matriz[m.id]?.[a.key]}
                        onChange={() => toggle(m.id, a.key)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {error && <div className="op-error">{error}</div>}
          <button className="op-btn-primary" style={{ marginTop: 12 }} disabled={saving} onClick={guardar}>
            <Save size={14} /> {saving ? "Guardando…" : "Guardar matriz de permisos"}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------
   Auditoría (bitácora de cambios en Staff)
--------------------------------------------------------------------- */
function PanelAuditoria({ token }) {
  const [entradas, setEntradas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtroEntidad, setFiltroEntidad] = useState("todas");

  useEffect(() => {
    const cargar = async () => {
      setLoading(true);
      setError("");
      try {
        const rows = await sbRequest("auditoria_staff?select=*&order=fecha.desc&limit=100", { token });
        setEntradas(rows || []);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    cargar();
  }, [token]);

  const entidades = ["todas", ...new Set(entradas.map((e) => e.entidad))];
  const visibles = filtroEntidad === "todas" ? entradas : entradas.filter((e) => e.entidad === filtroEntidad);

  const accionColor = (a) =>
    a === "crear" ? "var(--pine)" : a === "eliminar" ? "var(--rust)" : "var(--mustard)";

  return (
    <div>
      <div className="op-row-between" style={{ marginBottom: 12 }}>
        <h3 className="op-section-title" style={{ margin: 0 }}>Bitácora de auditoría</h3>
        <select value={filtroEntidad} onChange={(e) => setFiltroEntidad(e.target.value)} style={{ maxWidth: 220 }}>
          {entidades.map((e) => (
            <option key={e} value={e}>{e === "todas" ? "Todas las tablas" : e}</option>
          ))}
        </select>
      </div>

      {error && <div className="op-alert-box"><AlertTriangle size={14} /> {error}</div>}
      {loading ? (
        <p style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>Cargando…</p>
      ) : visibles.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>Sin actividad registrada todavía.</p>
      ) : (
        visibles.map((e) => (
          <div key={e.id} className="op-form-row">
            <div className="op-row-between">
              <div>
                <span className="op-badge" style={{ background: accionColor(e.accion) }}>{e.accion}</span>
                <strong style={{ marginLeft: 8, fontSize: 13.5 }}>{e.entidad}</strong>
              </div>
              <span className="mono" style={{ fontSize: 10.5, color: "var(--ink-soft)" }}>
                {new Date(e.fecha).toLocaleString()}
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------
   Pantalla de autenticación
--------------------------------------------------------------------- */
function AuthScreen({ cssVars, mode, setMode, busy, error, needsProfile, onSignIn, onSignUp, onSignOut }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const [validacion, setValidacion] = useState("");

  const submit = (e) => {
    e.preventDefault();
    setValidacion("");
    const correo = email.trim();
    const clave = password.trim();
    if (!correo || !clave || (mode === "signup" && !nombre.trim())) {
      setValidacion("Completa todos los campos antes de continuar.");
      return;
    }
    if (!correo.includes("@") || !correo.includes(".")) {
      setValidacion("Escribe un correo válido (ej. nombre@correo.com).");
      return;
    }
    if (mode === "signin") onSignIn(correo, clave);
    else onSignUp(correo, clave, nombre.trim());
  };

  return (
    <div className="op-root" style={{ ...cssVars, minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <UnifiedStyles />
      <form className="op-card" style={{ maxWidth: 360, width: "100%" }} onSubmit={submit} noValidate>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
          <ClipboardList size={20} color="var(--pine)" />
          <h1 className="op-display" style={{ fontSize: 19, margin: 0 }}>Operaciones Diarias</h1>
        </div>
        <p style={{ fontSize: 12, color: "var(--ink-soft)", margin: "0 0 16px" }}>
          {needsProfile
            ? "Sesión iniciada, cargando tu perfil…"
            : mode === "signin"
            ? "Inicia sesión con tu cuenta de Talento Canes"
            : "Crea tu cuenta (un administrador te asignará un rol después)"}
        </p>

        {!needsProfile && (
          <>
            {mode === "signup" && (
              <div className="op-field">
                <label>Nombre</label>
                <input value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </div>
            )}
            <div className="op-field">
              <label>Correo</label>
              <input type="text" autoCapitalize="none" autoCorrect="off" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="op-field">
              <label>Contraseña</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>

            {validacion && <div className="op-error">{validacion}</div>}
            {error && <div className="op-error">{error}</div>}

            <button type="submit" className="op-btn-primary" style={{ width: "100%", justifyContent: "center", marginTop: 10 }} disabled={busy}>
              {busy ? "Procesando…" : mode === "signin" ? "Entrar" : "Crear cuenta"}
            </button>

            <button
              type="button"
              className="op-link-btn"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              style={{ marginTop: 10 }}
            >
              {mode === "signin" ? "¿Nuevo en el equipo? Crea tu cuenta" : "¿Ya tienes cuenta? Inicia sesión"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

/* ---------------------------------------------------------------------
   Panel de administración (Fase 1)
--------------------------------------------------------------------- */

function UnifiedStyles() {
  return (
    <style>{`
      @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');
      .op-root { font-family: 'Inter', sans-serif; color: var(--ink); background: var(--paper); min-height: 100vh; }
      .op-root *, .op-root *::before, .op-root *::after { box-sizing: border-box; }
      .op-display { font-family: 'Fraunces', serif; }
      .mono { font-family: 'JetBrains Mono', monospace; }
      .op-shell { max-width: 900px; margin: 0 auto; padding: 22px 18px 60px; }
      .op-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; flex-wrap: wrap; gap: 10px; }
      .op-header-left { display: flex; align-items: center; gap: 10px; }
      .op-header-right { display: flex; align-items: center; gap: 8px; }
      .op-session-pill {
        display: flex; align-items: center; gap: 6px; background: var(--card);
        border: 1px solid var(--line); border-radius: 20px; padding: 5px 12px; font-size: 12px; font-weight: 600;
      }
      .op-nav { display: flex; gap: 8px; align-items: center; margin-bottom: 18px; flex-wrap: wrap; }
      .op-tab {
        display: flex; align-items: center; gap: 6px; border: 1px solid var(--line); background: var(--card);
        color: var(--ink-soft); font-size: 13px; font-weight: 600; padding: 8px 14px; border-radius: 8px; cursor: pointer;
      }
      .op-tab.active { background: var(--pine); color: #F7F3E8; border-color: var(--pine); }
      .op-date-picker { display: flex; align-items: center; gap: 6px; margin-left: auto; background: var(--card); border: 1px solid var(--line); border-radius: 8px; padding: 6px 10px; }
      .op-date-picker input { border: none; background: transparent; font-size: 13px; font-family: 'Inter', sans-serif; color: var(--ink); }
      .op-card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 16px; margin-bottom: 16px; }
      .op-section-title { font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--ink-soft); font-weight: 700; }
      .op-row-between { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
      .op-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
      .op-field { display: flex; flex-direction: column; gap: 4px; }
      .op-field.full { grid-column: 1/-1; }
      .op-field label { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; color: var(--ink-soft); }
      .op-field input, .op-field select, .op-field textarea {
        border: 1px solid var(--line); border-radius: 7px; padding: 8px 10px; font-size: 13.5px; font-family: 'Inter', sans-serif; background: #FBF9F2; color: var(--ink);
      }
      .op-textarea { border: 1px solid var(--line); border-radius: 7px; padding: 8px 10px; font-size: 13px; font-family: 'Inter', sans-serif; background: #FBF9F2; min-height: 50px; width: 100%; }
      .op-form-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
      .op-btn-primary { display: inline-flex; align-items: center; gap: 6px; background: var(--pine); color: #F7F3E8; border: none; border-radius: 8px; padding: 9px 14px; font-size: 13px; font-weight: 700; cursor: pointer; }
      .op-btn-secondary { display: inline-flex; align-items: center; gap: 6px; background: transparent; border: 1px solid var(--line); color: var(--ink); border-radius: 8px; padding: 9px 14px; font-size: 13px; font-weight: 700; cursor: pointer; }
      .op-link-btn { background: none; border: none; color: var(--pine); font-size: 12.5px; font-weight: 600; cursor: pointer; text-decoration: underline; }
      .op-icon-btn { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--line); background: var(--card); border-radius: 7px; padding: 6px 10px; font-size: 12px; font-weight: 600; cursor: pointer; color: var(--ink); }
      .op-mini-btn { border: none; background: transparent; cursor: pointer; color: var(--ink-soft); padding: 4px; border-radius: 5px; display: flex; }
      .op-mini-btn:hover { background: var(--paper-deep); color: var(--ink); }
      .op-mini-btn-text { border: none; background: transparent; cursor: pointer; color: var(--pine); font-size: 12px; font-weight: 700; display: flex; align-items: center; gap: 4px; }
      .op-error { font-size: 12px; color: var(--rust); margin-top: 6px; }
      .op-alert-box { display: flex; align-items: center; gap: 8px; background: #FBEDE7; border: 1px solid var(--rust); color: var(--rust); border-radius: 8px; padding: 10px 12px; font-size: 12.5px; margin-bottom: 14px; }
      .op-badge { display: inline-flex; align-items: center; font-size: 10.5px; font-weight: 700; padding: 3px 8px; border-radius: 20px; color: #F7F3E8; white-space: nowrap; }
      .op-form-row { border: 1px solid var(--line); background: var(--card); border-radius: 10px; padding: 10px 12px; margin-bottom: 10px; }
      .op-form-row.inactive { opacity: 0.55; }
      .op-form-row-top { display: flex; align-items: center; gap: 8px; }
      .op-confirm-box { background: #FBEDE7; border: 1px solid var(--rust); border-radius: 8px; padding: 8px 10px; font-size: 12px; display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 8px; }
      .op-confirm-yes { background: var(--rust); color: white; border: none; border-radius: 6px; padding: 5px 10px; font-size: 11.5px; font-weight: 700; cursor: pointer; }
      .op-confirm-no { background: white; border: 1px solid var(--line); border-radius: 6px; padding: 5px 10px; font-size: 11.5px; font-weight: 700; cursor: pointer; }
      .op-tareas-panel { margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--line); }
      .op-tarea-row { display: flex; align-items: center; gap: 8px; background: var(--paper); border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; margin-bottom: 6px; flex-wrap: wrap; }
      .op-tarea-row.inactive { opacity: 0.5; }
      .op-tarea-hoy-row { border: 1px solid var(--line); border-radius: 9px; padding: 10px 12px; margin-bottom: 8px; background: var(--paper); }
      .op-estado-tag { font-size: 10.5px; font-weight: 700; padding: 3px 9px; border-radius: 20px; text-transform: uppercase; letter-spacing: 0.03em; }
      .op-estado-tag.pendiente { background: #E4DBC4; color: var(--ink-soft); }
      .op-estado-tag.en_proceso { background: var(--mustard); color: #F7F3E8; }
      .op-estado-tag.finalizada { background: var(--pine); color: #F7F3E8; }
      .op-state-btn { border: 1px solid var(--line); background: #FBF9F2; color: var(--ink); font-size: 12px; font-weight: 600; padding: 6px 10px; border-radius: 7px; cursor: pointer; display: flex; align-items: center; gap: 4px; }
      .op-state-btn.active { background: var(--mustard); color: #F7F3E8; border-color: var(--mustard); }
      .op-state-btn.ok.active { background: var(--pine); border-color: var(--pine); }
      .op-progress-track { height: 8px; background: var(--paper-deep); border-radius: 6px; overflow: hidden; }
      .op-progress-fill { height: 100%; border-radius: 6px; transition: width 0.2s ease; }
      .op-range-tabs { display: flex; gap: 6px; margin-bottom: 14px; flex-wrap: wrap; }
      .op-range-tab { border: 1px solid var(--line); background: var(--card); color: var(--ink-soft); font-size: 12.5px; font-weight: 600; padding: 6px 12px; border-radius: 20px; cursor: pointer; }
      .op-range-tab.active { background: var(--ink); color: var(--paper); border-color: var(--ink); }
      .op-resumen-card { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
      .op-resumen-numero { font-family: 'Fraunces', serif; font-size: 40px; font-weight: 700; line-height: 1; margin-top: 4px; }
      .op-serie { display: flex; align-items: flex-end; gap: 6px; height: 110px; padding-top: 6px; overflow-x: auto; }
      .op-serie-col { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 18px; height: 100%; justify-content: flex-end; }
      .op-serie-bar-track { width: 14px; height: 84px; display: flex; align-items: flex-end; background: var(--paper-deep); border-radius: 4px; overflow: hidden; }
      .op-serie-bar-fill { width: 100%; border-radius: 4px 4px 0 0; transition: height 0.2s ease; }
      .op-serie-label { font-size: 9.5px; color: var(--ink-soft); }
      .op-barra-row { display: flex; align-items: center; gap: 10px; margin-bottom: 9px; }
      .op-barra-nombre { font-size: 12.5px; font-weight: 600; width: 130px; flex-shrink: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .op-barra-pct { font-size: 12px; font-weight: 700; width: 38px; text-align: right; flex-shrink: 0; }
      .op-incumplida-row { display: flex; align-items: center; gap: 10px; padding: 7px 0; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
      .op-incumplida-row:last-child { border-bottom: none; }
      .op-justificacion-row { border: 1px solid var(--line); background: var(--paper); border-radius: 9px; padding: 10px 12px; margin-bottom: 8px; }
      .op-alerta-row { display: flex; align-items: center; gap: 10px; border: 1px solid var(--line); background: var(--paper); border-radius: 9px; padding: 10px 12px; margin-bottom: 8px; }
      .op-alerta-row.atendida { opacity: 0.6; }
      .op-plantillas-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 12px; }
      .op-plantilla-card { border: 1px solid var(--line); background: var(--paper); border-radius: 10px; padding: 12px; display: flex; flex-direction: column; }

      .op-avatar { width: 34px; height: 34px; border-radius: 50%; object-fit: cover; border: 1px solid var(--line); }
      .op-avatar-placeholder { display: flex; align-items: center; justify-content: center; background: var(--paper-deep); color: var(--ink-soft); font-weight: 700; font-size: 14px; }
      .op-matriz { border-collapse: collapse; width: 100%; font-size: 12.5px; }
      .op-matriz th, .op-matriz td { border: 1px solid var(--line); padding: 6px 8px; text-align: left; }
      .op-matriz th { background: var(--paper-deep); font-size: 11px; text-transform: uppercase; letter-spacing: 0.02em; color: var(--ink-soft); }
      .op-nav-seccion { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 5px; display: inline-flex; gap: 4px; margin-bottom: 20px; }
      .op-tab-seccion { border: none; background: transparent; }
      .op-tab-seccion.active { background: var(--ink); color: var(--paper); }
      .op-modo-activo { background: var(--pine) !important; color: #F7F3E8 !important; border-color: var(--pine) !important; }
      @media (max-width: 640px) {
        .op-shell { padding: 16px 12px 50px; }
        .op-form-grid { grid-template-columns: 1fr; }
        .op-header { flex-direction: column; align-items: flex-start; }
        .op-header-right { width: 100%; justify-content: space-between; }
        .op-nav { width: 100%; }
        .op-date-picker { margin-left: 0; }
        .op-tab { flex: 1; justify-content: center; }
        .op-barra-nombre { width: 90px; font-size: 11.5px; }
        .op-resumen-card { flex-direction: column; align-items: flex-start; }
      }
    `}</style>
  );
}

