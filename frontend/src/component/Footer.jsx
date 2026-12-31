import React from "react";
import { useNavigate } from "react-router-dom";
import Logo from "../assets/Logo.png";

function Footer() {
  const navigate = useNavigate();

  return (
    <footer className="w-full bg-[#071113] border-t border-slate-800/80 text-slate-300 pb-[74px] md:pb-0">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <img src={Logo} alt="OneCart logo" className="w-8 h-8 object-contain" />
            <span className="text-xl font-bold text-white">
              One<span className="text-teal-400">Cart</span>
            </span>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
            OneCart is a multi-vendor online marketplace connecting shoppers with independent sellers, backed by secure payments and transparent order tracking.
          </p>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-4">
            Explore
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => navigate("/")} className="text-slate-400 hover:text-white transition-colors cursor-pointer">
                Home
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate("/collections")} className="text-slate-400 hover:text-white transition-colors cursor-pointer">
                Collections
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate("/about")} className="text-slate-400 hover:text-white transition-colors cursor-pointer">
                About Us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => navigate("/contact")} className="text-slate-400 hover:text-white transition-colors cursor-pointer">
                Contact
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-400 mb-4">
            Get in Touch
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li>contact@onecart.com</li>
            <li>+91-9876543210</li>
            <li>India</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-800/70 py-4 text-center text-xs text-slate-500 px-4">
        © {new Date().getFullYear()} OneCart. All rights reserved.
      </div>
    </footer>
  );
}

export default Footer;
