import { githubAppJwtService } from "./githubAppJwtService.js";

export async function generateInstallationAccessToken(installationId: string){
    if (!/^[1-9]\d*$/.test(installationId)) {
        throw new Error("Invalid installation ID");
    }
    const jwt_token = await githubAppJwtService();

    const response = await fetch(
        `https://api.github.com/app/installations/${installationId}/access_tokens`,
        {
            method: "POST",
            headers: {
                Authorization: `Bearer ${jwt_token}`,
                Accept: "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28"
            }
        }
    );
    if(!response.ok) {
        throw new Error(`GitHub API request failed: ${response.status}`);
    }
    const data: unknown = await response.json();
    if (typeof data !== 'object' || data === null || !('token' in data)) {
        throw new Error('Invalid GitHub token response');
    }

    if(typeof(data.token) !== 'string' || data.token.length === 0){
        throw new Error('Failed to properly fetch the Installation Access Token');
    }

    return data.token;
}
