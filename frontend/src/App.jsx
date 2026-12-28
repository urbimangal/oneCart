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
import Ai from './component/Ai'

function App() {
  let { userData, authLoading } = useContext(userDataContext);
  let location = useLocation();

  if (authLoading) {
    return (
      <div className="min-h-screen w-full bg-gradient-to-l from-gray-900 to-cyan-950 flex items-center justify-center text-white">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-gray-300">Loading OneCart...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {userData && <Nav />}
      <Routes>
        <Route path="/" element={userData ? <Home /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/signup" element={userData ? (<Navigate to={location.state?.from || "/"} />) : (<Registration />)} />
        <Route path="/login" element={userData ? (<Navigate to={location.state?.from || "/"} />) : (<Login />)} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="/about" element={userData ? <About /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/collections" element={userData ? <Collections /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/product" element={userData ? <Product /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/contact" element={userData ? <Contact /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/productDetail/:productId" element={userData ? <ProductDetail /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/cart" element={userData ? <Cart /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/placeOrder" element={userData ? <PlaceOrder /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        <Route path="/orders" element={userData ? <Orders /> : <Navigate to={"/login"} state={{ from: location.pathname }} />} />
        
        <Route
          path="/seller/dashboard"
          element={
            !userData ? (
              <Navigate to={"/login"} state={{ from: location.pathname }} />
            ) : userData.role === "seller" ? (
              <SellerDashboard />
            ) : (
              <Navigate to="/seller/apply" />
            )
          }
        />
        <Route path="/seller-dashboard" element={<Navigate to="/seller/dashboard" replace />} />
        <Route
          path="/seller/apply"
          element={userData ? <SellerApply /> : <Navigate to={"/login"} state={{ from: location.pathname }} />}
        />
        <Route path="*" element={<Navigate to={userData ? "/" : "/login"} replace />} />
      </Routes>
      <Ai />
    </>
  )
}

export default App
