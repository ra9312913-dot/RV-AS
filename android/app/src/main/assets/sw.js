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
    "revision": "11d8a3c69fd79394297ebff78e9010ac"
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
    "url": "assets/zap-2z-Wu1Su.js",
    "revision": null
  }, {
    "url": "assets/wrench-D9KYcArb.js",
    "revision": null
  }, {
    "url": "assets/workbox-window.prod.es5-zd_v-k4h.js",
    "revision": null
  }, {
    "url": "assets/wand-sparkles--Fyg-2SG.js",
    "revision": null
  }, {
    "url": "assets/ultrasonic-BcICeKOi.js",
    "revision": null
  }, {
    "url": "assets/square-check-big-CcnvXAHd.js",
    "revision": null
  }, {
    "url": "assets/sparkles-hjV4sew1.js",
    "revision": null
  }, {
    "url": "assets/servo-BwXthTVA.js",
    "revision": null
  }, {
    "url": "assets/scissors-B1mX75Yw.js",
    "revision": null
  }, {
    "url": "assets/save-CIy79ZHq.js",
    "revision": null
  }, {
    "url": "assets/roboticsLab-CF1O3FA5.js",
    "revision": null
  }, {
    "url": "assets/roboticsLab-Bsz9LYg4.css",
    "revision": null
  }, {
    "url": "assets/rgb-dzwcLWOp.js",
    "revision": null
  }, {
    "url": "assets/printer-Loq-cuK-.js",
    "revision": null
  }, {
    "url": "assets/pot-CAg5Rp6h.js",
    "revision": null
  }, {
    "url": "assets/play-DrF7c-80.js",
    "revision": null
  }, {
    "url": "assets/periodicTableRichData-78q9w-Lx.js",
    "revision": null
  }, {
    "url": "assets/pen-line-DtDALUp1.js",
    "revision": null
  }, {
    "url": "assets/pause-1bYFfCNv.js",
    "revision": null
  }, {
    "url": "assets/panel-left-open-UaKHsBAZ.js",
    "revision": null
  }, {
    "url": "assets/oled-DXjORfK1.js",
    "revision": null
  }, {
    "url": "assets/offlineAi-BRe1j3bB.js",
    "revision": null
  }, {
    "url": "assets/motor-driver-PFZnopkU.js",
    "revision": null
  }, {
    "url": "assets/motor-DyoBOo4p.js",
    "revision": null
  }, {
    "url": "assets/modelRouter-B5iq-KW4.js",
    "revision": null
  }, {
    "url": "assets/missions-C49duN2y.js",
    "revision": null
  }, {
    "url": "assets/mathGraphParser-CbQg1hrJ.js",
    "revision": null
  }, {
    "url": "assets/map-pin-CjSJg9kP.js",
    "revision": null
  }, {
    "url": "assets/link-2-C7DzbwID.js",
    "revision": null
  }, {
    "url": "assets/lightbulb-b8SoAAok.js",
    "revision": null
  }, {
    "url": "assets/level-shifter-BZhxLOe_.js",
    "revision": null
  }, {
    "url": "assets/led-DUwViU8M.js",
    "revision": null
  }, {
    "url": "assets/ldr-BO283qVq.js",
    "revision": null
  }, {
    "url": "assets/layout-grid-BytJEt06.js",
    "revision": null
  }, {
    "url": "assets/layers-CA9kBZ8n.js",
    "revision": null
  }, {
    "url": "assets/keyboard-B0K0z5i-.js",
    "revision": null
  }, {
    "url": "assets/index-DGKqK6pA.js",
    "revision": null
  }, {
    "url": "assets/index-CCWfeoIF.css",
    "revision": null
  }, {
    "url": "assets/handwritingOcr-BQ7lw0qH.js",
    "revision": null
  }, {
    "url": "assets/funnel-CNDXzVxM.js",
    "revision": null
  }, {
    "url": "assets/file-plus-2-C82k-vjO.js",
    "revision": null
  }, {
    "url": "assets/eye-off-mL2jSgxo.js",
    "revision": null
  }, {
    "url": "assets/eye-DsAzTjXm.js",
    "revision": null
  }, {
    "url": "assets/droplets-DJ6AzXY2.js",
    "revision": null
  }, {
    "url": "assets/dht11-BXQcjXGa.js",
    "revision": null
  }, {
    "url": "assets/crosshair-DFHJrylw.js",
    "revision": null
  }, {
    "url": "assets/copy-BtFy7TUv.js",
    "revision": null
  }, {
    "url": "assets/clipboard-copy-BewnUSbc.js",
    "revision": null
  }, {
    "url": "assets/circle-x-zw9oqZBa.js",
    "revision": null
  }, {
    "url": "assets/circle-question-mark-BrL8yB6B.js",
    "revision": null
  }, {
    "url": "assets/circle-check-C8HioESd.js",
    "revision": null
  }, {
    "url": "assets/chevron-up-BPceZq2C.js",
    "revision": null
  }, {
    "url": "assets/chevron-down-rvV2p1wC.js",
    "revision": null
  }, {
    "url": "assets/chemLabAssistantData-MNVcCjOx.js",
    "revision": null
  }, {
    "url": "assets/cbse30PhysicsCatalog-BqPuaqFy.js",
    "revision": null
  }, {
    "url": "assets/camera-YlYy5iGk.js",
    "revision": null
  }, {
    "url": "assets/buzzer-DTRg7AmV.js",
    "revision": null
  }, {
    "url": "assets/button-BantunkI.js",
    "revision": null
  }, {
    "url": "assets/bookmark-plus--cqq7s2Z.js",
    "revision": null
  }, {
    "url": "assets/battery-B0Nra7F-.js",
    "revision": null
  }, {
    "url": "assets/arrow-up-D6QA-Rhn.js",
    "revision": null
  }, {
    "url": "assets/arrow-down-BKRKEKuI.js",
    "revision": null
  }, {
    "url": "assets/TimetableScreen-B-AKuG6D.js",
    "revision": null
  }, {
    "url": "assets/TextbooksScreen-CyWQgcet.js",
    "revision": null
  }, {
    "url": "assets/TestGeneratorScreen-CAZ-ylzl.js",
    "revision": null
  }, {
    "url": "assets/StudyToolsScreen-Ozzgg8wR.js",
    "revision": null
  }, {
    "url": "assets/SettingsScreen-CUl9isu4.js",
    "revision": null
  }, {
    "url": "assets/SearchScreen-PiFwrBbM.js",
    "revision": null
  }, {
    "url": "assets/RoomEnvironment-D_IRGMLY.js",
    "revision": null
  }, {
    "url": "assets/RoboticsLabScreen-DuBFxh1J.js",
    "revision": null
  }, {
    "url": "assets/PythonScreen-DbzVFsV_.js",
    "revision": null
  }, {
    "url": "assets/PsychologyLabScreen-BhPlR-vi.js",
    "revision": null
  }, {
    "url": "assets/PracticalRecordsScreen-BQQb-RAX.js",
    "revision": null
  }, {
    "url": "assets/PinModal-HTttmdBj.js",
    "revision": null
  }, {
    "url": "assets/PhysicsLabScreen-DPpjgnQr.js",
    "revision": null
  }, {
    "url": "assets/OrganicChemLabScreen-DwaZ9G6E.js",
    "revision": null
  }, {
    "url": "assets/OpticsLabScreen-Cb8cVL3v.js",
    "revision": null
  }, {
    "url": "assets/OldMapsIndiaScreen-QADsWK57.js",
    "revision": null
  }, {
    "url": "assets/NewLabSharedUi-vKeG2Bpe.js",
    "revision": null
  }, {
    "url": "assets/MathLabScreen-CIibMHkj.js",
    "revision": null
  }, {
    "url": "assets/LiteratureLabScreen-BpPSnHmS.js",
    "revision": null
  }, {
    "url": "assets/LibraryScreen-DmmuwLQK.js",
    "revision": null
  }, {
    "url": "assets/LabShell-COnfAGRP.js",
    "revision": null
  }, {
    "url": "assets/HumanitiesLabScreen-C2rWtKfr.js",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-j0LXlhVY.js",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-K0Dxjl_T.css",
    "revision": null
  }, {
    "url": "assets/GraphingScreen-B3WVHxOe.js",
    "revision": null
  }, {
    "url": "assets/EconomicsLabScreen-CXSU0A41.js",
    "revision": null
  }, {
    "url": "assets/ChemistryLabScreen-C95Sih4b.js",
    "revision": null
  }, {
    "url": "assets/BiologyLabScreen-CI94rP3o.js",
    "revision": null
  }, {
    "url": "assets/AtomsNucleiScreen-D7AmK8vY.js",
    "revision": null
  }, {
    "url": "assets/AppliedMathLabScreen-CsfTUcSE.js",
    "revision": null
  }, {
    "url": "assets/AiTutorScreen-Dmr42m5M.js",
    "revision": null
  }, {
    "url": "assets/AiMarkdown-iFQrFzW2.js",
    "revision": null
  }, {
    "url": "assets/AccountancyLabScreen-BqAyQ-Rc.js",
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
    "url": "assets/aistudio/Slate___New_Labs__Interfaces___Build_Docs_c665809c.html",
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
