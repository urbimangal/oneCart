import React from "react";
import Title from "./Title";
import { TbRosetteDiscountCheckFilled } from "react-icons/tb";
import { RiExchangeFundsLine } from "react-icons/ri";
import { BiSupport } from "react-icons/bi";

const POLICIES = [
  {
    icon: RiExchangeFundsLine,
    title: "Easy Exchange Policy",
    description: "Simple and hassle-free exchanges across eligible items.",
  },
  {
    icon: TbRosetteDiscountCheckFilled,
    title: "7-Day Return Guarantee",
    description: "Shop confidently with our 7-day return window on eligible orders.",
  },
  {
    icon: BiSupport,
    title: "Dedicated Support",
    description: "Responsive customer support whenever you need help with an order.",
  },
];

function OurPolicy() {
  return (
    <section className="w-full bg-[#0c1a1d] border-t border-slate-800/70 py-14 md:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <Title text1="OUR" text2="PROMISE" />
          <p className="text-sm md:text-base text-slate-400 mt-1 max-w-xl mx-auto">
            Customer-friendly policies designed for safe, reliable multi-vendor shopping.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {POLICIES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="bg-slate-950/60 border border-slate-800/80 hover:border-teal-500/40 rounded-2xl p-7 text-center flex flex-col items-center gap-3 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-teal-950/90 border border-teal-800/60 flex items-center justify-center text-teal-400">
                <Icon className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-white">{title}</h3>
              <p className="text-sm text-slate-400 leading-relaxed">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default OurPolicy;
