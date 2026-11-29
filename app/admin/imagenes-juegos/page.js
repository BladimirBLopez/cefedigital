import Link from "next/link";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asegurarEsquema } from "@/lib/esquema";
import AdminNav from "@/components/AdminNav";
import SubirImagenesJuegos from "@/components/SubirImagenesJuegos";

export const dynamic = "force-dynamic";

export default async function ImagenesJuegos() {
  await requireAdmin();
  await asegurarEsquema();

  const juegos = await sql`
    select central_one_family_id as id,
           max(central_one_family_name) as nombre,
           exists (select 1 from juegos_imagen ji where ji.familia_id = productos.central_one_family_id) as tiene
    from productos
    where proveedor = 'central_one' and central_one_family_id is not null
    group by central_one_family_id
    order by max(central_one_family_name)`;

  const sin = juegos.filter((j) => !j.tiene).length;

  return (
    <>
      <AdminNav />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <Link href="/admin/productos?prov=central_one" className="mb-3 block text-xs text-marino hover:underline">← Productos · Central One</Link>
        <h1 className="text-base font-semibold">Fotos de juegos en lote</h1>
        <p className="mb-4 mt-1 text-xs text-neutral-500">
          {juegos.length} juegos · {sin} sin foto. Nombra cada archivo como el juego (free-fire.png) y se empareja solo; los demás los eliges a mano.
        </p>
        <SubirImagenesJuegos juegos={juegos.map((j) => ({ id: String(j.id), nombre: j.nombre, tiene: !!j.tiene }))} />
      </main>
    </>
  );
}
