#!/usr/bin/env node
/**
 * Tests del núcleo puro de @app/map-kit (sin DOM, sin red, sin maplibre).
 * Uso: pnpm --filter @app/map-kit test   (Node >= 22: importa .ts directamente)
 */
import assert from "node:assert/strict";
import { clusterItems, markerKey, itemsInBounds, POINTS_FROM_ZOOM } from "../core/clusters.ts";
import { decodeView, encodeView, expandBounds, quantizeBounds, viewportKey, isInside } from "../core/viewport.ts";
import { parseLocationInput, isShortMapsLink } from "../core/geocoder.ts";
import { withoutLabels } from "../core/style.ts";

let passed = 0;
const test = (name, fn) => {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (e) {
    console.error(`  FAIL ${name}\n${e.message}`);
    process.exitCode = 1;
  }
};

const many = (n, lat0 = 10, lng0 = -66) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i), lat: lat0 + i * 0.0005, lng: lng0 + i * 0.0005, data: { i } }));

console.log("clusters");
test("pocos puntos no se agrupan", () => {
  const out = clusterItems(many(10), 5);
  assert.equal(out.length, 10);
  assert.ok(out.every((m) => m.kind === "point"));
});
test("zoom alto muestra puntos aunque sean muchos", () => {
  const out = clusterItems(many(100), POINTS_FROM_ZOOM);
  assert.equal(out.length, 100);
});
test("zoom bajo con muchos puntos agrupa y conserva el total", () => {
  const out = clusterItems(many(100), 6);
  assert.ok(out.length < 100);
  const total = out.reduce((s, m) => s + (m.kind === "cluster" ? m.count : 1), 0);
  assert.equal(total, 100);
});
test("coordenadas NaN se descartan", () => {
  const items = [...many(40), { id: "x", lat: NaN, lng: 1, data: null }];
  const out = clusterItems(items, 5);
  assert.equal(out.reduce((s, m) => s + (m.kind === "cluster" ? m.count : 1), 0), 40);
});
test("markerKey distingue punto y cluster", () => {
  assert.equal(markerKey({ kind: "point", id: "7", lat: 1, lng: 2, data: 0 }), "p:7");
  assert.equal(markerKey({ kind: "cluster", lat: 1, lng: 2, count: 3, ids: [] }), "c:1.0000:2.0000:3");
});
test("itemsInBounds filtra con margen", () => {
  const b = { swLat: 0, swLng: 0, neLat: 1, neLng: 1 };
  const items = [{ id: "a", lat: 0.5, lng: 0.5, data: 0 }, { id: "b", lat: 5, lng: 5, data: 0 }, { id: "c", lat: 1.2, lng: 0.5, data: 0 }];
  assert.deepEqual(itemsInBounds(items, b, 0.25).map((i) => i.id), ["a", "c"]);
});

console.log("viewport");
test("encode/decode ida y vuelta", () => {
  const v = decodeView({ c: "10.5000,-66.9000", z: "11.5" });
  assert.deepEqual(v, { lat: 10.5, lng: -66.9, zoom: 11.5 });
  const q = new URLSearchParams(encodeView(v));
  assert.deepEqual(decodeView({ c: q.get("c"), z: q.get("z") }), v);
});
test("decodeView rechaza basura", () => {
  assert.equal(decodeView({}), null);
  assert.equal(decodeView({ c: "a,b", z: "3" }), null);
  assert.equal(decodeView({ c: "95,0", z: "3" }), null);
  assert.equal(decodeView({ c: "1,2", z: "99" }), null);
  assert.equal(decodeView({ c: ",", z: "3" }), null);
});
test("viewportKey es estable ante movimientos pequeños", () => {
  const a = { swLat: 10.001, swLng: -66.001, neLat: 10.5, neLng: -65.5 };
  const b = { swLat: 10.004, swLng: -66.004, neLat: 10.496, neLng: -65.504 };
  assert.equal(viewportKey(a, 11.2), viewportKey(b, 10.8));
});
test("expandBounds y quantizeBounds contienen la caja original", () => {
  const b = { swLat: 10.123, swLng: -66.456, neLat: 10.9, neLng: -65.9 };
  const e = expandBounds(b);
  assert.ok(e.swLat < b.swLat && e.neLng > b.neLng);
  const q = quantizeBounds(b);
  assert.ok(q.swLat <= b.swLat && q.neLat >= b.neLat);
});
test("isInside respeta límites", () => {
  const bounds = [[-73, 0.5], [-59, 12.5]];
  assert.equal(isInside(10, -66, bounds), true);
  assert.equal(isInside(50, 10, bounds), false);
  assert.equal(isInside(50, 10), true);
});

console.log("parseLocationInput");
test("coordenadas simples", () => {
  assert.deepEqual(parseLocationInput("10.4806, -66.9036"), { lat: 10.4806, lng: -66.9036 });
  assert.deepEqual(parseLocationInput("10.4806 -66.9036"), { lat: 10.4806, lng: -66.9036 });
});
test("enlace largo de Google Maps (@lat,lng)", () => {
  const url = "https://www.google.com/maps/place/Algo/@49.2125578,16.62662018,17z/data=!3m1";
  assert.deepEqual(parseLocationInput(url), { lat: 49.2125578, lng: 16.62662018 });
});
test("prefiere el punto marcado !3d!4d sobre el centro de vista", () => {
  const url = "https://www.google.com/maps/place/X/@10.5,-66.9,15z/data=!3d10.4806!4d-66.9036";
  assert.deepEqual(parseLocationInput(url), { lat: 10.4806, lng: -66.9036 });
});
test("?q=lat,lng", () => {
  assert.deepEqual(parseLocationInput("https://www.google.com/maps/search/?api=1&query=10.1,-67.2"), { lat: 10.1, lng: -67.2 });
  assert.deepEqual(parseLocationInput("https://maps.google.com/?q=10.1,-67.2"), { lat: 10.1, lng: -67.2 });
});
test("rechaza vacío, texto, fuera de rango y (0,0)", () => {
  assert.equal(parseLocationInput(""), null);
  assert.equal(parseLocationInput("hola mundo"), null);
  assert.equal(parseLocationInput("120, 10"), null);
  assert.equal(parseLocationInput("0,0"), null);
});
test("detecta enlaces cortos", () => {
  assert.equal(isShortMapsLink("https://maps.app.goo.gl/abc123"), true);
  assert.equal(isShortMapsLink("https://www.google.com/maps/@1,2,3z"), false);
});

console.log("tipos de mapa");
test("withoutLabels quita solo el texto y no muta el original", () => {
  const base = { version: 8, sources: {}, layers: [{ id: "bg", type: "background" }, { id: "label_city", type: "symbol" }, { id: "road", type: "line" }] };
  const out = withoutLabels(base);
  assert.deepEqual(out.layers.map((l) => l.id), ["bg", "road"]);
  assert.equal(base.layers.length, 3);
  assert.equal(out.version, 8);
});

console.log(`
${passed} pruebas pasaron${process.exitCode ? " (con fallos)" : ""}`);
