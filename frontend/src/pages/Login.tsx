import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login({ email, password });
      navigate("/");
    } catch (err: unknown) {
      if (err && typeof err === "object" && "response" in err) {
        const details = (err as { response: { data: { detail?: string } } }).response.data;
        setError(details.detail ?? "Login failed");
      } else {
        setError("Network error — is the backend running?");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center p-6">
      <form onSubmit={submit} className="w-full max-w-md rounded bg-paper p-8 document-shadow">
        <p className="font-display text-4xl">SealDesk</p>
        <p className="mt-2 text-ink/60">Secure document signatures with audit trails.</p>
        {error && <p className="mt-4 rounded border border-seal/30 bg-seal/10 px-4 py-2 text-sm text-seal">{error}</p>}
        <input className="mt-8 w-full rounded border border-ink/15 px-4 py-3" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="mt-3 w-full rounded border border-ink/15 px-4 py-3" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button disabled={busy} className="mt-5 w-full rounded bg-ink px-4 py-3 text-paper disabled:opacity-50">{busy ? "Please wait…" : "Login"}</button>
        <Link className="mt-4 block text-sm text-seal" to="/register">Create an account</Link>
      </form>
    </main>
  );
}
