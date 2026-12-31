import React, { useContext, useEffect, useRef, useState } from "react";
import Logo from "../assets/Logo.png";
import { FaSearch, FaUserCircle, FaBars, FaTimes } from "react-icons/fa";
import { MdOutlineShoppingCart, MdCollections, MdContacts } from "react-icons/md";
import { IoHomeSharp } from "react-icons/io5";
import axios from "axios";
import { useLocation, useNavigate } from "react-router-dom";
import { userDataContext } from "../context/UserContext";
import { authDataContext } from "../context/AuthContext";
import { shopDataContext } from "../context/ShopContext";
import SearchBar from "./SearchBar";

const NAV_LINKS = [
  { label: "Home", path: "/" },
  { label: "Collections", path: "/collections" },
  { label: "About", path: "/about" },
  { label: "Contact", path: "/contact" },
];

function Nav() {
  const { getCurrentUser, userData } = useContext(userDataContext);
  const { serverUrl } = useContext(authDataContext);
  const { showSearch, setShowSearch, getCartCount, setCartItem, cartPulse } = useContext(shopDataContext);

  const [showProfile, setShowProfile] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [badgeAnimating, setBadgeAnimating] = useState(false);
  const profileRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();
  const cartCount = getCartCount();

  useEffect(() => {
    if (cartPulse === 0) return;
    setBadgeAnimating(true);
    const t = setTimeout(() => setBadgeAnimating(false), 320);
    return () => clearTimeout(t);
  }, [cartPulse]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setShowProfile(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    setShowProfile(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await axios.get(`${serverUrl}/api/auth/logout`, { withCredentials: true });
      setCartItem({});
      await getCurrentUser();
      navigate("/");
    } catch (error) {
      console.error(error);
    }
  };

  const isActive = (path) =>
    path === "/" ? location.pathname === "/" : location.pathname.startsWith(path);

  return (
    <>
      <header className="w-full h-[70px] bg-[#091517]/92 backdrop-blur-md border-b border-slate-800/80 z-40 fixed top-0 left-0 right-0 shadow-lg shadow-black/25">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <FaBars className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate("/")}
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
            >
              <img src={Logo} alt="OneCart logo" className="w-8 h-8 object-contain" />
              <span className="text-xl sm:text-[22px] font-bold tracking-tight text-white">
                One<span className="text-teal-400">Cart</span>
              </span>
            </button>
          </div>

          {/* Desktop Links */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <button
                key={link.path}
                type="button"
                onClick={() => navigate(link.path)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  isActive(link.path)
                    ? "bg-teal-950/90 text-teal-300 border border-teal-700/60"
                    : "text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent"
                }`}
              >
                {link.label}
              </button>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              aria-label={showSearch ? "Close search" : "Open search"}
              onClick={() => setShowSearch((prev) => !prev)}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                showSearch
                  ? "bg-teal-950 border-teal-500/60 text-teal-300"
                  : "border-transparent text-slate-300 hover:text-white hover:bg-slate-800/70"
              }`}
            >
              {showSearch ? <FaTimes className="w-4 h-4" /> : <FaSearch className="w-4 h-4" />}
            </button>

            {/* Auth / Profile */}
            <div ref={profileRef} className="relative">
              {!userData ? (
                <>
                  <div className="hidden md:flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate("/login")}
                      className="h-9 px-3.5 rounded-xl text-sm font-medium text-slate-200 hover:text-white hover:bg-slate-800/80 transition-colors cursor-pointer"
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/signup")}
                      className="h-9 px-4 rounded-xl text-sm font-semibold text-white bg-teal-600 hover:bg-teal-500 transition-colors cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </div>
                  <button
                    type="button"
                    aria-label="Account menu"
                    onClick={() => setShowProfile((prev) => !prev)}
                    className="md:hidden p-2 rounded-xl text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
                  >
                    <FaUserCircle className="w-6 h-6" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  aria-label="Open profile menu"
                  onClick={() => setShowProfile((prev) => !prev)}
                  className="w-9 h-9 rounded-full bg-teal-700 hover:bg-teal-600 border border-teal-400/50 text-white font-semibold text-sm flex items-center justify-center transition-colors cursor-pointer"
                >
                  {userData?.name?.slice(0, 1)?.toUpperCase() || "U"}
                </button>
              )}

              {showProfile && (
                <div className="absolute right-0 top-[calc(100%+10px)] w-56 bg-[#0d1d20] border border-slate-700/90 rounded-2xl shadow-2xl shadow-black/60 p-2 z-50">
                  {userData && (
                    <div className="px-3 py-2 mb-1 border-b border-slate-800">
                      <p className="text-sm font-semibold text-white truncate">{userData.name}</p>
                      <p className="text-xs text-slate-400 truncate">{userData.email}</p>
                      <span className="inline-block mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-teal-950 text-teal-300 border border-teal-800/60">
                        {userData.role || "customer"}
                      </span>
                    </div>
                  )}
                  <ul className="flex flex-col text-sm text-slate-200 gap-0.5">
                    {!userData ? (
                      <>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              navigate("/login");
                              setShowProfile(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
                          >
                            Login
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              navigate("/signup");
                              setShowProfile(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-800/80 text-teal-300 font-semibold transition-colors cursor-pointer"
                          >
                            Sign Up
                          </button>
                        </li>
                      </>
                    ) : (
                      <>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              navigate(userData.role === "seller" ? "/seller/dashboard" : "/seller/apply");
                              setShowProfile(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-800/80 text-teal-300 font-semibold transition-colors cursor-pointer"
                          >
                            {userData.role === "seller" ? "Seller Dashboard" : "Become a Seller"}
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              navigate("/orders");
                              setShowProfile(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
                          >
                            My Orders
                          </button>
                        </li>
                        <li>
                          <button
                            type="button"
                            onClick={() => {
                              navigate("/about");
                              setShowProfile(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-800/80 transition-colors cursor-pointer"
                          >
                            About
                          </button>
                        </li>
                        <li className="pt-1 mt-1 border-t border-slate-800">
                          <button
                            type="button"
                            onClick={() => {
                              handleLogout();
                              setShowProfile(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-950/60 text-rose-300 font-medium transition-colors cursor-pointer"
                          >
                            Logout
                          </button>
                        </li>
                      </>
                    )}
                  </ul>
                </div>
              )}
            </div>

            {/* Desktop Cart */}
            <button
              type="button"
              onClick={() => navigate("/cart")}
              aria-label={`Shopping cart (${cartCount} items)`}
              className="relative hidden md:inline-flex items-center justify-center p-2 rounded-xl text-slate-200 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
            >
              <MdOutlineShoppingCart className="w-6 h-6" />
              <span
                className={`absolute -top-0.5 -right-0.5 min-w-[20px] h-[20px] px-1 flex items-center justify-center rounded-full text-[10px] font-bold ${
                  cartCount > 0
                    ? "bg-teal-500 text-slate-950"
                    : "bg-slate-700 text-slate-200"
                } ${badgeAnimating ? "oc-badge-pop" : ""}`}
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Search overlay bar */}
      {showSearch && (
        <div className="w-full fixed top-[70px] left-0 right-0 z-30">
          <SearchBar onClose={() => setShowSearch(false)} />
        </div>
      )}

      {/* Mobile slide-over navigation drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[82vw] h-full bg-[#0b191c] border-r border-slate-800 p-5 z-10 flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <img src={Logo} alt="OneCart" className="w-7 h-7" />
                <span className="text-lg font-bold text-white">
                  One<span className="text-teal-400">Cart</span>
                </span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <FaTimes className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex flex-col gap-1 flex-1">
              {NAV_LINKS.map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => navigate(link.path)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    isActive(link.path)
                      ? "bg-teal-950 text-teal-300 border border-teal-700/60"
                      : "text-slate-200 hover:bg-slate-800/80"
                  }`}
                >
                  {link.label}
                </button>
              ))}
              {userData && (
                <>
                  <div className="my-3 border-t border-slate-800" />
                  <button
                    type="button"
                    onClick={() => navigate("/orders")}
                    className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm text-slate-200 hover:bg-slate-800/80 cursor-pointer"
                  >
                    My Orders
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navigate(userData.role === "seller" ? "/seller/dashboard" : "/seller/apply")
                    }
                    className="w-full text-left px-3.5 py-2.5 rounded-xl text-sm text-teal-300 font-semibold hover:bg-slate-800/80 cursor-pointer"
                  >
                    {userData.role === "seller" ? "Seller Dashboard" : "Become a Seller"}
                  </button>
                </>
              )}
            </nav>
            {!userData ? (
              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="w-full h-10 rounded-xl border border-slate-700 text-slate-200 text-sm font-medium cursor-pointer"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/signup")}
                  className="w-full h-10 rounded-xl bg-teal-600 text-white text-sm font-semibold cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-4 w-full h-10 rounded-xl border border-rose-800/60 bg-rose-950/40 text-rose-300 text-sm font-medium cursor-pointer"
              >
                Logout
              </button>
            )}
          </div>
        </div>
      )}

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Mobile navigation"
        className="w-full h-[70px] flex items-center justify-around px-2 fixed bottom-0 left-0 right-0 bg-[#091517]/95 backdrop-blur-md border-t border-slate-800/90 md:hidden text-[11px] z-40"
      >
        <button
          type="button"
          onClick={() => navigate("/")}
          className={`flex flex-col items-center gap-1 cursor-pointer ${
            isActive("/") ? "text-teal-400" : "text-slate-400"
          }`}
        >
          <IoHomeSharp className="w-5 h-5" />
          Home
        </button>
        <button
          type="button"
          onClick={() => navigate("/collections")}
          className={`flex flex-col items-center gap-1 cursor-pointer ${
            isActive("/collections") ? "text-teal-400" : "text-slate-400"
          }`}
        >
          <MdCollections className="w-5 h-5" />
          Collections
        </button>
        <button
          type="button"
          onClick={() => navigate("/contact")}
          className={`flex flex-col items-center gap-1 cursor-pointer ${
            isActive("/contact") ? "text-teal-400" : "text-slate-400"
          }`}
        >
          <MdContacts className="w-5 h-5" />
          Contact
        </button>
        <button
          type="button"
          onClick={() => navigate("/cart")}
          className={`relative flex flex-col items-center gap-1 cursor-pointer ${
            isActive("/cart") ? "text-teal-400" : "text-slate-400"
          }`}
        >
          <MdOutlineShoppingCart className="w-5 h-5" />
          <span
            className={`absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-1 flex items-center justify-center rounded-full text-[9px] font-bold ${
              cartCount > 0 ? "bg-teal-400 text-slate-950" : "bg-slate-700 text-slate-200"
            } ${badgeAnimating ? "oc-badge-pop" : ""}`}
          >
            {cartCount}
          </span>
          Cart
        </button>
      </nav>
    </>
  );
}

export default Nav;
