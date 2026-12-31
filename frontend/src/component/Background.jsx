import React from "react";
import back1 from "../assets/back1.png";
import back2 from "../assets/back2.png";
import back3 from "../assets/back3.png";
import back4 from "../assets/back4.png";

const SLIDES = [back2, back1, back3, back4];

function Background({ heroCount }) {
  return (
    <div className="absolute inset-0 w-full h-full">
      {SLIDES.map((src, idx) => (
        <img
          key={idx}
          src={src}
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ease-out ${
            heroCount === idx ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-r from-[#071214]/92 via-[#09181b]/70 to-[#09181b]/20" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0b181b] via-transparent to-transparent" />
    </div>
  );
}

export default Background;
