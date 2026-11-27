const GITHUB_PUBLIC_URL = 'https://api.github.com/users/ParjadM';

/**
 * Fetches ParjadM's GitHub profile stats from `/api/github-stats` first,
 * falling back directly to the public GitHub API if the backend proxy errors
 * or returns incomplete data.
 */
export async function fetchGitHubStats(signal) {
  for (const [url, options] of [
    ['/api/github-stats', { signal }],
    [GITHUB_PUBLIC_URL, { signal, headers: { Accept: 'application/vnd.github+json' } }],
  ]) {
    try {
      const response = await fetch(url, options);
      if (!response?.ok) continue;
      const data = await response.json();
      if (typeof data?.public_repos === 'number') {
        return data;
      }
    } catch (error) {
      if (signal?.aborted) throw error;
    }
  }
  return null;
}
