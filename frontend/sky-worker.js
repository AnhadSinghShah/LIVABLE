/* Draws a city sky off the main thread, so the page never freezes while it paints (~150-300 ms on a phone). */
'use strict';
importScripts('sky.js'); // build_site_pages.py puts sky.js itself here
onmessage=e=>{const {key,w,h,id}=e.data;try{const c=new OffscreenCanvas(w,h);scene(c,SC[key]);const bmp=c.transferToImageBitmap();postMessage({id,bmp},[bmp])}catch(err){postMessage({id,err:String(err)})}};
