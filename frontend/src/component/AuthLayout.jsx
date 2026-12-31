import React from "react";
import { Link } from "react-router-dom";
import Logo from "../assets/Logo.png";
import { FaShieldAlt, FaTruck, FaStore } from "react-icons/fa";

function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen w-full bg-[#f4f7f7] text-[#111827] flex flex-col">
      <header className="w-full h-[70px] bg-white border-b border-[#e2e8e8] px-6 md:px-10 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2.5">
          <img src={Logo} alt="OneCart logo" className="w-8 h-8 object-contain" />
          <span className="text-[21px] font-semibold tracking-tight text-[#122528]">
            OneCart
          </span>
        </Link>
        <Link
          to="/collections"
          className="text-sm font-medium text-[#1e351e] hover:text-[#122528] hover:underline"
        >
          Continue browsing
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 md:py-14">
        <div className="w-full max-w-[920px] grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#dce4e4] rounded-2xl overflow-hidden shadow-sm">
          <aside className="hidden lg:flex lg:col-span-5 bg-[#122528] text-white p-10 flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 mb-8">
                <img src={Logo} alt="OneCart" className="w-8 h-8 object-contain" />
                <span className="text-xl font-semibold tracking-tight">OneCart</span>
              </div>
              <h2 className="text-2xl font-semibold leading-snug text-white">
                Everything you need, from trusted independent sellers.
              </h2>
              <p className="text-sm text-[#b9cdce] mt-3 leading-relaxed">
                Your guest cart carries over automatically when you sign in, so you can pick up right where you left off.
              </p>
            </div>

            <div className="flex flex-col gap-5 mt-10 pt-8 border-t border-white/15">
              <div className="flex items-start gap-3">
                <FaStore className="w-4 h-4 text-[#9fd3d4] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">Multi-vendor marketplace</p>
                  <p className="text-xs text-[#a5bebe] mt-0.5">Shop multiple stores in one single checkout.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FaShieldAlt className="w-4 h-4 text-[#9fd3d4] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">Secure payments</p>
                  <p className="text-xs text-[#a5bebe] mt-0.5">Protected checkout with Razorpay and Cash on Delivery.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FaTruck className="w-4 h-4 text-[#9fd3d4] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-white">Order tracking</p>
                  <p className="text-xs text-[#a5bebe] mt-0.5">Follow each package from vendor dispatch to delivery.</p>
                </div>
              </div>
            </div>
          </aside>

          <section className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <h1 className="text-2xl font-semibold tracking-tight text-[#111827]">
                {title}
              </h1>
              {subtitle && (
                <p className="text-sm text-[#4b5563] mt-1.5">{subtitle}</p>
              )}
            </div>
            {children}
          </section>
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
