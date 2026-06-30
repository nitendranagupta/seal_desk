import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="p-10">Loading workspace...</div>;
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
