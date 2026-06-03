// ==UserScript==
// @name         Get Tweet Video URL
// @namespace    http://tampermonkey.net/
// @version      2026-04-27
// @description  try to take over the world!
// @author       You
// @match        https://x.com/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=x.com
// @grant        none
// ==/UserScript==

(function() {
  'use strict';

  // === XMLHttpRequestを横取りしてTweetDetailからMP4 URL抽出 ===
  const extractVideosFromTweetDetail = (data) => {
    const videos = [];

    const findVideos = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      if (Array.isArray(obj)) {
        obj.forEach(findVideos);
        return;
      }

      // video_info.variants 発見
      if (obj.video_info?.variants?.length) {
        obj.video_info.variants.forEach(v => {
          if (v.content_type === 'video/mp4' && v.url) {
            videos.push({
              url: v.url,
              bitrate: v.bitrate || 0,
              quality: v.bitrate ? `${(v.bitrate / 1000000).toFixed(1)}Mbps` : 'unknown'
            });
          }
        });
        return;
      }

      // 再帰探索（深いネスト対応）
      Object.values(obj).forEach(findVideos);
    };

    findVideos(data);
    return [...new Map(videos.map(v => [v.url, v])).values()]
      .sort((a, b) => b.bitrate - a.bitrate);
  };

  // XHRを横取り
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function(method, url, ...rest) {
    this._url = url;  // URLを保存
    return originalXHROpen.apply(this, [method, url, ...rest]);
  };

  XMLHttpRequest.prototype.send = function(...args) {
    this.addEventListener('load', function() {
      try {
        if (this._url && this._url.includes('/TweetDetail')) {
          const json = JSON.parse(this.responseText);
          const found = extractVideosFromTweetDetail(json);

          if (found.length > 0) {
            console.log(`%c✅ XHR TweetDetailから ${found.length}個のMP4を検出！`, 'color:#1da1f2; font-size:16px; font-weight:bold');
            found.forEach((v, i) => {
              console.log(`%c${i+1}. ${v.quality} → ${v.url}`, 'color:#1da1f2; font-weight:bold');
            });
            window.lastTwitterVideoUrls = found.map(v => v.url); // コピー用
          }
        }
      } catch (e) {
        // 無効なJSONなどは無視
      }
    });

    return originalXHRSend.apply(this, args);
  };

  console.log('🚀 XHRインターセプト有効化完了！');
})();
