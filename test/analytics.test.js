import test from "node:test";
import assert from "node:assert/strict";
import { configureAnalytics, track } from "../src/analytics.js";

test("analytics requires production consent and sends only fixed event names", () => {
  const scripts = [];
  globalThis.window = {};
  globalThis.location = { origin: "http://localhost:3000", search: "?room=SECRET" };
  globalThis.document = { createElement: () => ({}), head: { append: s => scripts.push(s) } };
  configureAnalytics("yes");
  assert.equal(scripts.length, 0);
  location.origin = "https://silent-team-chess.netlify.app";
  configureAnalytics(null);
  track("match_start");
  assert.equal(scripts.length, 0);
  configureAnalytics("yes");
  assert.equal(scripts.length, 1);
  const config = window.dataLayer.find(args => args[0] === "config")[2];
  assert.equal(config.page_location, location.origin + "/");
  assert.equal(config.page_referrer, "");
  track("SECRET");
  track("match_start");
  configureAnalytics("no");
  track("match_finish");
  assert.deepEqual(window.dataLayer.filter(args => args[0] === "event").map(args => args[1]), ["match_start"]);
  assert.ok(!JSON.stringify(window.dataLayer).includes("SECRET"));
});
