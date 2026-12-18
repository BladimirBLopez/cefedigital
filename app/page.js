import Link from "next/link";
import { sql } from "@/lib/db";
import { asegurarEsquema } from "@/lib/esquema";
import { obtenerAjustes, limpiarWhatsapp } from "@/lib/ajustes";
import TiendaHeader from "@/components/TiendaHeader";
import TiendaFooter from "@/components/TiendaFooter";
import TarjetaProducto from "@/components/TarjetaProducto";
import TarjetaJuego from "@/components/TarjetaJuego";
import { iconoCategoria } from "@/lib/iconosCategoria";
import { GRUPOS, grupoDe, gruposConProductos } from "@/lib/categorias-tienda";
import {
  FiZap,
  FiShield,
  FiMessageCircle,
  FiGrid,
  FiSearch,
  FiArrowRight,
  FiStar,
  FiClock,
  FiShoppingBag,
  FiCheckCircle,
  FiCreditCard,
  FiLayers
} from "react-icons/fi";

export const dynamic = "force-dynamic";

async function traerProductos({
  nombres = null,
  q = null,
  soloDestacados = false,
  orden = "recientes",
  limite = 8,
  offset = 0
}) {
  return await sql`
    select * from (
      select p.slug, p.nombre, p.categoria, p.imagen_url,
        p.tipo, p.campo_cliente, p.id,
        coalesce(
          (select min(pl.precio) from planes pl
           where pl.producto_id = p.id and pl.activo),
          p.precio
        )::float as precio,
        exists (
          select 1 from planes pl
          where pl.producto_id = p.id and pl.activo
        ) as con_planes
      from productos p
      where p.activo
        and (p.proveedor is null or p.proveedor_disponible = true)
        and p.proveedor is distinct from 'central_one'
        and (${nombres}::text[] is null or p.categoria = any(${nombres}::text[]))
        and (${q}::text is null or p.nombre ilike '%' || ${q} || '%')
        and (${soloDestacados}::boolean is not true or p.destacado)
    ) t
    order by
      case when ${orden}::text = 'precio_asc' then precio end asc nulls last,
      case when ${orden}::text = 'precio_desc' then precio end desc nulls last,
      case when ${orden}::text = 'nombre' then lower(nombre) end asc,
      id desc
    limit ${limite} offset ${offset}
  `;
}

async function contarProductos({ nombres = null, q = null }) {
  const [r] = await sql`
    select count(*)::int as n
    from productos p
    where p.activo
      and (p.proveedor is null or p.proveedor_disponible = true)
      and p.proveedor is distinct from 'central_one'
      and (${nombres}::text[] is null or p.categoria = any(${nombres}::text[]))
      and (${q}::text is null or p.nombre ilike '%' || ${q} || '%')
  `;
  return r ? r.n : 0;
}

function Fila({ titulo, items, verTodos, Icono = FiGrid }) {
  if (!items || items.length === 0) return null;

  return (
    <section className="cefe-section mt-12">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="cefe-section-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-intenso">
            <Icono className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-lg font-extrabold tracking-tight text-marino sm:text-xl">
              {titulo}
            </h2>
            <p className="text-[11px] text-neutral-400">
              Descubre nuestros productos
            </p>
          </div>
        </div>

        {verTodos && (
          <Link
            href={verTodos}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-intenso transition hover:bg-blue-50"
          >
            Ver todos <FiArrowRight />
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {items.map((p) => (
          <TarjetaProducto key={p.slug} p={p} />
        ))}
      </div>
    </section>
  );
}

function FilaJuegos({ juegos }) {
  if (!juegos || juegos.length === 0) return null;

  return (
    <section className="cefe-section mt-12">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="cefe-section-icon flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-50 text-intenso">
            <FiZap className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-extrabold text-marino sm:text-xl">
              Recargas de juegos
            </h2>
            <p className="text-[11px] text-neutral-400">
              Tus juegos favoritos
            </p>
          </div>
        </div>

        {juegos.length === 24 && (
          <Link
            href="/?juegos=1"
            className="text-xs font-bold text-intenso hover:underline"
          >
            Ver todos →
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {juegos.map((j) => (
          <TarjetaJuego key={j.id} j={j} />
        ))}
      </div>
    </section>
  );
}

export default async function Home({ searchParams }) {
  await asegurarEsquema();

  const sp = await searchParams;
  const cat = sp?.cat ? String(sp.cat) : null;
  const q = sp?.q ? String(sp.q).trim().slice(0, 40) : null;

  const POR = 24;
  const pag = Math.max(1, Math.min(500, parseInt(sp?.pag, 10) || 1));
  const verJuegos = !!sp?.juegos;

  const orden = ["precio_asc", "precio_desc", "nombre"].includes(sp?.orden)
    ? sp.orden
    : "recientes";

  const catalogo = !!(cat || q || pag > 1 || sp?.todos || verJuegos);

  const aj = await obtenerAjustes();

  const conteo = await sql`
    select categoria, nombre
    from productos
    where activo
      and (proveedor is null or proveedor_disponible = true)
      and proveedor is distinct from 'central_one'
      and categoria is not null
  `;

  const cats = gruposConProductos(conteo);
  const esGrupo = !!cat && GRUPOS.includes(cat);
  const nombresCat = cat && !esGrupo ? [cat] : null;

  let lista = [];
  let total = 0;
  let paginas = 1;
  let hayMas = false;
  let destacados = [];
  let novedades = [];
  let porCat = {};
  let juegos = [];

  if (catalogo) {
    let prods = [];

    if (!verJuegos && esGrupo) {
      const todos = (await traerProductos({ q, orden, limite: 1000 }))
        .filter((r) => grupoDe(r.categoria, r.nombre) === cat);

      total = todos.length;
      prods = todos.slice((pag - 1) * POR, pag * POR + 1);

    } else if (!verJuegos) {
      prods = await traerProductos({
        nombres: nombresCat,
        q,
        orden,
        limite: POR + 1,
        offset: (pag - 1) * POR
      });
    }

    hayMas = prods.length > POR;
    lista = prods.slice(0, POR);

    if (!verJuegos && !esGrupo) {
      total = await contarProductos({ nombres: nombresCat, q });
    }

    paginas = Math.max(pag, Math.ceil(total / POR));

  } else {
    destacados = await traerProductos({
      soloDestacados: true,
      limite: 8
    });

    const vistos = new Set(destacados.map((p) => p.slug));

    const recientes = await traerProductos({ limite: 24 });

    novedades = recientes
      .filter((p) => !vistos.has(p.slug))
      .slice(0, 8);

    novedades.forEach((p) => vistos.add(p.slug));

    const filas = await traerProductos({ limite: 300 });

    for (const f of filas) {
      if (vistos.has(f.slug) || !f.categoria) continue;

      const g = grupoDe(f.categoria, f.nombre);
      if (!g) continue;

      const arr = (porCat[g] ||= []);
      if (arr.length < 8) arr.push(f);
    }
  }

  if (!cat && pag === 1) {
    juegos = await sql`
      select central_one_family_id as id,
             max(central_one_family_name) as nombre,
             mode() within group (order by central_one_category) as categoria,
             (min(precio) filter (where precio > 0))::float as precio,
             count(*)::int as paquetes,
             (select imagen_url from juegos_imagen ji
              where ji.familia_id = productos.central_one_family_id) as imagen
      from productos
      where proveedor = 'central_one'
        and activo
        and proveedor_disponible = true
        and central_one_family_id is not null
        and (${q}::text is null or central_one_family_name ilike '%' || ${q} || '%')
      group by central_one_family_id
      order by count(*) desc
      limit ${verJuegos ? 500 : 24}
    `;
  }

  const href = (n, o = orden) => {
    const s = new URLSearchParams();

    if (cat) s.set("cat", cat);
    if (q) s.set("q", q);
    if (!cat && !q) s.set("todos", "1");
    if (o !== "recientes") s.set("orden", o);
    if (n > 1) s.set("pag", String(n));

    return "/?" + s.toString();
  };

  const whatsapp = limpiarWhatsapp(aj.whatsapp);

  return (
    <>
      <TiendaHeader
        nombre={aj.nombre_tienda}
        whatsapp={aj.whatsapp}
      />

      <main className="cefe-main mx-auto max-w-7xl px-4 pb-16 pt-5 sm:px-6 sm:pt-8 lg:px-8">

        {!catalogo && (
          <>
            {/* BANNER PRINCIPAL */}
            <section className="cefe-hero relative isolate overflow-hidden rounded-[28px] bg-gradient-to-br from-[#05091f] via-[#111d55] to-[#064e8a] px-6 py-9 text-white shadow-2xl sm:px-10 sm:py-12 lg:px-14 lg:py-14">

              <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-cyan-300/10 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-32 left-1/3 h-72 w-72 rounded-full bg-blue-300/20 blur-3xl" />

              <div className="relative z-10 grid items-center gap-8 sm:grid-cols-[1fr_220px] lg:grid-cols-[1fr_280px]">

                <div>
                  <span className="cefe-holiday-pill inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-cyan-100 backdrop-blur">
                    <FiZap className="h-4 w-4" />
                    NAVIDAD GAMER · {aj.nombre_tienda}
                  </span>

                  <h1 className="mt-6 max-w-xl text-3xl font-black leading-[1.12] tracking-tight sm:text-4xl lg:text-5xl">
                    Tu mundo digital,
                    <span className="cefe-neon-text mt-1 block text-cyan-300">
                      en un solo lugar.
                    </span>
                  </h1>

                  <p className="mt-4 max-w-md text-sm leading-7 text-blue-100 sm:text-base">
                    Streaming, licencias y recargas digitales.
                    Encuentra lo que buscas y compra de manera
                    rápida, sencilla y segura.
                  </p>

                  <div className="mt-7 flex flex-wrap gap-3">
                    <Link
                      href="/?todos=1"
                      className="cefe-hero-primary inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3.5 text-sm font-extrabold text-[#01075D] shadow-lg transition hover:-translate-y-0.5"
                    >
                      Explorar catálogo
                      <FiArrowRight />
                    </Link>

                    <Link
                      href="/garantia"
                      className="cefe-hero-secondary inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white transition"
                    >
                      <FiShield />
                      Nuestra garantía
                    </Link>
                  </div>
                </div>

                <div className="hidden items-center justify-center sm:flex">
                  <div className="cefe-hero-showcase relative flex h-48 w-48 flex-col items-center justify-center rounded-[32px] border border-white/20 bg-white/10 shadow-2xl backdrop-blur-md lg:h-56 lg:w-56">
                    <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-white text-[#1745B8] shadow-xl lg:h-24 lg:w-24">
                      <FiShoppingBag className="h-11 w-11 lg:h-14 lg:w-14" />
                    </div>
                    <span className="mt-5 text-lg font-black tracking-widest">
                      CEFE DIGITAL
                    </span>
                    <span className="mt-1 text-xs text-blue-100">
                      Tu tienda online
                    </span>
                    <div className="absolute -right-3 -top-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-300 text-[#01075D] shadow-lg">
                      <FiZap className="h-6 w-6" />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* VENTAJAS */}
            <section className="cefe-feature-grid mt-5 grid grid-cols-3 gap-2.5 sm:gap-4">
              {[
                [FiCreditCard, "Pago por QR", "Fácil y seguro"],
                [FiClock, "Atención 24/7", "Estamos disponibles"],
                [FiShield, "Garantía", "Compra protegida"]
              ].map(([Icono, titulo, detalle]) => (
                <div
                  key={titulo}
                  className="cefe-feature-card flex flex-col items-center justify-center rounded-2xl border border-neutral-100 bg-white px-2 py-4 text-center shadow-sm sm:flex-row sm:justify-start sm:gap-3 sm:px-5 sm:text-left"
                >
                  <span className="cefe-feature-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-intenso">
                    <Icono className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="mt-2 block text-[11px] font-extrabold text-marino sm:mt-0 sm:text-sm">
                      {titulo}
                    </span>
                    <span className="mt-0.5 hidden text-[11px] text-neutral-400 sm:block">
                      {detalle}
                    </span>
                  </span>
                </div>
              ))}
            </section>

            {/* COMO COMPRAR */}
            <section className="cefe-steps mt-6 rounded-2xl border border-neutral-100 bg-slate-50 px-4 py-5 sm:px-7">
              <div className="mb-4 text-center">
                <h2 className="text-sm font-extrabold text-marino">
                  Comprar es muy sencillo
                </h2>
                <p className="mt-1 text-xs text-neutral-400">
                  Tres pasos para disfrutar tu producto
                </p>
              </div>

              <ol className="grid grid-cols-3 gap-2 text-center">
                {[
                  "Elige tu producto",
                  "Paga por QR",
                  "Recibe tu pedido"
                ].map((t, i) => (
                  <li
                    key={t}
                    className="flex flex-col items-center gap-2"
                  >
                    <span className="cefe-step-number flex h-9 w-9 items-center justify-center rounded-full bg-intenso text-sm font-black text-white shadow-sm">
                      {i + 1}
                    </span>
                    <span className="text-[11px] font-semibold text-marino sm:text-xs">
                      {t}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}

        {/* CATEGORIAS */}
        {cats.length > 0 && (
          <section className="mt-9">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <FiLayers className="h-5 w-5 text-intenso" />
                  <h2 className="text-lg font-extrabold text-marino">
                    Explora por categorías
                  </h2>
                </div>
                <p className="mt-1 text-xs text-neutral-400">
                  Encuentra fácilmente lo que necesitas
                </p>
              </div>

              <Link
                href="/?todos=1"
                className="text-xs font-bold text-intenso hover:underline"
              >
                Ver catálogo →
              </Link>
            </div>

            <nav
              aria-label="Categorías"
              className="cefe-category-nav categoria-scrollbar -mx-4 flex gap-3 overflow-x-auto overscroll-x-contain touch-pan-x px-4 pb-3 sm:mx-0 sm:px-0"
            >
              {[{ categoria: null }, ...cats].map((c) => {
                const activa = c.categoria
                  ? cat === c.categoria
                  : !cat && !q;

                const Icono = c.categoria
                  ? iconoCategoria(c.categoria)
                  : FiGrid;

                return (
                  <Link
                    key={c.categoria || "todos"}
                    href={
                      c.categoria
                        ? `/?cat=${encodeURIComponent(c.categoria)}`
                        : "/?todos=1"
                    }
                    aria-current={activa ? "page" : undefined}
                    className="group flex w-[82px] min-w-[82px] shrink-0 flex-col items-center gap-2 text-center"
                  >
                    <span
                      className={
                        "cefe-category-icon flex h-[66px] w-[66px] items-center justify-center rounded-2xl border transition-all duration-200 " +
                        (activa
                          ? "border-intenso bg-intenso text-white shadow-lg shadow-blue-900/15"
                          : "border-neutral-200 bg-white text-intenso shadow-sm group-hover:border-blue-300 group-hover:bg-blue-50")
                      }
                    >
                      <Icono className="h-7 w-7" />
                    </span>

                    <span
                      className={
                        "line-clamp-2 text-[11px] leading-tight " +
                        (activa
                          ? "font-extrabold text-intenso"
                          : "font-semibold text-neutral-600")
                      }
                    >
                      {c.categoria || "Todos"}
                    </span>
                  </Link>
                );
              })}
            </nav>
          </section>
        )}

        {/* CATALOGO */}
        {catalogo ? (
          <section className="mt-10">

            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-intenso">
                  CEFE DIGITAL
                </p>

                <h2 className="mt-1 text-xl font-black text-marino sm:text-2xl">
                  {q
                    ? `Resultados para "${q}"`
                    : verJuegos
                      ? "Recargas de juegos"
                      : cat || "Nuestro catálogo"}
                </h2>

                {cat && q && (
                  <p className="mt-1 text-xs text-neutral-500">
                    Categoría: {cat}
                  </p>
                )}
              </div>

              <Link
                href="/"
                className="shrink-0 rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-bold text-marino transition hover:bg-slate-50"
              >
                Inicio
              </Link>
            </div>

            {juegos.length > 0 && <FilaJuegos juegos={juegos} />}

            {!verJuegos && lista.length > 0 && (
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
                <p className="text-xs font-semibold text-neutral-500">
                  {total} {total === 1 ? "producto disponible" : "productos disponibles"}
                </p>

                <div className="flex gap-1.5 overflow-x-auto">
                  {[
                    ["recientes", "Recientes"],
                    ["precio_asc", "Menor precio"],
                    ["precio_desc", "Mayor precio"],
                    ["nombre", "A-Z"]
                  ].map(([v, t]) => (
                    <Link
                      key={v}
                      href={href(1, v)}
                      className={
                        "shrink-0 rounded-full border px-3 py-2 text-[11px] font-bold transition " +
                        (orden === v
                          ? "border-intenso bg-intenso text-white"
                          : "border-neutral-200 bg-white text-neutral-600 hover:border-intenso")
                      }
                    >
                      {t}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {lista.length === 0 && juegos.length === 0 ? (
              <div className="mt-7 rounded-3xl border border-neutral-200 bg-slate-50 px-5 py-12 text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-neutral-300 shadow-sm">
                  <FiSearch className="h-8 w-8" />
                </span>

                <h3 className="mt-4 text-lg font-extrabold text-marino">
                  No encontramos productos
                </h3>

                <p className="mx-auto mt-2 max-w-sm text-sm text-neutral-500">
                  Prueba con otra búsqueda o explora nuestras categorías.
                </p>

                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {cats.map((c) => (
                    <Link
                      key={c.categoria}
                      href={`/?cat=${encodeURIComponent(c.categoria)}`}
                      className="rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-marino transition hover:border-intenso"
                    >
                      {c.categoria}
                    </Link>
                  ))}
                </div>

                {whatsapp && (
                  <p className="mt-5 text-xs text-neutral-500">
                    ¿Necesitas ayuda?{" "}
                    <a
                      href={`https://wa.me/${whatsapp}`}
                      className="font-bold text-intenso hover:underline"
                    >
                      <FiMessageCircle className="mr-1 inline" />
                      Escríbenos por WhatsApp
                    </a>
                  </p>
                )}

                <Link
                  href="/?todos=1"
                  className="mt-5 inline-flex rounded-xl bg-intenso px-5 py-3 text-sm font-bold text-white transition hover:bg-marino"
                >
                  Ver catálogo completo
                </Link>
              </div>
            ) : (
              !verJuegos && (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
                  {lista.map((p) => (
                    <TarjetaProducto key={p.slug} p={p} />
                  ))}
                </div>
              )
            )}

            {(pag > 1 || hayMas) && (
              <nav className="mt-8 flex items-center justify-between gap-3">
                {pag > 1 ? (
                  <Link
                    href={href(pag - 1)}
                    className="rounded-xl border border-neutral-200 bg-white px-4 py-3 text-xs font-bold text-marino transition hover:bg-slate-50"
                  >
                    ← Anterior
                  </Link>
                ) : (
                  <span />
                )}

                <span className="text-xs font-semibold text-neutral-400">
                  Página {pag} de {paginas}
                </span>

                {hayMas ? (
                  <Link
                    href={href(pag + 1)}
                    className="rounded-xl bg-intenso px-4 py-3 text-xs font-bold text-white transition hover:bg-marino"
                  >
                    Siguiente →
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </section>
        ) : (
          <>
            <FilaJuegos juegos={juegos} />

            <Fila
              titulo="Productos destacados"
              items={destacados}
              verTodos="/?todos=1"
              Icono={FiStar}
            />

            <Fila
              titulo="Recién agregados"
              items={novedades}
              verTodos="/?todos=1"
              Icono={FiClock}
            />

            {cats.map((c) => (
              <Fila
                key={c.categoria}
                titulo={c.categoria}
                items={porCat[c.categoria]}
                verTodos={`/?cat=${encodeURIComponent(c.categoria)}`}
                Icono={iconoCategoria(c.categoria)}
              />
            ))}

            {/* GARANTIA */}
            <section className="cefe-warranty mt-14 overflow-hidden rounded-[28px] border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-7 text-center sm:p-10">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-intenso shadow-sm">
                <FiCheckCircle className="h-8 w-8" />
              </span>

              <h2 className="mt-4 text-xl font-black text-marino sm:text-2xl">
                Compra con tranquilidad
              </h2>

              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-neutral-500">
                Queremos que disfrutes tus productos digitales
                con confianza. Conoce nuestras condiciones
                de garantía y recibe atención personalizada.
              </p>

              <Link
                href="/garantia"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-intenso px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-900/10 transition hover:-translate-y-0.5 hover:bg-marino"
              >
                Conocer nuestra garantía
                <FiArrowRight />
              </Link>
            </section>
          </>
        )}
      </main>

      <TiendaFooter
        nombre={aj.nombre_tienda}
        whatsapp={aj.whatsapp}
      />
    </>
  );
}
