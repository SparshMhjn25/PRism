import type { Request, Response } from "express";

export async function githubAppSetupController(req: Request, res: Response){
    const installation_id = req.query.installation_id;
    if(!installation_id || typeof installation_id !== 'string'){
        return res.status(400).send("Missing or invalid GitHub installation ID");
    }
    if (!/^\d+$/.test(installation_id) || BigInt(installation_id) <= 0n) {
        return res.status(400).send("Invalid GitHub installation ID");
    }
    req.session.pendingInstallationId = installation_id;
    req.session.save((err)=>{
        if(err){
            return res.status(500).send("Failed to save installation session");
        }
        res.redirect("/auth/github");
    })
}