// The HTML shell for the web build (static export). Adds what lets the site
// install to a phone's home screen and look like an app: the manifest,
// icons, theme colour and full-screen viewport.
import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

import { EMAIL_LINK_KEY } from "@/constants/email-link";

// "/fitness_app" on GitHub Pages, "" everywhere else (see app.config.js).
const BASE = process.env.EXPO_PUBLIC_BASE_URL ?? "";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        {/* Email links carry a sign-in key after the "#". Take it out of the address before anything can keep it (lib/auth.ts reads it). */}
        <script dangerouslySetInnerHTML={{ __html: `if(/[#&](access_token|error)=/.test(location.hash)){try{sessionStorage.setItem("${EMAIL_LINK_KEY}",location.hash.slice(1));history.replaceState(null,"",location.pathname+location.search)}catch(e){}}` }} />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover" />
        <title>Zenith – Strength & Track 360</title>
        <meta name="description" content="Zenith: strength and tracking, 360°. Log food, workouts, steps, sleep and weight, with AI meal photos and coaching." />
        <link rel="manifest" href={`${BASE}/manifest.webmanifest`} />
        {/* One 25 KB variable font (Manrope) for every weight. "swap" shows text at once in the system font. */}
        <link rel="preload" href={`${BASE}/fonts/manrope-var-latin.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href={`${BASE}/fonts/ionicons-subset.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />
        <meta name="theme-color" content="#0b1420" media="(prefers-color-scheme: dark)" />
        <meta name="theme-color" content="#f0f4f9" media="(prefers-color-scheme: light)" />
        <link rel="apple-touch-icon" href={`${BASE}/apple-touch-icon.png`} />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Zenith" />
        {/* Stops the page bouncing behind scroll views, as native apps do. */}
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: `@font-face{font-family:Manrope;font-style:normal;font-weight:200 800;font-display:swap;src:url(${BASE}/fonts/manrope-var-latin.woff2) format("woff2")}@font-face{font-family:ionicons-subset;font-display:block;src:url(${BASE}/fonts/ionicons-subset.woff2) format("woff2")}body{background-color:#0b1420;font-family:Manrope,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}@media (prefers-color-scheme: light){body{background-color:#f0f4f9}}::-ms-reveal{display:none}[tabindex]:focus-visible,a:focus-visible,button:focus-visible,[role=button]:focus-visible,[role=radio]:focus-visible,[role=tab]:focus-visible,[role=switch]:focus-visible{outline:2px solid #6fb4f5!important;outline-offset:2px}@media (prefers-reduced-motion: reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}` }} />
      </head>
      <body>
        {children}
        <div id="zenith-recovery" hidden role="status" style={{ color: "CanvasText", background: "Canvas", colorScheme: "light dark", position: "fixed", inset: 0, padding: 24, placeContent: "center", textAlign: "center" }}>
          <h1>Zenith couldn’t finish loading</h1>
          <button type="button" id="zenith-reload">Reload Zenith</button>
        </div>
        <script dangerouslySetInnerHTML={{ __html: `(function(){
          var panel=document.getElementById("zenith-recovery"), root=document.getElementById("root");
          if(!panel||!root)return;
          document.getElementById("zenith-reload").addEventListener("click",function(){location.reload()});
          setTimeout(function(){
            function show(){panel.hidden=!!root.textContent.trim();panel.style.display=panel.hidden?"none":"grid"}
            show();
            new MutationObserver(show).observe(root,{childList:true,subtree:true,characterData:true});
          },10000);
        })();` }} />
        {/* Offline support and instant repeat visits. Production builds only:
            on the dev server files change constantly and must not be cached. */}
        {process.env.NODE_ENV === "production" ? (
          <script
            dangerouslySetInnerHTML={{
              __html: `if("serviceWorker" in navigator){addEventListener("load",function(){navigator.serviceWorker.register("${BASE}/sw.js").catch(function(){})})}`,
            }}
          />
        ) : null}
      </body>
    </html>
  );
}
