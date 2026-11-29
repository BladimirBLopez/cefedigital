"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { subirImagenJuego } from "@/app/admin/acciones-imagenes-juegos";

const norm = (s) =>
  String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");

async function reducir(file) {
  const img = await createImageBitmap(file);
  const LADO = 1000;
  const lado = Math.max(img.width, img.height);
  const casiCuadrada = Math.abs(img.width - img.height) / lado < 0.05;
  const caja = casiCuadrada ? LADO : Math.round(LADO * 0.92);
  const k = Math.min(2, caja / lado);
  const w = Math.round(img.width * k);
  const h = Math.round(img.height * k);
  const c = document.createElement("canvas");
  c.width = LADO;
  c.height = LADO;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, LADO, LADO);
  g.imageSmoothingQuality = "high";
  g.drawImage(img, Math.round((LADO - w) / 2), Math.round((LADO - h) / 2), w, h);
  const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.85));
  return new File([blob], "foto.jpg", { type: "image/jpeg" });
}

const ETIQUETA = { pend: "", subiendo: "Subiendo...", ok: "✓ Subida", salto: "Ya tenía foto, se saltó", error: "Falló" };

export default function SubirImagenesJuegos({ juegos }) {
  const [items, setItems] = useState([]);
  const [reemplazar, setReemplazar] = useState(false);
  const [corriendo, setCorriendo] = useState(false);

  const porId = useMemo(() => new Map(juegos.map((j) => [j.id, j])), [juegos]);
  const porNombre = useMemo(() => {
    const m = new Map();
    for (const j of juegos) {
      const k = norm(j.nombre);
      m.set(k, [...(m.get(k) || []), j.id]);
    }
    return m;
  }, [juegos]);

  function elegir(e) {
    const files = [...(e.target.files || [])];
    setItems(
      files.map((f, i) => {
        const base = f.name.replace(/\.[^.]+$/, "");
        const ids = porNombre.get(norm(base)) || [];
        return {
          key: i + "-" + f.name,
          file: f,
          familia: ids.length === 1 ? ids[0] : "",
          estado: "pend",
          msg: ids.length > 1 ? "Hay varios juegos con ese nombre: elige uno" : "",
        };
      })
    );
    e.target.value = "";
  }

  const poner = (key, cambios) => setItems((prev) => prev.map((x) => (x.key === key ? { ...x, ...cambios } : x)));

  async function subir() {
    setCorriendo(true);
    let ok = 0, fallo = 0, salto = 0;
    for (const it of items) {
      if (!it.familia || it.estado === "ok") continue;
      const j = porId.get(it.familia);
      if (j?.tiene && !reemplazar) {
        poner(it.key, { estado: "salto", msg: "" });
        salto++;
        continue;
      }
      poner(it.key, { estado: "subiendo", msg: "" });
      try {
        const f = await reducir(it.file).catch(() => it.file);
        const fd = new FormData();
        fd.set("familia_id", it.familia);
        fd.set("foto", f);
        const r = await subirImagenJuego(fd);
        if (!r?.ok) throw new Error(r?.error || "fallo");
        poner(it.key, { estado: "ok", msg: "" });
        ok++;
      } catch (e) {
        poner(it.key, { estado: "error", msg: String(e?.message || "fallo").slice(0, 80) });
        fallo++;
      }
    }
    setCorriendo(false);
    toast.success(`Subidas ${ok}` + (salto ? `, saltadas ${salto}` : "") + (fallo ? `, fallaron ${fallo}` : "") + ".", { id: "imagenes_juegos" });
  }

  const conPareja = items.filter((x) => x.familia && x.estado !== "ok").length;
  const sinPareja = items.filter((x) => !x.familia).length;

  return (
    <div className="space-y-3">
      <label className="block cursor-pointer rounded-xl border border-neutral-300 bg-white px-4 py-3 text-center text-sm font-semibold text-marino">
        Elegir imágenes
        <input type="file" accept="image/*" multiple onChange={elegir} disabled={corriendo} className="hidden" />
      </label>

      {items.length > 0 && (
        <>
          <label className="flex items-center gap-2 text-xs text-neutral-600">
            <input type="checkbox" checked={reemplazar} onChange={(e) => setReemplazar(e.target.checked)} />
            Reemplazar las fotos que ya existen
          </label>
          <p className="text-xs text-neutral-500">
            {items.length} imágenes · {conPareja} con juego · {sinPareja} sin juego
          </p>

          <ul className="space-y-2">
            {items.map((it) => {
              const j = it.familia ? porId.get(it.familia) : null;
              return (
                <li key={it.key} className="rounded-xl border border-neutral-200 bg-white p-3 text-xs">
                  <p className="break-all text-neutral-500">{it.file.name}</p>
                  {j ? (
                    <p className="mt-1 font-semibold text-neutral-800">
                      {j.nombre}
                      {j.tiene && <span className="ml-2 font-normal text-amber-600">ya tiene foto</span>}
                    </p>
                  ) : (
                    <select
                      value={it.familia}
                      onChange={(e) => poner(it.key, { familia: e.target.value, msg: "" })}
                      disabled={corriendo}
                      className="mt-1 w-full rounded-lg border border-neutral-300 bg-neutral-100 px-2 py-1.5 text-xs"
                    >
                      <option value="">— elegir juego —</option>
                      {juegos.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.nombre}
                          {g.tiene ? " (con foto)" : ""}
                        </option>
                      ))}
                    </select>
                  )}
                  {(ETIQUETA[it.estado] || it.msg) && (
                    <p className={"mt-1 " + (it.estado === "error" ? "text-red-600" : it.estado === "ok" ? "text-emerald-600" : "text-neutral-500")}>
                      {ETIQUETA[it.estado]} {it.msg}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <button
            type="button"
            onClick={subir}
            disabled={corriendo || conPareja === 0}
            className="w-full rounded-xl bg-intenso py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {corriendo ? "Subiendo..." : `Subir ${conPareja} imágenes`}
          </button>
        </>
      )}
    </div>
  );
}
