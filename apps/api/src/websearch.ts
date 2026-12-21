export interface SearchResult {
  title: string;
  url: string;
  content: string;
}

interface TavilyPayload {
  results?: { title?: string; url?: string; content?: string }[];
}

/** بحث ويب عبر Tavily API الرسمي. يعمل فقط عند ضبط TAVILY_API_KEY. */
export async function searchWeb(apiKey: string, query: string, maxResults = 5): Promise<SearchResult[]> {
  const response = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      query: query.slice(0, 400),
      max_results: Math.min(Math.max(maxResults, 1), 8),
      search_depth: 'basic',
      include_answer: false,
      include_raw_content: false,
    }),
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(`Tavily search failed with status ${response.status}`);
  }

  const payload = (await response.json()) as TavilyPayload;
  return (payload.results ?? [])
    .filter((result): result is { title: string; url: string; content?: string } =>
      Boolean(result.url && result.title),
    )
    .map((result) => ({
      title: result.title,
      url: result.url,
      content: (result.content ?? '').replace(/\s+/g, ' ').trim(),
    }));
}
