import OpenAI from "openai";
import type { Finding, ReviewResult } from "../types/finding.js";
import type{ UserAIConfig} from "../types/aiConfig.js";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";

const severities = ["critical", "high", "medium", "low"] as const;
const categories = ["bug", "security", "performance", "architecture", "style"] as const;


function isFinding(value: unknown): value is Finding{
    if (typeof value !== "object" || value === null){
        return false;
    }

    if (!("severity" in value) || !("category" in value) || !("file_path" in value) || !("line_number" in value) || !("message" in value) || !("suggestion" in value)) {
        return false;
    }

    return (
        severities.some(severity => severity === value.severity) &&
        categories.some(category => category === value.category) &&
        typeof value.file_path === "string" &&
        Number.isInteger(value.line_number) &&
        typeof value.message === "string" &&
        typeof value.suggestion === "string"
    );
}
function isReviewResult(value: unknown): value is ReviewResult{
    return (
        typeof value === "object" &&
        value !== null &&
        "findings" in value &&
        "summary" in value &&
        typeof value.summary === 'string' &&
        Array.isArray(value.findings) &&
        value.findings.every(isFinding)
    );
}
function parseReviewResponse(raw_response: string){
    const cleaned_response = raw_response
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, "")
        .trim();

    let refined_response: unknown;

    try {
        refined_response = JSON.parse(cleaned_response);
    } catch {
        throw new Error("LLM returned invalid JSON");
    }

    if (!isReviewResult(refined_response)) {
        throw new Error("Invalid review response structure");
    }

    return refined_response;
}
function getCoveragePrompt(){
    return `\n\nReview every changed file and hunk in the supplied diff before responding. Look for each distinct, actionable issue introduced by the changes, including bugs, security vulnerabilities, performance problems, and meaningful architecture or style issues. Report all issues that are independently supported by evidence in changed lines. Do not stop after finding one issue, combine independent issues into one finding, or add speculative findings.`;
}
async function nvidiaRequest(diff: string, aiConfig: UserAIConfig): Promise<ReviewResult>{
    const client = new OpenAI({
            apiKey: aiConfig.apiKey,
            baseURL: 'https://integrate.api.nvidia.com/v1'
        })
    const response = await client.chat.completions.create({
        model: aiConfig.modelId,
        messages: [
            {role: 'system', content: `You are an experienced code reviewer. Analyze the provided pull request diff and identify actionable issues involving bugs, security vulnerabilities, performance, architecture, and code style.

            Review only issues supported by evidence in the diff. Prioritize problems introduced by the changes. Do not report speculative issues as definite problems, and avoid nitpicks that do not provide meaningful value.

            Return a valid JSON object with the following structure:
            {
                "summary": "Found one potential null-reference bug in the request handler.",
                "findings": [
                    {
                        "severity": "high",
                        "category": "bug",
                        "file_path": "src/example.ts",
                        "line_number": 10,
                        "message": "Explain the issue and why it matters.",
                        "suggestion": "Describe a practical way to fix the issue."
                    }
                ]
            }

            Requirements:
            - The top-level object must contain a "summary" string and a "findings" array.
            - The summary must be exactly one concise sentence describing the overall review outcome and the most important findings.
            - If no actionable issues are found, return an empty findings array and a summary stating that no actionable issues were found in the supplied diff.
            - Each finding must contain exactly these fields: severity, category, file_path, line_number, message, and suggestion.
            - severity must be one of: critical, high, medium, low.
            - category must be one of: bug, security, performance, architecture, style.
            - file_path must identify a file present in the supplied diff.
            - line_number must be an integer identifying a relevant changed line in the diff.
            - Never invent file paths or line numbers.
            - If a reliable file path and line number cannot be established, do not report that finding.
            - message must clearly explain the issue, its impact, and the evidence supporting it.
            - suggestion must describe a practical fix. If no specific fix can be recommended confidently, provide a concise explanation of what should be investigated.
            - Return an empty findings array if no actionable issues are found.
            - Return JSON only. Do not include Markdown fences, comments, or explanatory text outside the JSON object.${getCoveragePrompt()}`
            },
            {role: 'user', content: diff}
        ]
    });
    if (response.choices[0]?.finish_reason === "length") {
        throw new Error("Review output exceeded the token limit");
    }
    const raw_response = response.choices[0]?.message.content;

    if (!raw_response) {
        throw new Error("Response Generation Failed");
    }

    return parseReviewResponse(raw_response);
}

async function geminiRequest(diff: string, aiConfig: UserAIConfig): Promise<ReviewResult>{
    const client = new GoogleGenAI({
            apiKey: aiConfig.apiKey
        })
    const response = await client.models.generateContent({
        model: aiConfig.modelId,
        contents: diff,
        config: {
            systemInstruction: `You are an experienced code reviewer. Analyze the provided pull request diff and identify actionable issues involving bugs, security vulnerabilities, performance, architecture, and code style.

            Review only issues supported by evidence in the diff. Prioritize problems introduced by the changes. Do not report speculative issues as definite problems, and avoid nitpicks that do not provide meaningful value.

            Return a valid JSON object with the following structure:
            {
                "summary": "Found one potential null-reference bug in the request handler.",
                "findings": [
                    {
                        "severity": "high",
                        "category": "bug",
                        "file_path": "src/example.ts",
                        "line_number": 10,
                        "message": "Explain the issue and why it matters.",
                        "suggestion": "Describe a practical way to fix the issue."
                    }
                ]
            }

            Requirements:
            - The top-level object must contain a "summary" string and a "findings" array.
            - The summary must be exactly one concise sentence describing the overall review outcome and the most important findings.
            - If no actionable issues are found, return an empty findings array and a summary stating that no actionable issues were found in the supplied diff.
            - Each finding must contain exactly these fields: severity, category, file_path, line_number, message, and suggestion.
            - severity must be one of: critical, high, medium, low.
            - category must be one of: bug, security, performance, architecture, style.
            - file_path must identify a file present in the supplied diff.
            - line_number must be an integer identifying a relevant changed line in the diff.
            - Never invent file paths or line numbers.
            - If a reliable file path and line number cannot be established, do not report that finding.
            - message must clearly explain the issue, its impact, and the evidence supporting it.
            - suggestion must describe a practical fix. If no specific fix can be recommended confidently, provide a concise explanation of what should be investigated.
            - Return an empty findings array if no actionable issues are found.
            - Return JSON only. Do not include Markdown fences, comments, or explanatory text outside the JSON object.${getCoveragePrompt()}`
        }
    });
    if (response.candidates?.[0]?.finishReason === "MAX_TOKENS") {
        throw new Error("Review output exceeded the token limit");
    }
    const raw_response = response.text;

    if (!raw_response) {
        throw new Error("Response Generation Failed");
    }

    return parseReviewResponse(raw_response);
}

async function anthropicRequest(diff: string, aiConfig: UserAIConfig): Promise<ReviewResult>{
    const client = new Anthropic({
            apiKey: aiConfig.apiKey
        })
    const response = await client.messages.create({
        model: aiConfig.modelId,
        max_tokens: 4096,
        system: `You are an experienced code reviewer. Analyze the provided pull request diff and identify actionable issues involving bugs, security vulnerabilities, performance, architecture, and code style.

            Review only issues supported by evidence in the diff. Prioritize problems introduced by the changes. Do not report speculative issues as definite problems, and avoid nitpicks that do not provide meaningful value.

            Return a valid JSON object with the following structure:
            {
                "summary": "Found one potential null-reference bug in the request handler.",
                "findings": [
                    {
                        "severity": "high",
                        "category": "bug",
                        "file_path": "src/example.ts",
                        "line_number": 10,
                        "message": "Explain the issue and why it matters.",
                        "suggestion": "Describe a practical way to fix the issue."
                    }
                ]
            }

            Requirements:
            - The top-level object must contain a "summary" string and a "findings" array.
            - The summary must be exactly one concise sentence describing the overall review outcome and the most important findings.
            - If no actionable issues are found, return an empty findings array and a summary stating that no actionable issues were found in the supplied diff.
            - Each finding must contain exactly these fields: severity, category, file_path, line_number, message, and suggestion.
            - severity must be one of: critical, high, medium, low.
            - category must be one of: bug, security, performance, architecture, style.
            - file_path must identify a file present in the supplied diff.
            - line_number must be an integer identifying a relevant changed line in the diff.
            - Never invent file paths or line numbers.
            - If a reliable file path and line number cannot be established, do not report that finding.
            - message must clearly explain the issue, its impact, and the evidence supporting it.
            - suggestion must describe a practical fix. If no specific fix can be recommended confidently, provide a concise explanation of what should be investigated.
            - Return an empty findings array if no actionable issues are found.
            - Return JSON only. Do not include Markdown fences, comments, or explanatory text outside the JSON object.${getCoveragePrompt()}`,
            messages: [{ role: "user", content: diff}]
    });
    
    if (response.stop_reason === "max_tokens") {
        throw new Error("Review output exceeded the token limit");
    }
    const raw_response = response.content.find(
        block => block.type === 'text'
    )?.text;

    if (!raw_response) {
        throw new Error("Response Generation Failed");
    }
    return parseReviewResponse(raw_response);
}

export async function llmRequest(diff: string, aiConfig: UserAIConfig): Promise<ReviewResult>{
    if(aiConfig.provider === 'nvidia'){
        return nvidiaRequest(diff, aiConfig);
    }else if(aiConfig.provider === 'anthropic'){
        return anthropicRequest(diff, aiConfig);
    }else if(aiConfig.provider === 'gemini'){
        return geminiRequest(diff, aiConfig);
    }else{
        throw new Error("Unsupported AI provider");
    }
}

