import axios from "axios";
export async function searchWeb(q) {
    // Try Serper.dev first (2500 free searches/month)
    if (process.env.SERPER_API_KEY) {
        const r = await axios.post("https://google.serper.dev/search", { q, num: 5 }, { headers: { "X-API-KEY": process.env.SERPER_API_KEY } });
        return (r.data.organic || []).slice(0, 5).map((x) => ({
            title: x.title,
            url: x.link,
            snippet: x.snippet || x.description || ''
        }));
    }
    // Brave Search (generous free tier)
    if (process.env.BRAVE_API_KEY) {
        const r = await axios.get("https://api.search.brave.com/res/v1/web/search", {
            headers: { "X-Subscription-Token": process.env.BRAVE_API_KEY },
            params: { q, count: 5, country: "us" }
        });
        return r.data.web?.results?.map((x) => ({
            title: x.title,
            url: x.url,
            snippet: x.description
        })) || [];
    }
    // DuckDuckGo (free but limited)
    if (process.env.USE_DUCKDUCKGO === 'true') {
        const r = await axios.get("https://api.duckduckgo.com/", {
            params: {
                q,
                format: 'json',
                no_html: 1,
                no_redirect: 1
            }
        });
        // Try to get instant answer first
        const results = [];
        // Add abstract if available
        if (r.data.AbstractText) {
            results.push({
                title: r.data.Heading || 'Answer',
                url: r.data.AbstractURL || 'https://duckduckgo.com/',
                snippet: r.data.AbstractText
            });
        }
        // Add related topics
        const relatedTopics = r.data.RelatedTopics
            ?.filter((x) => x.FirstURL && x.Text)
            .slice(0, 5)
            .map((x) => ({
            title: x.Text.split(' - ')[0],
            url: x.FirstURL,
            snippet: x.Text
        })) || [];
        results.push(...relatedTopics);
        // If we have no results, provide a fallback message
        if (results.length === 0) {
            return [{
                    title: 'DuckDuckGo Search',
                    url: `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
                    snippet: `No instant results available. You can search directly at: https://duckduckgo.com/?q=${encodeURIComponent(q)}`
                }];
        }
        return results.slice(0, 5);
    }
    if (process.env.BRAVE_API_KEY) {
        const r = await axios.get("https://api.search.brave.com/res/v1/web/search", {
            headers: { "X-Subscription-Token": process.env.BRAVE_API_KEY },
            params: { q, count: 5, country: "us" }
        });
        return r.data.web?.results?.map((x) => ({ title: x.title, url: x.url, snippet: x.description })) || [];
    }
    if (process.env.SERPAPI_API_KEY) {
        const r = await axios.get("https://serpapi.com/search.json", {
            params: { q, api_key: process.env.SERPAPI_API_KEY, num: 10 }
        });
        return (r.data.organic_results || []).slice(0, 5).map((x) => ({ title: x.title, url: x.link, snippet: x.snippet }));
    }
    if (process.env.BING_V7_API_KEY) {
        const r = await axios.get("https://api.bing.microsoft.com/v7.0/search", {
            headers: { "Ocp-Apim-Subscription-Key": process.env.BING_V7_API_KEY },
            params: { q, count: 5 }
        });
        return r.data.webPages?.value?.map((x) => ({ title: x.name, url: x.url, snippet: x.snippet })) || [];
    }
    throw new Error("No search provider configured. Set USE_DUCKDUCKGO=true or set one of: BRAVE_API_KEY, SERPAPI_API_KEY, BING_V7_API_KEY.");
}
