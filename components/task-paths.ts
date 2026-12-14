const TASK_PREFIX_PATTERN = /^\/(task-[123])(?:\/|$)/;

export function getTaskPrefix(pathname: string): string {
    const match = TASK_PREFIX_PATTERN.exec(pathname);
    return match ? `/${match[1]}` : "";
}
