const id = "G-GDTZ572LVV";
const origin = "https://silent-team-chess.netlify.app";
const key = "stc-analytics";
const allowed = new Set([
  "match_start",
  "match_finish",
  "intro_open",
  "walkthrough_open",
  "review_open",
]);
let loaded = false;
let enabled = false;

export function preference() {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function tag() {
  window.dataLayer.push(arguments);
}

export function configureAnalytics(choice) {
  if (location.origin !== origin) return;
  if (choice) {
    try {
      localStorage.setItem(key, choice);
    } catch {}
  }
  enabled = choice === "yes";
  window["ga-disable-" + id] = !enabled;
  if (!enabled) {
    if (loaded) tag("consent", "update", { analytics_storage: "denied" });
    for (const cookie of ["_ga", "_ga_" + id.slice(2)]) {
      document.cookie = cookie + "=; Max-Age=0; Path=/; Secure";
    }
    return;
  }
  if (loaded) {
    tag("consent", "update", { analytics_storage: "granted" });
    return;
  }
  loaded = true;
  window.dataLayer ||= [];
  tag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  tag("js", new Date());
  // The browser URL carries a private room invitation.
  tag("config", id, {
    page_location: origin + "/",
    page_referrer: "",
    page_title: "Silent Team Chess",
    cookie_domain: "none",
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  const script = document.createElement("script");
  script.async = true;
  script.referrerPolicy = "origin";
  script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
  document.head.append(script);
}

export function track(event) {
  if (enabled && allowed.has(event)) tag("event", event, { send_to: id });
}
