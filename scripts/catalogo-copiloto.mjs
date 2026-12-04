// Genera el catálogo que el copiloto conoce: tablas (columnas) y funciones de negocio (RPC) a partir de las
// migraciones de Supabase. Así el copiloto puede operar TODO lo que la plataforma hace sin navegar menús.
// Uso: node scripts/catalogo-copiloto.mjs  → escribe supabase/functions/copiloto/catalogo.ts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIR = 'supabase/migrations';
const files = readdirSync(DIR).filter((f) => f.endsWith('.sql')).sort();

const tablas = new Map(); // nombre -> Map(col -> tipo)
const vistas = new Map(); // nombre -> descripcion
const funciones = new Map(); // nombre -> {args, returns, lectura, desc}

const limpiaTipo = (t) => t.replace(/\s+(not null|primary key|unique|default .*|references .*|check .*|generated .*)$/i, '').trim();

for (const f of files) {
  const sql = readFileSync(join(DIR, f), 'utf8');
  const lines = sql.split('\n');

  // Tablas
  for (const m of sql.matchAll(/create table (?:if not exists )?public\.([a-z_0-9]+)\s*\(([\s\S]*?)\n\);/gi)) {
    const cols = new Map();
    for (const raw of m[2].split('\n')) {
      const l = raw.replace(/--.*$/, '').trim().replace(/,$/, '');
      const cm = l.match(/^([a-z_][a-z_0-9]*)\s+([a-z][a-z0-9_ ()[\],.]*?)(\s|$)/i);
      if (!cm) continue;
      if (/^(primary|unique|constraint|check|foreign|exclude)$/i.test(cm[1])) continue;
      let tipo = l.slice(cm[1].length).trim();
      tipo = tipo.split(/\s+(?:not null|null|primary key|unique|default|references|check|generated|constraint)\b/i)[0].trim();
      const extra = /references public\.([a-z_]+)/i.exec(l);
      const enumChk = /check\s*\(\s*[a-z_]+\s+in\s*\(([^)]*)\)/i.exec(l);
      cols.set(cm[1], tipo + (extra ? `→${extra[1]}` : '') + (enumChk ? ` {${enumChk[1].replace(/'/g, '').replace(/\s+/g, '')}}` : ''));
    }
    tablas.set(m[1], cols);
  }
  for (const m of sql.matchAll(/alter table (?:only )?public\.([a-z_0-9]+)\s+add column (?:if not exists )?([a-z_0-9]+)\s+([a-z0-9_ .]+(?:\([^)]*\))?[^,;\n]*)/gi)) {
    const t = tablas.get(m[1]) ?? new Map();
    t.set(m[2], limpiaTipo(m[3]).split(/\s+(?:not null|null|primary key|unique|default|references|check|generated|constraint)\b/i)[0].trim());
    tablas.set(m[1], t);
  }
  for (const m of sql.matchAll(/create (?:or replace )?view public\.([a-z_0-9]+)/gi)) vistas.set(m[1], '');

  // Funciones
  for (let i = 0; i < lines.length; i++) {
    const hm = lines[i].match(/^create or replace function public\.([a-z_0-9]+)\s*\(/i);
    if (!hm) continue;
    let head = '';
    let j = i;
    while (j < lines.length && !/\bas\s+\$/i.test(lines[j])) { head += lines[j] + ' '; j++; }
    head += (lines[j] ?? '');
    const argsM = head.match(/\(([\s\S]*?)\)\s*returns/i);
    const retM = head.match(/returns\s+([\s\S]*?)\s+(language|as|security|stable|immutable|volatile|set)\b/i);
    if (!argsM) continue;
    const args = argsM[1].replace(/\s+/g, ' ').trim();
    if (/trigger/i.test(retM?.[1] ?? '')) continue; // funciones de trigger: no son para llamar
    const lectura = /\b(stable|immutable)\b/i.test(head);
    // Descripción: comentarios -- justo arriba
    const desc = [];
    for (let k = i - 1; k >= 0 && k >= i - 4; k--) {
      const c = lines[k].trim();
      if (c.startsWith('--')) { const d = c.replace(/^-+\s*/, '').replace(/[─━═]+/g, '').trim(); if (d) desc.unshift(d); }
      else if (c === '') { if (desc.length) break; } else break;
    }
    funciones.set(hm[1], { args, returns: (retM?.[1] ?? '').replace(/\s+/g, ' ').trim(), lectura, desc: desc.join(' ').slice(0, 220) });
  }
}

// Funciones internas que el copiloto no debe ofrecer
const OCULTAS = /^(handle_|set_updated|touch_|is_|has_|my_|current_|tg_|trg_|_|can_|imp_|puede_|age_at$|cargo_tipo$|dia_iso$|fin_rubro_ingreso$|fin_area_compra$|group_department$|level_department$|member_in_my_departments$|setting$|siguiente_fecha$|family_is_blocked$|forma_coaches$|vender$|rutina_diaria$|importar_|copiloto_|uso_)/;
const lineasTablas = [...tablas.entries()].sort().map(([t, cols]) => `${t}(${[...cols.entries()].map(([c, ty]) => `${c} ${ty}`).join(', ')})`);
const lineasVistas = [...vistas.keys()].sort();
const lect = [];
const escr = [];
for (const [n, f] of [...funciones.entries()].sort()) {
  if (OCULTAS.test(n)) continue;
  const l = `${n}(${f.args}) → ${f.returns}${f.desc ? ` — ${f.desc}` : ''}`;
  (f.lectura ? lect : escr).push(l);
}
const lecturaNombres = [...funciones.entries()].filter(([n, f]) => f.lectura && !OCULTAS.test(n)).map(([n]) => n).sort();

const out = `// ARCHIVO GENERADO por scripts/catalogo-copiloto.mjs a partir de supabase/migrations. No editar a mano.
export const TABLAS = ${JSON.stringify(lineasTablas.join('\n'))};
export const VISTAS = ${JSON.stringify(lineasVistas.join(', '))};
export const FUNCIONES_LECTURA = ${JSON.stringify(lect.join('\n'))};
export const FUNCIONES_ACCION = ${JSON.stringify(escr.join('\n'))};
export const NOMBRES_LECTURA: string[] = ${JSON.stringify(lecturaNombres)};
`;
writeFileSync('supabase/functions/copiloto/catalogo.ts', out);
// Copia ligera para la app: qué funciones son de solo lectura (se ejecutan sin pedir confirmación)
writeFileSync('src/lib/copiloto-lectura.ts', `// ARCHIVO GENERADO por scripts/catalogo-copiloto.mjs. No editar a mano.\nexport const FUNCIONES_LECTURA = new Set<string>(${JSON.stringify(lecturaNombres)});\nexport const TABLAS_CONOCIDAS = new Set<string>(${JSON.stringify([...tablas.keys(), ...vistas.keys()].sort())});\n`);
console.log(`Tablas ${tablas.size}, vistas ${vistas.size}, funciones lectura ${lect.length}, acción ${escr.length}; ~${Math.round(out.length / 4)} tokens`);
