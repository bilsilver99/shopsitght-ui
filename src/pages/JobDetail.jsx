import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api/api";
import "./jobDetail.css";
import "./jobTabs.css";

export default function JobDetail() {
  const { jobNumber } = useParams();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recalcLoading, setRecalcLoading] = useState(false);

  const [tab, setTab] = useState("summary"); // summary | bom | routing
  const [bom, setBom] = useState([]);
  const [routing, setRouting] = useState([]);
  const [tabLoading, setTabLoading] = useState(false);

  const [error, setError] = useState("");

  function loadJob() {
    setLoading(true);
    setError("");
    api
      .get(`/jobs/${encodeURIComponent(jobNumber)}`)
      .then((res) => setJob(res.data))
      .catch((err) => setError(err?.response?.data?.error || err.message || "Error"))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadJob();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobNumber]);

  // Lazy-load BOM / Routing
  useEffect(() => {
    const fetchTab = async () => {
      if (tab === "summary") return;

      setTabLoading(true);
      setError("");
      try {
        if (tab === "bom") {
          const r = await api.get(`/jobs/${encodeURIComponent(jobNumber)}/bom`);
          setBom(r.data || []);
        }
        if (tab === "routing") {
          const r = await api.get(`/jobs/${encodeURIComponent(jobNumber)}/routing/rollup`);
          setRouting(r.data || []);
        }
      } catch (e) {
        setError(e?.response?.data?.error || e.message || "Error loading tab");
      } finally {
        setTabLoading(false);
      }
    };

    fetchTab();
  }, [tab, jobNumber]);

  const computed = useMemo(() => {
    const j = job || {};

    const statusText = String(j.Status || "").toLowerCase();
    const isClosed = ["closed", "complete", "completed", "c"].includes(statusText);

    // “best effort” field mapping (tolerates different column names)
    const revenue = num(pick(j, ["RevenueToDate", "Revenue", "BillingsToDate"]));
    const actualMat = num(pick(j, ["ActualMaterialCost", "MaterialCostToDate"]));
    const actualLab = num(pick(j, ["ActualLaborCost", "LaborCostToDate"]));
    const actualTotal =
      num(pick(j, ["ActualTotalCost", "TotalCost", "CostToDate"])) || actualMat + actualLab;

    const plannedMat = num(pick(j, ["PlannedMaterialCost"]));
    const plannedLab = num(pick(j, ["PlannedLaborCost"]));
    const plannedTotal = plannedMat + plannedLab;

    const gp = num(pick(j, ["GrossProfit"])) || (revenue - actualTotal);
    const margin = num(pick(j, ["GrossMarginPct"])) || (revenue ? gp / revenue : 0);

    const isRisk =
      !isClosed &&
      (margin < 0.2 || gp < 0 || (plannedTotal > 0 && actualTotal > plannedTotal));

    return {
      isClosed,
      isRisk,
      revenue,
      actualMat,
      actualLab,
      actualTotal,
      plannedMat,
      plannedLab,
      plannedTotal,
      gp,
      margin,
    };
  }, [job]);

  async function recalc() {
    try {
      setRecalcLoading(true);
      setError("");
      const res = await api.post(`/jobs/${encodeURIComponent(jobNumber)}/recalc`);

      if (res?.data?.job) setJob(res.data.job);
      else loadJob();

      // refresh current tab if needed
      if (tab === "bom") {
        const r = await api.get(`/jobs/${encodeURIComponent(jobNumber)}/bom`);
        setBom(r.data || []);
      }
      if (tab === "routing") {
        const r = await api.get(`/jobs/${encodeURIComponent(jobNumber)}/routing`);
        setRouting(r.data || []);
      }
    } catch (e) {
      setError(e?.response?.data?.error || e.message || "Recalc failed");
    } finally {
      setRecalcLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="jd-card">
        <div className="jd-title">Job {jobNumber}</div>
        <div className="jd-muted">Loading…</div>
      </div>
    );
  }

  if (error && !job) {
    return (
      <div className="jd-card">
        <div className="jd-title">Job {jobNumber}</div>
        <div className="jd-error">{error}</div>
        <div style={{ marginTop: 12 }}>
          <button className="jd-btn" onClick={loadJob}>
            Retry
          </button>
          <Link to="/jobs" className="jd-link" style={{ marginLeft: 12 }}>
            Back to Jobs
          </Link>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="jd-card">
        <div className="jd-title">Job {jobNumber}</div>
        <div className="jd-muted">Not found.</div>
        <Link
          to="/jobs"
          className="jd-link"
          style={{ marginTop: 12, display: "inline-block" }}
        >
          Back to Jobs
        </Link>
      </div>
    );
  }

  return (
    <div className="jd-wrap">
      <div className="jd-top">
        <div>
          <div className="jd-crumb">
            <Link to="/jobs" className="jd-link">
              Jobs
            </Link>
            <span className="jd-muted"> / </span>
            <span className="jd-muted">{job.JobNumber}</span>
          </div>

          <div className="jd-titleRow">
            <div className="jd-title">{job.JobNumber}</div>
            <StatusBadge
              isClosed={computed.isClosed}
              isRisk={computed.isRisk}
              status={job.Status}
            />
          </div>

          <div className="jd-subtitle">
            <strong>{job.CustomerName}</strong>
            {job.Description ? <span className="jd-muted"> — {job.Description}</span> : null}
          </div>

          <div style={{ marginTop: 12 }}>
            <div className="jd-tabs">
              <button
                className={`jd-tab ${tab === "summary" ? "active" : ""}`}
                onClick={() => setTab("summary")}
              >
                Summary
              </button>
              <button
                className={`jd-tab ${tab === "bom" ? "active" : ""}`}
                onClick={() => setTab("bom")}
              >
                BOM
              </button>
              <button
                className={`jd-tab ${tab === "routing" ? "active" : ""}`}
                onClick={() => setTab("routing")}
              >
                Routing
              </button>
            </div>
          </div>
        </div>

        <div className="jd-actions">
          <button className="jd-btn" onClick={recalc} disabled={recalcLoading}>
            {recalcLoading ? "Recalculating…" : "Recalculate"}
          </button>
        </div>
      </div>

      {error ? <div className="jd-error">{error}</div> : null}

      {/* ===================== SUMMARY TAB (RESTORED) ===================== */}
      {tab === "summary" && (
        <>
          <div className="jd-kpis">
            <Kpi title="Revenue" value={money(computed.revenue)} />
            <Kpi title="Total Cost" value={money(computed.actualTotal)} />
            <Kpi
              title="Gross Profit"
              value={money(computed.gp)}
              tone={computed.gp < 0 ? "bad" : "good"}
            />
            <Kpi
              title="Margin"
              value={(computed.margin * 100).toFixed(1) + "%"}
              tone={computed.margin < 0.2 ? "warn" : "good"}
            />
          </div>

          <div className="jd-grid">
            {/* Planned vs Actual (RESTORED) */}
            <div className="jd-card">
              <div className="jd-cardTitle">Planned vs Actual</div>

              <div className="jd-row">
                <div className="jd-label">Material</div>
                <div className="jd-val">{money(computed.plannedMat)}</div>
                <div className="jd-val">{money(computed.actualMat)}</div>
                <div
                  className={`jd-val ${
                    computed.actualMat - computed.plannedMat > 0 ? "jd-bad" : ""
                  }`}
                >
                  {money(computed.actualMat - computed.plannedMat)}
                </div>
              </div>

              <div className="jd-row">
                <div className="jd-label">Labor</div>
                <div className="jd-val">{money(computed.plannedLab)}</div>
                <div className="jd-val">{money(computed.actualLab)}</div>
                <div
                  className={`jd-val ${
                    computed.actualLab - computed.plannedLab > 0 ? "jd-bad" : ""
                  }`}
                >
                  {money(computed.actualLab - computed.plannedLab)}
                </div>
              </div>

              <div className="jd-row jd-rowTotal">
                <div className="jd-label">Total</div>
                <div className="jd-val">{money(computed.plannedTotal)}</div>
                <div className="jd-val">{money(computed.actualTotal)}</div>
                <div
                  className={`jd-val ${
                    computed.actualTotal - computed.plannedTotal > 0 ? "jd-bad" : ""
                  }`}
                >
                  {money(computed.actualTotal - computed.plannedTotal)}
                </div>
              </div>

              <div className="jd-cols">
                <div className="jd-muted">Planned</div>
                <div className="jd-muted">Actual</div>
                <div className="jd-muted">Variance</div>
              </div>

              <div className="jd-foot">
                <div className="jd-muted">
                  Last calculated:{" "}
                  {job.LastCalculatedAt ? fmtDateTime(job.LastCalculatedAt) : "—"}
                </div>
              </div>
            </div>

            {/* Job Info (RESTORED) */}
            <div className="jd-card">
              <div className="jd-cardTitle">Job Info</div>

              <InfoRow label="Status" value={job.Status || "—"} />
              <InfoRow label="Contract" value={money(pick(job, ["ContractAmount", "ContractValue"]))} />
              <InfoRow label="Created" value={job.CreatedAt ? fmtDateTime(job.CreatedAt) : "—"} />
              <InfoRow label="Start" value={job.StartDate ? fmtDate(job.StartDate) : "—"} />
              <InfoRow label="Due" value={job.DueDate ? fmtDate(job.DueDate) : "—"} />
              <InfoRow label="Close" value={job.CloseDate ? fmtDate(job.CloseDate) : "—"} />
            </div>
          </div>
        </>
      )}

      {/* ===================== BOM / ROUTING TABS ===================== */}
      {tab !== "summary" && tabLoading && (
        <div className="jd-card">
          <div className="jd-muted">Loading {tab}…</div>
        </div>
      )}

      {tab === "bom" && !tabLoading && <BOMGrid rows={bom} />}
    {tab === "routing" && !tabLoading && <RoutingGrid rows={routing} jobNumber={jobNumber} />}

    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div className="jd-infoRow">
      <div className="jd-muted">{label}</div>
      <div>{value ?? "—"}</div>
    </div>
  );
}

function Kpi({ title, value, tone }) {
  return (
    <div className={`jd-kpi ${tone ? `jd-kpi-${tone}` : ""}`}>
      <div className="jd-muted">{title}</div>
      <div className="jd-kpiVal">{value}</div>
    </div>
  );
}

function StatusBadge({ isClosed, isRisk, status }) {
  const raw = String(status || "");
  if (isClosed) {
    return (
      <span className="badge badge-closed" title="Job is closed">
        <span className="badge-dot" /> Closed
      </span>
    );
  }
  if (isRisk) {
    return (
      <span className="badge badge-risk" title="At risk: low margin or cost overrun">
        <span className="badge-dot" /> At Risk
      </span>
    );
  }
  return (
    <span className="badge badge-open" title={raw || "Open"}>
      <span className="badge-dot" /> {raw || "Open"}
    </span>
  );
}

function BOMGrid({ rows }) {
  const totals = useMemo(() => {
    const qty = rows.reduce((a, r) => a + num(pick(r, ["Qty", "Quantity", "RequiredQty"])), 0);
    const ext = rows.reduce((a, r) => a + num(pick(r, ["ExtCost", "ExtendedCost", "PlannedExtCost"])), 0);
    return { qty, ext };
  }, [rows]);

  return (
    <div className="jd-card">
      <div className="jd-cardTitle">Planned BOM</div>

      {!rows.length ? (
        <div className="muted">No planned BOM lines found for this job.</div>
      ) : (
        <>
          <table className="grid">
            <thead>
              <tr>
                <th style={{ width: 70 }}>Line</th>
                <th style={{ width: 180 }}>Item</th>
                <th>Description</th>
                <th className="num" style={{ width: 110 }}>Qty</th>
                <th style={{ width: 90 }}>UOM</th>
                <th className="num" style={{ width: 130 }}>Unit Cost</th>
                <th className="num" style={{ width: 140 }}>Ext Cost</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                const line = pick(r, ["LineNumber", "Line", "Seq", "Sequence"]) ?? idx + 1;
                const item = pick(r, ["ItemCode", "PartNumber", "Item", "ComponentItem", "StockCode"]) ?? "";
                const desc = pick(r, ["Description", "ItemDescription", "PartDescription"]) ?? "";
                const qty = num(pick(r, ["Qty", "Quantity", "RequiredQty"]));
                const uom = pick(r, ["UOM", "UnitOfMeasure"]) ?? "";
                const unit = num(pick(r, ["UnitCost", "Cost", "PlannedUnitCost"]));
                const ext = num(pick(r, ["ExtCost", "ExtendedCost", "PlannedExtCost"])) || (qty * unit);

                return (
                  <tr key={r.JobBOMPlannedID || r.ID || `${line}-${item}-${idx}`}>
                    <td>{line}</td>
                    <td>{item}</td>
                    <td>{desc}</td>
                    <td className="num">{qty ? qty.toLocaleString() : ""}</td>
                    <td>{uom}</td>
                    <td className="num">{unit ? money(unit) : ""}</td>
                    <td className="num">{ext ? money(ext) : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="grid-foot">
            <div>Total Qty: {totals.qty.toLocaleString()}</div>
            <div>Total Ext: {money(totals.ext)}</div>
          </div>
        </>
      )}
    </div>
  );
}

function RoutingGrid({ rows,jobNumber }) {
  const [timeOpen, setTimeOpen] = useState(false);
  const [timeRow, setTimeRow] = useState(null);

  const totals = useMemo(() => {
    const ph = rows.reduce((a, r) => a + num(pick(r, ["PlannedHours"])), 0);
    const pc = rows.reduce((a, r) => a + num(pick(r, ["PlannedLaborCost"])), 0);
    const ah = rows.reduce((a, r) => a + num(pick(r, ["ActualHours"])), 0);
    const ac = rows.reduce((a, r) => a + num(pick(r, ["ActualLaborCost"])), 0);
    return { ph, pc, ah, ac };
  }, [rows]);

  const openTime = (r) => {
    setTimeRow(r);
    setTimeOpen(true);
  };

  return (
    <div className="jd-card">
      <div className="jd-cardTitle">Routing (Planned vs Actual)</div>

      {!rows.length ? (
        <div className="muted">No routing steps found for this job.</div>
      ) : (
        <>
          <table className="grid">
            <thead>
              <tr>
                <th style={{ width: 70 }}>Op</th>
                <th style={{ width: 110 }}>Oper</th>
                <th style={{ width: 130 }}>Work Ctr</th>
                <th>Description</th>

                <th className="num" style={{ width: 110 }}>Planned Hrs</th>
                <th className="num" style={{ width: 120 }}>Planned $</th>

                <th className="num" style={{ width: 110 }}>Actual Hrs</th>
                <th className="num" style={{ width: 120 }}>Actual $</th>

                <th className="num" style={{ width: 110 }}>Δ Hrs</th>
                <th className="num" style={{ width: 120 }}>Δ $</th>

                <th style={{ width: 110 }}></th>
              </tr>
            </thead>

            <tbody>
              {rows.map((r, idx) => {
                const opSeq = pick(r, ["OperationNumber", "OpSeq"]) ?? idx + 1;
                const opCode = pick(r, ["OperationCode"]) ?? "";
                const opDesc = pick(r, ["OperationDescription"]) ?? "";
                const wcCode = pick(r, ["WorkCenterCode"]) ?? "";
                const wcDesc = pick(r, ["WorkCenterDescription"]) ?? "";

                const plannedHrs = num(pick(r, ["PlannedHours"]));
                const plannedCost = num(pick(r, ["PlannedLaborCost"]));

                const actualHrs = num(pick(r, ["ActualHours"]));
                const actualCost = num(pick(r, ["ActualLaborCost"]));

                const dh = actualHrs - plannedHrs;
                const dc = actualCost - plannedCost;

                const over = dc > 0.0001 || dh > 0.0001;
                const under = dc < -0.0001 || dh < -0.0001;

                return (
                  <tr
                    key={r.JobRoutingPlannedID || r.ID || `${opSeq}-${opCode}-${idx}`}
                    className={over ? "row-over" : under ? "row-under" : ""}
                  >
                    <td>{opSeq ?? ""}</td>
                    <td title={opDesc || opCode}>{opCode}</td>
                    <td title={wcDesc || wcCode}>{wcCode}</td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{opDesc || opCode || "—"}</div>
                      {wcDesc ? <div className="jd-muted">{wcDesc}</div> : null}
                    </td>

                    <td className="num">{plannedHrs ? plannedHrs.toFixed(2) : ""}</td>
                    <td className="num">{plannedCost ? money(plannedCost) : ""}</td>

                    <td className="num">{actualHrs ? actualHrs.toFixed(2) : "0.00"}</td>
                    <td className="num">{money(actualCost)}</td>

                    <td className={`num ${over ? "jd-bad" : ""}`}>{dh.toFixed(2)}</td>
                    <td className={`num ${over ? "jd-bad" : ""}`}>{money(dc)}</td>

                    <td style={{ textAlign: "right" }}>
                      <button className="jd-btn jd-btn-sm" onClick={() => openTime(r)}>
                        Add Time
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="grid-foot">
            <div>Planned: {totals.ph.toFixed(2)} hrs / {money(totals.pc)}</div>
            <div>Actual: {totals.ah.toFixed(2)} hrs / {money(totals.ac)}</div>
          </div>

          {timeOpen && (
            <AddTimeModal
              row={timeRow}
              onClose={() => {
                setTimeOpen(false);
                setTimeRow(null);
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function pick(obj, keys) {
  for (const k of keys) {
    if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return null;
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

const money = (n) =>
  "$" + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0 });

function fmtDateTime(s) {
  const d = new Date(s);
  return d.toLocaleString();
}

function fmtDate(s) {
  const d = new Date(s);
  return d.toLocaleDateString();
}

function AddTimeModal({ row, onClose }) {
  const opSeq = pick(row, ["OperationNumber", "OpSeq"]);
  const operationCode = pick(row, ["OperationCode"]) || "";
  const workCenterCode = pick(row, ["WorkCenterCode"]) || "";

  const [workDate, setWorkDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [employeeCode, setEmployeeCode] = useState("BILL");
  const [hours, setHours] = useState("1.00");
  const [laborRate, setLaborRate] = useState(
    String(num(pick(row, ["LaborRate"])) || 60)
  );
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    try {
      setSaving(true);
      setErr("");

      // NOTE: this endpoint doesn't exist yet — we add it next.
      console.log("Saving time for job", row.JobNumber);
      await api.post(`/jobs/${encodeURIComponent(row.JobNumber)}/labor`, {
        opSeq,
        operationCode,
        workCenterCode,
        workDate,
        employeeCode,
        hours: Number(hours),
        laborRate: Number(laborRate),
        notes,
      });

      onClose();
    } catch (e) {
      setErr(e?.response?.data?.error || e.message || "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-title">Add Time</div>

        <div className="modal-sub">
          Op {opSeq ?? "—"} • {operationCode} {workCenterCode ? `• ${workCenterCode}` : ""}
        </div>

        {err ? <div className="jd-error">{err}</div> : null}

        <div className="modal-grid">
          <label>
            Date
            <input type="date" value={workDate} onChange={(e) => setWorkDate(e.target.value)} />
          </label>

          <label>
            Employee
            <input value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} />
          </label>

          <label>
            Hours
            <input value={hours} onChange={(e) => setHours(e.target.value)} />
          </label>

          <label>
            Rate
            <input value={laborRate} onChange={(e) => setLaborRate(e.target.value)} />
          </label>

          <label className="modal-notes">
            Notes
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </label>
        </div>

        <div className="modal-actions">
          <button className="jd-btn jd-btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="jd-btn" onClick={save} disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
