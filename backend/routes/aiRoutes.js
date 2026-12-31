import express from "express";
import {
  aiCompareProducts,
  aiNaturalLanguageSearch,
  aiShoppingAssistant,
  getAiStatus,
  getRecommendations,
} from "../controller/aiController.js";

const aiRoutes = express.Router();

aiRoutes.get("/status", getAiStatus);
aiRoutes.get("/recommendations", getRecommendations);
aiRoutes.post("/assistant", aiShoppingAssistant);
aiRoutes.post("/search", aiNaturalLanguageSearch);
aiRoutes.post("/compare", aiCompareProducts);

export default aiRoutes;
