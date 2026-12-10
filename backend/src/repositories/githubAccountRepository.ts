import pool from "../config/pool.js";
import type { PoolClient } from "pg";

export async function findGithubAccountByGithubId(client: PoolClient, id: string){
    const { rows } = await client.query("SELECT user_id, github_id, github_username, avatar_url FROM github_accounts WHERE github_id = $1;", [id]);
    if(rows.length === 0){
        return null;
    }
    return rows[0];
}

export async function createUser(client: PoolClient){
    const { rows } = await client.query("INSERT INTO users DEFAULT VALUES RETURNING id;")
    return rows[0].id;
}

export async function createGithubAccount(client: PoolClient, user_id: string, github_id: string, github_username: string, avatar_url: string){
    const { rows } = await client.query("INSERT INTO github_accounts (user_id, github_id, github_username, avatar_url) VALUES ($1, $2, $3, $4) RETURNING id;", [user_id, github_id, github_username, avatar_url]);
    return rows[0].id;
}

export async function getPersonalData(client: PoolClient, user_id: string){
    const { rows } = await client.query("SELECT github_username, avatar_url FROM github_accounts WHERE user_id = $1", [user_id]);
    return rows[0];
}

export async function registerGithubUser(github_id: string, github_username: string, avatar_url: string){
    const client = await pool.connect();

    try{
        await client.query('BEGIN');
        const userExists = await findGithubAccountByGithubId(client, github_id);
        if(userExists){
            await client.query("UPDATE github_accounts SET github_username = $1, avatar_url= $2, updated_at = NOW() WHERE github_id = $3 ", [github_username, avatar_url, userExists.github_id]);
            await client.query("COMMIT");
            return userExists.user_id;
        }
        const user_id = await createUser(client);
        await createGithubAccount(client, user_id, github_id, github_username, avatar_url);
        await client.query("COMMIT");
        return user_id;
    }catch(err){
        await client.query("ROLLBACK");
        throw err;
    }finally{
        client.release();
    }
}