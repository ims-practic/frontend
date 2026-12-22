import { NavLink, Route, Routes } from "react-router-dom";
import { Dashboard } from "./pages/Dashboard";
import { Equipment } from "./pages/Equipment";
import { EventLog } from "./pages/EventLog";
import { Login } from "./pages/Login";
import { Notifications } from "./pages/Notifications";
import { Sensors } from "./pages/Sensors";
import { Statistics } from "./pages/Statistics";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/equipment", label: "Equipment" },
  { to: "/sensors", label: "Sensors" },
  { to: "/statistics", label: "Statistics" },
  { to: "/notifications", label: "Notifications" },
  { to: "/events", label: "Event Log" },
];

export default function App() {
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">IMS</div>
        <nav>
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className="nav-link">
              {item.label}
            </NavLink>
          ))}
        </nav>
        <NavLink to="/login" className="nav-link nav-link--bottom">
          Login
        </NavLink>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/equipment" element={<Equipment />} />
          <Route path="/sensors" element={<Sensors />} />
          <Route path="/statistics" element={<Statistics />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/events" element={<EventLog />} />
          <Route path="/login" element={<Login />} />
        </Routes>
      </main>
    </div>
  );
}