  console.log("bg loaded:", chrome.runtime.getManifest().version);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "checkUrls") {
    console.log("[background] Received checkUrls request:", message.urls);
    checkUrlsInBatches(message.urls)
      .then(results => sendResponse({ results }))
      .catch(error => sendResponse({ error: error.toString() }));
    return true;
  }
});

async function checkUrlsInBatches(urls, batchSize = 5, delayMs = 100) {
  const results = [];
  const batches = chunk(urls, batchSize);

  console.log(`[background] Processing ${urls.length} URLs in ${batches.length} batches of ${batchSize}`);

  for (let i = 0; i < batches.length; i++) {
    console.log(`[background] Sending batch ${i + 1} of ${batches.length}:`, batches[i]);
    const batchResult = await queryBatch(batches[i]);
    results.push(...batchResult);
    if (i < batches.length - 1) {
      console.log(`[background] Waiting ${delayMs}ms before next batch...`);
      await delay(delayMs);
    }
  }

  return results;
}

function chunk(array, size) {
  const chunks = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function queryBatch(urls) {
  const variables = {};
  const varDefs = [];
  const fields = [];

  urls.forEach((url, i) => {
    const name = `url${i}`;
    variables[name] = url;
    varDefs.push(`$${name}: String!`);
    fields.push(`${name}: dupes(url: $${name}) { ...DupeInfo }`);
  });

  const query = `
    query UrlBatch(${varDefs.join(", ")}) {
      ${fields.join("\n      ")}
    }

    fragment DupeInfo on Item {
      createdAt
      commentSats
      commentCredits
      credits
      id
      ncomments
      sub { name }
      sats
      title
      updatedAt
      upvotes
      url
      user { name id }
    }
  `;

  const body = JSON.stringify({ query, variables });

  try {
    const res = await fetch("https://stacker.news/api/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const json = await res.json();
    if (json.errors) {
      console.warn("[background] GraphQL errors in batch:", json.errors);
      return urls.map((u, i) => ({ url: u, error: json.errors[i]?.message || "Unknown error" }));
    }

    return Object.entries(json.data).map(([key, dupes]) => ({
      url: variables[key],
      dupes
    }));
  } catch (err) {
    console.error("[background] Batch fetch failed:", err);
    return urls.map(url => ({ url, error: err.toString() }));
  }
}
