// Service worker fetches. Content scripts cannot read RateYourMusic HTML:
// their requests are cross-origin and the site does not send CORS headers.
// Host permission lets this worker read the response and send it back.

const VISUAL_FETCH = 'rym-visual-fetch-html';

function isVisualCollectionUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch (error) {
    return false;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  const host = url.hostname;
  if (host !== 'rateyourmusic.com' && !host.endsWith('.rateyourmusic.com')) return false;

  const parts = url.pathname.split('/').filter(Boolean);
  // /collection/<user>/visual[options]/[page]
  if (parts[0] !== 'collection' || parts.length < 3) return false;
  return parts[2].split(',').includes('visual');
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== VISUAL_FETCH) return;
  if (!sender.tab) {
    sendResponse({ ok: false, error: 'Refusing a message outside a tab.' });
    return;
  }
  if (!isVisualCollectionUrl(message.url)) {
    sendResponse({ ok: false, error: 'URL is not a collection visual page.' });
    return;
  }

  fetch(message.url, {
    credentials: 'include',
    cache: 'no-store',
    redirect: 'follow'
  }).then((response) => response.text().then((html) => {
    sendResponse({
      ok: true,
      status: response.status,
      url: response.url,
      html
    });
  })).catch((error) => {
    sendResponse({ ok: false, error: String((error && error.message) || error) });
  });

  return true;
});
