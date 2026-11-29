import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asegurarEsquema } from "@/lib/esquema";

export const dynamic = "force-dynamic";

function Tabla({ titulo, filas, debeSerCero = true, max = 60 }) {
  const cols = filas.length ? Object.keys(filas[0]) : [];
  const icono = !debeSerCero ? "📋" : filas.length === 0 ? "✅" : "⚠️";
  return (
    <section style={{ margin: "14px 0", padding: 12, border: "1px solid #ddd", borderRadius: 10 }}>
      <h2 style={{ fontSize: 15, margin: "0 0 8px" }}>
        {icono} {titulo} ({filas.length})
      </h2>
      {filas.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13 }}>Sin resultados</p>
      ) : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ fontSize: 12, borderCollapse: "collapse", width: "100%" }}>
            <thead>
              <tr>
                {cols.map((c) => (
                  <th key={c} style={{ textAlign: "left", padding: "3px 6px", borderBottom: "1px solid #ccc" }}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filas.slice(0, max).map((f, i) => (
                <tr key={i}>
                  {cols.map((c) => (
                    <td key={c} style={{ padding: "3px 6px", borderBottom: "1px solid #eee", verticalAlign: "top" }}>{String(f[c])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {filas.length > max && <p style={{ fontSize: 12 }}>Mostrando {max} de {filas.length}</p>}
        </div>
      )}
    </section>
  );
}

export default async function AuditoriaJuegos() {
  await requireAdmin();
  await asegurarEsquema();

  const resumen = await sql`
    select count(distinct central_one_family_id)::int as juegos,
           count(*)::int as paquetes,
           (count(*) filter (where central_one_family_id is null))::int as sin_juego,
           (count(*) filter (where activo))::int as paquetes_activos
    from productos where proveedor = 'central_one'`;

  const sinJuego = await sql`
    select id, nombre, activo from productos
    where proveedor = 'central_one' and central_one_family_id is null
    order by id desc limit 200`;

  const malEtiquetados = await sql`
    select id, nombre, coalesce(proveedor, 'propio') as proveedor, activo from productos
    where proveedor is distinct from 'central_one'
      and (central_one_family_id is not null or central_one_product_type is not null or central_one_region is not null)
    order by id desc limit 200`;

  const categorias = await sql`
    select coalesce(central_one_category, '(vacia)') as categoria_proveedor,
           coalesce(central_one_product_type, '(vacio)') as tipo,
           count(distinct central_one_family_id)::int as juegos,
           count(*)::int as paquetes,
           (count(*) filter (where activo))::int as activos
    from productos where proveedor = 'central_one'
    group by 1, 2 order by 3 desc`;

  const porCategoria = await sql`
    select coalesce(central_one_category, '(vacia)') as categoria_proveedor,
           count(distinct central_one_family_id)::int as juegos,
           string_agg(distinct central_one_family_name, ' · ') as lista_de_juegos
    from productos
    where proveedor = 'central_one' and central_one_family_id is not null
    group by 1 order by 2 desc`;

  const parecidos = await sql`
    with f as (
      select central_one_family_id as id,
             max(central_one_family_name) as nombre,
             count(*)::int as paquetes,
             regexp_replace(lower(max(central_one_family_name)), '[^a-z0-9]', '', 'g') as norm
      from productos
      where proveedor = 'central_one' and central_one_family_id is not null
      group by central_one_family_id
    )
    select a.nombre as juego, a.paquetes as paq_a, b.nombre as parecido, b.paquetes as paq_b
    from f a join f b on a.id < b.id
      and length(a.norm) >= 5 and length(b.norm) >= 5
      and (a.norm like b.norm || '%' or b.norm like a.norm || '%')
    order by a.nombre limit 100`;

  const juegos = await sql`
    select max(central_one_family_name) as juego,
           mode() within group (order by central_one_category) as categoria_proveedor,
           count(*)::int as paquetes,
           (count(*) filter (where activo))::int as activos,
           count(distinct central_one_region)::int as regiones
    from productos
    where proveedor = 'central_one' and central_one_family_id is not null
    group by central_one_family_id
    order by count(*) desc limit 300`;

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 14 }}>
      <p style={{ fontSize: 13 }}>
        <Link href="/admin/diagnostico">← Diagnóstico</Link> · <Link href="/admin/productos">Productos</Link>
      </p>
      <h1 style={{ fontSize: 18 }}>Auditoría de juegos (Central One)</h1>
      <Tabla titulo="Resumen" filas={resumen} debeSerCero={false} />
      <Tabla titulo="Paquetes sin juego (salen sueltos)" filas={sinJuego} />
      <Tabla titulo="Con datos de Central One pero otro proveedor" filas={malEtiquetados} />
      <Tabla titulo="Categorías y tipos que manda Central One" filas={categorias} debeSerCero={false} />
      <Tabla titulo="Juegos dentro de cada categoría del proveedor" filas={porCategoria} debeSerCero={false} />
      <Tabla titulo="Juegos con nombre parecido (posibles duplicados)" filas={parecidos} debeSerCero={false} />
      <Tabla titulo="Todos los juegos (más paquetes primero)" filas={juegos} debeSerCero={false} max={300} />
    </main>
  );
}
