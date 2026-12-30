import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Navigate, useLocation, createBrowserRouter, RouterProvider } from "react-router";
import { StoreProvider, ToastProvider } from "./lib/store.jsx";
import { AuthProvider, useAuth } from "./lib/auth.jsx";
import Layout from "./components/Layout.jsx";
import Inicio from "./pages/Inicio.jsx";
import Hoy from "./pages/Hoy.jsx";
import Vender from "./pages/Vender.jsx";
import Inventario from "./pages/Inventario.jsx";
import Fiados from "./pages/Fiados.jsx";
import Cierre from "./pages/Cierre.jsx";
import NotFound from "./pages/NotFound.jsx";
import Login from "./pages/Login.jsx";
import Admin from "./pages/Admin.jsx";
import Landing from "./pages/Landing.jsx";
import { Privacy, Terms } from "./pages/Legal.jsx";
import "@fontsource/anton/latin.css";
import "@fontsource-variable/nunito/index.css";
import "@fontsource/yellowtail/latin.css";
import "./styles/global.css";
import "./styles/pages.css";
import "./styles/tienda.css";
import "./styles/landing.css";
import "./styles/login.css";
import "./styles/legal.css";
import "./styles/admin.css";

const router = createBrowserRouter([
  { path: "/privacidad", element: <Privacy /> },
  { path: "/terminos", element: <Terms /> },
  {
    element: <Access />,
    children: [
      { path: "/login", element: <Navigate to="/" replace /> },
      { path: "/", element: <Inicio /> },
      { path: "/hoy", element: <Hoy /> },
      { path: "/vender", element: <Vender /> },
      { path: "/inventario", element: <Inventario /> },
      { path: "/fiados", element: <Fiados /> },
      { path: "/cierre", element: <Cierre /> },
      { path: "/alma", element: <Navigate to="/" replace /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

function Access() {
  const { account } = useAuth();
  const { pathname } = useLocation();
  if (!account) {
    if (pathname === "/") return <Landing />;
    if (pathname === "/login") return <Login />;
    return <Navigate to="/login" replace />;
  }
  if (account.kind === "admin") return <Admin />;
  return (
    <StoreProvider key={account.id} account={account}>
      <ToastProvider><Layout /></ToastProvider>
    </StoreProvider>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>
);
