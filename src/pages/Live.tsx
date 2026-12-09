import { Link } from "react-router-dom";
import type { Dashboard } from "../api";
import { ago, litres } from "../format";
import { Empty, ErrorBanner, Icon, Screen, Stat, useLoad } from "../ui";
import { MovementRow } from "./rows";

export default function Live() {
  const { data, error, loading } = useLoad<Dashboard>("/admin/dashboard", 30_000);
  const loadedAt = data ? Date.now() : null;
  const issued = data?.stores.reduce((sum, s) => sum + s.given_today_ml, 0) ?? 0;
  const received = data?.stores.reduce((sum, s) => sum + (s.received_today_ml ?? 0), 0) ?? 0;
  const review = data ? data.alerts_open.high + data.alerts_open.medium + data.counts_waiting + data.corrections_waiting : 0;

  return (
    <Screen title="Live" icon="fuel" layout="grid">
      <ErrorBanner error={error} />
      {loading && !data && <Empty>Loading…</Empty>}
      {data && (
        <>
          <div className="stats">
            <Stat label="Issued today" value={litres(issued)} icon="out" />
            {data.stores.length === 1
              ? <Stat label={`${data.stores[0].code} stock`} value={litres(data.stores[0].stock_ml)} warn={(data.stores[0].stock_ml ?? 0) < 0} icon="store" />
              : <Stat label="Received today" value={litres(received)} icon="in" />}
            <Stat label="Outside fuel today" value={litres(data.outside_today_ml)} icon="receipt" />
            <Stat label="Need review" value={review} warn={review > 0} icon="bell" to="/alerts" />
          </div>
          <p className="note">Updated {ago(loadedAt)}{data.stores.length === 1 ? ` · tablet seen ${ago(data.stores[0].tablet_last_seen)}` : ""}</p>
          {review > 0 && (
            <Link to="/alerts" className="banner warn"><Icon name="warn" size={20} /><span>{review} item{review > 1 ? "s" : ""} need review. Tap to open</span></Link>
          )}
          {data.erp.enabled && data.erp.last_error && (
            <Link to="/erp" className="banner error"><Icon name="erp" size={20} /><span>Business Central link: {data.erp.last_error}</span></Link>
          )}
          {data.stores.length > 1 && <p className="section">Stores and tanks</p>}
          {data.stores.length > 1 && data.stores.map((s) => {
            const full = s.capacity_ml ? Math.max(0, Math.min(100, ((s.stock_ml ?? 0) / s.capacity_ml) * 100)) : null;
            return (
              <Link className="card tank cell" key={s.id} to={`/setup/stores/${s.id}`}>
                <div className="tank-head">
                  <span className="tank-code">{s.code}</span>
                  <span className={`tank-litres${(s.stock_ml ?? 0) < 0 ? " neg" : ""}`}>{litres(s.stock_ml)}</span>
                </div>
                <div className="note">{s.name}</div>
                {full !== null && <div className={`bar${full < 15 ? " low" : ""}`}><i style={{ width: `${full}%` }} /></div>}
                <div className="tank-foot">
                  <span>Given today <b>{litres(s.given_today_ml)}</b></span>
                  <span>Tablet {ago(s.tablet_last_seen)}</span>
                </div>
              </Link>
            );
          })}
          <p className="section">Latest entries</p>
          {data.recent.length === 0 && <Empty>No fuel recorded yet. Entries appear here as soon as a tablet syncs.</Empty>}
          {data.recent.map((m) => <MovementRow key={m.id} m={m} />)}
          {data.recent.length > 0 && <Link className="btn" to="/setup/reports">All entries and reports</Link>}
        </>
      )}
    </Screen>
  );
}
