import React from "react";
import axios from "axios";

// ✅ use Vite proxy: /api -> http://localhost:4000/api
export const TENANT_ID = "59697A51-0024-47D5-B37A-1EBF089BD87A"; // <-- from dbo.Tenants

export const api = axios.create({
  baseURL: "/api",
  headers: {
    "x-tenant-id": TENANT_ID,
  },
});
