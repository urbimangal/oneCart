import React, { useContext } from 'react'
import Registration from './pages/Registration'
import Home from './pages/Home'
import Login from './pages/Login'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import Nav from './component/Nav'
import { userDataContext } from './context/UserContext'
import About from './pages/About'
import Collections from './pages/Collections'
import Product from './pages/Product'
import Contact from './pages/Contact'
import ProductDetail from './pages/ProductDetail'
import Cart from './pages/Cart'
import PlaceOrder from './pages/PlaceOrder'
import Orders from './pages/Orders'
import SellerDashboard from './pages/SellerDashboard'
import SellerApply from './pages/SellerApply'
import ResetPassword from './pages/ResetPassword'
import Compare from './pages/Compare'
import ToastContainer from './component/ToastContainer'
import AiAssistant from './component/AiAssistant'
import CompareBar from './component/CompareBar'

function ProtectedRoute({ children, reason }) {
  const { userData } = useContext(userDataContext);
  const location = useLocation();

  if (!userData) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname, reason }}
      />
    );
  }
  return children;
}

function App() {
  let { userData, authLoading } = useContext(userDataContext);
  let location = useLocation();

  const hideNavRoutes = ["/login", "/signup"];
  const isAuthPage =
    hideNavRoutes.includes(location.pathname) ||
    location.pathname.startsWith("/reset-password/");

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-[#101f23] flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-teal-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-300">Loading OneCart...</span>
        </div>
      </div>
    );
  }

  const redirectTarget = location.state?.from || "/";

  return (
    <>
      {!isAuthPage && <Nav />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/collections" element={<Collections />} />
        <Route path="/product" element={<Product />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/productDetail/:productId" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/compare" element={<Compare />} />

        <Route
          path="/signup"
          element={userData ? <Navigate to={redirectTarget} replace /> : <Registration />}
        />
        <Route
          path="/login"
          element={userData ? <Navigate to={redirectTarget} replace /> : <Login />}
        />
        <Route path="/reset-password/:token" element={<ResetPassword />} />

        <Route
          path="/placeOrder"
          element={
            <ProtectedRoute reason="Please log in to complete checkout and place your order. Your cart items are saved and will be merged automatically.">
              <PlaceOrder />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute reason="Please log in to view and track your orders.">
              <Orders />
            </ProtectedRoute>
          }
        />
        <Route
          path="/seller/dashboard"
          element={
            <ProtectedRoute reason="Please log in with your seller account to access the Seller Dashboard.">
              {userData?.role === "seller" ? (
                <SellerDashboard />
              ) : (
                <Navigate to="/seller/apply" replace />
              )}
            </ProtectedRoute>
          }
        />
        <Route path="/seller-dashboard" element={<Navigate to="/seller/dashboard" replace />} />
        <Route
          path="/seller/apply"
          element={
            <ProtectedRoute reason="Please log in to apply for a OneCart seller account.">
              <SellerApply />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!isAuthPage && <CompareBar />}
      {!isAuthPage && <AiAssistant />}
      <ToastContainer />
    </>
  )
}

export default App
