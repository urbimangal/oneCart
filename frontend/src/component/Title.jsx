import React from "react";

function Title({ text1, text2 }) {
  return (
    <div className="inline-flex gap-2 items-center mb-1.5 text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
      <h2 className="text-white">
        {text1} <span className="text-teal-400">{text2}</span>
      </h2>
    </div>
  );
}

export default Title;
