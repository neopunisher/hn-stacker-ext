async function injectStackerInfoForUrls(urls) {
  console.log("[content] Starting injection for URLs:", urls);

  if (!Array.isArray(urls) || urls.length === 0) {
    console.warn("[content] No URLs provided, aborting.");
    return;
  }

  try {
    console.log("[content] Sending message to background...");
    const response = await chrome.runtime.sendMessage({ type: "checkUrls", urls });

    if (response?.error) {
      console.error("[content] Background error:", response.error);
      return;
    }

    console.log("[content] Received results from background:", response.results);

    for (const result of response.results) {
      console.log("[content] Processing result:", result);

      const { url, dupes } = result;
      if (!dupes?.length) {
        console.log(`[content] No dupes for URL: ${url}`);
        continue;
      }

      const dupe = dupes[0];
      console.log(`[content] Top dupe for ${url}:`, dupe);

      const frag = document.createElement("div");
      frag.style.fontSize = "11px";
      frag.style.color = "#828282";
      frag.style.marginTop = "2px";

      const sub = document.createElement("span");
      sub.textContent = `🌐 ${dupe.sub?.name ?? "unknown sub"}`;

      const sep1 = document.createTextNode(" \u00A0|\u00A0 ");

      const sats = document.createElement("span");
      sats.textContent = `⚡ ${dupe.sats ?? 0} sats`;

      const sep2 = document.createTextNode(" \u00A0|\u00A0 ");

      const link = document.createElement("a");
      link.href = `https://stacker.news/items/${dupe.id}`;
      link.textContent = "view on SN";
      link.target = "_blank";
      link.style.color = "#0077cc";
      link.style.textDecoration = "none";

      frag.appendChild(sub);
      frag.appendChild(sep1);
      frag.appendChild(sats);
      frag.appendChild(sep2);
      frag.appendChild(link);

      const anchor = [...document.querySelectorAll('td.title span.titleline > a')].find(a => a.href === url);
      if (!anchor) {
        console.warn(`[content] Could not find anchor for ${url}`);
        continue;
      }

      const td = anchor.closest('td.title');
      if (!td) {
        console.warn(`[content] Could not find td.title for ${url}`);
        continue;
      }

      console.log(`[content] Injecting into td for ${url}`);
      td.appendChild(frag);
    }
  } catch (err) {
    console.error("[content] Unexpected error:", err);
  }
}

const storyLinks = [...document.querySelectorAll('td.title span.titleline > a')]
  .map(a => a.href)
  .filter(href => href.startsWith("http"));

console.log("[content] Found story links to check:", storyLinks);

injectStackerInfoForUrls(storyLinks);
