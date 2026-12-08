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
    "revision": "8d7356c941df9886571220ab24ce03c2"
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
    "url": "assets/ultrasonic-CfGjGdO8.js",
    "revision": null
  }, {
    "url": "assets/sparkles-0WE8GH3D.js",
    "revision": null
  }, {
    "url": "assets/servo-DfTiYWmt.js",
    "revision": null
  }, {
    "url": "assets/save-ByTbCDUV.js",
    "revision": null
  }, {
    "url": "assets/roboticsLab-Dr-D6tbi.css",
    "revision": null
  }, {
    "url": "assets/rgb-B75Zyany.js",
    "revision": null
  }, {
    "url": "assets/pot-Be4sb8q_.js",
    "revision": null
  }, {
    "url": "assets/play-B-4ISGrW.js",
    "revision": null
  }, {
    "url": "assets/pen-line-D3Ax43np.js",
    "revision": null
  }, {
    "url": "assets/pause-aQ57yGYc.js",
    "revision": null
  }, {
    "url": "assets/panel-left-open-BpcjXzKg.js",
    "revision": null
  }, {
    "url": "assets/oled-BQCdp-D6.js",
    "revision": null
  }, {
    "url": "assets/offlineAi-Dn0lINzi.js",
    "revision": null
  }, {
    "url": "assets/motor-driver-DOEh43e_.js",
    "revision": null
  }, {
    "url": "assets/motor-De-U9fcg.js",
    "revision": null
  }, {
    "url": "assets/modelRouter-B5iq-KW4.js",
    "revision": null
  }, {
    "url": "assets/missions-C49duN2y.js",
    "revision": null
  }, {
    "url": "assets/map-pin-CfbG0yBx.js",
    "revision": null
  }, {
    "url": "assets/level-shifter-Dc5LsGV2.js",
    "revision": null
  }, {
    "url": "assets/led-D6dsK4tk.js",
    "revision": null
  }, {
    "url": "assets/ldr-CyCuKL3k.js",
    "revision": null
  }, {
    "url": "assets/layers-CYedZTxW.js",
    "revision": null
  }, {
    "url": "assets/labscene-CeDGMOHo.js",
    "revision": null
  }, {
    "url": "assets/keyboard-BaeIDQhc.js",
    "revision": null
  }, {
    "url": "assets/index-VfS0ZFij.css",
    "revision": null
  }, {
    "url": "assets/index-BDA01WbV.js",
    "revision": null
  }, {
    "url": "assets/handwritingOcr-umFtPL6b.js",
    "revision": null
  }, {
    "url": "assets/funnel-OFQQJ0bM.js",
    "revision": null
  }, {
    "url": "assets/file-plus-2-Bw6qmgWH.js",
    "revision": null
  }, {
    "url": "assets/eye-off-CKdEocQO.js",
    "revision": null
  }, {
    "url": "assets/eye-Cfpq2MRi.js",
    "revision": null
  }, {
    "url": "assets/droplets-Cc5exXyI.js",
    "revision": null
  }, {
    "url": "assets/dht11-UUskGcsF.js",
    "revision": null
  }, {
    "url": "assets/crosshair-BMHoml9G.js",
    "revision": null
  }, {
    "url": "assets/copy-CK0DTT1G.js",
    "revision": null
  }, {
    "url": "assets/clipboard-copy-CCAZ6CxT.js",
    "revision": null
  }, {
    "url": "assets/circle-check-BrN9DEhG.js",
    "revision": null
  }, {
    "url": "assets/chemLabAssistantData-CcDES9xg.js",
    "revision": null
  }, {
    "url": "assets/buzzer-BgeCa7sS.js",
    "revision": null
  }, {
    "url": "assets/button-Cy5WxCEV.js",
    "revision": null
  }, {
    "url": "assets/battery-BsUwfmeT.js",
    "revision": null
  }, {
    "url": "assets/assembly-CSTjWkma.js",
    "revision": null
  }, {
    "url": "assets/TimetableScreen-DnVyY9kd.js",
    "revision": null
  }, {
    "url": "assets/TextbooksScreen-DWPmhy3Y.js",
    "revision": null
  }, {
    "url": "assets/TestGeneratorScreen-HABdhcuH.js",
    "revision": null
  }, {
    "url": "assets/StudyToolsScreen-C5kZakD0.js",
    "revision": null
  }, {
    "url": "assets/SettingsScreen-D3QzB-Id.js",
    "revision": null
  }, {
    "url": "assets/SearchScreen-DdOMuWUt.js",
    "revision": null
  }, {
    "url": "assets/RoboticsLabScreen-BviHcKGU.js",
    "revision": null
  }, {
    "url": "assets/PythonScreen-CUo3y9mO.js",
    "revision": null
  }, {
    "url": "assets/PracticalRecordsScreen-BbFWAh00.js",
    "revision": null
  }, {
    "url": "assets/PinModal-C3wrG27x.js",
    "revision": null
  }, {
    "url": "assets/OrbitControls-GiO9icBc.js",
    "revision": null
  }, {
    "url": "assets/OldMapsIndiaScreen-D79iwZTX.js",
    "revision": null
  }, {
    "url": "assets/LibraryScreen-BrUFcfpX.js",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-K0Dxjl_T.css",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-DDXcqqxL.js",
    "revision": null
  }, {
    "url": "assets/GraphingScreen-Dx8VfOtT.js",
    "revision": null
  }, {
    "url": "assets/ChemistryLabScreen-Dmlknymw.js",
    "revision": null
  }, {
    "url": "assets/BiologyLabScreen-C_s0ApES.js",
    "revision": null
  }, {
    "url": "assets/AtomsNucleiScreen-bzufLoyZ.js",
    "revision": null
  }, {
    "url": "assets/AiTutorScreen-DKp7T1xw.js",
    "revision": null
  }, {
    "url": "assets/AiMarkdown-BZJvSuOJ.js",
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
