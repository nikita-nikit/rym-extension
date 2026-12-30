// Service worker fetches. Content scripts cannot read RateYourMusic HTML:
// their requests are cross-origin and the site does not send CORS headers.
// Host permission lets this worker read the response and send it back.
// Cover bytes are not fetched here. cdn.sonemic.net answers an extension-origin
// request with 404, and answers the page itself with the image.

const VISUAL_FETCH = 'rym-visual-fetch-html';
const THUMB_FETCH = 'rym-visual-fetch-thumbs';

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
  // /film_collection/<user>/visual[options]/[page]
  if (parts.length < 3) return false;
  if (parts[0] !== 'collection' && parts[0] !== 'film_collection') return false;
  return parts[2].split(',').includes('visual');
}

// Runs in the page, where the CDN request succeeds. Each result is a 128px JPEG
// data URL. The function is serialized into the page, so it cannot close over
// anything in this file.
async function downscaleCoversInPage(imageUrls) {
  const tile = 128;
  const results = new Array(imageUrls.length);
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 16;
  colorCanvas.height = 16;
  const colorContext = colorCanvas.getContext('2d', { willReadFrequently: true });
  let cursor = 0;

  async function one(index) {
    const imageUrl = imageUrls[index];
    try {
      let parsed = null;
      try {
        parsed = new URL(imageUrl);
      } catch (error) {
        parsed = null;
      }
      if (!parsed || parsed.protocol !== 'https:' || parsed.hostname !== 'cdn.sonemic.net') {
        results[index] = { ok: false, error: 'URL is not a cover image.' };
        return;
      }
      const response = await fetch(imageUrl, {
        credentials: 'omit',
        redirect: 'follow'
      });
      if (!response.ok) {
        results[index] = { ok: false, error: `Cover image HTTP ${response.status}` };
        return;
      }
      const bitmap = await createImageBitmap(await response.blob());
      const side = Math.min(bitmap.width, bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = tile;
      canvas.height = tile;
      const context = canvas.getContext('2d', { alpha: false });
      context.fillStyle = '#1a1d22';
      context.fillRect(0, 0, tile, tile);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        bitmap,
        (bitmap.width - side) / 2,
        (bitmap.height - side) / 2,
        side,
        side,
        0,
        0,
        tile,
        tile
      );
      bitmap.close();
      colorContext.drawImage(canvas, 0, 0, 16, 16);
      const data = colorContext.getImageData(0, 0, 16, 16).data;
      let weightedR = 0;
      let weightedG = 0;
      let weightedB = 0;
      let weightSum = 0;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      const pixels = data.length / 4;
      for (let offset = 0; offset < data.length; offset += 4) {
        const r = data[offset] / 255;
        const g = data[offset + 1] / 255;
        const b = data[offset + 2] / 255;
        const max = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const min = r < g ? (r < b ? r : b) : (g < b ? g : b);
        const delta = max - min;
        const light = (max + min) * 0.5;
        let sat = 0;
        if (delta > 1e-5) sat = light > 0.5 ? delta / (2 - max - min) : delta / (max + min);
        const weight = 0.04 + sat * sat;
        weightedR += r * weight;
        weightedG += g * weight;
        weightedB += b * weight;
        weightSum += weight;
        sumR += r;
        sumG += g;
        sumB += b;
      }
      const inv = pixels > 0 ? 1 / pixels : 0;
      results[index] = {
        ok: true,
        jpeg: canvas.toDataURL('image/jpeg', 0.86),
        r: weightSum > 0 ? weightedR / weightSum : sumR * inv,
        g: weightSum > 0 ? weightedG / weightSum : sumG * inv,
        b: weightSum > 0 ? weightedB / weightSum : sumB * inv,
        luminance: (sumR * 0.2126 + sumG * 0.7152 + sumB * 0.0722) * inv
      };
    } catch (error) {
      results[index] = { ok: false, error: String((error && error.message) || error) };
    }
  }

  async function worker() {
    while (cursor < imageUrls.length) {
      const index = cursor;
      cursor += 1;
      await one(index);
    }
  }

  const workers = Math.min(2, imageUrls.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message) return;
  if (message.type !== VISUAL_FETCH && message.type !== THUMB_FETCH) return;

  if (!sender.tab) {
    sendResponse({ ok: false, error: 'Refusing a message outside a tab.' });
    return;
  }

  if (message.type === VISUAL_FETCH) {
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
  }

  const urls = Array.isArray(message.urls) ? message.urls.slice(0, 16) : [];
  if (!urls.length) {
    sendResponse({ ok: false, error: 'No cover images to fetch.' });
    return;
  }

  chrome.scripting.executeScript({
    target: { tabId: sender.tab.id },
    world: 'MAIN',
    args: [urls],
    func: downscaleCoversInPage
  }).then((injected) => {
    const first = injected && injected[0];
    const results = first && first.result;
    if (!Array.isArray(results)) {
      sendResponse({ ok: false, error: 'Could not read cover images in the page.' });
      return;
    }
    sendResponse({ ok: true, results });
  }).catch((error) => {
    sendResponse({ ok: false, error: String((error && error.message) || error) });
  });
  return true;
});
