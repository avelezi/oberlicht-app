import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { supabase } from './supabase';
import { useAuth } from './auth';

// Registro de uso para la «Torre de control» (solo lo ve Dirección).
// Cada visita es una sesión: empieza al abrir la plataforma y termina tras 30 minutos sin actividad.
// Se registra qué pantalla se abre, cada acción guardada, cada pregunta al copiloto y cada uso de IA.
// Nunca bloquea ni muestra errores: si falla, la app sigue igual.

export type TipoUso = 'pantalla' | 'accion' | 'copiloto' | 'ia';

/** Nombre legible de cada pantalla (por ruta). Agrega aquí las pantallas nuevas. */
export const PANTALLAS: Record<string, string> = {
  '/': 'Inicio', '/entrada': 'Registrar entrada', '/socios': 'Socios y familias', '/familias': 'Ficha de familia',
  '/niveles': 'Niveles y grupos', '/grupos': 'Grupo', '/clases': 'Horario de clases', '/asistencia': 'Pasar lista',
  '/reservas': 'Reservas', '/cobros': 'Cobros', '/facturacion': 'Facturación (CFDI)', '/planes': 'Planes y precios',
  '/reportes': 'Reportes', '/analiticas': 'Analíticas', '/avisos': 'Avisos', '/personal': 'Personal y permisos',
  '/configuracion': 'Configuración', '/venta': 'Punto de venta', '/productos': 'Productos e inventario',
  '/cupones': 'Promociones, referidos y puntos', '/privadas': 'Clases privadas', '/casilleros': 'Casilleros',
  '/recordatorios': 'Recordatorios', '/evaluar': 'Evaluar habilidades', '/prospectos': 'Prospectos y pruebas',
  '/retencion': 'Retención', '/encuestas': 'Satisfacción (encuestas)', '/flujo': 'Flujo de caja y pagos',
  '/finanzas': 'Finanzas y contabilidad', '/mantenimiento': 'Mantenimiento', '/mis-clases': 'Clases e inscripciones',
  '/mis-pagos': 'Pagos y facturas', '/mi-cuenta': 'Mi familia', '/progreso': 'Mi progreso y retos',
  '/progreso-club': 'Progreso y retos', '/rutinas': 'Rutinas con IA', '/biblioteca': 'Biblioteca de ejercicios',
  '/programas': 'Programas por ciclo', '/eventos': 'Eventos y competencias', '/escuela-coaches': 'Escuela de coaches',
  '/en-casa': 'En casa y eventos', '/manual': 'Manual de uso', '/instalar': 'Instalar la app', '/boleta': 'Boleta',
  '/certificado': 'Certificado', '/torre-control': 'Torre de control',
};

/** Ruta base (sin ids) y nombre de pantalla: /familias/8f3… → «Ficha de familia». */
export function pantallaDe(path: string): { ruta: string; nombre: string } {
  if (PANTALLAS[path]) return { ruta: path, nombre: PANTALLAS[path] };
  const base = '/' + (path.split('/')[1] ?? '');
  return { ruta: base, nombre: PANTALLAS[base] ?? base };
}

const KEY = 'ob_uso_sesion';
const VENCE_MS = 30 * 60 * 1000;
let iniciando: Promise<string | null> | null = null;

function leer(): { id: string; t: number } | null {
  try { const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); return v && Date.now() - v.t < VENCE_MS ? v : null; } catch { return null; }
}
function guardar(id: string) { try { sessionStorage.setItem(KEY, JSON.stringify({ id, t: Date.now() })); } catch { /* sin almacenamiento */ } }
function olvidar() { try { sessionStorage.removeItem(KEY); } catch { /* nada */ } }

/** Celular, tableta o computadora; sistema; navegador; ¿abierta como app instalada? */
export function dispositivo() {
  const ua = navigator.userAgent;
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const tablet = iPad || (/Android/.test(ua) && !/Mobile/.test(ua));
  const movil = !tablet && /iPhone|iPod|Android.*Mobile|Mobile/.test(ua);
  const os = iPad ? 'iPadOS' : /iPhone|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows'
    : /Mac OS X|Macintosh/.test(ua) ? 'macOS' : /CrOS/.test(ua) ? 'ChromeOS' : /Linux/.test(ua) ? 'Linux' : 'Otro';
  const br = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /SamsungBrowser/.test(ua) ? 'Samsung'
    : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'Otro';
  const instalada = window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return { device: movil ? 'celular' : tablet ? 'tableta' : 'computadora', os, browser: br, installed: !!instalada };
}

async function sesion(nueva = false): Promise<string | null> {
  if (!nueva) { const s = leer(); if (s) return s.id; }
  if (!iniciando) {
    const d = dispositivo();
    iniciando = (async () => {
      const { data } = await supabase.rpc('uso_iniciar', { p_device: d.device, p_os: d.os, p_browser: d.browser, p_installed: d.installed });
      const id = (data as string | null) ?? null;
      if (id) guardar(id);
      return id;
    })().catch(() => null).finally(() => { iniciando = null; });
  }
  return iniciando;
}

/**
 * Registra algo en la Torre de control. Úsalo desde cualquier parte:
 *   registrarUso('copiloto', '¿Cuánto cobramos hoy?')  · cada pregunta al copiloto
 *   registrarUso('accion', 'Pago registrado')           · algo que se guardó
 *   registrarUso('ia', 'Rutina generada con IA')        · uso de inteligencia artificial
 */
export async function registrarUso(tipo: TipoUso, detalle?: string | null, path: string = window.location.pathname) {
  try {
    const p = pantallaDe(path);
    let id = await sesion();
    if (!id) return;
    const args = { p_kind: tipo, p_path: p.ruta, p_screen: p.nombre, p_detail: detalle ?? null };
    let { data } = await supabase.rpc('uso_evento', { p_session: id, ...args });
    if (data === false) { // la sesión venció: abre otra y vuelve a intentar
      olvidar();
      id = await sesion(true);
      if (!id) return;
      ({ data } = await supabase.rpc('uso_evento', { p_session: id, ...args }));
    }
    if (data) guardar(id);
  } catch { /* el registro de uso nunca interrumpe */ }
}

/** Va en el marco de la app: registra cada pantalla abierta y mantiene viva la sesión mientras se ve. */
export function useRegistrarUso() {
  const { profile } = useAuth();
  const loc = useLocation();
  useEffect(() => {
    if (profile?.id) registrarUso('pantalla', null, loc.pathname);
  }, [profile?.id, loc.pathname]);
  useEffect(() => {
    if (!profile?.id) return;
    const latido = () => {
      if (document.visibilityState !== 'visible') return;
      const s = leer();
      if (s) supabase.rpc('uso_latido', { p_session: s.id }).then(({ data }) => { if (data) guardar(s.id); else olvidar(); }, () => undefined);
    };
    const t = window.setInterval(latido, 60_000);
    document.addEventListener('visibilitychange', latido);
    return () => { window.clearInterval(t); document.removeEventListener('visibilitychange', latido); };
  }, [profile?.id]);
}
