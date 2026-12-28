import express from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { saveUserAIConfigController, deleteUserAIConfigController, getUserAIConfigController, getAvailableModelsController, getSavedConfigModelsController } from "../controllers/userAIConfigController.js";

const aiConfigRouter = express.Router();

aiConfigRouter.put("/", requireAuth, saveUserAIConfigController);
aiConfigRouter.get("/", requireAuth, getUserAIConfigController);
aiConfigRouter.delete("/", requireAuth, deleteUserAIConfigController);
aiConfigRouter.post('/models', requireAuth, getAvailableModelsController);
aiConfigRouter.get('/models', requireAuth, getSavedConfigModelsController);

export default aiConfigRouter;