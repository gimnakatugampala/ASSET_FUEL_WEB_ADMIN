import { useState } from "react";
import { download, type Movement, type Store } from "../api";
import { isoDay, litres } from "../format";
import { Badge, Empty, ErrorBanner, Field, Row, Screen, Segments, toast, useAction, useLoad } from "../ui";
import { MovementRow } from "./rows";

type Group = "asset" | "store" | "site" | "day" | "ownership" | "supplier" | "work_site" | "type";
const GROUPS: [Group, string][] = [["asset", "Vehicle or machine"], ["type", "Type (tipper, excavator…)"], ["ownership", "Company or rented"],
  ["supplier", "Rental supplier"], ["work_site", "Work site"], ["site", "Barrels sent to site"], ["store", "Store"], ["day", "Day"]];
interface Efficiency { asset_id: string; plate: string; kind: string; asset_type: string; ownership: string; fills: number; litres_ml: number; readings: number; value: number | null; unit: string; status: "ok" | "check" | "insufficient" | "readings_backwards"; type_median?: number }
interface Item { key: string; label: string; from_stores_ml: number; outside_ml: number; fills: number; kind?: string; ownership?: string; rental_supplier?: string }

export default function Reports() {
  const [start, setStart] = useState(isoDay(-30));
  const [end, setEnd] = useState(isoDay());
  const [group, setGroup] = useState<Group>("asset");
  const [view, setView] = useState<"totals" | "efficiency" | "entries">("totals");
  const [store, setStore] = useState("");
  const [q, setQ] = useState("");
  const { data: stores } = useLoad<Store[]>("/admin/stores");
  const totals = useLoad<{ items: Item[] }>(view === "totals" ? `/admin/reports/consumption?start=${start}&end=${end}&group=${group}` : null);
  const eff = useLoad<{ items: Efficiency[] }>(view === "efficiency" ? `/admin/reports/efficiency?start=${start}&end=${end}` : null);
  const entries = useLoad<{ total: number; items: Movement[] }>(view === "entries"
    ? `/admin/movements?start=${start}&end=${end}&limit=200${store ? `&store_id=${store}` : ""}${q ? `&q=${encodeURIComponent(q)}` : ""}` : null);
  const action = useAction();
  const sum = (totals.data?.items ?? []).reduce((s, i) => s + i.from_stores_ml + i.outside_ml, 0);
  const exportXlsx = () => action.run(async () => {
    await download("GET", `/admin/reports/movements.xlsx?start=${start}&end=${end}${store ? `&store_id=${store}` : ""}`, `asset-fuel-${start}-to-${end}.xlsx`);
    toast("Excel file ready");
  });

  return (
    <Screen title="Reports" back="/setup" layout="grid">
      <div className="inline">
        <Field label="From"><input type="date" value={start} max={end} onChange={(e) => setStart(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></Field>
      </div>
      <Segments value={view} onChange={setView} options={[["totals", "Fuel issued"], ["efficiency", "Efficiency"], ["entries", "All entries"]]} />
      <ErrorBanner error={totals.error ?? eff.error ?? entries.error ?? action.error} />
      {view === "efficiency" ? (
        <>
          <p className="note">km per litre for vehicles and litres per hour for machines, worked out fill to fill from the odometer or hour readings typed on Give fuel. With fewer than 3 readings it shows fuel issued only.</p>
          {eff.data?.items.length === 0 && <Empty>No fills in these dates.</Empty>}
          {eff.data?.items.map((i) => (
            <Row key={i.asset_id} icon={i.kind === "machine" ? "machine" : "truck"} to={`/assets/${i.asset_id}`}
              title={<>{i.plate} {i.status === "check" && <Badge kind="high">Check</Badge>}{i.status === "readings_backwards" && <Badge kind="medium">Readings go backwards</Badge>}</>}
              sub={`${i.asset_type || (i.kind === "machine" ? "Machine" : "Vehicle")} · ${i.fills} fills · ${litres(i.litres_ml)} · ${i.readings} readings${i.type_median ? ` · same type ${i.type_median} ${i.unit}` : ""}`}
              right={<b>{i.value != null ? `${i.value} ${i.unit}` : "Insufficient data"}</b>} />
          ))}
        </>
      ) : view === "totals" ? (
        <>
          <Field label="Group by">
            <select value={group} onChange={(e) => setGroup(e.target.value as Group)}>
              {GROUPS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
          <p className="note">Total {litres(sum)}. This is fuel issued, not consumption: efficiency needs odometer or hour readings.</p>
          {totals.data?.items.length === 0 && <Empty>No fuel issued in these dates.</Empty>}
          {totals.data?.items.map((i) => (
            <Row key={i.key} icon={group === "asset" ? (i.kind === "machine" ? "machine" : "truck") : group === "site" || group === "work_site" ? "site" : group === "store" ? "store" : "chart"}
              to={group === "asset" ? `/assets/${i.key}` : undefined}
              title={<>{i.label} {i.ownership && <Badge kind={i.ownership}>{i.ownership === "rented" ? "Rented" : "Company"}</Badge>}</>}
              sub={`${i.fills} fills · ${litres(i.from_stores_ml)} from stores${i.outside_ml ? ` · ${litres(i.outside_ml)} outside` : ""}${i.rental_supplier ? ` · ${i.rental_supplier}` : ""}`}
              right={<b>{litres(i.from_stores_ml + i.outside_ml)}</b>} />
          ))}
        </>
      ) : (
        <>
          <div className="inline">
            <Field label="Store">
              <select value={store} onChange={(e) => setStore(e.target.value)}>
                <option value="">All stores</option>
                {stores?.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
              </select>
            </Field>
            <Field label="Slip, plate or site"><input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
          </div>
          {entries.data && <p className="note">{entries.data.total} entries{entries.data.total > 200 ? " (showing the latest 200; export for all)" : ""}</p>}
          {entries.data?.items.map((m) => <MovementRow key={m.id} m={m} />)}
        </>
      )}
      <button className="btn" disabled={action.busy} onClick={exportXlsx}>Export Excel</button>
    </Screen>
  );
}
