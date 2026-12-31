import React, { useEffect, useState } from "react";
import Background from "../component/Background";
import Hero from "../component/Hero";
import Product from "./Product";
import OurPolicy from "../component/OurPolicy";
import NewLetterBox from "../component/NewLetterBox";
import Footer from "../component/Footer";

const HERO_DATA = [
  {
    badge: "New Season",
    text1: "Elevate Your",
    text2: "Everyday Style",
    subtitle: "Fresh arrivals curated from independent sellers across fashion and essentials.",
  },
  {
    badge: "Verified Sellers",
    text1: "Bold Fashion",
    text2: "Built for You",
    subtitle: "Discover standout pieces with transparent stock, multi-vendor splitting, and easy returns.",
  },
  {
    badge: "Curated Picks",
    text1: "Explore Our",
    text2: "Best Collections",
    subtitle: "Browse Men, Women, and Kids collections with smart search and instant filtering.",
  },
  {
    badge: "Shop Smarter",
    text1: "Find Your",
    text2: "Perfect Fit",
    subtitle: "Fast, secure checkout powered by Razorpay and Cash on Delivery across India.",
  },
];

function Home() {
  const [heroCount, setHeroCount] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setHeroCount((prevCount) => (prevCount === HERO_DATA.length - 1 ? 0 : prevCount + 1));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="w-full pt-[70px] bg-[#0b181b]">
      <section className="relative w-full min-h-[460px] sm:min-h-[520px] lg:h-[calc(100vh-70px)] lg:max-h-[720px] bg-[#0b181b] overflow-hidden">
        <Background heroCount={heroCount} />
        <Hero
          heroCount={heroCount}
          setHeroCount={setHeroCount}
          heroData={HERO_DATA[heroCount]}
          totalSlides={HERO_DATA.length}
        />
      </section>
      <Product />
      <OurPolicy />
      <NewLetterBox />
      <Footer />
    </main>
  );
}

export default Home;
