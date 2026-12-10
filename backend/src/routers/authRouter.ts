import express from "express";
const authRouter = express.Router();
import { requireAuth } from "../middleware/requireAuth.js";
import { getCurrentUser, logoutController, authController, githubCallbackController } from "../controllers/authController.js";
import { githubAppSetupController } from "../controllers/githubAppSetupController.js";

authRouter.get('/github', authController);
authRouter.get('/github/callback', githubCallbackController);
authRouter.get("/protected", requireAuth, (req, res) => {
    res.json({
        message: "You are authenticated!",
        userId: req.session.userId
    });
});
authRouter.get("/me",requireAuth, getCurrentUser);
authRouter.get("/setup", githubAppSetupController);
authRouter.post("/logout",requireAuth, logoutController);
export default authRouter;