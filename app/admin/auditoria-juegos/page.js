import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asegurarEsquema } from "@/lib/esquema";

export const dynamic = "force-dynamic";

function Tabla({ titulo, filas, debeSerCero = true, max = 40 }) {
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
                    <td key={c} style={{ padding: "3px 6px", borderBottom: "1px solid #eee" }}>{String(f[c])}</td>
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

  const gamesOtros = await sql`
    select id, nombre, coalesce(proveedor, 'propio') as proveedor, activo from productos
    where categoria = 'Games' and proveedor is distinct from 'central_one'
    order by id desc limit 200`;

  const partidos = await sql`
    select min(central_one_family_name) as juego,
           count(distinct central_one_family_id)::int as familias,
           count(*)::int as paquetes
    from productos
    where proveedor = 'central_one' and central_one_family_id is not null
    group by regexp_replace(lower(central_one_family_name), '[^a-z0-9]', '', 'g')
    having count(distinct central_one_family_id) > 1
    order by 3 desc limit 200`;

  const nombreAjeno = await sql`
    select id, central_one_family_name as juego, nombre as paquete from productos
    where proveedor = 'central_one' and central_one_family_id is not null
      and position(lower(trim(central_one_family_name)) in lower(nombre)) = 0
    order by central_one_family_name limit 200`;

  const unPaquete = await sql`
    select max(central_one_family_name) as juego, max(nombre) as paquete
    from productos
    where proveedor = 'central_one' and central_one_family_id is not null
    group by central_one_family_id
    having count(*) = 1
    order by 1 limit 200`;

  const juegos = await sql`
    select max(central_one_family_name) as juego,
           count(*)::int as paquetes,
           (count(*) filter (where activo))::int as activos,
           count(distinct central_one_region)::int as regiones
    from productos
    where proveedor = 'central_one' and central_one_family_id is not null
    group by central_one_family_id
    order by count(*) desc limit 150`;

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 14 }}>
      <p style={{ fontSize: 13 }}>
        <Link href="/admin/diagnostico">← Diagnóstico</Link> · <Link href="/admin/productos">Productos</Link>
      </p>
      <h1 style={{ fontSize: 18 }}>Auditoría de juegos (Central One)</h1>
      <Tabla titulo="Resumen" filas={resumen} debeSerCero={false} />
      <Tabla titulo="Paquetes sin juego (salen sueltos)" filas={sinJuego} />
      <Tabla titulo="Con datos de Central One pero otro proveedor" filas={malEtiquetados} />
      <Tabla titulo="Categoría Games de otros proveedores o propios" filas={gamesOtros} />
      <Tabla titulo="Mismo juego partido en varias familias" filas={partidos} />
      <Tabla titulo="Paquetes cuyo nombre no contiene el juego" filas={nombreAjeno} />
      <Tabla titulo="Juegos con un solo paquete" filas={unPaquete} debeSerCero={false} />
      <Tabla titulo="Todos los juegos (más paquetes primero)" filas={juegos} debeSerCero={false} max={150} />
    </main>
  );
}
