import { NavLink, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, RequireAuth, RequireRole, hasRole, useAuth } from "./auth";
import { ROLE_LABELS } from "./components/ui";
import { Dashboard } from "./pages/Dashboard";
import { Equipment } from "./pages/Equipment";
import { EventLog } from "./pages/EventLog";
import { Login } from "./pages/Login";
import { Notifications } from "./pages/Notifications";
import { Sensors } from "./pages/Sensors";
import { Statistics } from "./pages/Statistics";
import { Users } from "./pages/Users";

interface NavItem {
  to: string;
  label: string;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Панель мониторинга" },
  { to: "/equipment", label: "Оборудование" },
  { to: "/sensors", label: "Датчики" },
  { to: "/statistics", label: "Статистика" },
  { to: "/notifications", label: "Уведомления" },
  { to: "/events", label: "Журнал" },
  { to: "/users", label: "Пользователи", adminOnly: true },
];

// Основная оболочка: на /login — без боковой панели, остальное — сайдбар.
function Shell() {
  const location = useLocation();
  const { user, role, logout } = useAuth();
  const navItems = NAV_ITEMS.filter((item) => !item.adminOnly || hasRole(role, "Admin"));

  if (location.pathname === "/login") {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
      </Routes>
    );
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="logo">IMS</div>
        <nav className="nav">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === "/"} className="nav-link">
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-info">
            <span className="user-name">{user?.full_name || user?.username || "Пользователь"}</span>
            <span className="user-role">{user?.role ? (ROLE_LABELS[user.role.name] ?? user.role.name) : ""}</span>
          </div>
          <button type="button" className="btn btn--ghost" onClick={logout}>
            Выйти
          </button>
        </div>
      </aside>
      <main className="content">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/equipment" element={<RequireAuth><Equipment /></RequireAuth>} />
          <Route path="/sensors" element={<RequireAuth><Sensors /></RequireAuth>} />
          <Route path="/statistics" element={<RequireAuth><Statistics /></RequireAuth>} />
          <Route path="/notifications" element={<RequireAuth><Notifications /></RequireAuth>} />
          <Route path="/events" element={<RequireAuth><EventLog /></RequireAuth>} />
          <Route
            path="/users"
            element={<RequireAuth><RequireRole roles={["Admin"]}><Users /></RequireRole></RequireAuth>}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Shell />
    </AuthProvider>
  );
}