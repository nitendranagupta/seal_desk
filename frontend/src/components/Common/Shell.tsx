import { FileSignature, LogOut, Upload } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export function Shell() {
  const { logout, user } = useAuth();
  return (
    <div className="min-h-screen">
      <aside className="fixed left-0 top-0 hidden h-full w-64 border-r border-ink/10 bg-paper/85 p-6 backdrop-blur lg:block">
        <div className="mb-10 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded bg-ink text-paper">
            <FileSignature size={22} />
          </div>
          <div>
            <p className="font-display text-xl">SealDesk</p>
            <p className="text-xs uppercase tracking-[0.2em] text-ink/50">Signature ops</p>
          </div>
        </div>
        <nav className="space-y-2">
          <NavLink className="block rounded px-3 py-2 hover:bg-linen" to="/">
            Dashboard
          </NavLink>
          <NavLink className="block rounded px-3 py-2 hover:bg-linen" to="/documents">
            Documents
          </NavLink>
          <NavLink className="block rounded px-3 py-2 hover:bg-linen" to="/my-assignments">
            My Assignments
          </NavLink>
          <NavLink className="block rounded px-3 py-2 hover:bg-linen" to="/my-history">
            Signed History
          </NavLink>
          <NavLink className="flex items-center gap-2 rounded bg-ink px-3 py-2 text-paper" to="/documents/upload">
            <Upload size={16} /> Upload PDF
          </NavLink>
        </nav>
        <div className="absolute bottom-6 left-6 right-6">
          <p className="mb-3 text-sm text-ink/60">{user?.email}</p>
          <button onClick={logout} className="flex w-full items-center gap-2 rounded border border-ink/15 px-3 py-2">
            <LogOut size={16} /> Logout
          </button>
        </div>
      </aside>
      <main className="px-5 py-6 lg:ml-64 lg:px-10">
        <Outlet />
      </main>
    </div>
  );
}
