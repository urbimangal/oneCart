import React, { useState } from "react";

function NewLetterBox() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail("");
  };

  return (
    <section className="w-full bg-gradient-to-b from-[#0c1a1d] to-[#081214] border-t border-slate-800/60 py-14 md:py-16">
      <div className="max-w-2xl mx-auto px-4 text-center">
        <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
          Stay in the loop with <span className="text-teal-400">OneCart</span>
        </h2>
        <p className="text-sm sm:text-base text-slate-400 mt-2">
          Get updates on new collections, seasonal launches, and marketplace news.
        </p>

        {submitted ? (
          <div className="mt-6 px-4 py-3 rounded-xl bg-teal-950/70 border border-teal-700/60 text-teal-200 text-sm">
            Thanks for your interest! Newsletter dispatch is not enabled in this environment yet.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 flex flex-col sm:flex-row gap-3 justify-center">
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email address"
              className="flex-1 max-w-md h-11 px-4 rounded-xl bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-teal-400"
            />
            <button
              type="submit"
              className="h-11 px-6 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-semibold transition-colors cursor-pointer shrink-0"
            >
              Subscribe
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

export default NewLetterBox;
