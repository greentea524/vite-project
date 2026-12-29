import { useQuery } from "@tanstack/react-query";
import {
  buildContributionsUrl,
  parseContributions,
} from "../github/contributions.js";

export const USERNAME = "greentea524";
const YEAR = "last";

async function fetchContributions({ signal }) {
  const response = await fetch(buildContributionsUrl(USERNAME, YEAR), { signal });
  if (!response.ok) {
    throw new Error(`GitHub contributions request failed (${response.status})`);
  }
  return parseContributions(await response.json());
}

/** One year of daily counts, shared by Home and the dashboard: whichever opens
    first loads it for both. */
export function useContributions() {
  return useQuery({
    queryKey: ["github-contributions", USERNAME, YEAR],
    queryFn: fetchContributions,
    staleTime: 60 * 60 * 1000,
    retry: 1,
  });
}
