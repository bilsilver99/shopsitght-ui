import React, { useEffect, useMemo, useState } from "react";
import { api } from "../api/api";
import { useNavigate } from "react-router-dom";
import "./jobs.css";

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [q, setQ] = useState("");
  const [onlyRisk, setOnlyRisk] = useState(false);

  // sorting
  const [sort, setSort] = useState({ key: "JobNumber", dir: "asc" });

  const navigate = useNavigate();

  useEffect(() => {
    api.get("/jobs")
      .then((res) => setJobs(res.data || []))
      .catch((err) => console.error(err?.response?.data || err));
  }, []);

  const rows = useMemo(() => {
    // add computed fields used by UI (risk, closed, etc.)
    const enriched = (jobs || []).map((j) => {
      const statusText = String(j.Status || "").toLowerCase();
      const isClosed = ["closed", "complete", "completed", "c"].includes(
        statusText
      );

      const plannedTotal =
        Number(j.PlannedMaterialCost || 0) + Number(j.PlannedLaborCost || 0);

      const actualTotal = Number(j.ActualTotalCost || 0);
      const margin = Number(j.GrossMarginPct || 0);
      const gp = Number(j.GrossProfit || 0);

      const isRisk =
        !isClosed &&
        (margin < 0.2 ||
          gp < 0 ||
          (plannedTotal > 0 && actualTotal > plannedTotal));

      // risk band (visual)
      // 0 = good, 1 = warn, 2 = danger
      const riskBand =
        isClosed ? 0 : gp < 0 || margin < 0.1 ? 2 : margin < 0.2 || isRisk ? 1 : 0;

      return { ...j, _isClosed: isClosed, _isRisk: isRisk, _riskBand: riskBand };
    });

    // filter
    const query = q.trim().toLowerCase();
    let filtered = enriched;

    if (query) {
      filtered = filtered.filter((j) => {
        const jobNum = String(j.JobNumber || "").toLowerCase();
        const cust = String(j.CustomerName || "").toLowerCase();
        const desc = String(j.Description || "").toLowerCase();
        const status = String(j.Status || "").toLowerCase();
        return (
          jobNum.includes(query) ||
          cust.includes(query) ||
          desc.includes(query) ||
          status.includes(query)
        );
      });
    }

    if (onlyRisk) {
      filtered = filtered.filter((j) => j._isRisk);
    }

    // sort
    const dirMul = sort.dir === "asc" ? 1 : -1;
    const get = (obj, key) => obj?.[key];

    const sorted = [...filtered].sort((a, b) => {
      const av = get(a, sort.key);
      const bv = get(b, sort.key);

      // numbers
      if (typeof av === "number" || typeof bv === "number") {
        return (Number(av || 0) - Number(bv || 0)) * dirMul;
      }

      // dates
      if (String(sort.key).toLowerCase().includes("date")) {
        const ad = av ? new Date(av).getTime() : 0;
        const bd = bv ? new Date(bv).getTime() : 0;
        return (ad - bd) * dirMul;
      }

      // strings
      return String(av || "")
        .localeCompare(String(bv || ""), undefined, { sensitivity: "base" }) * dirMul;
    });

    return sorted;
  }, [jobs, q, onlyRisk, sort]);

  function toggleSort(key) {
    setSort((s) => {
      if (s.key !== key) return { key, dir: "asc" };
      return { key, dir: s.dir === "asc" ? "desc" : "asc" };
    });
  }

  const SortLabel = ({ k, children, className }) => {
    const active = sort.key === k;
    const arrow = active ? (sort.dir === "asc" ? " ▲" : " ▼") : "";
    return (
      <button
        type="button"
        onClick={() => toggleSort(k)}
        className={`thbtn ${className || ""}`}
        title="Click to sort"
      >
        {children}
        <span className={`sortarrow ${active ? "active" : ""}`}>{arrow}</span>
      </button>
    );
  };

  return (
    <div className="jobs-container">
      <div className="jobs-header">
        <h1 className="jobs-title">Jobs</h1>

        <div className="jobs-controls">
          <input
            className="jobs-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search job #, customer, description, status..."
          />

          <label className="jobs-check">
            <input
              type="checkbox"
              checked={onlyRisk}
              onChange={(e) => setOnlyRisk(e.target.checked)}
            />
            <span>At Risk only</span>
          </label>
        </div>
      </div>

      <table className="jobs-table">
        <thead>
          <tr>
            <th>
              <SortLabel k="JobNumber">Job #</SortLabel>
            </th>
            <th>
              <SortLabel k="CustomerName">Customer</SortLabel>
            </th>
            <th style={{ width: 140 }}>
              <SortLabel k="Status">Status</SortLabel>
            </th>
            <th className="num">
              <SortLabel k="RevenueToDate" className="num">
                Revenue
              </SortLabel>
            </th>
            <th className="num">
              <SortLabel k="ActualTotalCost" className="num">
                Total Cost
              </SortLabel>
            </th>
            <th className="num">
              <SortLabel k="GrossProfit" className="num">
                Gross Profit
              </SortLabel>
            </th>
            <th className="num">
              <SortLabel k="GrossMarginPct" className="num">
                Margin %
              </SortLabel>
            </th>
          </tr>
        </thead>

        <tbody>
          {rows.map((j) => {
            const gp = Number(j.GrossProfit || 0);
            const margin = Number(j.GrossMarginPct || 0);

            const gpNeg = gp < 0;
            const lowMargin = margin < 0.2;

            // row band class (subtle left border)
            const band =
              j._riskBand === 2
                ? "risk-band-danger"
                : j._riskBand === 1
                ? "risk-band-warn"
                : "risk-band-ok";

            return (
              <tr
                key={j.JobID}
                className={`clickrow ${band}`}
                onClick={() => navigate(`/jobs/${j.JobNumber}`)}
                title="Click to open job"
              >
                <td className="joblink">{j.JobNumber}</td>
                <td>{j.CustomerName}</td>
                <td>
                  <StatusBadge isClosed={j._isClosed} isRisk={j._isRisk} status={j.Status} />
                </td>

                <td className="num">{money(j.RevenueToDate)}</td>
                <td className="num">{money(j.ActualTotalCost)}</td>

                <td className={`num ${gpNeg ? "neg" : ""}`}>{money(j.GrossProfit)}</td>

                <td className={`num ${lowMargin ? "low-margin" : ""}`}>
                  {(margin * 100).toFixed(1)}%
                </td>
              </tr>
            );
          })}

          {!rows.length && (
            <tr>
              <td colSpan={7} style={{ padding: 18, color: "#6b7280" }}>
                No jobs match your filter.
              </td>
            </tr>
          )}
        </tbody>
      </table>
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

const money = (n) =>
  "$" + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 0 });
