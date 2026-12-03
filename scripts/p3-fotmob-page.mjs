// Public match/league page hydration reader; reject mismatched fixture IDs.
export function pageProps(html) {
  const script = html.match(/<script\b[^>]*\bid=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!script) throw new Error('FotMob page data missing');
  const props = JSON.parse(script[1])?.props?.pageProps;
  if (!props || typeof props !== 'object') throw new Error('FotMob page props missing');
  return props;
}

export async function fetchPage(path) {
  const url = new URL(path, 'https://www.fotmob.com');
  if (url.hostname !== 'www.fotmob.com' || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Unexpected FotMob page URL');
  }
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, { headers: { accept:'text/html' } });
      if (!response.ok) throw new Error(`FotMob page HTTP_${response.status}`);
      return pageProps(await response.text());
    } catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, attempt * 1000));
    }
  }
  throw lastError;
}

export async function fetchLeagueFixtures(leagueId, season) {
  const props = await fetchPage(`/leagues/${encodeURIComponent(leagueId)}/overview/?season=${encodeURIComponent(season)}`);
  const fixtures = props.fixtures?.allMatches;
  if (!Array.isArray(fixtures)) throw new Error('FotMob league fixtures missing');
  return fixtures;
}

export async function fetchMatchDetails(match) {
  const id = String(match.source_match_id ?? '');
  if (!/^\d+$/.test(id)) throw new Error('FotMob match ID missing or invalid');
  // Rivalry URLs select the latest fixture on the server; their #matchId is
  // handled only in the browser. The ID route redirects to the exact fixture.
  const props = await fetchPage(`/match/${id}`);
  if (String(props.general?.matchId) !== String(match.source_match_id)) {
    throw new Error(`FotMob match ID mismatch: expected ${match.source_match_id}, received ${props.general?.matchId}`);
  }
  return props;
}
