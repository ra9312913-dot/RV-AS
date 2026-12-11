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
    "revision": "2d6b15385b38420dad5cacef331f03d9"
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
    "url": "assets/zap-DXehT4bt.js",
    "revision": null
  }, {
    "url": "assets/workbox-window.prod.es5-zd_v-k4h.js",
    "revision": null
  }, {
    "url": "assets/wand-sparkles-CkMbM0DV.js",
    "revision": null
  }, {
    "url": "assets/ultrasonic-CbKrb5dM.js",
    "revision": null
  }, {
    "url": "assets/square-check-big-Cu3FAmb5.js",
    "revision": null
  }, {
    "url": "assets/sparkles-CNGrd5mI.js",
    "revision": null
  }, {
    "url": "assets/servo-ClShlPLX.js",
    "revision": null
  }, {
    "url": "assets/scissors-Coqsvosy.js",
    "revision": null
  }, {
    "url": "assets/save-CdXU4wrN.js",
    "revision": null
  }, {
    "url": "assets/roboticsLab-Vuam5Nvq.css",
    "revision": null
  }, {
    "url": "assets/rgb-CAyCHjw3.js",
    "revision": null
  }, {
    "url": "assets/pot-CX8y1YQc.js",
    "revision": null
  }, {
    "url": "assets/play-CXL1X3gP.js",
    "revision": null
  }, {
    "url": "assets/periodicTableRichData-BBX2vvNk.js",
    "revision": null
  }, {
    "url": "assets/pen-line-DDEnXu9V.js",
    "revision": null
  }, {
    "url": "assets/pause-BrqqGlFS.js",
    "revision": null
  }, {
    "url": "assets/panel-left-open-szLTNhN_.js",
    "revision": null
  }, {
    "url": "assets/oled-D6Yd4W4l.js",
    "revision": null
  }, {
    "url": "assets/offlineAi-C3sV94aL.js",
    "revision": null
  }, {
    "url": "assets/motor-driver-DuRCCYov.js",
    "revision": null
  }, {
    "url": "assets/motor-DM43Wb0I.js",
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
    "url": "assets/map-pin-aNzP4cE3.js",
    "revision": null
  }, {
    "url": "assets/link-2-BPgVu78Z.js",
    "revision": null
  }, {
    "url": "assets/level-shifter-DelufZ_Z.js",
    "revision": null
  }, {
    "url": "assets/led-D8EgTnEi.js",
    "revision": null
  }, {
    "url": "assets/ldr-Mzt2Zc57.js",
    "revision": null
  }, {
    "url": "assets/layers-BSPvSHF0.js",
    "revision": null
  }, {
    "url": "assets/labscene-xfmikicb.js",
    "revision": null
  }, {
    "url": "assets/keyboard-hIP4xT85.js",
    "revision": null
  }, {
    "url": "assets/index-CNlviBO_.css",
    "revision": null
  }, {
    "url": "assets/index-BWG7Q0Xs.js",
    "revision": null
  }, {
    "url": "assets/handwritingOcr-Bk6PAGbm.js",
    "revision": null
  }, {
    "url": "assets/funnel-DkRr3bCA.js",
    "revision": null
  }, {
    "url": "assets/file-plus-2-DbnQ9wi5.js",
    "revision": null
  }, {
    "url": "assets/eye-off-DBPP5lSm.js",
    "revision": null
  }, {
    "url": "assets/eye-CJhUx5sp.js",
    "revision": null
  }, {
    "url": "assets/droplets-j1BxUMWM.js",
    "revision": null
  }, {
    "url": "assets/dht11-ataeoi2Q.js",
    "revision": null
  }, {
    "url": "assets/crosshair-Dan33muL.js",
    "revision": null
  }, {
    "url": "assets/copy-CTDExzdC.js",
    "revision": null
  }, {
    "url": "assets/clipboard-copy-SDVUpfRy.js",
    "revision": null
  }, {
    "url": "assets/circle-x-ygCeMYiO.js",
    "revision": null
  }, {
    "url": "assets/circle-question-mark-Ct2lt8A4.js",
    "revision": null
  }, {
    "url": "assets/circle-check-C9FFHmYO.js",
    "revision": null
  }, {
    "url": "assets/chevron-down-g_cG75Dw.js",
    "revision": null
  }, {
    "url": "assets/chemLabAssistantData-CcDES9xg.js",
    "revision": null
  }, {
    "url": "assets/cbse30PhysicsCatalog-BqPuaqFy.js",
    "revision": null
  }, {
    "url": "assets/camera-D-sv5A67.js",
    "revision": null
  }, {
    "url": "assets/buzzer-C_XHZIvm.js",
    "revision": null
  }, {
    "url": "assets/button-EVscjgt4.js",
    "revision": null
  }, {
    "url": "assets/bookmark-plus-DNb6aIGg.js",
    "revision": null
  }, {
    "url": "assets/battery-w8YgG-52.js",
    "revision": null
  }, {
    "url": "assets/assembly-D7TIDG6K.js",
    "revision": null
  }, {
    "url": "assets/arrow-down-YaajqsH2.js",
    "revision": null
  }, {
    "url": "assets/TimetableScreen-8RHfncRO.js",
    "revision": null
  }, {
    "url": "assets/TextbooksScreen-Bx-AY9MF.js",
    "revision": null
  }, {
    "url": "assets/TestGeneratorScreen-Dp_nqdot.js",
    "revision": null
  }, {
    "url": "assets/StudyToolsScreen-BIsEUqlA.js",
    "revision": null
  }, {
    "url": "assets/SettingsScreen-Ci5mzuCK.js",
    "revision": null
  }, {
    "url": "assets/SearchScreen-BOK2ZsBP.js",
    "revision": null
  }, {
    "url": "assets/RoomEnvironment-BSNNDAvS.js",
    "revision": null
  }, {
    "url": "assets/RoboticsLabScreen-CrHOHAlp.js",
    "revision": null
  }, {
    "url": "assets/PythonScreen-CxXkacoC.js",
    "revision": null
  }, {
    "url": "assets/PracticalRecordsScreen-CJ5XoDCc.js",
    "revision": null
  }, {
    "url": "assets/PinModal-BHhuSYX8.js",
    "revision": null
  }, {
    "url": "assets/PhysicsLabScreen-c-Uc2IW0.js",
    "revision": null
  }, {
    "url": "assets/OrganicChemLabScreen-ZJe56fUo.js",
    "revision": null
  }, {
    "url": "assets/OrbitControls-CGAWEj1t.js",
    "revision": null
  }, {
    "url": "assets/OpticsLabScreen-BWiUiTyl.js",
    "revision": null
  }, {
    "url": "assets/OldMapsIndiaScreen-slPIEUC4.js",
    "revision": null
  }, {
    "url": "assets/NewLabSharedUi-BJdonMH-.js",
    "revision": null
  }, {
    "url": "assets/MathLabScreen-BJINrNnP.js",
    "revision": null
  }, {
    "url": "assets/LiteratureLabScreen-BPGtDgZa.js",
    "revision": null
  }, {
    "url": "assets/LibraryScreen-DVAMszOP.js",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-K0Dxjl_T.css",
    "revision": null
  }, {
    "url": "assets/HumanBodyLabScreen-CmoxvUj0.js",
    "revision": null
  }, {
    "url": "assets/GraphingScreen-DUD_fsUl.js",
    "revision": null
  }, {
    "url": "assets/ChemistryLabScreen-COKNVgmw.js",
    "revision": null
  }, {
    "url": "assets/BiologyLabScreen-BsmXLGGC.js",
    "revision": null
  }, {
    "url": "assets/AtomsNucleiScreen-Cdfu4oOu.js",
    "revision": null
  }, {
    "url": "assets/AiTutorScreen-D-8A3QkA.js",
    "revision": null
  }, {
    "url": "assets/AiMarkdown-DHX1EpRe.js",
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
