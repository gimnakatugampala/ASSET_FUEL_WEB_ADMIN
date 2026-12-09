import { useEffect, useState } from "react";
import { get, post, session, signOut } from "../api";
import { litres, when } from "../format";
import { Badge, Empty, ErrorBanner, Field, Row, Screen, toast, useAction, useLoad } from "../ui";

// The page a filling station attendant sees after signing in. One job: confirm each fill
// given to a company vehicle, so the company can compare it with the storekeeper's slip.

interface Vehicle { id: string; code: string; plate: string; kind: string; asset_type: string; has_card: boolean }
interface Fill { id: string; plate: string | null; card_no: string; litres_ml: number; reference: string; occurred_at: number; status: "open" | "matched" | "differs" }
interface Home { station: { id: string; name: string; branch: string }; fills: Fill[] }

export default function StationFills() {
  const { data, error, reload } = useLoad<Home>("/station/home", 60_000);
  const [q, setQ] = useState("");
  const [found, setFound] = useState<Vehicle[]>([]);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [card, setCard] = useState("");
  const [amount, setAmount] = useState("");
  const [receipt, setReceipt] = useState("");
  const [reading, setReading] = useState("");
  const action = useAction();

  useEffect(() => {
    if (vehicle || q.trim().length < 2) { setFound([]); return; }
    const timer = setTimeout(() => get<Vehicle[]>(`/station/vehicles?q=${encodeURIComponent(q.trim())}`).then(setFound).catch(() => setFound([])), 300);
    return () => clearTimeout(timer);
  }, [q, vehicle]);

  const ml = Math.round(parseFloat(amount) * 1000);
  const ready = !!vehicle && ml > 0 && ml <= 2_000_000 && receipt.trim().length > 0;
  const save = () => action.run(async () => {
    await post("/station/fills", { asset_id: vehicle!.id, card_no: card, litres_ml: ml, reference: receipt.trim(), reading: reading.trim() });
    toast(`Saved: ${vehicle!.plate}, ${litres(ml)}`);
    setVehicle(null); setQ(""); setCard(""); setAmount(""); setReceipt(""); setReading("");
    await reload();
  });

  return (
    <div className="app">
      <Screen title={data ? data.station.name : "Filling station"} icon="station"
        action={<button className="btn small" onClick={signOut}>Sign out</button>}>
        <ErrorBanner error={error ?? action.error} />
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <b>Record a fill for a company vehicle</b>
          {vehicle ? (
            <Row icon={vehicle.kind === "machine" ? "machine" : "truck"} title={vehicle.plate} sub={`${vehicle.asset_type} · ${vehicle.code}`}
              right={<button className="btn small" onClick={() => setVehicle(null)}>Change</button>} />
          ) : (
            <>
              <Field label="Number plate or fuel card" hint="Type a few digits">
                <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. 3374" />
              </Field>
              {found.map((v) => (
                <Row key={v.id} icon={v.kind === "machine" ? "machine" : "truck"} title={v.plate} sub={`${v.asset_type} · ${v.code}`}
                  onClick={() => { setVehicle(v); if (/\d{4,}/.test(q) && v.has_card) setCard(q); }} />
              ))}
              {q.trim().length >= 2 && found.length === 0 && <p className="note">Not on the company list. Do not fill; call the company.</p>}
            </>
          )}
          <Field label="Litres"><input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} /></Field>
          <Field label="Receipt number"><input value={receipt} onChange={(e) => setReceipt(e.target.value.slice(0, 40))} /></Field>
          <Field label="Odometer (if the driver tells you)"><input inputMode="numeric" value={reading} onChange={(e) => setReading(e.target.value.replace(/[^0-9]/g, "").slice(0, 9))} /></Field>
          <button className="btn primary" disabled={!ready || action.busy} onClick={save}>{action.busy ? "Saving…" : "Save fill"}</button>
        </div>
        <h2 style={{ margin: "16px 0 8px" }}>Last 7 days</h2>
        {data && (data.fills.length ? data.fills.map((f) => (
          <Row key={f.id} icon="station" title={`${f.plate ?? f.card_no} · ${litres(f.litres_ml)}`} sub={`Receipt ${f.reference} · ${when(f.occurred_at)}`}
            right={<Badge kind={f.status === "matched" ? "ok" : f.status === "differs" ? "high" : "pending"}>
              {f.status === "matched" ? "Matched" : f.status === "differs" ? "Differs" : "Waiting"}</Badge>} />
        )) : <Empty>No fills recorded this week.</Empty>)}
        <p className="note">Signed in as {session()?.user.name}. Each fill is checked against the company's own slip.</p>
      </Screen>
    </div>
  );
}
