document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const downloadBtn = document.getElementById('downloadBtn');
  const clearBtn = document.getElementById('clearBtn');
  const statusDiv = document.getElementById('status');

  function updateStatus() {
    chrome.storage.local.get(['isScraping', 'scrapedLinks', 'globalScrapedHistory'], (data) => {
      const count = data.scrapedLinks ? data.scrapedLinks.length : 0;
      const globalCount = data.globalScrapedHistory ? Object.keys(data.globalScrapedHistory).length : 0;
      
      if (data.isScraping) {
        statusDiv.innerHTML = `Status: <strong style="color:red">Scraping...</strong><br>Found this run: <strong>${count}</strong><br>Total Lifetime Unique: ${globalCount}`;
      } else {
        statusDiv.innerHTML = `Status: <strong>Idle</strong><br>Stored this run: <strong>${count}</strong><br>Total Lifetime Unique: ${globalCount}`;
      }
    });
  }

  updateStatus();
  setInterval(updateStatus, 2000);

  startBtn.addEventListener('click', () => {
    const country = document.getElementById('country').value || '';
    const state = document.getElementById('state').value || '';
    const instType = document.getElementById('instType').value || '';
    const linkType = document.getElementById('linkType').value || 'Both';
    const limit = document.getElementById('limit').value || 50;

    chrome.runtime.sendMessage({
      action: 'startScraping',
      country: country,
      state: state,
      instType: instType,
      linkType: linkType,
      limit: parseInt(limit, 10)
    });
    setTimeout(updateStatus, 500);
  });

  stopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'stopScraping' });
    setTimeout(updateStatus, 500);
  });

  downloadBtn.addEventListener('click', () => {
    chrome.storage.local.get(['scrapedLinks'], (data) => {
      const links = data.scrapedLinks || [];
      if (links.length === 0) {
        alert('No new links were downloaded in this run!');
        return;
      }
      
      let csvContent = "data:text/csv;charset=utf-8,Facebook_Link\n";
      links.forEach(link => {
        csvContent += link + "\n";
      });
      
      const encodedUri = encodeURI(csvContent);
      chrome.downloads.download({
        url: encodedUri,
        filename: "facebook_custom_strict_links.csv"
      });
    });
  });

  clearBtn.addEventListener('click', () => {
      if(confirm('Are you sure you want to clear the global history? This will allow previously scraped links to be scraped again.')) {
        chrome.runtime.sendMessage({ action: 'clearHistory' }, () => {
           updateStatus();
        });
      }
  });

});