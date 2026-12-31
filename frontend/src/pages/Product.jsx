import React from "react";
import LatestCollection from "../component/LatestCollection";
import BestSeller from "../component/BestSeller";
import RecommendedForYou from "../component/RecommendedForYou";

function Product() {
  return (
    <div className="w-full bg-gradient-to-b from-[#0b181b] to-[#0e1e21]">
      <LatestCollection />
      <BestSeller />
      <RecommendedForYou />
    </div>
  );
}

export default Product;
