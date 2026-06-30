import { Route, Routes } from "react-router-dom";
import { Shell } from "../components/Common/Shell";
import { Dashboard } from "../pages/Dashboard";
import { DocumentDetails } from "../pages/DocumentDetails";
import { Documents } from "../pages/Documents";
import { Login } from "../pages/Login";
import { MyAssignments } from "../pages/MyAssignments";
import { MyHistory } from "../pages/MyHistory";
import { Register } from "../pages/Register";
import { SignDocument } from "../pages/SignDocument";
import { UploadDocument } from "../pages/UploadDocument";
import { ProtectedRoute } from "./ProtectedRoute";
import { PublicRoute } from "./PublicRoute";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>
      <Route path="/sign/:token" element={<SignDocument />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<Shell />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/documents" element={<Documents />} />
          <Route path="/documents/upload" element={<UploadDocument />} />
          <Route path="/documents/:id" element={<DocumentDetails />} />
          <Route path="/my-assignments" element={<MyAssignments />} />
          <Route path="/my-history" element={<MyHistory />} />
          <Route path="/sign/pending/:documentId" element={<SignDocument />} />
        </Route>
      </Route>
    </Routes>
  );
}
