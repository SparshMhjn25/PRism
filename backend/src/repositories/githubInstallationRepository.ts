import pool from "../config/pool.js";

type InstallationTarget  = "User" | "Organization";

export async function registerInstallation(installationId: string, userId: string, target_type: InstallationTarget , account_login: string, account_id: string){
    const { rows } = await pool.query("INSERT INTO github_app_installations (installation_id, user_id, account_login, account_id, target_type) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (installation_id) DO NOTHING RETURNING id", [installationId, userId, account_login, account_id, target_type]);
    if(rows.length === 0){
       const fallbackResult  = await pool.query("SELECT id, user_id, account_id, account_login FROM github_app_installations WHERE installation_id = $1", [installationId]);
       const existingInstallation = fallbackResult.rows[0];

        if (!existingInstallation) {
            throw new Error("Installation not found");
        }

        if (
            existingInstallation.user_id.toString() !== userId ||
            existingInstallation.account_id.toString() !== account_id ||
            existingInstallation.account_login !== account_login
        ) {
            throw new Error("Installation ownership mismatch");
        }

        return existingInstallation.id;
    }
    return rows[0].id;
}

export async function getInstallationById(installationId: string){
    const { rows } = await pool.query("SELECT id, installation_id, user_id, account_id, account_login FROM github_app_installations WHERE installation_id = $1", [installationId]);
    if(rows.length === 0){
        return null;
    }
    return rows[0];
}

export async function getInstallationByUserId(userId: string) {
    const { rows } = await pool.query("SELECT id, installation_id, user_id, account_id, account_login, target_type FROM github_app_installations WHERE user_id = $1", [userId]);
    return rows[0] ?? null;
}
