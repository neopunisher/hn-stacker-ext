  console.log("start");


async function injectStackerInfoForUrls(urls) {
  console.log("[content] Starting injection for URLs:", urls);

  if (!Array.isArray(urls) || urls.length === 0) return;

  let response;
  try {
    response = await chrome.runtime.sendMessage({ type: "checkUrls", urls });
  } catch (err) {
    console.error("[content] Could not contact background:", err);
    return;
  }

  if (!response?.results) {
    console.warn("[content] No results received from background.");
    return;
  }

  for (const result of response.results) {
    const { url, dupes, error } = result;

    if (error) {
      console.warn(`[content] Error for URL ${url}:`, error);
      continue; // skip bad result
    }

    if (!dupes?.length) {
      console.log(`[content] No dupes found for ${url}`);
      continue;
    }

    const dupe = dupes[0];
    console.log(`[content] Injecting SN info for ${url}`, dupe);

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
    const td = anchor?.closest('td.title');
    if (td) {
      td.appendChild(frag);
    } else {
      console.warn(`[content] Could not locate <td.title> for ${url}`);
    }
  }
}

// Auto-run example
const storyLinks = [...document.querySelectorAll('td.title span.titleline > a')]
  .map(a => a.href)
  .filter(href => href.startsWith("http"));

injectStackerInfoForUrls(storyLinks);
