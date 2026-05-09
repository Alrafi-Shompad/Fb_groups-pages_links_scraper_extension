let targetLimit = 0;
let tabId = null;
let currentLinkType = 'Both';

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startScraping') {
    targetLimit = request.limit;
    currentLinkType = request.linkType;
    
    // Load global history for cross-session deduplication
    chrome.storage.local.get(['globalScrapedHistory'], (res) => {
      let globalHistory = res.globalScrapedHistory || {};
      
      chrome.storage.local.set({ 
        isScraping: true, 
        linkType: currentLinkType, 
        searchParams: { state: request.state, country: request.country, keyword: request.instType },
        scrapedLinks: [], 
        globalScrapedHistory: globalHistory 
      });
      
      // Create the dork query
      let siteQuery = 'site:facebook.com';
      let queryArgs = [];

      if (request.linkType === 'Groups') {
        siteQuery = 'site:facebook.com/groups';
      } else if (request.linkType === 'Pages') {
        // Exclude groups explicitly from google search to get more page results
        queryArgs.push('-inurl:groups');
      }
      
      // Require custom keywords and location
      if (request.instType && request.instType.trim() !== '') {
        queryArgs.push(`"${request.instType}"`);
      }
      if (request.state && request.state.trim() !== '') {
        queryArgs.push(`"${request.state}"`);
      }
      if (request.country && request.country.trim() !== '') {
        queryArgs.push(`"${request.country}"`);
      }

      const query = `${siteQuery} ${queryArgs.join(' ')}`;
      const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(query)}&num=50`;
      
      chrome.tabs.create({ url: searchUrl }, (tab) => {
        tabId = tab.id;
      });
    });
  } else if (request.action === 'stopScraping') {
    chrome.storage.local.set({ isScraping: false });
    if (tabId) {
      chrome.tabs.remove(tabId);
      tabId = null;
    }
  } else if (request.action === 'clearHistory') {
    chrome.storage.local.set({ globalScrapedHistory: {} }, () => {
      sendResponse({success: true});
    });
    return true; // Keep message channel open for async response
  } else if (request.action === 'scrapedData') {
    chrome.storage.local.get(['scrapedLinks', 'globalScrapedHistory', 'isScraping'], (data) => {
      if (!data.isScraping) return;

      let scrapedLinks = data.scrapedLinks || [];
      let globalHistory = data.globalScrapedHistory || {}; 

      request.links.forEach(link => {
        try {
          const urlObj = new URL(link);
          let cleanUrl = urlObj.origin + urlObj.pathname;
          cleanUrl = cleanUrl.replace(/\/$/, ""); // strict trailing slash removal
          
          // Never scrape the same link ever checking global history!
          if (!globalHistory[cleanUrl]) {
            globalHistory[cleanUrl] = true;
            scrapedLinks.push(cleanUrl);
          }
        } catch(e) {}
      });

      chrome.storage.local.set({ scrapedLinks, globalScrapedHistory: globalHistory }, () => {
        if (scrapedLinks.length >= targetLimit) {
          chrome.storage.local.set({ isScraping: false });
          if (tabId) {
            chrome.tabs.remove(tabId);
            tabId = null;
          }
        } else {
          if (request.nextPageUrl) {
            chrome.tabs.update(sender.tab.id, { url: request.nextPageUrl });
          } else {
            chrome.storage.local.set({ isScraping: false });
          }
        }
      });
    });
  }
});