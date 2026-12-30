import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="workspace">
      <Topbar />
      <Sidebar />
      <main className="min-w-0 px-4 py-5 md:px-6">{children}</main>
    </div>
  );
}
