import { githubAppJwtService } from "./githubAppJwtService.js"

export async function githubInstallationService(installationId: string){
    const jwt_token = await githubAppJwtService();
    const response = await fetch(`https://api.github.com/app/installations/${installationId}`, {
        method: 'GET',
        headers: {
            Authorization: `Bearer ${jwt_token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28"
        }
    })
    if(!response.ok){
        const errorBody = await response.text();
        console.error("GitHub installation API error:", response.status, errorBody);
        throw new Error(`GitHub API request failed: ${response.status}`);
    }
    
    const data: unknown = await response.json();
    if (typeof data !== "object" || data === null || !("id" in data) || !("account" in data) || typeof data.account !== "object" || data.account === null || !("id" in data.account) || !("login" in data.account) || !("type" in data.account) || typeof data.id !== "number" || typeof data.account.id !== "number" ||typeof data.account.login !== "string" || typeof data.account.type !== "string") {
        throw new Error("Invalid GitHub installation response");
    }
    return {
        installationId: data.id,
        accountId: data.account.id,
        accountLogin: data.account.login,
        accountType: data.account.type
    }
}

export async function fetchInstallationRepositories(accessToken: string){
    let page = 1;
    const perPage = 100;
    const repositories = [];
    while(true){
        const response = await fetch(`https://api.github.com/installation/repositories?per_page=${perPage}&page=${page}`, {
            method: 'GET',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                Accept: "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28"
            }
        })
        if(!response.ok){
            throw new Error(`Failed to fetch installation repositories: ${response.status} ${response.statusText}`);
        }
        if (!response.headers.get("content-type")?.includes("application/json")) {
            throw new Error("GitHub API returned an unexpected content type");
        }
        const data = await response.json();
        if(!Array.isArray(data.repositories)){
            throw new Error("Invalid GitHub API response: repositories must be an array");
        }
        repositories.push(...data.repositories);
        if(data.repositories.length < perPage){
            break;
        }
        page++;
    }
    return repositories;
}