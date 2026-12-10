import express from "express";
import { getAllReposController, getRepoByIdController } from "../controllers/repositoriesController.js";
import { getAllPullRequestsController, getPullRequestByIdController } from "../controllers/pullRequestsController.js";
import { getAllReviewsController, getReviewByIdController } from "../controllers/reviewsController.js";
import { getAllFindingsController, getFindingByIdController } from "../controllers/findingsController.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { dashboardStatsController } from "../controllers/dashboardStatsController.js";

const router = express.Router();
router.get('/repositories',requireAuth, getAllReposController);
router.get("/repositories/:id",requireAuth, getRepoByIdController);

router.get('/reviews', requireAuth, getAllReviewsController);
router.get('/reviews/:id', requireAuth, getReviewByIdController);

router.get('/pull-requests', requireAuth, getAllPullRequestsController);
router.get('/pull-requests/:id', requireAuth, getPullRequestByIdController);

router.get('/findings',requireAuth, getAllFindingsController);
router.get('/findings/:id',requireAuth, getFindingByIdController);

router.get("/dashboard/stats", requireAuth, dashboardStatsController);

export default router;