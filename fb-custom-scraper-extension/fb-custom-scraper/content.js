chrome.storage.local.get(['isScraping', 'linkType', 'searchParams'], (data) => {
  if (data.isScraping) {
    // Inject small random delay to not trigger Google captchas too quickly
    const delay = Math.floor(Math.random() * 1500) + 2000;
    setTimeout(() => scrapeGoogleResults(data.linkType, data.searchParams), delay); 
  }
});

function scrapeGoogleResults(linkType, searchParams) {
  const links = [];
  const searchResults = document.querySelectorAll('#search a');
  
  searchResults.forEach(a => {
    let href = a.href;
    
    if (href.includes('/url?q=')) {
      const urlParams = new URLSearchParams(new URL(href).search);
      href = urlParams.get('q');
    }
    
    if (href && href.includes('facebook.com')) {
      const lowerHref = href.toLowerCase();
      
      // Exclude common non-target links
      if (!lowerHref.includes('login') && 
          !lowerHref.includes('admin') && 
          !lowerHref.includes('/events/') &&
          !lowerHref.includes('/directory/') &&
          !lowerHref.includes('/public/') &&
          !lowerHref.includes('/help/') &&
          !lowerHref.includes('/sharer.php') &&
          !lowerHref.includes('?type=')) {
          
        let isValid = false;
        
        if (linkType === 'Groups') {
          if (lowerHref.includes('/groups/')) {
            isValid = true;
          }
        } else if (linkType === 'Pages') {
          if (!lowerHref.includes('/groups/')) {
            isValid = true;
          }
        } else {
          // Both
          isValid = true;
        }

        // Apply STRICT filtering to sort for specified country and state
        if (isValid && searchParams) {
          const container = a.closest('.g') || a.parentElement;
          const textContent = container ? container.innerText.toLowerCase() : '';
          const titleText = a.querySelector('h3') ? a.querySelector('h3').innerText.toLowerCase() : a.innerText.toLowerCase();
          
          const state = (searchParams.state || '').toLowerCase().trim();
          const keyword = (searchParams.keyword || '').toLowerCase().trim();
          
          const hrefNoSpaces = lowerHref.replace(/[^a-z0-9]/g, '');

          // Check if state is present in either the title, snippet, or URL
          if (state) {
            const stateClean = state.replace(/[^a-z0-9]/g, '');
            if (!textContent.includes(state) && !titleText.includes(state) && !hrefNoSpaces.includes(stateClean)) {
              isValid = false; 
            }
          }
          
          // Check if keyword is present in either the title, snippet, or URL
          if (isValid && keyword) {
            const keywordClean = keyword.replace(/[^a-z0-9]/g, '');
            if (!textContent.includes(keyword) && !titleText.includes(keyword) && !hrefNoSpaces.includes(keywordClean)) {
                // word fallback
                let words = keyword.split(' ');
                let hasOne = words.some(w => {
                  if (w.length <= 2) return false;
                  const wClean = w.replace(/[^a-z0-9]/g, '');
                  return textContent.includes(w) || titleText.includes(w) || hrefNoSpaces.includes(wClean);
                });
                if (!hasOne) isValid = false;
            }
          }
        }

        if (isValid) {
          links.push(href);
        }
      }
    }
  });

  let nextPageUrl = null;
  const nextBtn = document.querySelector('a#pnnext');
  if (nextBtn) {
    nextPageUrl = nextBtn.href;
  }

  chrome.runtime.sendMessage({
    action: 'scrapedData',
    links: links,
    nextPageUrl: nextPageUrl
  });
}