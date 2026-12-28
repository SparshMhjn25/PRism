import test from "node:test";
import assert from "node:assert/strict";
import { githubReviewService } from "./githubReviewService.js";
import type { Finding } from "../types/finding.js";

const diff = `diff --git a/src/file.ts b/src/file.ts
index 1111111..2222222 100644
--- a/src/file.ts
+++ b/src/file.ts
@@ -1,3 +1,3 @@
 const first = true;
-const oldValue = true;
+const newValue = true;
 const last = true;`;

const finding: Finding = {
    severity: "high",
    category: "bug",
    file_path: "src/file.ts",
    line_number: 2,
    message: "The changed value can cause a bug.",
    suggestion: "Use a safe value."
};

test("creates inline comments for lines present on the right side of the diff", () => {
    assert.deepEqual(githubReviewService([finding], diff), [{
        path: "src/file.ts",
        line: 2,
        side: "RIGHT",
        body: "high bug The changed value can cause a bug. Use a safe value."
    }]);
});

test("skips inline comments whose file or line is absent from the diff", () => {
    const invalidFinding: Finding = {
        ...finding,
        file_path: "src/other.ts",
        line_number: 100
    };

    assert.deepEqual(githubReviewService([invalidFinding], diff), []);
});
