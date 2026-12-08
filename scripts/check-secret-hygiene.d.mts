export declare const FORBIDDEN_PATH_PATTERNS: readonly RegExp[]
export declare const ENV_FILE_RE: RegExp
export declare const ENV_TEMPLATE_RE: RegExp
export declare const SECRET_VALUE_RE: RegExp
export declare const REQUIRED_GITIGNORE_ENTRIES: readonly string[]
export declare function isBlockedTrackedPath(file: string): boolean
export declare function findMissingGitignoreEntries(gitignoreContent: string): string[]
export declare function runSecretHygieneCheck(): {
  failures: string[]
  missingIgnores: string[]
}
