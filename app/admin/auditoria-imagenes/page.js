import { requireAdmin } from "@/lib/auth";
import { obtenerCatalogoCentralOne } from "@/lib/central-one";
import { obtenerCatalogoStreamZone } from "@/lib/streamzone";

export const dynamic = "force-dynamic";

const CLAVE = /image|img|logo|icon|thumb|photo|picture|cover|banner/i;
const URLIMG = /\.(png|jpe?g|webp|svg|gif)(\?|$)/i;

function buscar(obj, ruta, out, prof) {
  if (!obj || prof > 3) return;
  if (Array.isArray(obj)) {
    obj.slice(0, 3).forEach((v, i) => buscar(v, ruta + "[" + i + "]", out, prof + 1));
    return;
  }
  if (typeof obj !== "object") return;
  for (const [k, v] of Object.entries(obj)) {
    const r = ruta ? ruta + "." + k : k;
    if (typeof v === "string" && (CLAVE.test(k) || URLIMG.test(v))) out.push([r, v.slice(0, 140)]);
    else if (v && typeof v === "object") buscar(v, r, out, prof + 1);
  }
}

function analizar(items) {
  const lista = Array.isArray(items) ? items : [];
  const primero = lista[0] || null;
  let conImagen = 0;
  const muestras = [];
  for (const it of lista) {
    const out = [];
    buscar(it, "", out, 0);
    if (out.length) {
      conImagen++;
      if (muestras.length < 5) muestras.push(...out.slice(0, 2));
    }
  }
  return {
    total: lista.length,
    conImagen,
    campos: primero ? Object.keys(primero) : [],
    muestras: muestras.slice(0, 8),
  };
}

function Caja({ titulo, r, error, extra }) {
  return (
    <section style={{ margin: "14px 0", padding: 12, border: "1px solid #ddd", borderRadius: 10, fontSize: 13 }}>
      <h2 style={{ fontSize: 15, margin: "0 0 8px" }}>{titulo}</h2>
      {error ? (
        <p style={{ margin: 0, color: "#b91c1c" }}>No se pudo leer: {error}</p>
      ) : (
        <>
          {extra && <p style={{ margin: "0 0 6px" }}>{extra}</p>}
          <p style={{ margin: "0 0 6px" }}>
            Items: <b>{r.total}</b> · con campo de imagen: <b>{r.conImagen}</b>
          </p>
          <p style={{ margin: "0 0 6px", wordBreak: "break-word" }}>Campos del primer item: {r.campos.join(", ") || "(ninguno)"}</p>
          {r.muestras.length > 0 && (
            <div style={{ wordBreak: "break-all" }}>
              <p style={{ margin: "0 0 4px" }}>Ejemplos:</p>
              {r.muestras.map(([k, v], i) => (
                <p key={i} style={{ margin: "0 0 3px" }}>
                  <b>{k}</b>: {v}
                </p>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default async function AuditoriaImagenes() {
  await requireAdmin();

  let co = null, coError = "", coClaves = "";
  try {
    const d = await obtenerCatalogoCentralOne();
    coClaves = d && typeof d === "object" ? Object.keys(d).join(", ") : typeof d;
    co = analizar(d?.items);
  } catch (e) {
    coError = String(e?.message || e).slice(0, 200);
  }

  let sz = null, szError = "";
  try {
    const d = await obtenerCatalogoStreamZone();
    if (!d?.ok) throw new Error(d?.error || "respuesta no ok");
    sz = analizar(d.payload?.products);
  } catch (e) {
    szError = String(e?.message || e).slice(0, 200);
  }

  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: 16 }}>
      <h1 style={{ fontSize: 18, margin: "0 0 4px" }}>Auditoría de imágenes de proveedores</h1>
      <p style={{ margin: "0 0 10px", fontSize: 12, color: "#555" }}>Solo lectura. No guarda nada.</p>
      <Caja titulo="Central One" r={co} error={coError} extra={coClaves ? "Claves de la respuesta: " + coClaves : ""} />
      <Caja titulo="StreamZone" r={sz} error={szError} />
    </main>
  );
}
