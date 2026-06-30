import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function PublicRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-10">Loading...</div>;
  }
  return user ? <Navigate to="/" replace /> : <Outlet />;
}
