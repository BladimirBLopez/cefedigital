import Link from "next/link";
import { sql } from "@/lib/db";
import { asegurarEsquema } from "@/lib/esquema";
import { FiClock, FiBell, FiTrendingUp, FiPackage, FiArrowRight, FiZap } from "react-icons/fi";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resumen" };

const bs = (n) => "Bs " + Number(n || 0).toFixed(2);

const ESTADO_ESTILO = {
  pendiente: "bg-amber-50 text-amber-700",
  pagado: "bg-blue-50 text-electrico",
  entregado: "bg-emerald-50 text-esmeralda",
  cancelado: "bg-neutral-100 text-neutral-500",
};

export default async function Resumen() {
  await asegurarEsquema();
  const [r] = await sql`
    with v as (
      select id, total,
        (coalesce(pagado_en::timestamptz, creado_en) at time zone 'America/La_Paz')::date as dia
      from pedidos where estado in ('pagado', 'entregado')
    ), h as (select (now() at time zone 'America/La_Paz')::date as d)
    select
      (select count(distinct coalesce('j'||central_one_family_id,'p'||id))::int from productos where activo) as productos,
      (select count(*)::int from pedidos where estado = 'pendiente') as pendientes,
      (select count(*)::int from pedidos where estado = 'pagado') as por_entregar,
      (select coalesce(sum(total), 0)::float from v, h where v.dia = h.d) as hoy,
      (select coalesce(sum(total), 0)::float from v, h where v.dia >= h.d - 6) as semana,
      (select coalesce(sum(total), 0)::float from v, h where v.dia >= date_trunc('month', h.d::timestamp)::date) as mes,
      (select coalesce(sum(pi.cantidad * (pi.precio_unit - pi.costo_unit)), 0)::float
         from pedido_items pi join v on v.id = pi.pedido_id, h
         where pi.costo_unit is not null and v.dia >= date_trunc('month', h.d::timestamp)::date) as ganancia_mes,
      (select count(*)::int from pedido_items pi join pedidos pe on pe.id = pi.pedido_id
         where pe.estado = 'entregado' and pi.vence_en is not null and pi.avisado_en is null
           and pi.vence_en < now() + interval '2 days' and pi.vence_en > now() - interval '15 days') as por_avisar`;

  const ultimos = await sql`
    select p.codigo, p.total::float as total, p.estado, p.creado_en, c.nombre,
      (select string_agg(pr.nombre, ', ')
       from pedido_items pi join productos pr on pr.id = pi.producto_id
       where pi.pedido_id = p.id) as productos
    from pedidos p join clientes c on c.id = p.cliente_id
    order by p.id desc limit 5`;

  const ahora = new Date().toLocaleDateString("es-BO", {
    timeZone: "America/La_Paz",
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const totalAcciones = r.por_entregar + r.pendientes + r.por_avisar;

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-marino">Panel</h1>
        <p className="text-sm text-neutral-400 capitalize mt-0.5">{ahora}</p>
      </div>

      {totalAcciones > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
            Requieren tu atencion
          </h2>

          {r.por_entregar > 0 && (
            <Link href="/admin/pedidos?estado=pagado" className="flex items-center gap-3 rounded-2xl bg-rose-50 p-4 ring-1 ring-inset ring-rose-200">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100">
                <FiZap className="w-5 h-5 text-rose-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-rose-700">{r.por_entregar} pagado{r.por_entregar > 1 ? "s" : ""} sin entregar</p>
                <p className="text-xs text-rose-600/70">Enviar credenciales o procesar recarga</p>
              </div>
              <FiArrowRight className="w-4 h-4 text-rose-400 shrink-0" />
            </Link>
          )}

          {r.pendientes > 0 && (
            <Link href="/admin/pedidos?estado=pendiente" className="flex items-center gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-200">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100">
                <FiClock className="w-5 h-5 text-amber-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-amber-700">{r.pendientes} esperando pago</p>
                <p className="text-xs text-amber-600/70">Confirmar cuando envien comprobante</p>
              </div>
              <FiArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
            </Link>
          )}

          {r.por_avisar > 0 && (
            <Link href="/admin/vencimientos" className="flex items-center gap-3 rounded-2xl bg-orange-50 p-4 ring-1 ring-inset ring-orange-200">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-100">
                <FiBell className="w-5 h-5 text-orange-600" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-orange-700">{r.por_avisar} por vencer</p>
                <p className="text-xs text-orange-600/70">Avisar por WhatsApp para renovar</p>
              </div>
              <FiArrowRight className="w-4 h-4 text-orange-400 shrink-0" />
            </Link>
          )}
        </section>
      )}

      {totalAcciones === 0 && (
        <div className="rounded-2xl bg-emerald-50 ring-1 ring-inset ring-emerald-200 p-5 text-center">
          <p className="text-sm font-medium text-emerald-700">Todo al dia</p>
          <p className="text-xs text-emerald-600/70 mt-1">No tienes pedidos ni servicios pendientes</p>
        </div>
      )}

      <section>
        <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
          Ventas cobradas
        </h2>
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-white border border-neutral-200 p-4">
            <p className="text-xs text-neutral-500 mb-1">Hoy</p>
            <p className="text-lg font-bold text-marino tabular-nums">{bs(r.hoy)}</p>
          </div>
          <div className="rounded-2xl bg-white border border-neutral-200 p-4">
            <p className="text-xs text-neutral-500 mb-1">7 dias</p>
            <p className="text-lg font-bold text-marino tabular-nums">{bs(r.semana)}</p>
          </div>
          <div className="rounded-2xl bg-marino p-4 text-white">
            <p className="text-xs text-white/70 mb-1">Este mes</p>
            <p className="text-lg font-bold tabular-nums">{bs(r.mes)}</p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-esmeralda to-emerald-600 p-4 text-white">
          <div className="flex items-center gap-2 mb-1">
            <FiTrendingUp className="w-4 h-4 opacity-80" />
            <span className="text-xs font-medium text-white/80">Ganancia del mes</span>
          </div>
          <p className="text-xl font-bold tabular-nums">{bs(r.ganancia_mes)}</p>
          {r.mes > 0 && (
            <p className="text-[11px] text-white/60 mt-1">
              Margen {Math.round((r.ganancia_mes / r.mes) * 100)}%
            </p>
          )}
        </div>
        <Link href="/admin/productos" className="block">
          <div className="rounded-2xl bg-white border border-neutral-200 p-4 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center gap-2 mb-1">
              <FiPackage className="w-4 h-4 text-neutral-400" />
              <span className="text-xs font-medium text-neutral-500">Catalogo activo</span>
            </div>
            <p className="text-xl font-bold text-marino tabular-nums">{r.productos}</p>
            <p className="text-[11px] text-neutral-400 mt-1">productos a la venta</p>
          </div>
        </Link>
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
            Ultimos pedidos
          </h2>
          <Link
            href="/admin/pedidos"
            className="flex items-center gap-1 text-xs font-medium text-electrico hover:underline"
          >
            Ver todos <FiArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {ultimos.length === 0 ? (
          <div className="rounded-2xl bg-white border border-neutral-200 p-6 text-center text-neutral-400 text-sm">
            Todavia no hay pedidos.
          </div>
        ) : (
          <div className="space-y-2">
            {ultimos.map((p) => (
              <Link
                key={p.codigo}
                href={"/admin/pedidos?q=" + p.codigo}
                className="block rounded-xl bg-white border border-neutral-200 px-4 py-3 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-electrico font-semibold">{p.codigo}</span>
                      <span className={
                        "text-[10px] font-medium rounded-full px-2 py-0.5 capitalize " +
                        (ESTADO_ESTILO[p.estado] || "bg-neutral-100 text-neutral-500")
                      }>
                        {p.estado}
                      </span>
                    </div>
                    <p className="text-sm text-neutral-600 truncate mt-0.5">{p.productos || p.nombre}</p>
                  </div>
                  <p className="text-sm font-bold text-marino tabular-nums shrink-0">{bs(p.total)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
