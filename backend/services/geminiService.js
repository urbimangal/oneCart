import { GoogleGenAI } from "@google/genai";

const DEFAULT_MODEL = "gemini-2.5-flash";
const REQUEST_TIMEOUT_MS = 15000;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;

const responseCache = new Map();

export class AiServiceError extends Error {
  constructor(code, statusCode, message) {
    super(message);
    this.name = "AiServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export const getGeminiModel = () => process.env.GEMINI_MODEL || DEFAULT_MODEL;

export const isGeminiConfigured = () => {
  const key = process.env.GEMINI_API_KEY;
  return Boolean(key && typeof key === "string" && key.trim().length > 0);
};

let clientInstance = null;
let clientApiKey = null;

const getClient = () => {
  if (!isGeminiConfigured()) {
    throw new AiServiceError(
      "AI_NOT_CONFIGURED",
      503,
      "AI shopping features are not configured yet. Please add GEMINI_API_KEY to backend/.env."
    );
  }
  const key = process.env.GEMINI_API_KEY.trim();
  if (!clientInstance || clientApiKey !== key) {
    clientInstance = new GoogleGenAI({ apiKey: key });
    clientApiKey = key;
  }
  return clientInstance;
};

const readCache = (key) => {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value;
};

const writeCache = (key, value) => {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
};

export const clearAiCache = () => {
  responseCache.clear();
};

const callWithTimeout = async (promiseFactory) => {
  let timer = null;
  try {
    return await Promise.race([
      promiseFactory(),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          reject(
            new AiServiceError(
              "AI_TIMEOUT",
              504,
              "The AI assistant took too long to respond. Please try again."
            )
          );
        }, REQUEST_TIMEOUT_MS);
      }),
    ]);
  } catch (err) {
    if (err instanceof AiServiceError) throw err;
    const status = err?.status || err?.statusCode || 0;
    const message = String(err?.message || "");
    if (status === 429 || /rate limit|quota|resource_exhausted/i.test(message)) {
      throw new AiServiceError(
        "AI_RATE_LIMITED",
        429,
        "The AI assistant is temporarily busy due to rate limits. Please try again in a moment."
      );
    }
    if (status === 401 || status === 403 || /api key|permission_denied|unauthenticated/i.test(message)) {
      throw new AiServiceError(
        "AI_AUTH_ERROR",
        503,
        "AI service authentication failed. Please verify GEMINI_API_KEY in backend/.env."
      );
    }
    throw new AiServiceError(
      "AI_UNAVAILABLE",
      502,
      "The AI shopping assistant is temporarily unavailable. You can continue browsing with normal search and filters."
    );
  } finally {
    if (timer) clearTimeout(timer);
  }
};

const ALLOWED_SORTS = new Set(["relevance", "newest", "price_asc", "price_desc", "bestseller", "rating"]);

export const sanitizeExtractedCriteria = (raw = {}) => {
  const cleanKeywords = Array.isArray(raw.keywords)
    ? raw.keywords
        .filter((k) => typeof k === "string")
        .map((k) => k.trim().slice(0, 40))
        .filter((k) => k.length >= 2)
        .slice(0, 6)
    : [];

  const category =
    typeof raw.category === "string" && raw.category.trim().length > 0
      ? raw.category.trim().slice(0, 40)
      : "";

  const subCategory =
    typeof raw.subCategory === "string" && raw.subCategory.trim().length > 0
      ? raw.subCategory.trim().slice(0, 40)
      : "";

  const minPrice =
    raw.minPrice !== undefined && raw.minPrice !== null && !isNaN(Number(raw.minPrice)) && Number(raw.minPrice) >= 0
      ? Math.round(Number(raw.minPrice))
      : null;

  const maxPrice =
    raw.maxPrice !== undefined && raw.maxPrice !== null && !isNaN(Number(raw.maxPrice)) && Number(raw.maxPrice) > 0
      ? Math.round(Number(raw.maxPrice))
      : null;

  const normalizedMin = minPrice !== null && maxPrice !== null && minPrice > maxPrice ? null : minPrice;

  const sizes = Array.isArray(raw.sizes)
    ? raw.sizes
        .filter((s) => typeof s === "string")
        .map((s) => s.trim().toUpperCase().slice(0, 10))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  const minRating =
    raw.minRating !== undefined && raw.minRating !== null && !isNaN(Number(raw.minRating))
      ? Math.max(0, Math.min(5, Number(raw.minRating)))
      : null;

  const sort = typeof raw.sort === "string" && ALLOWED_SORTS.has(raw.sort) ? raw.sort : "relevance";

  const intentSummary =
    typeof raw.intentSummary === "string" ? raw.intentSummary.trim().slice(0, 180) : "";

  return {
    keywords: cleanKeywords,
    category,
    subCategory,
    minPrice: normalizedMin,
    maxPrice,
    sizes,
    inStock: Boolean(raw.inStock),
    bestSeller: Boolean(raw.bestSeller),
    minRating: minRating && minRating > 0 ? minRating : null,
    sort,
    intentSummary,
  };
};

export const extractSearchCriteria = async (userQuery) => {
  const normalized = String(userQuery || "").trim().toLowerCase();
  const cacheKey = `criteria:${normalized}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const ai = getClient();
  const response = await callWithTimeout(() =>
    ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        "You are a structured product-filter extractor for OneCart, an online multi-vendor marketplace.",
        "Extract ONLY search criteria explicitly implied by the shopper's message.",
        "Known categories include Men, Women, Kids (leave empty if unspecified).",
        "Known subCategories include TopWear, BottomWear, WinterWear (leave empty if unspecified).",
        "Do NOT invent prices, ratings, or sizes that the shopper did not ask for.",
        "Use empty string or null for unspecified fields.",
        `Shopper query: ${JSON.stringify(userQuery)}`,
      ].join("\n"),
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            keywords: {
              type: "ARRAY",
              items: { type: "STRING" },
              description: "Important product nouns/adjectives (e.g., shirt, sneaker, cotton, black, winter).",
            },
            category: { type: "STRING", description: "One of Men, Women, Kids, or empty string." },
            subCategory: { type: "STRING", description: "One of TopWear, BottomWear, WinterWear, or empty string." },
            minPrice: { type: "NUMBER", nullable: true, description: "Minimum price in INR if specified." },
            maxPrice: { type: "NUMBER", nullable: true, description: "Maximum price in INR if specified." },
            sizes: {
              type: "ARRAY",
              items: { type: "STRING" },
              description: "Sizes mentioned (e.g., S, M, L, XL, XXL).",
            },
            inStock: { type: "BOOLEAN", description: "True if shopper requests available/in-stock items." },
            bestSeller: { type: "BOOLEAN", description: "True if shopper requests best sellers or popular items." },
            minRating: { type: "NUMBER", nullable: true, description: "Minimum rating out of 5 if mentioned." },
            sort: {
              type: "STRING",
              enum: ["relevance", "newest", "price_asc", "price_desc", "bestseller", "rating"],
            },
            intentSummary: { type: "STRING", description: "Short one-sentence summary of what the shopper wants." },
          },
          required: ["keywords", "category", "subCategory", "sizes", "inStock", "bestSeller", "sort", "intentSummary"],
        },
        temperature: 0.1,
        maxOutputTokens: 300,
      },
    })
  );

  let parsed = {};
  try {
    parsed = JSON.parse(response.text || "{}");
  } catch {
    throw new AiServiceError(
      "AI_PARSE_ERROR",
      502,
      "Could not interpret the AI response. Please try rephrasing your query."
    );
  }

  const sanitized = sanitizeExtractedCriteria(parsed);
  writeCache(cacheKey, sanitized);
  return sanitized;
};

export const explainRecommendations = async (userQuery, products) => {
  if (!Array.isArray(products) || products.length === 0) {
    return "I couldn't find any matching products in our catalog right now. Try adjusting your budget or removing a filter.";
  }

  const compactProducts = products.slice(0, 6).map((p) => ({
    name: p.name,
    category: p.category,
    subCategory: p.subCategory,
    priceINR: p.price,
    sizes: p.sizes || [],
    stock: p.stock,
    bestSeller: Boolean(p.bestSeller),
    ratingAverage: Number(p.ratingAverage || 0),
    numReviews: Number(p.numReviews || 0),
    seller: p.seller?.name || "Verified Seller",
  }));

  const cacheKey = `explain:${String(userQuery).trim().toLowerCase()}:${products
    .map((p) => `${p._id}:${p.price}:${p.stock}`)
    .join(",")}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const ai = getClient();
  const response = await callWithTimeout(() =>
    ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        "You are OneCart's helpful AI Shopping Assistant.",
        "Explain concisely (2-3 plain sentences, no markdown tables) why the listed REAL catalog products match the shopper's request.",
        "STRICT RULES:",
        "- ONLY reference products from the provided JSON list.",
        "- Do NOT invent prices, discounts, brands, colors, ratings, reviews, stock counts, or links.",
        "- Only mention ratings if numReviews > 0.",
        `Shopper request: ${JSON.stringify(userQuery)}`,
        `Verified MongoDB products: ${JSON.stringify(compactProducts)}`,
      ].join("\n"),
      config: {
        temperature: 0.3,
        maxOutputTokens: 220,
      },
    })
  );

  const text = (response.text || "").trim();
  if (!text) {
    return `Here are ${products.length} matching product${products.length === 1 ? "" : "s"} from OneCart.`;
  }
  writeCache(cacheKey, text);
  return text;
};

export const generateComparisonInsights = async (products, userFocus = "") => {
  const validIds = new Set(products.map((p) => String(p._id)));
  const compactProducts = products.map((p) => ({
    productId: String(p._id),
    name: p.name,
    category: p.category,
    subCategory: p.subCategory,
    priceINR: p.price,
    sizes: p.sizes || [],
    stock: p.stock,
    status: p.status,
    bestSeller: Boolean(p.bestSeller),
    ratingAverage: Number(p.ratingAverage || 0),
    numReviews: Number(p.numReviews || 0),
    seller: p.storeName || p.seller?.name || "Verified Seller",
    description: String(p.description || "").slice(0, 260),
  }));

  const cacheKey = `compare:${compactProducts.map((p) => `${p.productId}:${p.priceINR}:${p.stock}`).join("|")}:${String(
    userFocus
  )
    .trim()
    .toLowerCase()}`;
  const cached = readCache(cacheKey);
  if (cached) return cached;

  const ai = getClient();
  const response = await callWithTimeout(() =>
    ai.models.generateContent({
      model: getGeminiModel(),
      contents: [
        "Compare the following REAL OneCart products objectively using ONLY the supplied factual fields.",
        "Do NOT invent discounts, brands, warranties, colors, fabrics, or ratings (only mention rating if numReviews > 0).",
        userFocus ? `Customer focus: ${JSON.stringify(userFocus)}` : "Customer focus: General value and suitability.",
        `Products JSON: ${JSON.stringify(compactProducts)}`,
      ].join("\n"),
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "OBJECT",
          properties: {
            summary: { type: "STRING", description: "Brief 2-3 sentence overall comparison." },
            bestValueProductId: { type: "STRING", nullable: true, description: "productId offering strongest price value." },
            bestFor: { type: "STRING", description: "Who should pick which option." },
            highlights: {
              type: "ARRAY",
              items: {
                type: "OBJECT",
                properties: {
                  productId: { type: "STRING" },
                  strengths: { type: "STRING" },
                  considerations: { type: "STRING" },
                },
                required: ["productId", "strengths", "considerations"],
              },
            },
          },
          required: ["summary", "bestFor", "highlights"],
        },
        temperature: 0.25,
        maxOutputTokens: 450,
      },
    })
  );

  let parsed = {};
  try {
    parsed = JSON.parse(response.text || "{}");
  } catch {
    throw new AiServiceError(
      "AI_PARSE_ERROR",
      502,
      "Could not generate a structured comparison right now. Please try again."
    );
  }

  const sanitized = {
    summary: typeof parsed.summary === "string" ? parsed.summary.trim() : "",
    bestValueProductId:
      parsed.bestValueProductId && validIds.has(String(parsed.bestValueProductId))
        ? String(parsed.bestValueProductId)
        : null,
    bestFor: typeof parsed.bestFor === "string" ? parsed.bestFor.trim() : "",
    highlights: Array.isArray(parsed.highlights)
      ? parsed.highlights
          .filter((h) => h && validIds.has(String(h.productId)))
          .map((h) => ({
            productId: String(h.productId),
            strengths: String(h.strengths || "").trim(),
            considerations: String(h.considerations || "").trim(),
          }))
      : [],
  };

  writeCache(cacheKey, sanitized);
  return sanitized;
};
