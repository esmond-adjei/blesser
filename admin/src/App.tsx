import { Component, useEffect, useState, type ReactNode } from "react";
import {
  BrowserRouter,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { LogOut, Menu, X } from "lucide-react";
import {
  Button,
  EmptyState,
  Logo,
  NavIcon,
  Wordmark,
  type NavIconName,
} from "@blesser/ui";
import { toast } from "sonner";
import { Protected, useAuth } from "./lib/auth";
import * as api from "./lib/api";
import SignIn from "./pages/SignIn";
import Review from "./pages/Review";
import Opportunities from "./pages/Opportunities";
import Duplicates from "./pages/Duplicates";
import Curation from "./pages/Curation";
import Weekly from "./pages/Weekly";
import Scans from "./pages/Scans";
import Reports from "./pages/Reports";
import Sources from "./pages/Sources";
import People from "./pages/People";
import Audit from "./pages/Audit";
import SettingsPage from "./pages/Settings";

const navigation: {
  admin?: boolean;
  items: { path: string; label: string; icon: NavIconName }[];
}[] = [
  {
    items: [
      { path: "/review", label: "Review queue", icon: "review" },
      { path: "/opportunities", label: "Opportunities", icon: "opportunities" },
      { path: "/duplicates", label: "Duplicates", icon: "duplicates" },
      { path: "/curation", label: "Curation", icon: "curation" },
      { path: "/weekly", label: "Weekly post", icon: "weekly" },
      { path: "/scans", label: "Scans", icon: "scans" },
      { path: "/sources", label: "Sources", icon: "sources" },
      { path: "/reports", label: "Reports", icon: "reports" },
    ],
  },
  {
    admin: true,
    items: [
      { path: "/people", label: "People", icon: "people" },
      { path: "/audit", label: "Audit log", icon: "audit" },
      { path: "/settings", label: "Settings", icon: "settings" },
    ],
  },
];
const initials = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
function Shell() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);
  const name = user?.display_name || user?.email || "";
  const brand = (
    <NavLink to="/review" className="wordmark" aria-label="Blesser admin home">
      <Logo title="" />
      <Wordmark />
      <span className="wordmark-tag">Admin</span>
    </NavLink>
  );
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="mobile-bar">
        {brand}
        <Button
          variant="quiet"
          icon={<Menu />}
          aria-label="Open navigation"
          aria-expanded={menuOpen}
          aria-controls="admin-sidebar"
          onClick={() => setMenuOpen(true)}
        />
      </header>
      <button
        type="button"
        className="sidebar-scrim"
        data-open={menuOpen}
        aria-hidden="true"
        tabIndex={-1}
        onClick={() => setMenuOpen(false)}
      />
      <aside id="admin-sidebar" className="sidebar" data-open={menuOpen}>
        <div className="sidebar-header">
          {brand}
          <Button
            className="sidebar-close min-[861px]:hidden"
            variant="quiet"
            size="sm"
            icon={<X />}
            aria-label="Close navigation"
            onClick={() => setMenuOpen(false)}
          />
        </div>
        <nav aria-label="Main navigation">
          {navigation
            .filter((group) => !group.admin || user?.role === "admin")
            .map((group) => (
              <div key={group.items[0]?.path} className="nav-group">
                {group.items.map(({ path, label, icon }) => (
                  <NavLink
                    key={path}
                    to={path}
                    className={({ isActive }) =>
                      `nav-link ${isActive ? "active" : ""}`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <NavIcon name={icon} active={isActive} />
                        {label}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            ))}
        </nav>
        <div className="sidebar-user">
          <span className="avatar" aria-hidden="true">
            {initials(name)}
          </span>
          <strong title={name}>{name}</strong>
          <Button
            size="sm"
            variant="quiet"
            icon={<LogOut />}
            aria-label="Sign out"
            data-tooltip="Sign out"
            onClick={() => {
              void api
                .logout()
                .catch((error: unknown) =>
                  toast.error(
                    `Signed out on this device. ${api.errorMessage(error)}`,
                  ),
                );
            }}
          />
        </div>
      </aside>
      <main id="main" className="main-content">
        <div key={pathname.split("/")[1]} className="page nice-scroll bl-enter">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <EmptyState
        error
        title="This page could not be shown"
        action={
          <Button onClick={() => window.location.reload()}>Reload</Button>
        }
      />
    ) : (
      this.props.children
    );
  }
}
export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <Routes>
          <Route path="/sign-in" element={<SignIn />} />
          <Route
            element={
              <Protected>
                <Shell />
              </Protected>
            }
          >
            <Route index element={<Navigate to="/review" replace />} />
            <Route path="review" element={<Review />} />
            <Route path="opportunities" element={<Opportunities />} />
            <Route path="duplicates" element={<Duplicates />} />
            <Route path="curation" element={<Curation />} />
            <Route path="weekly" element={<Weekly />} />
            <Route path="scans" element={<Scans />} />
            <Route path="sources" element={<Sources />} />
            <Route path="reports" element={<Reports />} />
            <Route
              path="people"
              element={
                <Protected adminOnly>
                  <People />
                </Protected>
              }
            />
            <Route
              path="audit"
              element={
                <Protected adminOnly>
                  <Audit />
                </Protected>
              }
            />
            <Route
              path="settings"
              element={
                <Protected adminOnly>
                  <SettingsPage />
                </Protected>
              }
            />
            <Route
              path="*"
              element={
                <EmptyState
                  title="This page is not here"
                  action={<NavLink to="/review">Open review queue</NavLink>}
                />
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
