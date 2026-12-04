import { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { BookOpenCheck, ChevronLeft, ChevronRight, LayoutGrid, LogOut } from 'lucide-react';
import { AppShell, Avatar, BottomTabs, Sheet } from '@/design-system';
import logoOscuro from '@/design-system/assets/oberlicht-logo-fondo-oscuro.png';
import { useAuth, ROLE_NAME, deptName } from '@/lib/auth';
import { activoPara, entradasFor, navFor, tabsFor, type Entrada } from '@/lib/nav';
import { NavIcon } from './Icon';
import { rutinaDiaria } from '@/lib/escuela';
import { Creditos, InstallButton, ManualButton, ThemePicker, ThemeToggle, ThemedLogo } from './AppControls';
import { GuiaFlotante } from './GuiaFlotante';
import { CopilotoBarra, CopilotoBoton, CopilotoProvider } from './Copiloto';
import { useRegistrarUso } from '@/lib/uso';

/** Marco de la plataforma: menú por rol/departamento; en celular, barra de marca arriba y pestañas abajo. */
export function Layout() {
  const { profile, departments, allDepartments, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [more, setMore] = useState(false);
  useRegistrarUso(); // Torre de control: pantallas abiertas y tiempo de uso
  // Al cambiar de pantalla: cerrar «Más» y volver arriba, como en una app.
  useEffect(() => { setMore(false); window.scrollTo(0, 0); }, [loc.pathname]);
  // Ofertas de lugar, vencimientos y acciones de retención (como máximo una vez por hora)
  useEffect(() => { if (profile?.id) rutinaDiaria().catch(() => undefined); }, [profile?.id, loc.pathname]);
  if (!profile) return null;
  const groups = navFor(profile.role, departments);
  const entradas = entradasFor(profile.role, departments);
  const tabs = tabsFor(profile.role, entradas);
  const { entrada, pagina } = activoPara(loc.pathname, entradas);
  const activeId = loc.pathname === '/manual' ? 'manual' : entrada?.id ?? 'inicio';
  const isSubpage = !entradas.some((e) => e.paginas.some((p) => p.href === loc.pathname)) && loc.pathname !== '/manual';
  const inTabs = tabs.some((t) => t.id === activeId);
  const areaNames = departments
    .filter((d) => !['direccion', 'administracion', 'recepcion'].includes(d))
    .map((d) => deptName(allDepartments, d));
  const name = profile.full_name || profile.email || '?';
  const roleLine = `${ROLE_NAME[profile.role]}${areaNames.length ? ` · ${areaNames.join(', ')}` : ''}`;

  return (
    <CopilotoProvider>
    <AppShell
      groups={groups}
      activeId={activeId}
      renderIcon={(n) => <NavIcon name={n} />}
      onNavigate={(href) => nav(href)}
      logo={<img src={logoOscuro} alt="Oberlicht" className="h-14 w-auto" />}
      footer={
        <button onClick={signOut} className="flex min-h-control w-full items-center gap-3 rounded-md px-3 text-base font-medium text-sidebar-fg hover:bg-white/5 hover:text-white">
          <LogOut className="h-5 w-5" aria-hidden /> Cerrar sesión
        </button>
      }
      mobileTopbar={
        <>
          {isSubpage ? (
            <button onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))} aria-label="Regresar"
              className="-ml-1 flex h-11 items-center gap-0.5 rounded-full pl-1 pr-3 text-[15px] font-semibold text-white/90 active:bg-white/10">
              <ChevronLeft className="h-6 w-6" aria-hidden /> Regresar
            </button>
          ) : (
            <img src={logoOscuro} alt="Oberlicht" className="ml-1 h-9 w-auto" />
          )}
          <div className="flex-1" />
          <CopilotoBoton />
          <button onClick={() => setMore(true)} aria-label="Mi cuenta y menú" className="rounded-full p-1 active:bg-white/10">
            <Avatar name={name} size={34} />
          </button>
        </>
      }
      bottomNav={
        <BottomTabs
          activeId={inTabs && !more ? activeId : 'mas'}
          onNavigate={(href) => nav(href)}
          items={[
            ...tabs.map((t) => ({ id: t.id, label: t.corto, href: t.href, icon: <NavIcon name={t.icon} /> })),
            { id: 'mas', label: 'Más', icon: <LayoutGrid className="h-5 w-5" aria-hidden />, onClick: () => setMore(true) },
          ]}
        />
      }
      topbar={
        <div className="flex w-full items-center justify-end gap-2 sm:gap-3">
          <div className="flex flex-1"><CopilotoBarra /></div>
          <button onClick={() => nav('/manual')} title="Manual de uso" aria-label="Manual de uso"
            className="inline-flex min-h-control items-center gap-2 rounded-md px-3 text-base font-semibold text-fg-muted hover:bg-surface-sunken hover:text-fg">
            <BookOpenCheck className="h-5 w-5" aria-hidden /> <span className="hidden xl:inline">Manual</span>
          </button>
          <InstallButton compact />
          <ThemeToggle />
          <div className="hidden text-right sm:block">
            <p className="text-base font-semibold leading-tight">{name}</p>
            <p className="text-sm text-fg-muted">{roleLine}</p>
          </div>
          <Avatar name={name} />
        </div>
      }
    >
      <div key={loc.pathname} className="ob-page mx-auto max-w-7xl">
        {entrada && entrada.paginas.length > 1 && <ModuloTabs entrada={entrada} activa={pagina?.id} onIr={(h) => nav(h)} />}
        <Outlet />
        <Creditos className="mt-6" />
      </div>
      <GuiaFlotante />
      <Sheet open={more} onClose={() => setMore(false)} title="Menú">
        <div className="mb-4 flex items-center gap-3 rounded-xl bg-surface p-3 shadow-xs">
          <Avatar name={name} size={48} />
          <div className="min-w-0">
            <p className="truncate text-base font-bold">{name}</p>
            <p className="truncate text-sm text-fg-muted">{roleLine}</p>
          </div>
        </div>
        {entradas.filter((e) => e.paginas.length === 1).length > 0 && (
          <ListaMenu titulo={undefined} paginas={entradas.filter((e) => e.paginas.length === 1).map((e) => e.paginas[0]!)} activa={pagina?.id} onIr={(h) => nav(h)} />
        )}
        {entradas.filter((e) => e.paginas.length > 1).map((e) => (
          <ListaMenu key={e.id} titulo={e.label} paginas={e.paginas} activa={pagina?.id} onIr={(h) => nav(h)} />
        ))}
        <section className="mb-4">
          <h3 className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">Tema</h3>
          <ThemePicker />
        </section>
        <div className="grid gap-2">
          <ManualButton block />
          <InstallButton />
          <button onClick={signOut} className="flex min-h-control w-full items-center justify-center gap-2 rounded-md border border-border-strong bg-surface text-base font-semibold text-danger-700">
            <LogOut className="h-5 w-5" aria-hidden /> Cerrar sesión
          </button>
        </div>
      </Sheet>
    </AppShell>
    </CopilotoProvider>
  );
}

/** Pestañas internas de un módulo: las pantallas del módulo, una al lado de otra (se desplazan en celular). */
function ModuloTabs({ entrada, activa, onIr }: { entrada: Entrada; activa?: string; onIr: (href: string) => void }) {
  // En celular, la pestaña activa siempre queda a la vista
  useEffect(() => { document.querySelector('[data-tab-activa="1"]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [activa]);
  return (
    <nav aria-label={`Pantallas de ${entrada.label}`} className="-mx-4 mb-4 flex items-center gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <span className="hidden shrink-0 text-xs font-bold uppercase tracking-wider text-fg-muted lg:block">{entrada.label}</span>
      <ul className="flex w-max gap-1 rounded-full bg-surface-sunken p-1">
        {entrada.paginas.map((p) => {
          const on = p.id === activa;
          return (
            <li key={p.id}>
              <a href={p.href} title={p.label} data-tab-activa={on ? '1' : undefined} onClick={(e) => { e.preventDefault(); onIr(p.href); }} aria-current={on ? 'page' : undefined}
                className={`flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-full px-3.5 text-[15px] font-semibold transition-colors ${on ? 'bg-surface text-primary shadow-xs ring-1 ring-border' : 'text-fg-muted hover:text-fg'}`}>
                <NavIcon name={p.icon} /> {p.corto}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ListaMenu({ titulo, paginas, activa, onIr }: { titulo?: string; paginas: { id: string; label: string; icon: string; href: string }[]; activa?: string; onIr: (href: string) => void }) {
  return (
    <section className="mb-4">
      {titulo && <h3 className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wider text-fg-muted">{titulo}</h3>}
      <ul className="overflow-hidden rounded-xl bg-surface shadow-xs">
        {paginas.map((it) => {
          const active = it.id === activa;
          return (
            <li key={it.id} className="border-b border-border last:border-0">
              <button onClick={() => onIr(it.href)} aria-current={active ? 'page' : undefined}
                className={`flex min-h-[52px] w-full items-center gap-3 px-3 text-left text-base font-medium active:bg-surface-sunken ${active ? 'text-primary' : 'text-fg'}`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${active ? 'bg-primary text-primary-fg' : 'bg-primary-soft text-primary'}`}><NavIcon name={it.icon} /></span>
                <span className="flex-1">{it.label}</span>
                <ChevronRight className="h-4 w-4 text-fg-subtle" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FullPageMessage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-bg p-6">
      <div className="w-full max-w-lg rounded-xl border border-border bg-surface p-8 shadow-md">
        <div className="mb-6"><ThemedLogo className="mx-auto h-14 w-auto" /></div>
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <div className="mt-3 text-base text-fg-muted">{children}</div>
        <Creditos className="mt-4 pb-0" />
      </div>
    </div>
  );
}
