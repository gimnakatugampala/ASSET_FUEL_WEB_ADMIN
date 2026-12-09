import { useState, type FormEvent } from "react";
import { signIn } from "../api";
import { ErrorBanner, Field, Icon, useAction } from "../ui";

export default function SignIn() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();
  const expired = sessionStorage.getItem("assetfuel.expired");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    sessionStorage.removeItem("assetfuel.expired");
    run(() => signIn(username, password));
  };

  return (
    <div className="signin-page">
      <section className="signin-hero" aria-hidden>
        <div className="brand"><span className="brand-mark"><Icon name="fuel" size={22} /></span><span className="brand-text"><b>Asset Fuel</b><small>Admin</small></span></div>
        <div className="hero-copy">
          <h2>Every litre, from the tank to the vehicle.</h2>
          <p>Live stock at every store, slips that need a second look, and what still waits for Business Central.</p>
        </div>
        <ul className="hero-points">
          <li><Icon name="live" size={20} />Fuel issued today, as tablets sync</li>
          <li><Icon name="bell" size={20} />Alerts for suspicious slips</li>
          <li><Icon name="erp" size={20} />Slips matched to BC documents</li>
        </ul>
      </section>
      <header className="header signin-header"><span className="header-icon"><Icon name="fuel" /></span><div className="header-text"><h1>Asset Fuel</h1></div></header>
      <form className="signin" onSubmit={submit}>
        <div className="signin-card">
          <h2>Sign in to Asset Fuel</h2>
          <p className="note">For admins and the office. Storekeepers use the store tablet.</p>
          {expired && !error && <div className="banner warn">Your session ended. Sign in again to continue.</div>}
          <ErrorBanner error={error} />
          <Field label="Work email or user name">
            <input autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required autoFocus />
          </Field>
          <Field label="Password" hint="Forgot it? Ask another admin to set a new one in Setup › People.">
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          <div className="spacer" />
          <button className="btn primary" disabled={busy || !username || !password}>{busy ? "Signing in…" : "Sign in"}</button>
        </div>
      </form>
    </div>
  );
}
