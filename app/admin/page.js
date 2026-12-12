import Link from "next/link";
import { sql } from "@/lib/db";
import { asegurarEsquema } from "@/lib/esquema";
import { FiAlertCircle, FiClock, FiBell, FiTrendingUp, FiPackage, FiArrowRight } from "react-icons/fi";

export const dynamic = "force-dynamic";
export const metadata = { title: "Resumen" };

const bs = (n) => "Bs " + Number(n || 0).toFixed(2);

const ESTADO_ESTILO = {
  pendiente: "bg-amber-50 text-amber-700",
  pagado: "bg-blue-50 text-electrico",
  entregado: "bg-emerald-50 text-esmeralda",
  cancelado: "bg-neutral-100 text-neutral-500",
};

function AlertaCard({ href, titulo, valor, icono: Icono, color }) {
  const hay = valor > 0;
  return (
    <Link href={href} className="block">
      <div className={
        "rounded-2xl p-4 transition-shadow hover:shadow-md " +
        (hay ? `${color} ring-1 ring-inset ring-current/10` : "bg-white border border-neutral-200")
      }>
        <div className="flex items-center gap-2 mb-2">
          <Icono className="w-4 h-4 opacity-70" />
          <span className="text-xs font-medium opacity-70">{titulo}</span>
        </div>
        <p className="text-3xl font-bold tabular-nums">{valor}</p>
      </div>
    </Link>
  );
}

function VentaCard({ titulo, valor, destaque }) {
  return (
    <div className={
      "rounded-2xl p-4 " +
      (destaque ? "bg-marino text-white" : "bg-white border border-neutral-200")
    }>
      <p className={"text-xs font-medium mb-1 " + (destaque ? "text-white/70" : "text-neutral-500")}>
        {titulo}
      </p>
      <p className={"text-xl font-bold tabular-nums " + (destaque ? "text-white" : "text-marino")}>
        {valor}
      </p>
    </div>
  );
}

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
    select p.codigo, p.total::float as total, p.estado, p.creado_en, c.nombre
    from pedidos p join clientes c on c.id = p.cliente_id
    order by p.id desc limit 5`;

  const ahora = new Date().toLocaleDateString("es-BO", {
    timeZone: "America/La_Paz",
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-marino">Resumen</h1>
        <p className="text-sm text-neutral-400 capitalize mt-0.5">{ahora}</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <AlertaCard
          href="/admin/pedidos?estado=pagado"
          titulo="Por entregar"
          valor={r.por_entregar}
          icono={FiAlertCircle}
          color="bg-rose-50 text-rose-600"
        />
        <AlertaCard
          href="/admin/pedidos?estado=pendiente"
          titulo="Sin pagar"
          valor={r.pendientes}
          icono={FiClock}
          color="bg-amber-50 text-amber-600"
        />
        <AlertaCard
          href="/admin/vencimientos"
          titulo="Por avisar"
          valor={r.por_avisar}
          icono={FiBell}
          color="bg-orange-50 text-orange-600"
        />
      </div>

      <section>
        <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
          Ventas cobradas
        </h2>
        <div className="grid grid-cols-3 gap-3">
          <VentaCard titulo="Hoy" valor={bs(r.hoy)} />
          <VentaCard titulo="7 dias" valor={bs(r.semana)} />
          <VentaCard titulo="Este mes" valor={bs(r.mes)} destaque />
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-gradient-to-br from-esmeralda to-emerald-600 p-4 text-white">
          <div className="flex items-center gap-2 mb-1">
            <FiTrendingUp className="w-4 h-4 opacity-80" />
            <span className="text-xs font-medium text-white/80">Ganancia del mes</span>
          </div>
          <p className="text-xl font-bold tabular-nums">{bs(r.ganancia_mes)}</p>
        </div>
        <Link href="/admin/productos" className="block">
          <div className="rounded-2xl bg-white border border-neutral-200 p-4 hover:shadow-md transition-shadow h-full">
            <div className="flex items-center gap-2 mb-1">
              <FiPackage className="w-4 h-4 text-neutral-400" />
              <span className="text-xs font-medium text-neutral-500">Productos</span>
            </div>
            <p className="text-xl font-bold text-marino tabular-nums">{r.productos}</p>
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
              <div
                key={p.codigo}
                className="rounded-xl bg-white border border-neutral-200 px-4 py-3 flex items-center justify-between gap-3 hover:shadow-sm transition-shadow"
              >
                <div className="min-w-0">
                  <p className="font-mono text-xs text-electrico font-semibold">{p.codigo}</p>
                  <p className="text-sm text-neutral-700 truncate">{p.nombre} · {bs(p.total)}</p>
                </div>
                <span className={
                  "shrink-0 text-[11px] font-medium rounded-full px-2.5 py-0.5 capitalize " +
                  (ESTADO_ESTILO[p.estado] || "bg-neutral-100 text-neutral-500")
                }>
                  {p.estado}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
