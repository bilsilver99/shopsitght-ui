import React from "react";
import { useEffect, useState } from "react";
import { api } from "../api/api";

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    api.get("/alerts?openOnly=1")
      .then(res => setAlerts(res.data))
      .catch(console.error);
  }, []);

  return (
    <div>
      <h1>Open Alerts</h1>
      {alerts.map(a => (
        <div key={a.AlertID} style={card}>
          <strong>{a.Title}</strong>
          <div>{a.Detail}</div>
          <small>{new Date(a.TriggeredAt).toLocaleString()}</small>
        </div>
      ))}
    </div>
  );
}

const card = {
  background: "white",
  padding: 12,
  marginBottom: 10,
  borderLeft: "5px solid red"
};
