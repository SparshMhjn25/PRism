import pool from "../config/pool.js";

export async function getAllRepos(userId: string) {
    const { rows } = await pool.query(`SELECT repositories.* FROM repositories INNER JOIN user_repositories ON user_repositories.repository_id = repositories.id WHERE user_repositories.user_id = $1;`, [userId]);
    return rows;
}
export async function getRepoById(id:number, userId: string){
    const { rows } = await pool.query("SELECT repositories.* FROM repositories INNER JOIN user_repositories ON user_repositories.repository_id = repositories.id WHERE repositories.id = $1 AND user_repositories.user_id = $2", [id, userId]);
    return rows[0];
}

export async function getRepoId(repoId: number){
    const { rows } = await pool.query('SELECT id FROM repositories WHERE github_repo_id = $1;', [repoId]);
    if (rows.length === 0) {
        throw new Error("Repository doesnt exists");
    }
    return rows[0].id;
}

export async function insertRepo(github_repo_id: number, owner_login: string, name: string){
    const { rows } = await pool.query('INSERT INTO repositories(github_repo_id, owner_login, name) VALUES ($1, $2, $3) ON CONFLICT (github_repo_id) DO UPDATE SET  owner_login = EXCLUDED.owner_login, name = EXCLUDED.name RETURNING id;', [github_repo_id, owner_login, name]);
    return rows[0].id;
}

export async function associateUserWithRepo(userId: string, repositoryId: string) {
    await pool.query(`INSERT INTO user_repositories (user_id, repository_id) VALUES ($1, $2) ON CONFLICT (user_id, repository_id) DO NOTHING`, [userId, repositoryId]);
}

export async function removeUserRepoAssociation(userId: string, repositoryId: string) {
    await pool.query(`DELETE FROM user_repositories WHERE user_id = $1 AND repository_id = $2`, [userId, repositoryId]);
}

export async function findInternalRepoIdByGithubId(githubRepoId: number) {
    const { rows } = await pool.query( "SELECT id FROM repositories WHERE github_repo_id = $1", [githubRepoId]);
    return rows.length ? rows[0].id : null;
}

export async function totalRepositoryCount(userId: string) {
    const { rows } = await pool.query(`SELECT COUNT(DISTINCT repository_id) AS total_repositories FROM user_repositories WHERE user_id = $1;`, [userId]);
    return Number(rows[0].total_repositories);
}