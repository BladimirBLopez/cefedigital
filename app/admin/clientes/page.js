import { FiUsers } from "react-icons/fi";

export const metadata = { title: "Clientes" };
export const dynamic = "force-dynamic";

export default function ClientesPage() {
  return (
    <main className="p-4 max-w-3xl mx-auto">
      <h1 className="text-xl font-bold text-marino mb-6">Clientes</h1>
      <div className="bg-white rounded-xl border p-8 text-center text-gray-400">
        <FiUsers className="mx-auto mb-3" size={40} />
        <p className="font-medium text-gray-500">Próximamente</p>
        <p className="text-sm mt-1">Aquí verás el historial de compras y datos de tus clientes.</p>
      </div>
    </main>
  );
}
