import { haySesion } from "@/lib/auth";
import AdminNav from "@/components/AdminNav";
import BarraInferior from "@/components/BarraInferior";

export const metadata = { title: { default: "Admin", template: "%s | Admin · Cefe Digital" } };

export default async function AdminLayout({ children }) {
  const autenticado = await haySesion();
  if (!autenticado) return children;
  return (
    <div className="min-h-screen bg-slate-50">
      <AdminNav />
      <div className="pb-20">{children}</div>
      <BarraInferior />
    </div>
  );
}
