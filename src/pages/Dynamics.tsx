import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ApiError, post, put, type DynamicsConnection, type DynamicsTest } from "../api";
import { Badge, ErrorBanner, Field, Icon, Screen, Segments, Switch, toast, useAction, useLoad } from "../ui";

type Form = Omit<DynamicsConnection, "source" | "has_password" | "password_lost" | "password_survives_restart" | "today"> & { password: string };

function Toggle({ title, sub, on, onChange }: { title: string; sub: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="toggle">
      <div><b>{title}</b><span>{sub}</span></div>
      <Switch on={on} label={title} onChange={onChange} />
    </div>
  );
}

export default function Dynamics() {
  const { data, error } = useLoad<DynamicsConnection>("/admin/erp/connection");
  const [form, setForm] = useState<Form | null>(null);
  const [test, setTest] = useState<DynamicsTest | null>(null);
  const [companies, setCompanies] = useState<string[]>([]);
  const [moved, setMoved] = useState<string | null>(null);
  const nav = useNavigate();
  const testing = useAction();
  const saving = useAction();

  useEffect(() => {
    if (!data) return;
    const { source, has_password, password_lost, password_survives_restart, today, ...values } = data;
    setForm({ ...values, enabled: source === "none" ? true : values.enabled, go_live: values.go_live || (source === "none" ? today : ""), password: "" });
  }, [data]);

  if (!data || !form) return <Screen title="Dynamics" back="/setup" layout="form"><ErrorBanner error={error} /></Screen>;

  const set = (changes: Partial<Form>) => { setForm({ ...form, ...changes }); setTest(null); setMoved(null); };
  const body = () => ({ ...form, go_live: form.go_live || null });
  const ready = !!form.server_url.trim() && !!form.username.trim() && (!!form.password || data.has_password);
  const windows = form.auth === "ntlm";

  const tryIt = () => testing.run(async () => {
    setTest(null);
    const r = await post<DynamicsTest>("/admin/erp/connection/test", body());
    setCompanies(r.companies);
    setTest(r);
  });
  const save = (choice?: "fresh" | "keep") => saving.run(async () => {
    try {
      await put("/admin/erp/connection", { ...body(), switch: choice });
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) { setMoved(e.message); return; }
      throw e;
    }
    toast(form.enabled ? "Saved. Dynamics is checked every few minutes." : "Saved. The link is off.");
    nav("/erp");
  });

  return (
    <Screen title="Dynamics" back="/setup" layout="form">
      {data.password_lost && <div className="banner warn"><Icon name="warn" />The saved password can no longer be read because the server's secret key changed. Type it again and save.</div>}

      <div className="card stack">
        <b>Connection</b>
        <Field label="Server link" hint="From IT: the OData V4 URL, like https://server:7048/BC140/ODataV4">
          <input value={form.server_url} inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false} onChange={(e) => set({ server_url: e.target.value })} />
        </Field>
        {/^\s*http:/i.test(form.server_url) && <p className="note">This link starts with http, so {windows ? "fuel data" : "the password"} travels unprotected on the network. Ask IT for an https link.</p>}
        <Field label="Sign-in type">
          <Segments value={form.auth} onChange={(auth) => set({ auth })} options={[["basic", "Dynamics user"], ["ntlm", "Windows user"]]} />
        </Field>
        <Field label="User name" hint={windows ? "Like COMPANY\\assetfuel" : undefined}>
          <input value={form.username} autoCapitalize="off" autoComplete="off" spellCheck={false} onChange={(e) => set({ username: e.target.value })} />
        </Field>
        <Field label={windows ? "Password" : "Password or web service key"} hint={data.has_password ? "Leave empty to keep the saved one. It is never shown." : "Kept encrypted on the server and never shown again"}>
          <input type="password" autoComplete="new-password" value={form.password} onChange={(e) => set({ password: e.target.value })} />
        </Field>
        <Field label="Company" hint={companies.length ? undefined : "Exactly as in Dynamics, or leave empty and press Test connection to choose"}>
          {companies.length ? (
            <select value={companies.includes(form.company) ? form.company : ""} onChange={(e) => set({ company: e.target.value })}>
              <option value="">Choose the company</option>
              {companies.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          ) : <input value={form.company} onChange={(e) => set({ company: e.target.value })} />}
        </Field>
        {!data.password_survives_restart && <p className="note">The server has no fixed secret key, so this password must be typed again after each server restart. IT can set ASSET_FUEL_SECRET_KEY.</p>}
      </div>

      <div className="card stack">
        <b>What to link</b>
        <Toggle title="Link is on" sub="Reads posted diesel entries and marks matching slips Posted" on={form.enabled} onChange={(enabled) => set({ enabled })} />
        <Toggle title="Read purchase orders" sub="Storekeepers can pick the order when a delivery arrives" on={form.read_orders} onChange={(read_orders) => set({ read_orders })} />
        <Toggle title="Send slips as draft entries" sub="Each new slip goes to the item journal. Accounts checks and posts it in Dynamics" on={form.send_drafts} onChange={(send_drafts) => set({ send_drafts })} />
        {form.send_drafts && (
          <div className="checks">
            <label><input type="checkbox" checked={form.draft_issues} onChange={(e) => set({ draft_issues: e.target.checked })} />Fuel given (GIN)</label>
            <label><input type="checkbox" checked={form.draft_receipts} onChange={(e) => set({ draft_receipts: e.target.checked })} />Fuel received (GRN), except deliveries on a purchase order</label>
          </div>
        )}
        <Field label="Start date" hint="Earlier slips and Dynamics entries are left alone">
          <input type="date" value={form.go_live} onChange={(e) => set({ go_live: e.target.value })} />
        </Field>
      </div>

      <details className="card">
        <summary>Names used in Dynamics</summary>
        <div className="stack">
          <p className="note">Change these only if IT used other names.</p>
          <Field label="Diesel item number"><input value={form.item_no} onChange={(e) => set({ item_no: e.target.value })} /></Field>
          <Field label="Location list (page 15)"><input value={form.locations_service} onChange={(e) => set({ locations_service: e.target.value })} /></Field>
          <Field label="Item ledger entries (page 38)"><input value={form.ledger_service} onChange={(e) => set({ ledger_service: e.target.value })} /></Field>
          <Field label="Purchase lines (page 518)"><input value={form.orders_service} onChange={(e) => set({ orders_service: e.target.value })} /></Field>
          <Field label="Item journal (page 40)"><input value={form.draft_service} onChange={(e) => set({ draft_service: e.target.value })} /></Field>
          <Field label="Journal template"><input maxLength={10} value={form.draft_template} onChange={(e) => set({ draft_template: e.target.value })} /></Field>
          <Field label="Journal batch"><input maxLength={10} value={form.draft_batch} onChange={(e) => set({ draft_batch: e.target.value })} /></Field>
        </div>
      </details>

      {test && (
        <div className="card stack" aria-live="polite">
          <b>{test.ok ? "Everything works" : "Not ready yet"}</b>
          {test.steps.map((s) => (
            <div key={s.name} className="check-row"><Badge kind={s.ok ? "ok" : "high"}>{s.ok ? "OK" : "Fix"}</Badge><div><b>{s.name}</b><span>{s.message}</span></div></div>
          ))}
        </div>
      )}
      {moved && (
        <div className="card callout">
          <b>Is this a different company?</b>
          <p className="note">{moved}</p>
          <button className="btn" disabled={saving.busy} onClick={() => save("fresh")}>Different company: start fresh</button>
          <button className="btn" disabled={saving.busy} onClick={() => save("keep")}>Same company, new address</button>
          <p className="note">Starting fresh puts slips linked to the old company back to waiting. Slips and stock do not change.</p>
        </div>
      )}
      <ErrorBanner error={testing.error ?? saving.error} />
      <div className="actions">
        <button className="btn" disabled={!ready || testing.busy || saving.busy} onClick={tryIt}>{testing.busy ? "Testing…" : "Test connection"}</button>
        <button className="btn primary" disabled={!ready || !form.company || testing.busy || saving.busy} onClick={() => save()}>{saving.busy ? "Saving…" : "Save"}</button>
      </div>
      <p className="note">Testing only reads. It never adds or changes anything in Dynamics.</p>
    </Screen>
  );
}
