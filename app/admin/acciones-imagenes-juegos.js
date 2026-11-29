"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { asegurarEsquema } from "@/lib/esquema";
import { subirFoto } from "@/lib/cloudinary";
import { anotar } from "@/lib/registro";

export async function subirImagenJuego(formData) {
  await requireAdmin();
  await asegurarEsquema();
  const id = String(formData.get("familia_id") || "").trim().slice(0, 120);
  if (!id) return { ok: false, error: "sin juego" };

  const [g] = await sql`
    select max(central_one_family_name) as nombre from productos
    where proveedor = 'central_one' and central_one_family_id = ${id}`;
  if (!g?.nombre) return { ok: false, error: "el juego no existe" };

  let url = null;
  try {
    url = await subirFoto(formData.get("foto"));
  } catch (e) {
    return { ok: false, error: e?.message === "grande" ? "muy pesada (máx. 4 MB)" : "no se pudo subir" };
  }
  if (!url) return { ok: false, error: "archivo vacío" };

  await sql`
    insert into juegos_imagen (familia_id, imagen_url)
    values (${id}, ${url})
    on conflict (familia_id)
    do update set imagen_url = excluded.imagen_url, actualizado_en = now()`;

  try {
    await anotar("editar", "ajuste", 0, `Foto de "${g.nombre}"`);
  } catch {}

  revalidatePath("/");
  revalidatePath("/admin/productos");
  revalidatePath("/admin/juegos/" + encodeURIComponent(id));
  return { ok: true };
}
