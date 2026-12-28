import type{ Finding, GitHubReviewComment } from "../types/finding.js";

export function githubReviewService(findings: Finding[], diff: string): GitHubReviewComment[]{
    const changedLines = new Set<string>();
    let path = "";
    let rightLine: number | null = null;

    for (const diffLine of diff.split(/\r?\n/)) {
        if (diffLine.startsWith("diff --git ")) {
            path = "";
            rightLine = null;
            continue;
        }
        if (rightLine === null && diffLine.startsWith("+++ b/")) {
            path = diffLine.slice(6);
            continue;
        }
        if (diffLine.startsWith("@@ ")) {
            const match = diffLine.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
            rightLine = match ? Number(match[1]) : null;
            continue;
        }
        if (rightLine === null) {
            continue;
        }
        if (diffLine.startsWith("+") || diffLine.startsWith(" ")) {
            changedLines.add(`${path}:${rightLine}`);
            rightLine++;
        } else if (!diffLine.startsWith("-")) {
            rightLine = null;
        }
    }

    const githubReviewComment = findings.map(finding =>{
        const path = finding.file_path;
        const line = finding.line_number;
        if (!changedLines.has(`${path}:${line}`)) {
            console.warn(`Skipping review comment outside the PR diff: ${path}:${line}`);
            return null;
        }
        const side = "RIGHT" as const;
        const body = `${finding.severity} ${finding.category} ${finding.message} ${finding.suggestion}`;
        return {
            path,
            line,
            side,
            body
        }
    }).filter((comment): comment is GitHubReviewComment => comment !== null);
    return githubReviewComment;
}
