/**
 * The Nearby map as a small web page: MapLibre GL with OpenFreeMap's free tiles (no key), the
 * same pins and styles as the website (frontend/src/components/nearby/shops-map.tsx). The app
 * shows it in a WebView on phones and in an iframe on web, and drives it with `aasUpdate(state)`.
 * It answers with messages: ready, failed, select {id}, mapClick.
 */

export interface MapShop {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  distance_m: number | null;
  max_discount: number | null;
  active_offer_count: number;
}

export interface MapState {
  point: { latitude: number; longitude: number } | null;
  radius: number;
  shops: MapShop[];
  selectedId: number | null;
  dark: boolean;
  recenterKey: number;
  /** Pin colours of the chosen theme. */
  pinOffer: string;
  pinSelected: string;
}

const MAPLIBRE = "https://unpkg.com/maplibre-gl@5.24.2/dist";

export const MAP_HTML = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="${MAPLIBRE}/maplibre-gl.css" />
<script src="${MAPLIBRE}/maplibre-gl.js"></script>
<style>
  html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #f2efe9; font-family: -apple-system, system-ui, sans-serif; }
  body.dark, body.dark #map { background: #1d1b22; }
  .maplibregl-ctrl-group { border-radius: 10px !important; box-shadow: 0 2px 8px rgb(0 0 0 / 0.18) !important; }
  .maplibregl-ctrl-group button { width: 36px !important; height: 36px !important; }
  .maplibregl-ctrl-attrib a { color: #1d4ed8; }
  .shop-pin-anchor { width: 0; height: 0; padding: 0; border: 0; background: none; cursor: pointer; z-index: 1; }
  .shop-pin-anchor--selected { z-index: 3; }
  .shop-pin-anchor--user { z-index: 0; pointer-events: none; }
  .shop-pin { position: absolute; left: 0; top: 0; transform: translate(-50%, calc(-100% - 7px)); transition: transform 160ms ease; filter: drop-shadow(0 2px 4px rgb(0 0 0 / 0.25)); }
  .shop-pin__body { display: inline-flex; align-items: center; gap: 4px; min-width: 30px; height: 30px; padding: 0 8px; justify-content: center; border-radius: 999px; background: #fff; color: #44403c; border: 2px solid #fff; font-size: 12px; font-weight: 800; letter-spacing: -0.01em; white-space: nowrap; box-sizing: border-box; }
  .shop-pin::after { content: ""; position: absolute; left: 50%; bottom: -7px; width: 12px; height: 12px; transform: translateX(-50%) rotate(45deg); border-radius: 0 0 3px 0; background: #fff; z-index: -1; }
  .shop-pin--offer .shop-pin__body { background: var(--pin-offer, #c8420c); color: #fff; }
  .shop-pin--offer::after { background: var(--pin-offer, #c8420c); }
  .shop-pin--selected::after { background: var(--pin-selected, #3b1f73); }
  .shop-pin--selected { transform: translate(-50%, calc(-100% - 7px)) scale(1.18); }
  .shop-pin--selected .shop-pin__body { background: var(--pin-selected, #3b1f73); color: #fff; }
  .user-dot { position: absolute; left: 0; top: 0; transform: translate(-50%, -50%); width: 22px; height: 22px; }
  .user-dot__core { position: absolute; inset: 3px; border-radius: 999px; background: #2563eb; border: 3px solid #fff; box-shadow: 0 1px 4px rgb(0 0 0 / 0.35); }
  .user-dot__halo { position: absolute; inset: -10px; border-radius: 999px; background: rgb(37 99 235 / 0.25); animation: pulse 2s ease-out infinite; }
  @keyframes pulse { 0% { transform: scale(0.4); opacity: 0.9; } 100% { transform: scale(1.4); opacity: 0; } }
  .shop-pin__walk { position: absolute; left: 0; top: 6px; transform: translateX(-50%); display: none; align-items: center; gap: 3px; padding: 2px 7px; border-radius: 999px; background: #fff; border: 1px solid #e2e8f0; color: #1e293b; font-size: 10.5px; font-weight: 700; white-space: nowrap; box-shadow: 0 1px 3px rgb(0 0 0 / 0.2); pointer-events: none; }
  .shop-pin-anchor--near .shop-pin__walk, .shop-pin-anchor--selected .shop-pin__walk { display: inline-flex; }
  .shop-pin-anchor--selected .shop-pin__walk { color: #fff; border-color: #3b1f73; background: #3b1f73; font-size: 12px; padding: 3px 9px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function () {
  var LIGHT = "https://tiles.openfreemap.org/styles/liberty";
  var DARK = "https://tiles.openfreemap.org/styles/dark";
  var WALK_M_PER_MIN = 80, WALK_LABEL_MAX_M = 2000;
  var STORE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M2 7h20"/></svg>';
  var WALK_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4" r="2"/><path d="m7 21 3-6"/><path d="m16 21-2-4-3-3 1-6"/><path d="M6 12l2-5 4-1 3 3 3 1"/></svg>';
  var EMPTY = { type: "FeatureCollection", features: [] };

  function send(msg) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(msg));
    else if (window.parent !== window) window.parent.postMessage({ source: "aas-map", msg: msg }, "*");
  }

  function walkTime(m) {
    if (m === null || m === undefined) return null;
    var mins = Math.max(1, Math.round(m / WALK_M_PER_MIN));
    if (mins < 60) return mins + " min";
    var h = Math.floor(mins / 60), rest = mins % 60;
    return rest ? h + " hr " + rest + " min" : h + " hr";
  }
  function pinLabel(s) {
    if (s.max_discount) return s.max_discount + "% OFF";
    if (s.active_offer_count > 0) return "OFFER";
    return "";
  }
  function pinElement(s) {
    var label = pinLabel(s), walk = walkTime(s.distance_m);
    var el = document.createElement("button");
    el.type = "button";
    var near = s.distance_m !== null && s.distance_m <= WALK_LABEL_MAX_M;
    el.className = near ? "shop-pin-anchor shop-pin-anchor--near" : "shop-pin-anchor";
    el.setAttribute("aria-label", [s.name, label && label.toLowerCase(), walk && ("about " + walk + " walk")].filter(Boolean).join(", "));
    el.innerHTML = '<div class="shop-pin' + (label ? " shop-pin--offer" : "") + '"><span class="shop-pin__body">' + STORE_SVG +
      (label ? '<span>' + label + "</span>" : "") + "</span></div>" + (walk ? '<span class="shop-pin__walk">' + WALK_SVG + walk + "</span>" : "");
    el.addEventListener("click", function (e) { e.stopPropagation(); send({ type: "select", id: s.id }); });
    return el;
  }
  function circlePolygon(c, radius) {
    var R = 6371008.8, lat = c.latitude * Math.PI / 180, lng = c.longitude * Math.PI / 180, d = radius / R, ring = [];
    for (var i = 0; i <= 96; i++) {
      var brg = (i / 96) * 2 * Math.PI;
      var lat2 = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brg));
      var lng2 = lng + Math.atan2(Math.sin(brg) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(lat2));
      ring.push([lng2 * 180 / Math.PI, lat2 * 180 / Math.PI]);
    }
    return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } };
  }
  function circleBounds(c, radius) {
    var dLat = radius / 111320, dLng = radius / (111320 * Math.cos(c.latitude * Math.PI / 180));
    return [[c.longitude - dLng, c.latitude - dLat], [c.longitude + dLng, c.latitude + dLat]];
  }

  var map = null, ready = false, state = null, shownDark = null;
  var pins = {}, shopsKey = null, userMarker = null, userKey = null, fitKey = null, pointKey, lastSelected = null;

  function addRadius() {
    if (map.getSource("radius")) return;
    var below = (map.getStyle().layers.find(function (l) { return l.type === "symbol"; }) || {}).id;
    map.addSource("radius", { type: "geojson", data: EMPTY });
    map.addLayer({ id: "radius-fill", type: "fill", source: "radius", paint: { "fill-color": "#2563eb", "fill-opacity": 0.07 } }, below);
    map.addLayer({ id: "radius-line", type: "line", source: "radius", paint: { "line-color": "#1d4ed8", "line-width": 1.6, "line-dasharray": [3, 3], "line-opacity": 0.8 } }, below);
  }

  function init(s) {
    if (typeof maplibregl === "undefined") { send({ type: "failed" }); return; }
    try {
      map = new maplibregl.Map({
        container: "map",
        style: s.dark ? DARK : LIGHT,
        center: s.point ? [s.point.longitude, s.point.latitude] : [79.0, 22.5],
        zoom: s.point ? 11 : 4,
        maxPitch: 75,
        attributionControl: { compact: true },
      });
    } catch (e) { send({ type: "failed" }); return; }
    shownDark = s.dark;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-left");
    map.on("style.load", function () { addRadius(); ready = true; apply(); });
    map.on("click", function (e) {
      var t = e.originalEvent && e.originalEvent.target;
      if (t && t.closest && t.closest(".shop-pin-anchor")) return;
      send({ type: "mapClick" });
    });
  }

  function apply() {
    var s = state;
    if (!map || !s) return;
    document.body.classList.toggle("dark", s.dark);
    if (s.pinOffer) document.documentElement.style.setProperty("--pin-offer", s.pinOffer);
    if (s.pinSelected) document.documentElement.style.setProperty("--pin-selected", s.pinSelected);
    if (shownDark !== s.dark) { shownDark = s.dark; ready = false; map.setStyle(s.dark ? DARK : LIGHT, { diff: false }); return; }

    if (ready) {
      var src = map.getSource("radius");
      if (src) src.setData(s.point ? circlePolygon(s.point, s.radius) : EMPTY);
    }

    var uk = s.point ? s.point.latitude + "," + s.point.longitude : null;
    if (uk !== userKey) {
      if (userMarker) userMarker.remove();
      userMarker = null;
      if (s.point) {
        var u = document.createElement("div");
        u.className = "shop-pin-anchor shop-pin-anchor--user";
        u.innerHTML = '<div class="user-dot"><span class="user-dot__halo"></span><span class="user-dot__core"></span></div>';
        userMarker = new maplibregl.Marker({ element: u }).setLngLat([s.point.longitude, s.point.latitude]).addTo(map);
      }
      userKey = uk;
    }

    var sk = s.shops.map(function (x) { return x.id + ":" + x.distance_m; }).join(",");
    if (sk !== shopsKey) {
      Object.keys(pins).forEach(function (id) { pins[id].remove(); });
      pins = {};
      s.shops.forEach(function (shop) {
        pins[shop.id] = new maplibregl.Marker({ element: pinElement(shop) }).setLngLat([shop.longitude, shop.latitude]).addTo(map);
      });
      shopsKey = sk;
    }
    Object.keys(pins).forEach(function (id) {
      var el = pins[id].getElement(), on = Number(id) === s.selectedId;
      var pin = el.querySelector(".shop-pin");
      if (pin) pin.classList.toggle("shop-pin--selected", on);
      el.classList.toggle("shop-pin-anchor--selected", on);
    });

    // Fly to the search area whenever the search changes (not when a pin is picked).
    var fk = s.point
      ? s.point.latitude + "," + s.point.longitude + "," + s.radius + "," + s.recenterKey
      : "all:" + (s.shops.length ? s.shops.map(function (x) { return x.id; }).join(",") : "none") + "," + s.recenterKey;
    if (fk !== fitKey) {
      fitKey = fk;
      var newArea = uk !== pointKey;
      pointKey = uk;
      var bounds = null;
      if (s.point) bounds = circleBounds(s.point, s.radius);
      else if (s.shops.length) {
        var b = new maplibregl.LngLatBounds();
        s.shops.forEach(function (x) { b.extend([x.longitude, x.latitude]); });
        bounds = b;
      }
      if (bounds) {
        var cam = map.cameraForBounds(bounds, { padding: 40, maxZoom: 16 });
        if (cam) {
          cam.bearing = 0; cam.pitch = 0;
          if (newArea) map.flyTo(Object.assign({}, cam, { duration: 2400, curve: 1.6, essential: false }));
          else map.easeTo(Object.assign({}, cam, { duration: 1000 }));
        }
      }
    }

    // Bring a picked shop into view when it is near the edge.
    if (s.selectedId !== lastSelected) {
      lastSelected = s.selectedId;
      var shop = s.shops.find(function (x) { return x.id === s.selectedId; });
      if (shop) {
        var p = map.project([shop.longitude, shop.latitude]);
        var w = map.getContainer().clientWidth, h = map.getContainer().clientHeight;
        var inside = p.x > w * 0.2 && p.x < w * 0.8 && p.y > h * 0.25 && p.y < h * 0.55;
        if (!inside) map.easeTo({ center: [shop.longitude, shop.latitude], offset: [0, -h * 0.15], duration: 900 });
      }
    }
  }

  window.aasUpdate = function (s) {
    state = s;
    if (!map) init(s);
    apply();
  };
  send({ type: "ready" });
})();
</script>
</body>
</html>`;
