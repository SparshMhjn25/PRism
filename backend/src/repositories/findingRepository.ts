import pool from "../config/pool.js";
import type { Finding } from "../types/finding.js";
import type { PoolClient } from "pg";

export async function getAllFindings(userId: string){
    const { rows } = await pool.query("SELECT findings.* FROM findings INNER JOIN reviews ON findings.review_id = reviews.id INNER JOIN pull_requests ON reviews.pull_request_id = pull_requests.id INNER JOIN repositories ON pull_requests.repository_id = repositories.id INNER JOIN user_repositories ON repositories.id = user_repositories.repository_id WHERE user_repositories.user_id = $1;", [userId]);
    return rows;
}

export async function getFindingById(id: number, userId: string){
    const { rows } = await pool.query("SELECT findings.* FROM findings INNER JOIN reviews ON findings.review_id = reviews.id INNER JOIN pull_requests ON reviews.pull_request_id = pull_requests.id INNER JOIN repositories ON pull_requests.repository_id = repositories.id INNER JOIN user_repositories ON repositories.id = user_repositories.repository_id WHERE findings.id = $1 AND user_repositories.user_id = $2;", [id, userId]);
    return rows[0];
}

export async function insertFinding(review_id: number, severity: Finding["severity"], category: Finding["category"], file_path: string, line_number: number, message: string, suggestion: string, client: PoolClient){
    const { rows } = await client.query('INSERT INTO findings (review_id, severity, category, file_path, line_number, message, suggestion) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id;', [review_id, severity, category, file_path, line_number, message, suggestion]);
    return rows[0].id;
}