import type { Request, Response } from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import { generateInstallationAccessToken } from "../services/githubAuthService.js";
import { orchestrationWorkflow } from "../services/reviewService.js";
import { claimWebhookDelivery, updateWebhookDeliveryStatus } from "../repositories/webhookRepository.js";
import { publishFailureNotification } from "../services/githubNotificationService.js";
import { getInstallationById } from "../repositories/githubInstallationRepository.js";
import { insertRepo, associateUserWithRepo, removeUserRepoAssociation, findInternalRepoIdByGithubId } from "../repositories/repositoryRepository.js";

async function processPullRequestWebhook(deliveryId: string, installationId: string, repoId: number, repoOwner: string, repoName: string, repoOwnerId: number, prNumber: number){
    const url = `https://api.github.com/repos/${repoOwner}/${repoName}/pulls/${prNumber}`;
    let accessToken: string | undefined;

    try{
        const installation = await getInstallationById(String(installationId));
        if (!installation) {
            throw new Error("Unknown GitHub App installation");
        }
        if (String(repoOwnerId) !== String(installation.account_id)) {
            throw new Error("Repository owner does not match installation account");
        }
        
        const userId = installation.user_id;
        if (!userId || typeof userId !== 'string' || !userId.trim()) {
            throw new Error("GitHub installation has no associated PRism user");
        }
        const internalRepoId =  await insertRepo(repoId, repoOwner, repoName);
        await associateUserWithRepo(userId, String(internalRepoId));

        accessToken = await generateInstallationAccessToken(installationId);
        await orchestrationWorkflow(url, accessToken, userId);
        console.log("Orchestration completed:", deliveryId);
        await updateWebhookDeliveryStatus(deliveryId, 'completed');
    }catch(error){
        console.error(error);
        try{
            await updateWebhookDeliveryStatus(deliveryId, 'failed');
        }catch(err){
            console.error("Failed to update webhook delivery status:", err);
        }
        if(accessToken){
            try{
                await publishFailureNotification(url, accessToken, "PRism couldn't complete the automated review due to an internal processing error. Please try again later.");
            }catch(notificationError){
                console.error("Failed to publish failure notification:", notificationError);
            }
        }else{
            console.error("Skipping failure notification: GitHub access token unavailable.");
        }
    }
}

export async function handleGithubWebhook(req: Request, res: Response){
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;

    if(!rawBody){
        res.status(400).send("Missing raw request body");
        return; 
    }

    const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;
    const signature = req.get('X-Hub-Signature-256');
    if (!webhookSecret) {
        console.error("Webhook secret is not configured");
        res.status(500).send("Internal Server Error");
        return;
    }

    if (!signature) {
        res.status(401).send("Missing webhook signature");
        return;
    }

    const expectedSignature = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    
    const signatureFormatPattern = /^sha256=[a-fA-F0-9]{64}$/;
    const isSignPatternMatch = signatureFormatPattern.test(signature);
    if(!isSignPatternMatch){
        res.status(401).send("Invalid webhook signature");
        return;
    }
    const receivedSignature = signature.slice(7);
    
    const expectedSignatureBuffer = Buffer.from(expectedSignature, 'hex');
    const receivedSignatureBuffer = Buffer.from(receivedSignature, 'hex');

    if(expectedSignatureBuffer.length !== receivedSignatureBuffer.length){
        res.status(401).send('Unauthorized access. Signature lenght doesnt match');
        return;
    }

    const signatureComparison = timingSafeEqual(expectedSignatureBuffer, receivedSignatureBuffer);
    if(!signatureComparison){
        res.status(401).send('Unauthorized');
        return;
    }

    const eventType = req.get('X-Github-Event');
    if(eventType !== 'pull_request' && eventType !== 'installation_repositories'){
        res.status(200).send(`${eventType} Event was ignored`);
        return;
    }
    const deliveryId = req.get("X-GitHub-Delivery");
    if(!deliveryId){
        res.status(400).end();
        return;
    }
    if(eventType === 'installation_repositories'){
        try{
            const isClaimed = await claimWebhookDelivery(deliveryId, eventType);
            if (!isClaimed) {
                res.status(200).end();
                return;
            }
            
            const installation_id = req.body.installation?.id;
            if (!Number.isSafeInteger(installation_id) || installation_id <= 0) {
                throw new Error("Invalid installation ID");
            }
            const installation = await getInstallationById(String(installation_id));
            if(!installation){
                throw new Error("GitHub App installation not found");
            }
            const userId = installation.user_id;
            if (!userId || typeof userId !== 'string' || !userId.trim()) {
                throw new Error("GitHub installation has no associated PRism user");
            }
            const installationAction = req.body.action;
            if(installationAction !== 'added' && installationAction !== 'removed'){
                throw new Error("Unsupported installation_repositories action");
            }
            if (String(installation.account_id) !== String(req.body.installation?.account?.id)) {
                throw new Error("Installation account mismatch");
            }
            const repositories = installationAction === 'added' ? req.body.repositories_added : req.body.repositories_removed;
            for(const repo of repositories){
                if(installationAction === 'added'){
                    const internalId = await insertRepo(repo.id, installation.account_login, repo.name);
                    await associateUserWithRepo(userId, String(internalId));
                }else{
                    const internalRepoId = await findInternalRepoIdByGithubId(repo.id);
                    if(internalRepoId !== null){
                        await removeUserRepoAssociation(userId, internalRepoId);
                    }
                }
            }

            await updateWebhookDeliveryStatus(deliveryId, "completed");
            res.status(200).end();
        }catch(err){
            console.error("Installation repositories webhook failed:", err);

            try{
                await updateWebhookDeliveryStatus(deliveryId, 'failed');
            }catch(statusError){
                console.error("Failed to update delivery status:", statusError);
            }
            res.status(500).send("Internal Server Error");
        }

        return;
    }

    const action = req.body.action;
    if(action !== 'opened' && action !== 'synchronize'){
        res.status(200).send(`${action} action was ignored`);
        return;
    }

    const repoOwner = req.body.repository?.owner?.login;
    const repoName = req.body.repository?.name;
    if((!repoOwner || typeof repoOwner !== 'string') || (!repoName || typeof repoName !== 'string')){
        res.status(400).send('Invalid Reposuitory');
        return;
    }
    const repoId = req.body.repository.id;
    if (!Number.isSafeInteger(repoId) || repoId <= 0) {
        res.status(400).send("Invalid repository ID");
        return;
    }

    const repoOwnerId = req.body.repository?.owner?.id;

    if (!Number.isSafeInteger(repoOwnerId) || repoOwnerId <= 0) {
        res.status(400).send("Invalid repository owner ID");
        return;
    }
    const prId = req.body.pull_request?.id;
    const prNumber = req.body.pull_request?.number;
    const headSha = req.body.pull_request?.head?.sha;
    const installationId = req.body.installation?.id;

    if((!Number.isInteger(prId) || prId <= 0) || (!Number.isInteger(prNumber) || prNumber <= 0) || (!headSha || typeof headSha !== 'string') || (!Number.isInteger(installationId) || installationId <= 0)){
        res.status(400).send('Invalid webhook payload');
        return;
    }

    try{
        const isClaimed = await claimWebhookDelivery(deliveryId, eventType);
        console.log("Webhook claimed:", deliveryId, isClaimed);
        if(!isClaimed){
            return res.status(200).end();
        }
        void processPullRequestWebhook(deliveryId, String(installationId), repoId, repoOwner, repoName, repoOwnerId, prNumber);
        res.status(202).end();
    }catch(err){
        console.error("Webhook processing failed:", err);
        try{
            await updateWebhookDeliveryStatus(deliveryId, 'failed');
        }catch(err){
            console.error("Failed to update webhook delivery status:", err);
        }
        
        res.status(500).send('Internal Server Error');
    }
}