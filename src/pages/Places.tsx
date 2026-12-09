import { useState } from "react";
import { Link } from "react-router-dom";
import { patch, post, request, type Location, type Station } from "../api";
import { isoDay, litres, when } from "../format";
import { isAdmin } from "../App";
import { Badge, Empty, ErrorBanner, Field, Row, Screen, Switch, toast, useAction, useLoad } from "../ui";

export default function Stations() {
  const { data, error, reload } = useLoad<Station[]>("/admin/stations");
  const [name, setName] = useState("");
  const [branch, setBranch] = useState("");
  const action = useAction();
  const add = () => action.run(async () => { await post("/admin/stations", { name, branch }); setName(""); setBranch(""); toast("Station added"); await reload(); });
  const toggle = (s: Station, active: boolean) => action.run(async () => { await patch(`/admin/stations/${s.id}`, { ...s, active }); await reload(); });
  return (
    <Screen title="Outside stations" back="/setup">
      <ErrorBanner error={error ?? action.error} />
      {data?.length === 0 && <Empty>No stations yet.</Empty>}
      {data?.map((s) => (
        <Row key={s.id} icon="station" title={s.name} sub={[s.branch, s.bc_vendor_no && `BC vendor ${s.bc_vendor_no}`].filter(Boolean).join(" · ") || "–"}
          right={isAdmin() ? <Switch on={s.active} label={`${s.name} active`} onChange={(v) => toggle(s, v)} /> : undefined} />
      ))}
      {isAdmin() && (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <b>Add a station</b>
          <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ceypetco" /></Field>
          <Field label="Branch / town"><input value={branch} onChange={(e) => setBranch(e.target.value)} placeholder="Kandy Rd" /></Field>
          <button className="btn primary" disabled={name.trim().length < 2 || action.busy} onClick={add}>Add station</button>
        </div>
      )}
      <StationFills />
      {isAdmin() && data && data.length > 0 && <StatementCheck stations={data} />}
    </Screen>
  );
}

interface Fill { id: string; station_name: string | null; plate: string | null; card_no: string; litres_ml: number; reference: string; occurred_at: number; status: "open" | "matched" | "differs"; movement_id: string | null }

/** Fills confirmed by filling station logins this week, and whether a storekeeper slip matches each. */
function StationFills() {
  const { data } = useLoad<Fill[]>("/admin/station-fills?days=7", 60_000);
  if (!data || data.length === 0) return null;
  return (
    <>
      <p className="section">Confirmed by stations (7 days)</p>
      {data.map((f) => (
        <Row key={f.id} icon="station" to={f.movement_id ? `/movements/${f.movement_id}` : undefined}
          title={`${f.plate ?? `card ${f.card_no}`} · ${litres(f.litres_ml)}`} sub={`${f.station_name ?? ""} · receipt ${f.reference} · ${when(f.occurred_at)}`}
          right={<Badge kind={f.status === "matched" ? "ok" : f.status === "differs" ? "high" : "pending"}>{f.status === "matched" ? "Slip matches" : f.status === "differs" ? "Differs" : "No slip yet"}</Badge>} />
      ))}
    </>
  );
}

interface StatementLine { row: number; date: string | null; receipt: string; plate: string; litres_ml: number; movement_id?: string; slip_no?: string; recorded_ml?: number; difference_ml?: number }
interface StatementResult { station: string; lines: number; matched: StatementLine[]; not_recorded: StatementLine[]; not_on_statement: { movement_id: string; slip_no: string; reference: string; litres_ml: number; plate: string | null; date: string }[]; statement_ml: number; recorded_ml: number }

/** FR-26: upload the station's monthly statement; each billed line is matched with a receipt recorded in the app. */
function StatementCheck({ stations }: { stations: Station[] }) {
  const [station, setStation] = useState(stations[0].id);
  const [start, setStart] = useState(isoDay(-31));
  const [end, setEnd] = useState(isoDay());
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<StatementResult | null>(null);
  const action = useAction();
  const run = () => action.run(async () => {
    const form = new FormData();
    form.append("file", file!);
    setResult(await request("POST", `/admin/stations/${station}/statement?start=${start}&end=${end}`, form));
  });
  const off = (result?.matched ?? []).filter((m) => Math.abs(m.difference_ml ?? 0) > 500);
  return (
    <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <b>Check a station statement</b>
      <p className="note">Upload the station's bill as Excel or CSV with columns like Date, Bill No, Vehicle No, Qty (L) and Amount. Each line is matched with a receipt recorded on the tablets.</p>
      <Field label="Station">
        <select value={station} onChange={(e) => setStation(e.target.value)}>{stations.map((s) => <option key={s.id} value={s.id}>{s.name}{s.branch ? `, ${s.branch}` : ""}</option>)}</select>
      </Field>
      <div className="inline">
        <Field label="From"><input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <input type="file" accept=".xlsx,.csv" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <ErrorBanner error={action.error} />
      <button className="btn primary" disabled={!file || action.busy} onClick={run}>{action.busy ? "Checking…" : "Check statement"}</button>
      {result && <>
        <p className="note">{result.lines} lines, billed {litres(result.statement_ml)}. Recorded in the app {litres(result.recorded_ml)}. {result.matched.length} matched.</p>
        {result.not_recorded.length > 0 && <div className="banner warn"><div><b>Billed, but no slip in the app ({result.not_recorded.length})</b>
          <ul>{result.not_recorded.map((l) => <li key={l.row}>Row {l.row}: {l.date ?? ""} · bill {l.receipt || "-"} · {l.plate || "no vehicle"} · {litres(l.litres_ml)}</li>)}</ul></div></div>}
        {off.length > 0 && <div className="banner warn"><div><b>Litres differ ({off.length})</b>
          <ul>{off.map((l) => <li key={l.row}><Link to={`/movements/${l.movement_id}`}>{l.slip_no}</Link>: billed {litres(l.litres_ml)}, recorded {litres(l.recorded_ml ?? 0)}</li>)}</ul></div></div>}
        {result.not_on_statement.length > 0 && <div className="banner info"><div><b>Recorded, but not on the statement ({result.not_on_statement.length})</b>
          <ul>{result.not_on_statement.map((m) => <li key={m.movement_id}><Link to={`/movements/${m.movement_id}`}>{m.slip_no}</Link>: {m.date} · receipt {m.reference} · {m.plate ?? ""} · {litres(m.litres_ml)}</li>)}</ul></div></div>}
        {result.not_recorded.length === 0 && off.length === 0 && result.not_on_statement.length === 0 && <div className="banner info">Everything on the statement matches the app.</div>}
      </>}
    </div>
  );
}

export function Locations() {
  const { data, error, reload } = useLoad<Location[]>("/admin/locations");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [q, setQ] = useState("");
  const action = useAction();
  const add = () => action.run(async () => { await post("/admin/locations", { code, name }); setCode(""); setName(""); toast("Location added"); await reload(); });
  const update = (l: Location, change: Partial<Location>) => action.run(async () => { await patch(`/admin/locations/${l.code}`, change); await reload(); });
  const list = (data ?? []).filter((l) => !q || `${l.code} ${l.name}`.toUpperCase().includes(q.toUpperCase()));
  return (
    <Screen title="Locations and sites" back="/setup">
      <p className="note">Sites that receive fuel in barrels appear on the tablet under "Give fuel › Site". Switch off codes like IN-TRANSIT or INV_ADJ.</p>
      <Field label="Search"><input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
      <ErrorBanner error={error ?? action.error} />
      {list.map((l) => (
        <Row key={l.code} icon="site" title={<>{l.code} {l.from_bc && <Badge kind="neutral">BC</Badge>}</>}
          sub={`${l.name}${l.active ? (l.receives_barrels ? " · gets barrels" : " · no barrels") : " · off"}`}
          right={isAdmin() ? <Switch on={l.active && l.receives_barrels} label={`${l.code} gets barrels`} onChange={(v) => update(l, v ? { active: true, receives_barrels: true } : { receives_barrels: false })} /> : undefined} />
      ))}
      {isAdmin() && (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <b>Add a location by hand</b>
          <p className="note">Only if it is not in Business Central yet. Use the same code as BC.</p>
          <div className="inline">
            <Field label="Code"><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} /></Field>
            <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          </div>
          <button className="btn primary" disabled={code.length < 2 || !name || action.busy} onClick={add}>Add location</button>
        </div>
      )}
    </Screen>
  );
}
