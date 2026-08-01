export type ResolutionSubmissionBlocker = "forbidden" | "offline" | "resolved";

export interface ResolutionSubmissionPolicyInput {
  canResolveException: boolean;
  isOffline: boolean;
  isResolved: boolean;
}

export function getResolutionSubmissionBlocker({
  canResolveException,
  isOffline,
  isResolved,
}: ResolutionSubmissionPolicyInput): ResolutionSubmissionBlocker | undefined {
  if (isOffline) return "offline";
  if (!canResolveException) return "forbidden";
  if (isResolved) return "resolved";

  return undefined;
}
