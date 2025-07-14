console.log("start");

function submitToStackerNews(url, title){
  window.open("https://stacker.news/post?type=link&url="+encodeURIComponent(url)+"&title="+encodeURIComponent(title),"_blank");
}

async function injectStackerInfoForUrls(urls) {
  console.log("[content] Starting injection for URLs:", urls);

  if (!Array.isArray(urls) || urls.length === 0) return;

  const throbbers = {};
  for (const url of urls) {
    const anchor = [...document.querySelectorAll('td.title span.titleline > a')].find(a => a.href === url);
    const td = anchor?.closest('td.title');
    if (td) {
      const throbber = document.createElement("span");
      throbber.textContent = "⏳ checking...";
      throbber.style.fontSize = "11px";
      throbber.style.color = "#aaa";
      throbber.style.marginTop = "2px";
      throbber.style.display = "block";
      throbbers[url] = throbber;
      td.appendChild(throbber);
    }
  }

  // Establish a port connection to the background script
  const port = chrome.runtime.connect({ name: "stacker-channel" });
  port.postMessage({ type: "checkUrls", urls });

  port.onMessage.addListener((batchResult) => {
    if (!batchResult?.results) {
      console.warn("[content] No results received from background.");
      return;
    }
    for (const result of batchResult.results) {
      const { url, dupes, error } = result;

      const throbber = throbbers[url];
      if (throbber?.parentNode) {
        throbber.parentNode.removeChild(throbber);
      }

      if (error) {
        console.warn(`[content] Error for URL ${url}:`, error);
        continue; // skip bad result
      }

      const anchor = [...document.querySelectorAll('td.title span.titleline > a')].find(a => a.href === url);
      const td = anchor?.closest('td.title');

      if (!dupes?.length) {
        console.log(`[content] No dupes found for ${url}`);
        // we need to make a link to submit this URL to Stacker News by onClick submitToStackerNews
        const title = anchor?.textContent || "";
        if (td) {
          const submitLink = document.createElement("a");
          submitLink.textContent = "submit to SN";
          submitLink.href = "#";
          submitLink.onclick = (e) => {
            e.preventDefault();
            submitToStackerNews(url, title);
          };
          submitLink.style.fontSize = "11px";
          submitLink.style.color = "#0077cc";
          submitLink.style.marginTop = "2px";
          submitLink.style.display = "block";
          submitLink.style.textDecoration = "none";
          td.appendChild(submitLink);
        }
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

      if (td) {
        td.appendChild(frag);
      } else {
        console.warn(`[content] Could not locate <td.title> for ${url}`);
      }
    }
  });
}

// Auto-run example
const storyLinks = [...document.querySelectorAll('td.title span.titleline > a')]
  .map(a => a.href)
  .filter(href => href.startsWith("http"));

injectStackerInfoForUrls(storyLinks);
