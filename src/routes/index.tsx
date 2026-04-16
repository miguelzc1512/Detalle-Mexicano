import { createBrowserRouter, Navigate } from "react-router-dom";
import MainLayout from "../layouts/MainLayout";
import AdminLayout from "../features/admin/AdminLayout";
import RequireAdmin from "@/guards/RequireAdmin";

// 🔐 Auth & Guards
import LoginPage from "@/features/auth/LoginPage";
import RegisterPage from "@/features/auth/RegisterPage";
import PrivateRoute from "@/components/auth/PrivateRoute";


// 👤 User Features
import UserDashboard from "@/features/user/UserDashboard";
import WalletPage from "@/features/user/WalletPage";

// Admin pages
import DashboardPage from "../features/admin/DashboardPage";
import ProductosPage from "../features/admin/ProductosPage";
import PedidosPage from "../features/admin/PedidosPage";
import DescuentosPage from "../features/admin/DescuentosPage";
import HomeEditorPage from "../features/admin/HomeEditorPage";
import PostalCodesPage from "../features/admin/PostalCodesPage";
import InventarioPage from "../features/admin/InventarioPage";
import MensajesPage from "../features/admin/MensajesPage";
import ProductEditor from "../features/admin/ProductEditor";
import CondicionantesPage from "../features/admin/CondicionantesPage";
import NoticiasPage from "@/features/admin/NoticiasPage";
import NotificacionesPage from "@/features/admin/NotificacionesPage";
import DeliveryDisabledDaysPage from "@/features/admin/DeliveryDisabledDaysPage";
import LastChanceproducts from "@/features/admin/LastChanceproducts";
import UsersManagement from "@/features/admin/UsersManagement";
// 👇 IMPORTACIÓN DE LA NUEVA PÁGINA
import AIBannerGenerator from "../features/admin/AIBannerGenerator";
import ManualEmailPage from "../features/admin/ManualEmailPage";
import OrderToolsPage from "../features/admin/OrderToolsPage";
import StorageManagerPage from "../features/admin/StorageManagerPage";

// Public pages
import HomePage from "../features/home/HomePage";
import TiendaPage from "../features/tienda/TiendaPage";
import ProductDetailPage from "../features/tienda/ProductDetailPage";
import CartPage from "../features/cart/CartPage";
import AddressSelectorPage from "../features/checkout/AddressSelectorPage";
import CheckoutPage from "../features/checkout/CheckoutPage";
import ContactPage from "../features/contact/ContactPage";
import AboutPage from "../features/about/AboutPage";
import PrivacyPolicyPage from "../features/legal/PrivacyPolicyPage";

export const router = createBrowserRouter([
  // 🔓 LOGIN (Standalone)
  {
    path: "/login",
    element: <LoginPage />,
  },

  // 🔓 REGISTRO (Standalone)
  {
    path: "/registro",
    element: <RegisterPage />,
  },

  // 🌐 SITIO PÚBLICO
  {
    path: "/",
    element: <MainLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "tienda", element: <TiendaPage /> },
      { path: "producto/:id", element: <ProductDetailPage /> },
      { path: "carrito", element: <CartPage /> },

      // Checkout flow
      { path: "select-address", element: <AddressSelectorPage /> },
      { path: "checkout", element: <CheckoutPage /> },

      // Legal & Static
      { path: "politica-de-privacidad", element: <PrivacyPolicyPage /> },
      { path: "contacto", element: <ContactPage /> },
      { path: "about", element: <AboutPage /> },

      // 👇 RUTAS DE USUARIO PROTEGIDAS
      {
        path: "mi-cuenta",
        element: (
          <PrivateRoute>
            <UserDashboard />
          </PrivateRoute>
        )
      },
      {
        path: "billetera",
        element: (
          <PrivateRoute>
            <WalletPage />
          </PrivateRoute>
        )
      },

      // Redirección por compatibilidad
      { path: "cuenta", element: <Navigate to="/mi-cuenta" replace /> },
    ],
  },

  // 🔒 BACK OFFICE (protegido para admins)
  {
    path: "/admin",
    element: (
      <RequireAdmin>
        <AdminLayout />
      </RequireAdmin>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "productos", element: <ProductosPage /> },
      { path: "productos/nuevo", element: <ProductEditor /> },
      { path: "productos/editar/:id", element: <ProductEditor /> },
      { path: "pedidos", element: <PedidosPage /> },
      { path: "usuarios", element: <UsersManagement /> },
      { path: "descuentos", element: <DescuentosPage /> },
      { path: "condicionantes", element: <CondicionantesPage /> },
      { path: "inicio", element: <HomeEditorPage /> },
      { path: "codigos-postales", element: <PostalCodesPage /> },
      { path: "inventario", element: <InventarioPage /> },
      { path: "mensajes", element: <MensajesPage /> },
      { path: "noticias", element: <NoticiasPage /> },
      { path: "notificaciones", element: <NotificacionesPage /> },
      { path: "delivery-disabled-days", element: <DeliveryDisabledDaysPage /> },
      { path: "last-chance", element: <LastChanceproducts /> },
      // 👇 NUEVA RUTA DE IA
      { path: "ai-banners", element: <AIBannerGenerator /> },
      // Email Manual
      { path: "email-manual", element: <ManualEmailPage /> },
      // Herramientas (Pedidos)
      { path: "order-tools", element: <OrderToolsPage /> },
      // Gestor de Imágenes
      { path: "storage-manager", element: <StorageManagerPage /> },
    ],
  },


  // ❌ 404
  {
    path: "*",
    element: <div className="p-10 text-center text-xl">404 - Página no encontrada</div>,
  },
]);