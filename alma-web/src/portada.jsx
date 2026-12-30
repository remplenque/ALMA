// Entrada de soyalma.cl: solo la portada y los textos legales. Sin login, app ni /api.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Navigate, createBrowserRouter, RouterProvider } from "react-router";
import Landing from "./pages/Landing.jsx";
import { Privacy, Terms } from "./pages/Legal.jsx";
import "@fontsource/anton/latin.css";
import "@fontsource-variable/nunito/index.css";
import "@fontsource/yellowtail/latin.css";
import "./styles/global.css";
import "./styles/pages.css";
import "./styles/tienda.css";
import "./styles/landing.css";
import "./styles/legal.css";

const router = createBrowserRouter([
  { path: "/", element: <Landing login={false} /> },
  { path: "/privacidad", element: <Privacy /> },
  { path: "/terminos", element: <Terms /> },
  { path: "*", element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
