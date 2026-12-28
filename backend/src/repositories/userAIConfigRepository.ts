import pool from "../config/pool.js";

export async function getUserAIConfig(userId: string){
    const {rows} = await pool.query("SELECT provider, encrypted_api_key, model_id, created_at, updated_at FROM user_ai_config WHERE user_id = $1", [userId]);
    return rows[0];
}

export async function saveUserAIConfig(userId: string, provider: string, encryptedApiKey: string, modelId: string){
    const {rows} = await pool.query("INSERT INTO user_ai_config (user_id, provider, encrypted_api_key, model_id) VALUES ($1, $2, $3, $4) ON CONFLICT (user_id) DO UPDATE SET provider = EXCLUDED.provider, encrypted_api_key = EXCLUDED.encrypted_api_key, model_id = EXCLUDED.model_id, updated_at = NOW() RETURNING provider, model_id, created_at, updated_at;", [userId, provider, encryptedApiKey, modelId]);
    return rows[0]
}

export async function deleteUserAIConfig(userId: string){
    const {rows} = await pool.query("DELETE FROM user_ai_config WHERE user_id = $1 RETURNING user_id;", [userId]);
    return rows.length > 0;
}