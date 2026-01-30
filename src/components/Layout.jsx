import { useState } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import {
  LayoutDashboard,
  Briefcase,
  ClipboardList,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function Layout() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>

      <div className="sidebar-header">

        <button
          className="collapse-btn"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>


        <nav>
          <NavItem
            to="/"
            icon={<LayoutDashboard size={18} />}
            label="Dashboard"
            collapsed={collapsed}
          />
          <NavItem
            to="/jobs"
            icon={<Briefcase size={18} />}
            label="Jobs"
            collapsed={collapsed}
          />
          <NavItem
            to="/reports"
            icon={<ClipboardList size={18} />}
            label="Reports"
            collapsed={collapsed}
          />
        </nav>
      </aside>

    <main className="content">
    <div className="topbar">
      <div className="topbar-title">ShopSight</div>
    </div>
  <div className="page-body">
    <Outlet />
  </div>
</main>
    </div>
  );
}

function NavItem({ to, icon, label, collapsed }) {
  return (
    <NavLink
      to={to}
      title={collapsed ? label : ""}
      className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}
    >
      {icon}
      {!collapsed && <span>{label}</span>}
    </NavLink>
  );
}
