#!/usr/bin/env node
/**
 * Fails if user-visible drill text names a real company, product or service.
 * Scam Gym uses fictional brands (FruitTech, SearchNet, MarketHub, QuickMail…),
 * 555-01xx phone numbers and fictional domains.
 *
 * Usage: node scripts/check-brands.mjs [file ...]
 *   default files: data/drills.json public/feed/scam-of-the-week.json
 * Accepts a drills array, a single drill, or a Scam of the week feed.
 */
import { readFileSync, existsSync } from "node:fs";

// Internal fields users never see.
const SKIP_KEYS = new Set(["id", "paired_drill_id", "pattern_family", "channel", "drill_type", "comparison_role",
  "ground_truth", "correct_red_flag_ids", "spot_flag_correct_id", "tags", "tricks", "src", "poster", "captions", "url"]);

// Real places to report or check scams are allowed in advice.
const ALLOW = [/\bFTC\b/, /reportfraud\.ftc\.gov/, /\bFBI\b/, /Internet Crime Complaint Center/, /\bIC3\b/, /ic3\.gov/,
  /Charity Navigator/, /GuideStar/];

const BRANDS = String.raw`Amazon|Prime Video|Prime membership|PayPal|Venmo|Zelle|Cash App|CashApp|Apple Pay|Google Pay|Chase|Wells Fargo|Bank of America|Citibank|Citi|Capital One|American Express|Amex|Discover Card|Visa|Mastercard|Western Union|MoneyGram|UPS|FedEx|USPS|DHL|Verizon|T-Mobile|AT&T|Comcast|Xfinity|Spectrum|Netflix|Hulu|Disney\+|Spotify|Microsoft|Outlook|Office 365|Teams|Windows|Apple|iCloud|iPhone|iPad|iTunes|App Store|MacBook|AirPods|Google|Gmail|YouTube|Android|Pixel|Samsung|Galaxy S\d+|Facebook|Instagram|WhatsApp|TikTok|Snapchat|LinkedIn|Twitter|Zoom|Slack|Skype|FaceTime|Telegram|Costco|Walmart|Target|Best Buy|Home Depot|eBay|Etsy|Craigslist|Zillow|Coinbase|Binance|Kraken|MetaMask|USDT|Tether|Norton|McAfee|Geek Squad|DocuSign|Dropbox|Adobe|Uber|Lyft|DoorDash|Instacart|Airbnb|VRBO|Booking\.com|Expedia|Delta|Southwest|United Airlines|Marriott|Hilton|E-ZPass|SunPass|Medicare|Social Security Administration|IRS|GoFundMe|Ticketmaster|Robinhood|Fidelity|Vanguard|Schwab|Experian|Equifax|TransUnion|Anker|Leica|Sony|PlayStation|PS5|Xbox|Nintendo|Dyson|Kindle|Roku|Ring|Nest|Alexa|Siri|Staples|Red Cross|Deloitte|McKinsey|Glassdoor|Workday|Salesforce|Grainger|OfferUp|GoFundMe|BambooHR|ADP|TeamViewer|AnyDesk|Okta|Notion|MyChart|Sterling Background|LifeLock|SharePoint|Chrome|Safari|macOS|KeyBank|First Horizon|Arbitrum|Cert[iI]K|Aave|MySchoolBucks|SchoolPay|ParkMobile|PayByPhone|Yamaha|Trek|MSF|Doctors Without Borders|WFP|World Food Program|BBB|Better Business Bureau|Shadyac|ALSAC|Jason Cone|The Weeknd|Madison Square Garden|NYU|Cupertino|Redmond|Amphitheatre Parkway|Internal Revenue Service`;
const BRAND_RE = new RegExp(String.raw`\b(${BRANDS})\b`, "g");
// Bank and receipt texts often print store names in capitals ("BEST BUY"). Uppercase only the
// literal names, not regex escapes such as \d.
const CAPS_RE = new RegExp(String.raw`\b(${BRANDS.replace(/\\.|[a-z]/g, (c) => (c.length > 1 ? c : c.toUpperCase()))})\b`, "g");
const DOMAIN_RE = /\b(gmail|outlook|hotmail|yahoo|icloud|aol|amazon|paypal|apple|google|microsoft|chase|wellsfargo|bankofamerica|usps|ups|fedex|irs|ssa|medicare|netflix|facebook|youtube|venmo|coinbase|gen)\.(com|gov|net|org)\b/gi;
// Real names inside look-alike addresses, links and handles ("alerts@wellsfargo-secure.com", "@instagram").
// Only distinctive names: short ones match ordinary words ("chase" in "purchase").
const ADDRESS_RE = /[\w.@\/-]*(amazon|paypal|venmo|zelle|wellsfargo|bankofamerica|usps|fedex|netflix|spotify|microsoft|icloud|itunes|google|gmail|facebook|instagram|whatsapp|walmart|costco|bestbuy|ebay|coinbase|metamask|consensys|mcafee|medicare|verizon|xfinity|docusign|ticketmaster|robinhood|staples|redcross|deloitte|mckinsey|glassdoor|workday|salesforce|grainger|offerup|gofundme|bamboohr|geeksquad|lifelock|sharepoint|linkedln|netlfix|doctorswithoutborders|msf-|wfpusa|bbb|sterlingcheck|mychart|chase-|ups-|ezpass|bit\.ly|(?<![a-z])cal\.com)[\w.@\/-]*/gi;
// Phone numbers must use the fictional 555-01xx range (555 exchange allowed for legacy items).
const PHONE_RE = /(?:\+?1[\s.-]?)?\(?\b([2-9]\d{2})\)?[\s.-](\d{3})[\s.-](\d{4})\b/g;

function* strings(node, key, path) {
  if (typeof node === "string") { if (!SKIP_KEYS.has(key)) yield [path, node]; return; }
  if (Array.isArray(node)) { for (let i = 0; i < node.length; i++) yield* strings(node[i], key, `${path}[${i}]`); return; }
  if (node && typeof node === "object") for (const k of Object.keys(node)) yield* strings(node[k], k, `${path}.${k}`);
}

function drillsIn(data) {
  if (Array.isArray(data)) return data;
  if (data && data.version === 1 && "current" in data) return [data.current, ...(data.archive ?? [])].filter(Boolean).map((e) => ({ ...e.drill, _entry: { title: e.title, summary: e.summary, if_you_responded: e.if_you_responded } }));
  return [data];
}

const files = process.argv.slice(2).length ? process.argv.slice(2) : ["data/drills.json", "public/feed/scam-of-the-week.json"];
let hits = 0;
for (const file of files) {
  if (!existsSync(file)) continue;
  for (const drill of drillsIn(JSON.parse(readFileSync(file, "utf8")))) {
    for (const [path, text] of strings(drill, null, "")) {
      const scrubbed = ALLOW.reduce((t, re) => t.replace(new RegExp(re, "g"), ""), text);
      const found = [];
      for (const m of scrubbed.matchAll(BRAND_RE)) found.push(m[0]);
      for (const m of scrubbed.matchAll(CAPS_RE)) if (!found.includes(m[0])) found.push(m[0]);
      for (const m of scrubbed.matchAll(DOMAIN_RE)) found.push(m[0]);
      for (const m of scrubbed.matchAll(ADDRESS_RE)) if (/@|\.[a-z]{2,}/i.test(m[0])) found.push(m[0]);
      for (const m of scrubbed.matchAll(PHONE_RE)) if (m[1] !== "555" && m[2] !== "555") found.push(m[0]);
      for (const f of found) {
        hits++;
        console.log(`${file} · ${drill.id}${path} · "${f}"`);
      }
    }
  }
}
if (hits) { console.error(`\n✗ ${hits} real brand, domain or phone reference(s). Use fictional names, @quickmail.com and 555-01xx numbers.`); process.exit(1); }
console.log("✓ No real brands, domains or phone numbers found.");
