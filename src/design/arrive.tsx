// This app has two designs at one address: the classic one and the new one. The server keeps both and
// reads a cookie to pick one. No cookie: the classic design. Both designs contain this folder.
//
// The address can ask for a design. The server answers with that design and sets the cookie:
//   ?look=new        a link somebody shared from the new design: for this visit
//   ?look=new-kept   the button in the classic design: remembered for a year, in all Loadout apps
//   ?look=classic    the button in the new design: deletes the cookie

export type Design = "classic" | "new";

/** Lets the browser draw the change from one design to the other. design.css says how. */
export const showChange = "@view-transition{navigation:auto;types:design}";

const settle = `(function(here){try{
var a=new URL(location.href),asked=a.searchParams.get("look"),isNew=here==="new",chosen=function(){return/loadout-look=new/.test(document.cookie)};
if(asked){
if((asked.indexOf("new")===0)!==isNew&&a.pathname!=="/"){a.pathname=a.pathname.replace(/[^/]+\\/?$/,"");location.replace(a.href);return}
a.searchParams.delete("look");history.replaceState(history.state,"",a);
var s=document.createElement("style");s.textContent="${showChange}";document.head.appendChild(s)}
if(isNew){if(!chosen())document.cookie="loadout-look=new-visit;path=/;samesite=lax"}
else if(asked==="classic"){
if(navigator.serviceWorker)navigator.serviceWorker.getRegistrations().then(function(l){l.forEach(function(r){r.unregister()})}).catch(function(){});
if(window.caches)caches.keys().then(function(l){l.forEach(function(n){if(n.indexOf("loadout-")===0&&n!=="loadout-shared")caches.delete(n)})}).catch(function(){})}
addEventListener("pageshow",function(e){if(e.persisted&&chosen()!==isNew)location.reload()})
}catch(e){}})`;

/**
 * The script that settles what the address asked for, before anything is painted. It takes the request out of
 * the address. A page that only the other design has gives way to the one above it, at last to the home page.
 * Somebody who opened a page that only the new design has stays in that design for the visit. The classic design
 * does not work offline, so it clears away what the new one kept for that.
 */
export const settles = (here: Design): string => `${settle}("${here}");`;

/** The first thing in <body>. */
export function DesignArrives({ here }: { here: Design }) {
  // biome-ignore lint/security/noDangerouslySetInnerHtml: a fixed text, nothing from outside goes in
  return <script dangerouslySetInnerHTML={{ __html: settles(here) }} />;
}
