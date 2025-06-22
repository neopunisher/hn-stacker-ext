chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[background] Received message:", message);

  if (message.type === "checkUrls") {
    console.log("[background] Checking URLs:", message.urls);

    checkUrls(message.urls)
      .then(results => {
        console.log("[background] Successfully got results:", results);
        sendResponse({ results });
      })
      .catch(error => {
        console.error("[background] Error in checkUrls:", error);
        sendResponse({ error: error.toString() });
      });

    return true; // Keep the message channel open for async response
  }

  console.warn("[background] Unknown message type:", message.type);
});

async function checkUrls(urls) {
  console.log("[background] Building GraphQL query for URLs...");

  const variables = {};
  const varDefs = [];
  const queryFields = [];

  urls.forEach((url, index) => {
    const varName = `url${index}`;
    variables[varName] = url;
    varDefs.push(`$${varName}: String!`);
    queryFields.push(`${varName}: dupes(url: $${varName}) { ...DupeInfo }`);
  });

  const query = `
    query UrlChecks(${varDefs.join(", ")}) {
      ${queryFields.join("\n      ")}
    }

    fragment DupeInfo on Item {
      createdAt
      commentSats
      commentCredits
      credits
      id
      ncomments
      sub {
        name
      }
      sats
      title
      updatedAt
      upvotes
      url
      user {
        name
        id
      }
    }
  `;

  console.log("[background] Final GraphQL query:", query);
  console.log("[background] Variables:", variables);

  const res = await fetch("https://stacker.news/api/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables })
  });

  console.log("[background] Raw fetch response status:", res.status);

  if (!res.ok) throw new Error(`HTTP ${res.status}`);

  const json = await res.json();
  console.log("[background] Parsed JSON:", json);

  if (json.errors) {
    console.error("[background] GraphQL errors:", json.errors);
    throw new Error(JSON.stringify(json.errors));
  }

  const final = Object.entries(json.data).map(([alias, dupes]) => ({
    url: variables[alias],
    dupes
  }));

  console.log("[background] Final structured results:", final);
  return final;
}
