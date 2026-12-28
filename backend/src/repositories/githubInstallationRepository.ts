import pool from "../config/pool.js";

type InstallationTarget  = "User" | "Organization";

export async function registerInstallation(installationId: string, userId: string, target_type: InstallationTarget , account_login: string, account_id: string){
    const { rows } = await pool.query("INSERT INTO github_app_installations (installation_id, user_id, account_login, account_id, target_type) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id) DO UPDATE SET installation_id = EXCLUDED.installation_id, updated_at = NOW() WHERE github_app_installations.account_id = EXCLUDED.account_id AND github_app_installations.account_login = EXCLUDED.account_login RETURNING id", [installationId, userId, account_login, account_id, target_type]);
    if(rows.length === 0){
       throw new Error("Installation ownership mismatch");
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
