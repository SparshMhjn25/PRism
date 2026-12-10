import type { Request, Response } from "express";
import {completedReviewCount,failedReviewCount,totalReviewCount} from "../repositories/reviewRepository.js";
import { totalRepositoryCount } from "../repositories/repositoryRepository.js";

export async function dashboardStatsController(req: Request, res: Response) {
    const userId = req.session.userId;

    if (!userId) {
        return res.status(401).json({ error: "Unauthorized" });
    }

    try {
        const [totalReviews, completedReviews, failedReviews, totalRepositories] = await Promise.all([
            totalReviewCount(userId),
            completedReviewCount(userId),
            failedReviewCount(userId),
            totalRepositoryCount(userId)
        ]);

        return res.status(200).json({
            totalReviews,
            completedReviews,
            failedReviews,
            totalRepositories
        });

    } catch (error) {
        console.error("Error fetching dashboard stats:", error);

        return res.status(500).json({
            error: "Failed to fetch dashboard statistics"
        });
    }
}