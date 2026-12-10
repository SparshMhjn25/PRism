import { randomBytes } from "node:crypto";
import type { Request, Response } from "express";
import { registerGithubUser, getPersonalData } from "../repositories/githubAccountRepository.js";
import pool from "../config/pool.js";
import { fetchInstallationRepositories, githubInstallationService } from "../services/githubInstallationService.js";
import { registerInstallation, getInstallationByUserId } from "../repositories/githubInstallationRepository.js";
import { generateInstallationAccessToken } from "../services/githubAuthService.js";
import { associateUserWithRepo, insertRepo } from "../repositories/repositoryRepository.js";

export async function authController(req: Request, res: Response){
    const client_id = process.env.GITHUB_CLIENT_ID;
    const github_callback_url = process.env.GITHUB_CALLBACK_URL;

    if (!client_id) {
        throw new Error("GITHUB_CLIENT_ID is not configured");
    }
    if (!github_callback_url) {
        throw new Error("GITHUB_CALLBACK_URL is not configured");
    }
    req.session.authState = randomBytes(32).toString('hex');
    const githubURL = new URL("https://github.com/login/oauth/authorize");
    githubURL.searchParams.set("client_id", client_id);
    githubURL.searchParams.set("redirect_uri", github_callback_url);
    githubURL.searchParams.set("scope", "read:user");
    githubURL.searchParams.set("state", req.session.authState);

    req.session.save((err)=>{
        if(err){
            console.error(err);
            return res.status(500).send("Redirection Failed...")
        
        }else{
            res.redirect(githubURL.toString());
        }
    })

}

export async function githubCallbackController(req: Request, res: Response){
    const code = req.query.code;
    const received_state = req.query.state;

    if(!code || typeof code !== "string"){
        return res.status(400).send("400 Bad Request");
    }

    if(!received_state || typeof received_state !== "string"){
        return res.status(400).send("400 Bad Request");
    }

    if(received_state !== req.session.authState){
        return res.status(403).send("Invalid OAuth state");
    }
    delete req.session.authState;

    req.session.save(async (err)=>{
        if(err){
            return res.status(500).send("Failed to invalidate OAuth state");
        }
        try{
            const response = await fetch("https://github.com/login/oauth/access_token", {
                method: 'POST',
                headers: {
                    "Accept": "application/json",
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    client_id: process.env.GITHUB_CLIENT_ID,
                    client_secret: process.env.GITHUB_CLIENT_SECRET,
                    code: code,
                    redirect_uri: process.env.GITHUB_CALLBACK_URL
                })
            })
            if(!response.ok){
                return res.status(502).send("GitHub token exchange failed");
            }
            const data = await response.json();
            if(!data.access_token || typeof data.access_token !== "string"){
                return res.status(502).send('GitHub did not return a valid access token')
            }
            
            const githubUserResponse = await fetch('https://api.github.com/user', {
                method: 'GET',
                headers: {
                    "Authorization": `Bearer ${data.access_token}`,
                    "Accept": "application/vnd.github+json",
                    "X-GitHub-Api-Version": "2022-11-28"
                }
            })
            if(!githubUserResponse.ok){
                return res.status(502).send("Failed to retrieve GitHub user profile");
            }
            const userData = await githubUserResponse.json();
            if(!Number.isSafeInteger(userData.id) || userData.id <= 0 || typeof userData.login !== 'string' || typeof userData.avatar_url !== 'string'){
                return res.status(502).send("GitHub returned an invalid user profile");
            }
            let userId: string;
            try{
                userId = await registerGithubUser(String(userData.id), userData.login, userData.avatar_url);
                const pendingInstallationId = req.session.pendingInstallationId;
                let installationId: string;

                if (pendingInstallationId) {
                    installationId = pendingInstallationId;
                    delete req.session.pendingInstallationId;
                } else {
                    const existingInstallation = await getInstallationByUserId(userId);

                    if (!existingInstallation) {
                        return res.status(409).send(
                            "No GitHub App installation associated with this account. Install PRism first."
                        );
                    }

                    if (existingInstallation.user_id.toString() !== userId.toString()) {
                        return res.status(403).send("Installation ownership mismatch");
                    }

                    installationId = String(existingInstallation.installation_id);
                }
                if (typeof installationId !== "string" || !/^[1-9]\d*$/.test(installationId)) {
                    return res.status(400).send("Invalid pending GitHub App installation ID");
                }
                const installationDetails = await githubInstallationService(installationId);
                if(installationDetails.accountType !== "User"){
                    return res.status(403).send('Organization installations are not supported');
                }
                if(String(installationDetails.accountId) !== String(userData.id)){
                    return res.status(403).send("GitHub App installation does not belong to the authenticated account");
                }
                await registerInstallation(installationId, userId, installationDetails.accountType, installationDetails.accountLogin, String(installationDetails.accountId));
                const installationAccessToken = await generateInstallationAccessToken(installationId);
                const repoArray = await fetchInstallationRepositories(installationAccessToken);
                for (const repo of repoArray) {
                    const internalRepoId = await insertRepo(repo.id, repo.owner.login, repo.name);

                    await associateUserWithRepo(userId, String(internalRepoId));
                }
            }catch (err) {
                console.error("User authentication or installation association failed:", err);
                return res.status(500).send("Failed to complete GitHub authentication");
            }
            req.session.regenerate((err)=>{
                if(err){
                    return res.status(500).send('Session Regeneration Failed');
                }
                req.session.userId = userId;
                req.session.save((err)=>{
                    if (err) {
                        return res.status(500).send("Failed to save session");
                    }
                    res.redirect("http://localhost:5173/");
                });
            })
        }catch(err){
            console.error("GitHub OAuth callback failed:", err);
            return res.status(502).send("GitHub OAuth request failed");
        }
    });
}

export async function getCurrentUser(req: Request, res: Response){
    const id = req.session.userId;
    if(!id){
        return res.json({ authenticated: false, user: null });
    }
    const client = await pool.connect();
    try{
        const personalData = await getPersonalData(client, id);
        if(!personalData){
            return res.status(404).json({ authenticated: false, user: null });
        }
        return res.json({
            authenticated: true, 
            user: {
            id: id,
            github_username: personalData.github_username,
            avatar_url: personalData.avatar_url
            }
        });
        
    }catch(err){
        console.error("Failed to fetch current user:", err);
        return res.status(500).send("Unable to retrieve current user.");
    }finally{
        client.release();
    }
}

export function logoutController(req: Request, res: Response){
    req.session.destroy((err)=>{
        if(err){
            return res.status(500).json({
                message: "Unable to logout"
            });
        }else{
            res.clearCookie("connect.sid");
            return res.status(200).json({
                message: "Logged out successfully"
            });
        }
    })
}