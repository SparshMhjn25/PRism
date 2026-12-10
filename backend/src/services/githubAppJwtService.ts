import { readFile } from "node:fs/promises";
import jwt from "jsonwebtoken";

export async function githubAppJwtService(){
    const private_key_path = process.env.GITHUB_PRIVATE_KEY_PATH;
    if(!private_key_path){
        throw new Error('GITHUB_PRIVATE_KEY_PATH is not configured');
    }

    const appId = Number(process.env.GITHUB_APP_ID);
    if(!Number.isInteger(appId) || appId <= 0) {
        throw new Error("GITHUB_APP_ID is invalid");
    }

    const pvt_key = await readFile(private_key_path, 'utf8');
    const currentTime = Date.now(); 

    const claims = {
        iat: Math.floor(currentTime / 1000),
        exp: Math.floor(currentTime / 1000) + 9 * 60,
        iss: appId
    }

    const jwt_token = jwt.sign(claims, pvt_key, {algorithm: "RS256"});

    return jwt_token;
}