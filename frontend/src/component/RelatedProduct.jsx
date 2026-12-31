import React, { useContext, useMemo } from "react";
import { shopDataContext } from "../context/ShopContext";
import Title from "./Title";
import Card from "./Card";

function RelatedProduct({ category, subCategory, currentProductId }) {
  const { products } = useContext(shopDataContext);

  const related = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    const candidates = products.filter((item) => item?._id && item._id !== currentProductId);
    const exactMatch = candidates.filter(
      (item) => item.category === category && (!subCategory || item.subCategory === subCategory)
    );
    const categoryOnly = candidates.filter(
      (item) => item.category === category && !exactMatch.some((m) => m._id === item._id)
    );
    return [...exactMatch, ...categoryOnly].slice(0, 4);
  }, [products, category, subCategory, currentProductId]);

  if (related.length === 0) return null;

  return (
    <section className="mt-14 pt-10 border-t border-slate-800/80">
      <div className="mb-7">
        <Title text1="RELATED" text2="PRODUCTS" />
        <p className="text-sm text-slate-400 mt-1">More picks from the same category.</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-5">
        {related.map((item) => (
          <Card
            key={item._id}
            id={item._id}
            name={item.name}
            price={item.price}
            image={item.image1 || item.images?.[0]?.url || ""}
            category={item.category}
            subCategory={item.subCategory}
            stock={item.stock}
            bestSeller={item.bestSeller}
            sizes={item.sizes}
            status={item.status}
            ratingAverage={item.ratingAverage}
            numReviews={item.numReviews}
          />
        ))}
      </div>
    </section>
  );
}

export default RelatedProduct;
