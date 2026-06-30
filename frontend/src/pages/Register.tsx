import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../api/authApi";

export function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await register({ name, email, password });
      navigate("/login");
    } catch (err: unknown) {
      if (err && typeof err === "object" && "response" in err) {
        const details = (err as { response: { data: { detail?: string } } }).response.data;
        setError(details.detail ?? "Registration failed");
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
        <p className="font-display text-4xl">Create workspace</p>
        {error && <p className="mt-4 rounded border border-seal/30 bg-seal/10 px-4 py-2 text-sm text-seal">{error}</p>}
        <input className="mt-8 w-full rounded border border-ink/15 px-4 py-3" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
        <input className="mt-3 w-full rounded border border-ink/15 px-4 py-3" placeholder="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className="mt-3 w-full rounded border border-ink/15 px-4 py-3" placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        <button disabled={busy} className="mt-5 w-full rounded bg-ink px-4 py-3 text-paper disabled:opacity-50">{busy ? "Please wait…" : "Register"}</button>
        <Link className="mt-4 block text-sm text-seal" to="/login">Back to login</Link>
      </form>
    </main>
  );
}
