/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "2349f100f3f69b3bd5ee68da99237d44"
  }, {
    "url": "pwa-512x512.png",
    "revision": "b54999eeaa06ecd9ba6d29e99b521e33"
  }, {
    "url": "pwa-192x192.png",
    "revision": "a7cf9f6582236c4011fec5528ec497b1"
  }, {
    "url": "pdf.worker.min.js",
    "revision": "e583321c31210719d60c883f3500b2fa"
  }, {
    "url": "index.html",
    "revision": "17bd85a53abc0f58215e72daecfc71e2"
  }, {
    "url": "icon.svg",
    "revision": "33363f20071b95f1ae06cb5ad8ed520c"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "272216b4c6875948cd3d20ead03921e3"
  }, {
    "url": "ort/ort-wasm-simd-threaded.wasm",
    "revision": "2d9c0f24c870671b2e2a61459d99d76b"
  }, {
    "url": "ort/ort-wasm-simd-threaded.mjs",
    "revision": "15c3086f3c051eb69f357ae566f8c6f9"
  }, {
    "url": "assets/workbox-window.prod.es5-zd_v-k4h.js",
    "revision": null
  }, {
    "url": "assets/ultrasonic-3-yryHDf.js",
    "revision": null
  }, {
    "url": "assets/sparkles-CN3Pq3Kk.js",
    "revision": null
  }, {
    "url": "assets/servo-DlhKxooD.js",
    "revision": null
  }, {
    "url": "assets/save-Pv8aqn0a.js",
    "revision": null
  }, {
    "url": "assets/rgb-BxauTIPX.js",
    "revision": null
  }, {
    "url": "assets/pot-DBob2-7l.js",
    "revision": null
  }, {
    "url": "assets/play-BOQs1k0P.js",
    "revision": null
  }, {
    "url": "assets/pen-line-B0abzfNW.js",
    "revision": null
  }, {
    "url": "assets/pause-DssEG18e.js",
    "revision": null
  }, {
    "url": "assets/oled-VUG24aER.js",
    "revision": null
  }, {
    "url": "assets/offlineAi-ipNgEsoe.js",
    "revision": null
  }, {
    "url": "assets/motor-driver-OR4_sGCa.js",
    "revision": null
  }, {
    "url": "assets/motor-DMpx3r4R.js",
    "revision": null
  }, {
    "url": "assets/modelRouter-B5iq-KW4.js",
    "revision": null
  }, {
    "url": "assets/missions-C49duN2y.js",
    "revision": null
  }, {
    "url": "assets/map-pin--8ojGQJn.js",
    "revision": null
  }, {
    "url": "assets/level-shifter-BWbxydZR.js",
    "revision": null
  }, {
    "url": "assets/led-8mcB9YCk.js",
    "revision": null
  }, {
    "url": "assets/ldr-CxOBcplI.js",
    "revision": null
  }, {
    "url": "assets/layers-W7ai8Ut1.js",
    "revision": null
  }, {
    "url": "assets/labscene-sxD4R5t2.js",
    "revision": null
  }, {
    "url": "assets/keyboard-K-XjNPzH.js",
    "revision": null
  }, {
    "url": "assets/index-By8BNeyb.css",
    "revision": null
  }, {
    "url": "assets/index-BXtgctlF.js",
    "revision": null
  }, {
    "url": "assets/handwritingOcr-0-YrLwVt.js",
    "revision": null
  }, {
    "url": "assets/funnel-DZ2RwdKu.js",
    "revision": null
  }, {
    "url": "assets/file-plus-2-Cupf3NFa.js",
    "revision": null
  }, {
    "url": "assets/eye-off-DRT6ULww.js",
    "revision": null
  }, {
    "url": "assets/eye-BWflRXYE.js",
    "revision": null
  }, {
    "url": "assets/droplets-Bq3NHbt4.js",
    "revision": null
  }, {
    "url": "assets/dht11-Bvp1uTVI.js",
    "revision": null
  }, {
    "url": "assets/copy-CZB_EBrT.js",
    "revision": null
  }, {
    "url": "assets/clipboard-copy-WFp00VBA.js",
    "revision": null
  }, {
    "url": "assets/circle-check-D0uOT-cR.js",
    "revision": null
  }, {
    "url": "assets/chemLabAssistantData-CcDES9xg.js",
    "revision": null
  }, {
    "url": "assets/buzzer-DZejjVBO.js",
    "revision": null
  }, {
    "url": "assets/button-PzvYNppB.js",
    "revision": null
  }, {
    "url": "assets/battery-m_w4GBiV.js",
    "revision": null
  }, {
    "url": "assets/assembly-0CEKC-qH.js",
    "revision": null
  }, {
    "url": "assets/TimetableScreen-DOX4LX-5.js",
    "revision": null
  }, {
    "url": "assets/TextbooksScreen-CVOv7q5T.js",
    "revision": null
  }, {
    "url": "assets/TestGeneratorScreen-CZxwVzPE.js",
    "revision": null
  }, {
    "url": "assets/StudyToolsScreen-C34w6OFb.js",
    "revision": null
  }, {
    "url": "assets/SettingsScreen-C2wB2QK_.js",
    "revision": null
  }, {
    "url": "assets/SearchScreen-B4YOk9Iy.js",
    "revision": null
  }, {
    "url": "assets/RoboticsLabScreen-Dr-D6tbi.css",
    "revision": null
  }, {
    "url": "assets/RoboticsLabScreen-BBOD-6Ig.js",
    "revision": null
  }, {
    "url": "assets/PythonScreen-BvljW8n_.js",
    "revision": null
  }, {
    "url": "assets/PracticalRecordsScreen-BRYaoB2P.js",
    "revision": null
  }, {
    "url": "assets/PinModal-n7x-rwyQ.js",
    "revision": null
  }, {
    "url": "assets/OrbitControls-D8eR1GRA.js",
    "revision": null
  }, {
    "url": "assets/OldMapsIndiaScreen-BJYFZ-6C.js",
    "revision": null
  }, {
    "url": "assets/LibraryScreen-COdwDJSH.js",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-wXSzyt4K.css",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-CqU-clfO.js",
    "revision": null
  }, {
    "url": "assets/GraphingScreen-BdbRL85e.js",
    "revision": null
  }, {
    "url": "assets/ChemistryLabScreen-nJjMfop3.js",
    "revision": null
  }, {
    "url": "assets/BiologyLabScreen-DnP9vlCw.js",
    "revision": null
  }, {
    "url": "assets/AtomsNucleiScreen-BZgD1HZj.js",
    "revision": null
  }, {
    "url": "assets/AiTutorScreen-BznfwzEu.js",
    "revision": null
  }, {
    "url": "assets/AiMarkdown-DH-wOYYb.js",
    "revision": null
  }, {
    "url": "assets/aistudio/ui_9b0e85d4.js",
    "revision": null
  }, {
    "url": "assets/aistudio/settings_3afe69e8.js",
    "revision": null
  }, {
    "url": "assets/aistudio/nav_3d2f6c09.js",
    "revision": null
  }, {
    "url": "assets/aistudio/main_a0741f6d.js",
    "revision": null
  }, {
    "url": "assets/aistudio/index_dc95b338.html",
    "revision": null
  }, {
    "url": "assets/aistudio/home_37fdd607.js",
    "revision": null
  }, {
    "url": "assets/aistudio/db_54156656.js",
    "revision": null
  }, {
    "url": "assets/aistudio/app_94dee02b.css",
    "revision": null
  }, {
    "url": "assets/aistudio/Slate-mono_7a5d0878.html",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "272216b4c6875948cd3d20ead03921e3"
  }, {
    "url": "icon.svg",
    "revision": "33363f20071b95f1ae06cb5ad8ed520c"
  }, {
    "url": "pdf.worker.min.js",
    "revision": "e583321c31210719d60c883f3500b2fa"
  }, {
    "url": "pwa-192x192.png",
    "revision": "a7cf9f6582236c4011fec5528ec497b1"
  }, {
    "url": "pwa-512x512.png",
    "revision": "b54999eeaa06ecd9ba6d29e99b521e33"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "2349f100f3f69b3bd5ee68da99237d44"
  }, {
    "url": "ort/ort-wasm-simd-threaded.mjs",
    "revision": "15c3086f3c051eb69f357ae566f8c6f9"
  }, {
    "url": "ort/ort-wasm-simd-threaded.wasm",
    "revision": "2d9c0f24c870671b2e2a61459d99d76b"
  }, {
    "url": "manifest.webmanifest",
    "revision": "3b7b943803f3f8e6d479abee30682272"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
