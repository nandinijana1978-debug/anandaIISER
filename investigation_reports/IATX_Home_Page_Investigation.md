# IATX Edge™ Home Page UI/UX Investigation Report

## Summary
- **Identity vs. Focus Clash:** The home page opens with a strong product promise ("From IAT/NEST to college life, one student hub."), yet competing top actions, a default snowy Christmas clocktower illustration, and heavy YouTube channel analytics lower down blur whether this is an urgent student admissions tool or a creator media kit (**Verified / Inferred**).
- **Duplicate & Missing Paths:** "Rank Predictor" appears twice within the top hero area (inside the main headline and as the second dock button), "College Space" / "Free Hub" is duplicated in the desktop header, while the flagship "College Decider" workflow has zero visible links anywhere on the default home page (**Verified**).
- **Mobile First-Screen Friction:** On 360px–414px phones, the hero headline, stats, cartoon building sticker, and 5-button dock fill the opening screen while pushing the Snapshot card below the fold, and scrolling past 36px hides the mobile top bar except a floating menu circle—while a bottom analytics banner and potential timed popup compete for space (**Verified / Inferred**).
- **Scroll Story Breaks Mid-Page:** The top half addresses students ("Tools & Programs", "Two Student Journeys"), but the bottom half pivots abruptly into YouTube channel metrics, 28-day view counts ("2,550 views"), audience gender/age breakdowns, and unclickable historical search queries (**Verified**).
- **Highest-Leverage Fix:** Unify the hero around one clear primary action, surface College Decider directly on the home page, tighten or relocate creator vanity analytics out of the student decision path, and fix the 5-card grid and duplicated illustrations (**Inferred**).

---

## Part 1: Inventory

*Note on certainty: All text labels, links, counts, animations, role-gated items, and admin-controlled states below are **Verified** from the application's home page definitions. Exact pixel rendering at 360px, 414px, 768px, and 1280px+ is **Inferred** from the responsive layout rules because live headless screenshots could not be captured in this read-only environment.*

| Order | Section | What the Visitor Sees | Purpose | Mobile (360px–768px) | Desktop (1280px+) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Top Navigation Bar** *(Sticky)* | Logo mark + **"IATX Edge™"** + verified badge + **"By Anand IISERwallah"**. Thin white scroll-progress line along the bottom edge. Links: **Home**, **IISER Counselling**, **Institutes**, **Internship Hunt** (with red live count badge), **Notice Board** (with red live count badge), **College Space**, **Subscription** *(3 slots are admin-swappable to Rank Predictor or College Decider)*. Right side: **Sign in** button (when signed out) or **Account** (avatar + unread red badge), **Admin** badge (admins only), and **Sign out** (when signed in), plus white **"Free Hub"** pill (goes to College Space). | Global navigation, account sign-in, and quick route to free student hub | At 360px–768px, center links collapse into a circular **Menu** button. Below 768px, scrolling down >36px hides the header background and slides the logo away, leaving only the floating **Menu** button (with shared-resource badge if signed in). Below 640px, **Sign in** and **Free Hub** move inside the dropdown drawer alongside a red **YouTube** button (**Verified / Inferred**). | Sticky frosted bar (`76px` tall). All 7 navigation links sit in a centered pill container. **Sign in** / **Account** and **Free Hub** stay visible on the right (**Verified**). |
| 2 | **Hero — Left Column** | **Eyebrow:** Creator portrait + **"IATX Edge™ · By Anand IISERwallah · IISER Thiruvananthapuram"**. **Headline:** `"From IAT/NEST to college life,"` / `"one student hub."` + inline white pill **"Open Rank Predictor →"** *(Admin can toggle to `"IAT 2027 Admission / Counselling Help is LIVE"` + `"-X% price drop"` badge + `"Go to Subscription →"`)*. **IISER Strip:** 7 overlapping circular IISER logos (each clickable to its official site) + **"All 7 IISERs"** *(admin toggleable)*. **Sub-text:** `"Practical student guides for IISER admissions, counselling, rank prediction, college life & internships."` **Proof line:** Animated counters **"35+ mentored in NSICGP, 20+ admitted into 7 IISERs · Free 10-degree hub & tools · 356K+ YouTube views"**. **Cartoon Building Sticker:** Default snowy Christmas clocktower peeking behind the dock *(admin switchable to IISER TVM or festive IISER TVM)*. **5-Button Dock** *(4 admin visual themes)*: Row 1 = **Counselling Help** (white), **Rank Predictor** (green); Row 2 = **College Space →** (purple), **Video Guides** (red, smooth-scrolls to Video Library), **Notice Board ↗** (blue, with red badge count). **Small icon below dock:** Minimal red-hover **YouTube** icon link. | Introduce the platform, establish mentor credibility, and route visitors to core tools | Appears **first** (`order-1`). Institution name and `"356K+ YouTube views"` hide below 640px. Dock buttons show 2 per row, with **Notice Board** spanning full width on Row 3 (**Verified / Inferred**). | Occupies left 7 of 12 columns, top-aligned with the right Snapshot card. Dock buttons arrange into 2 crisp horizontal rows (`2` on Row 1, `3` on Row 2) (**Verified / Inferred**). |
| 3 | **Hero — Platform & Channel Snapshot Card** | Frosted dark glass card *(admin can apply Christmas snow cap, Santa hat, gift boxes, ornaments, or custom color gradients with optional expiry)*. Header: YouTube logo + **"Platform & Channel Snapshot"** + **"338 published"** (desktop). Banner image for **Anand IISERwallah**, creator name **Ananda Jana**, large animated **"1.2K+"** subscriber counter + green arrow icon + **"356,672 total views"** (desktop). **Quick Access** (2 tiles, admin-customizable as cards or pills): Default Tile 1 = **"IN-HUNT"** (`See open internships`, red badge count -> Internship Hunt); Default Tile 2 = **"College Space"** (`CSP · Workspace` rainbow wave card -> College Space). Bottom dark metallic button: Default **"Other Videos Archive (13)"** (opens modal) or admin-switchable **"Visit us on Telegram"**. | Showcase YouTube authority and offer two fast-access action tiles | Placed **second** (`order-2`), stacked cleanly below the left hero column as a compact glass card; omits total published count and `"356,672 total views"` line (**Verified**). | Sits in the top-right 5 columns aligned horizontally with the hero eyebrow (**Verified / Inferred**). |
| 4 | **Hero — Lifetime KPI Strip** | 3 proof cards with 3:2 cartoon illustrations (classroom, cheering graduate, golden star badge): **1.** `"35+"` (**Students Mentored under NSICGP** — `"Guided in 2026 via checklists & preference PDFs · 1,000+ students mentored through YouTube"`), **2.** `"20+"` (**Into Dream IISERs** — `"Season 1 admits + free College Space tools for 10 degree paths"`), **3.** `"356,672"` (**Cumulative YouTube Views** — `"224,810 via Shorts (63% of views) · 6,935 via Live Q&A"`). Footnote below: `"Verified lifetime YouTube & NSICGP snapshot... Content mix: 152 Shorts · 141 Videos · 12 Live Streams · 21 Posts · 12 Other"`. | Reinforce quantitative proof of mentoring outcomes and reach | Below 640px, shows a `"Mentorship & Reach · Verified Snapshot"` sub-header and stacks 3 horizontal list-style cards (thumbnail on left, stat on right). At 640px+, switches to 3-column grid (**Verified**). | Full-width 3-column grid of vertical cards (`sm:grid-cols-3`) inside the hero bottom band (**Verified**). |
| 5 | **Scrolling Notice Ribbon** | Full-width stark white marquee bar with black borders scrolling continuously right-to-left (`hover` or focus pauses). Shows live active notice titles (or fallback `"Notice Board · Latest IISER, IAT & NEST announcements"`). Every segment is a button opening **Notice Board**. | Surface live deadlines and alerts across the full width | Compact `38px` high strip; segments `240px` wide (**Verified / Inferred**). | `42px` high strip; segments `280px` wide (**Verified**). |
| 6 | **Tools & Programs Grid** | Heading: **"Explore IATX Edge™ Tools & Programs"** + sub-text + virtual classroom illustration (desktop/tablet). 5 rectangular gradient cards with 16:9 artwork, title, tag, subline, short description, and full-width white action button: **1. Counselling & NSICGP Guide** (`Free · ₹139` dynamic price -> Counselling), **2. Free vs. Paid Guide** (`Compare` -> Subscription), **3. Institutes Directory** (`100% Free` -> Institutes), **4. College Space** (`100% Free` -> College Space), **5. IAT Rank Predictor** (`100% Free` -> Rank Predictor). | Present the 5 main product destinations side by side | Classroom sticker hidden below 768px. Stacks 1-column on phones (`360px`–`639px`), 2-column on small tablets (`640px`–`1023px`, leaving card #5 as a lone orphan row) (**Verified / Inferred**). | All 5 cards sit in a single 5-column horizontal row (`1024px`+) (**Verified / Inferred**). |
| 7 | **Two Student Journeys** | Label: `"Inside the Website · Not Just YouTube"`. Heading: **"Built for Two Student Journeys on IATX Edge™"** + duplicate golden star illustration. 2 large halftone cards: **Track 01 (Purple):** `"For IAT, NEST & IISER Aspirants"` (mentions free checklists, NSICGP hardcoded at `"₹139; counselling begins 7 June 2027"`, 12-Institute Directory; buttons: **NSICGP Counselling**, **Browse 12 Institutes**). **Track 02 (Silver):** `"For College Students (BS-MS & B.Tech)"` (mentions 10 Degree Workspaces, built-in SGPA & CGPA calculator; buttons: **Open Free College Space**, **Free vs. Paid Guide**). | Segment visitors cleanly into pre-college aspirants vs. current undergrads | Stacked 1-column (`1 col`) on phones and 768px tablets (**Verified**). | Side-by-side 2-column split (`lg:grid-cols-2`) (**Verified**). |
| 8 | **YouTube Content Pillars & Formats** | Label: `"Visit Us on YouTube · Anand IISERwallah"`. Heading: **"What You Get on Our YouTube Channel"** + educator whiteboard photo. **Top Row (3 cards):** **IISER, IAT & NEST Strategy**, **Campus Life & Student Reality**, **Data Science, DSA & Projects** — each displays decorative Bookmark icon, title + clickable arrow, 3 key stats, 3 decorative pagination dots, footer label, and **"View"** button (filters & scrolls to Video Library). **Bottom Row (3 cards):** **YouTube Shorts** (`224,810 views`, `63%` progress bar), **Long-Form Videos** (`2,192.7h watch time`, `68%`), **Live Streams** (`6,935 views`, `12 Streams`) — each also clickable to filter/scroll to Video Library. | Explain the creator's free video library by topic and format | Top 3 pillar cards stack vertically (`<1024px`); bottom 3 format cards stack below 768px and go 3-across at 768px+ (**Verified / Inferred**). | Two neat 3-column rows (`lg:grid-cols-3` and `md:grid-cols-3`) (**Verified**). |
| 9 | **Essential Student Video Guides (Video Library)** | Heading: **"Essential Student Video Guides"** + **Sort by** dropdown (`Most Viewed`, `Most Helpful / Retention`, `Title A–Z`). Horizontal-scroll filter bars: **4 Pillar buttons** (`All Pillars`, `Admissions & Exams`, `Campus Life`, `Data Science & DSA`) + **7 Topic chips** (`All Topics`, `IAT & NEST`, `Prep Strategy`, `IISER Campus Life`, `Placements & Careers`, `DSA & Python`, `Data Science & AI`) + Reset button when active. **01 Long-Form Videos:** 6 of 20 cards shown initially (expandable via **"Other Videos (14 more)"**), linking externally to YouTube. **02 YouTube Shorts:** 14 compact horizontal cards with side thumbnails. **More Videos & Direct Links:** Expandable text-only drawer (**"Show Other Videos (13)"**) + **"Open Full Archive"** modal button. | Let visitors filter, sort, and watch curated prep, campus, and coding videos | Horizontal swipeable filter rows; 1-column video cards on small phones, 2 columns on 640px–768px tablets (**Verified / Inferred**). | 3-column grid for both Long-Form Videos and Shorts (**Verified**). |
| 10 | **Student & Family Community (Audience Stats)** | Heading: **"Student & Family Community"**. **Top Row (2 cards):** **Audience Location** (`India 96.5%`, `344,022 views`, US/UK/Nepal/Brazil + Likes `5,340`, Comments `2,045`, Shares `1,121`) and **Student & Parent Mix** (`18–24 years 37%`, `35–54 years 45%`, `Male 66% / Female 34%`). **Bottom Row (3 cards):** 2 **"How IATX Edge™ Helps"** summary cards + **"Recent Channel Pulse"** (`Last 28 Days (Nov 23 – Dec 20, 2026)`, `2,550 Views`, `13h Watch hrs`, `14,983 Impr.`). | Show who follows the channel (aspirants and parents) and recent channel activity | Stacked 1-column across all cards below 1024px (**Verified / Inferred**). | 2-column top row, 3-column bottom row (**Verified**). |
| 11 | **Common Student Searches** | Heading: **"What Students Search & Ask Most"** + `"134,848 Search views"` + `"991.4h watch hours"` + duplicate studying-student illustration. Ranked table of top 12 (expandable to 25) historical search queries (`01 iiser result 2026 — 2,699` down to `25 iat result date 2026 — 513`) with green/white bars, **"Show all 25 search terms"** toggle, and 3 bottom columns of keyword lists (**Admissions & Subject Prep**, **Campus & Student Life**, **Tech & Data Science**). | Demonstrate organic search demand and topical coverage | Stacked 1-column search query rows on phones; 2-column at 768px (**Verified / Inferred**). | 3-column search table grid + 3-column keyword clusters below (**Verified**). |
| 12 | **Contact & Footer** | Rounded dark card: **"Need Guidance or Have a Question?"** + `"356K+ views"` + student/counsellor illustration + **Ask / Contact Us** (`mailto`), **Visit Channel on YouTube**, **Send Enquiry** (opens inline Name/Email/Message form), **Give Feedback** (opens inline Category/Message form). Quiet footer line below: brand mark + 7 page links (**Home**, **Counselling Help**, **Institutes**, **Internship Hunt**, **Notice Board**, **College Space**, **Subscription**). | Offer direct email/support submission and secondary navigation | Actions stack full-width; `Send Enquiry` and `Give Feedback` sit side-by-side at 360px+ (stacked <360px). Footer links wrap cleanly (**Verified / Inferred**). | 3-part horizontal card layout (text left, illustration center, stacked buttons right) + single-row footer links (**Verified**). |
| 13 | **Overlays, Popups & Role-Specific UI** | **1. Popup Ad Modal** *(Admin-activated; off by default)*: Appears 2s after scroll (>30px) or ~4.5s idle; 3 templates (YouTube video, Counselling Season 2 `₹139`, Feature Launch) with 15s inactivity auto-close bar. **2. Analytics Consent Banner**: Fixed bottom card (`"Privacy-friendly analytics"`, `Decline` / `Allow`) until visitor chooses. **3. Other Videos Modal**: Triggered from Snapshot button or Video Library button. **4. Signed-in Student Toast**: Red top alert (`"[N] Resource(s) Shared With You"`) visible for 3.2s when signed-in students have assigned resources. | Capture attention for priority campaigns, log privacy consent, and alert signed-in students | Consent banner spans almost full width (`bottom-4 left-4 right-4`) above bottom content; archive modal slides up from bottom (`rounded-t-2xl`) (**Verified / Inferred**). | Consent banner docks neatly at bottom-right (`max-w-sm`); modals center cleanly (**Verified**). |

---

## Part 2: First Impression (First 5 Seconds, No Scrolling)

### Mobile (360px & 414px, 768px Tablet) — *Inferred layout from Verified elements*
1. **What is visible without scrolling:**
   - Top bar (`68px`): Brand logo (**IATX Edge™ · By Anand IISERwallah**) + Menu icon (at 768px, also **Sign in** and **Free Hub**).
   - Eyebrow line, Headline (**"From IAT/NEST to college life, one student hub."**), inline **"Open Rank Predictor →"** pill, 7 IISER logos, supporting line, proof stats (`35+ mentored`, `20+ admitted`, `Free 10-degree hub`), the **Snowy Christmas Clocktower sticker**, and most/all of the **5-button dock**.
   - Bottom fixed **Privacy-friendly analytics** card overlaps the bottom ~110px of the screen on first visit!
2. **Can a first-time visitor tell what it is, who it is for, and what to do next?**
   - **Mostly yes on what/who:** `"From IAT/NEST to college life, one student hub."` plus `"All 7 IISERs"` and `"35+ mentored... 20+ admitted into 7 IISERs"` tell an aspirant right away this is an IISER/IAT/NEST guidance hub (**Verified**).
   - **Confused on what to do next:** Within the first screen, the visitor sees **six buttons** (one white pill inside the headline + five colored buttons in the dock) plus 7 clickable institute logos—and the **Analytics consent banner** competing at the bottom (**Verified / Inferred**).
3. **Is there one clear primary action? Does it compete?**
   - **No single primary action.** Both **"Open Rank Predictor →"** (inside the H1) and **"Counselling Help"** (Button #1 in the dock) use bright solid white backgrounds, and **"Rank Predictor"** appears *twice* in two different styles right next to each other (**Verified**).
4. **Identity & trust:**
   - The **IATX Edge™** logo, creator face, **"By Anand IISERwallah"**, and 7 real IISER logos feel authentic and personal (**Verified**). However, the large **Snowy Christmas Clocktower** cartoon sitting on top of the dark button dock slightly shifts the mood toward a seasonal personal project rather than a crisp, year-round admissions workspace (**Inferred**).
5. **What makes a student hesitate or leave?**
   - Decision paralysis from 6 competing hero buttons + bottom analytics popup + wondering why there is a snowy clocktower sticker in the middle of an exam/counselling hub (**Inferred**).

### Desktop (1280px+) — *Inferred layout from Verified elements*
1. **What is visible without scrolling:**
   - Top bar with 7 nav links + **Sign in** + **Free Hub**.
   - Top-aligned 2-column hero: Left column (Eyebrow, Headline + **Open Rank Predictor →**, 7 IISER logos, Sub-text, Proof stats, Building sticker, 5-button dock); Right column (**Platform & Channel Snapshot** card showing **Anand IISERwallah**, **1.2K+** subscribers, **IN-HUNT** & **College Space** tiles, **Other Videos Archive** button). On taller viewports, the top edge of the 3 KPI cards or white Notice Ribbon may peek at the bottom; Analytics banner docks at bottom-right (**Verified / Inferred**).
2. **Can a first-time visitor tell what it is, who it is for, and what to do next?**
   - Yes on topic, though the visual weight is split: the right 40% of the screen (**Platform & Channel Snapshot** featuring YouTube branding, subscriber count, and "Other Videos Archive") makes the page feel half **YouTube creator portfolio**, half **student counselling tool** (**Verified / Inferred**).
3. **Is there one clear primary action? Does it compete?**
   - **No.** On a 1280px screen, a first-time visitor sees **11 distinct clickable cards/buttons** above the fold: **Free Hub** (header white pill), **Open Rank Predictor →** (headline white pill), **Counselling Help** (dock white button), 4 other dock buttons, **IN-HUNT**, **College Space**, **Other Videos Archive**, and **Allow/Decline** analytics (**Verified**).
4. **Identity & trust:**
   - Crisp dark obsidian aesthetic, verifiable IISER TVM credentials, and real season-1 numbers (`35+ mentored`, `20+ admitted`) build confidence (**Verified**). Yet having **"College Space"** in the center nav, **"Free Hub"** as the top-right header CTA, and **"College Space"** as a dock button AND right-side quick tile repeats one feature 4 times while omitting **College Decider** completely (**Verified**).
5. **What makes a student hesitate or leave?**
   - Too many equal-weight choices ("Should I click Rank Predictor, Counselling Help, Free Hub, IN-HUNT, or Watch Videos?"), plus the default winter/Christmas building sticker looking out of season outside December (**Inferred**).

---

## Part 3: Scroll Journey

1. **Does the scroll story work? Where does it break?**
   - **Mobile & Desktop:** Sections 1–3 tell a logical story: **Hero (Who & Core Tools) → Notice Ribbon (What's Urgent) → Tools & Programs (5 Core Offerings) → Two Student Journeys (Pre-College vs. College)** (**Verified**).
   - **Where the story breaks:** Immediately after **Two Student Journeys**, Sections 4–7 (**YouTube Content Pillars → Video Library → Audience Location/Age/Gender/28-Day Views → Common Student Searches**) turn the website into a long **YouTube channel analytics showcase**. An anxious student looking for 2027 admission guidance does not need to see `"Male 66% / Female 34%"` or `"Last 28 Days (Nov 23 – Dec 20, 2026): 2,550 Views"` before reaching the Contact/Help card (**Inferred**).

2. **What the visitor learns & next step offered at each section:**
   - **Hero:** Learns this is Anand IISERwallah's IISER hub (`35+ mentored`); offered Rank Predictor, Counselling, College Space, Video Guides, Notice Board, IN-HUNT, Video Archive (**Verified**).
   - **Notice Ribbon:** Learns live/latest announcements; clicking opens Notice Board (**Verified**).
   - **Tools & Programs:** Learns the 5 main features (`Counselling & NSICGP`, `Free vs. Paid`, `Institutes`, `College Space`, `Rank Predictor`); each card opens its dedicated page (**Verified**).
   - **Two Student Journeys:** Learns whether to use Track 01 (Aspirants) or Track 02 (College Students); offered buttons to Counselling, Institutes, College Space, Subscription (**Verified**).
   - **Content Pillars & Formats:** Learns what the YouTube channel covers; clicking **View** scrolls down to the Video Library (**Verified**).
   - **Video Library:** Learns specific exam/campus/coding lessons across 20 Long-Form + 14 Shorts + 13 Archived videos; clicking any card leaves the site for YouTube (**Verified**).
   - **Community / Audience Stats:** Learns channel demographics (96.5% India, 45% ages 35–54 parents) and recent 28-day channel metrics; **no next-step button offered** (**Verified**).
   - **Common Student Searches:** Learns 25 historical YouTube search keywords and view counts; **no links or tools offered** (**Verified**).
   - **Contact & Footer:** Learns how to ask a question or give feedback; offered email, YouTube, inline Enquiry/Feedback forms, and 7 page links (**Verified**).

3. **Does a visitor see every key feature or are some hidden/buried?**
   - **Easily visible:** Counselling Help, Rank Predictor, College Space, Notice Board, Institutes Directory, Subscription (`Free vs. Paid`), Video Library (**Verified**).
   - **Partially hidden on desktop / buried on mobile:** **Internship Hunt** appears in the header menu and as `"IN-HUNT"` inside the Snapshot card (pushed below Hero on mobile), and is missing from **Tools & Programs** (**Verified**).
   - **Completely hidden by default:** **College Decider** does not appear in the default Navbar, Hero dock, Snapshot Quick Access, Tools & Programs, Two Student Journeys, or Footer! Unless an admin switches a nav slot or quick tile, a home-page visitor never learns College Decider exists (**Verified**).

4. **What is repeated, unnecessary, or in the wrong place?**
   - **Repeated:** `Rank Predictor` appears twice inside the Hero (`Open Rank Predictor` in H1 + `Rank Predictor` in dock); `College Space` / `Free Hub` appears 3 times before scrolling (Nav link, Header button, Hero dock, Snapshot tile) and 2 more times while scrolling; `"Season 2 advance booking is open at ₹139. Counselling begins 7 June 2027"` repeats across Tools & Programs and Track 01; the **Golden Star** illustration repeats in Hero KPI #3 and Track 01/02 header; the **Studying Student** illustration repeats in the College Space card and Common Student Searches header (**Verified**).
   - **Wrong place / unnecessary for students:** Audience gender/age charts (`AudienceSection`) and non-clickable historical search tables (`SearchSeoSection`) are creator/SEO artifacts sitting in the lower half of the student home page (**Inferred**).

5. **Page length & density (Mobile vs. Desktop):**
   - **Mobile:** Very long (**Inferred** — 8 major full-width stacked bands, 34 expanded/default video cards, 12 search query rows, 6 YouTube pillar/format cards, 6 demographic/pulse cards). Feels **too dense** in the Hero (6 buttons + card + 3 KPIs) and **too long** across Sections 4–7 (**Inferred**).
   - **Desktop:** Better rhythm due to multi-column grids, though **Tools & Programs** squeezes 5 narrow cards into 1 row while **Two Student Journeys** uses only 2 wide cards, and Sections 6–7 feel stretched out with static data (**Inferred**).

6. **End of the page:**
   - The **Contact Card** is genuinely helpful (direct email, inline Enquiry and Feedback forms). However, the bottom **Footer Links** omit **Rank Predictor**, **College Decider**, and **My Account**—forcing a visitor at the bottom to scroll back up or open the mobile menu to reach the two signature interactive tools (**Verified**).

---

## Part 4: Scorecard

| Criterion | Mobile (1–5) | Mobile Evidence | Desktop (1–5) | Desktop Evidence |
| :--- | :---: | :--- | :---: | :--- |
| **1. Clarity of purpose & value prop** | 3 | Headline + 7 IISER logos state purpose clearly, but "IN-HUNT", "CSP", and 6 hero buttons muddy the main message (**Verified / Inferred**). | 3 | Clear left-column positioning, diluted by right-hand YouTube channel card taking ~40% of opening width (**Verified / Inferred**). |
| **2. Headline & copy quality** | 4 | Specific, benefit-led student copy (`"Practical student guides..."`, `"35+ mentored"`), though `"2025"`/`"2026"` labels linger (**Verified**). | 4 | Same strong student-focused framing; Track 01 copy is slightly verbose and hardcodes `"₹139"` (**Verified**). |
| **3. Visual hierarchy** | 2 | White pill inside H1 clashes with white "Counselling Help" button below; building sticker sits prominently in the center of attention (**Verified / Inferred**). | 2 | 11 interactive elements + huge subscriber number (`1.2K+`) compete equally above the fold (**Verified / Inferred**). |
| **4. Layout & spacing** | 3 | Tight vertical rhythm in Hero; at 768px tablet the 5-card Tools grid leaves an awkward single orphan card on row 3 (**Inferred**). | 3 | Top-aligned 2-column hero works well, but 5 narrow cards in Tools & Programs feel tight between 1024px–1200px (**Inferred**). |
| **5. Cards & tiles** | 3 | Consistent dark cards overall, yet Hero KPI cards switch to compact rows cleanly while Tools & Programs stack 5 tall boxes (**Verified / Inferred**). | 3 | Track cards and Pillar cards reuse identical halftone templates, making distinct sections look repetitive (**Verified**). |
| **6. Typography** | 4 | Strong display/sans/mono pairing and tabular numerals (`tabular-nums`) keep stats crisp and scannable (**Verified**). | 4 | Clean hierarchy (`clamp` H1 sizing, clear subheadings), with slight truncation risk on narrow 5-column product card headers (**Verified / Inferred**). |
| **7. Colour & contrast** | 4 | High-contrast white/emerald/zinc on pitch dark `#09090B` background reads comfortably; blue/purple/red dock badges are distinguishable (**Verified**). | 4 | Consistent dark editorial palette; small muted grey micro-labels (`zinc-500` on `#09090B`) approach low contrast (**Verified / Inferred**). |
| **8. Imagery, icons & video** | 3 | Real creator portrait, IISER logos, and YouTube thumbnails add authenticity; however, two cartoon stickers repeat twice and default clocktower has Christmas snow (**Verified**). | 3 | Virtual classroom & counsellor stickers add warmth, but duplicated illustrations across sections cheapen variety (**Verified**). |
| **9. Calls to action (CTAs)** | 2 | Duplicate "Rank Predictor" CTAs in H1 and dock; some dock buttons have arrows and others don't; static bookmark icons look clickable (**Verified**). | 2 | Too many white primary buttons visible simultaneously (`Free Hub`, `Open Rank Predictor`, `Counselling Help`) (**Verified**). |
| **10. Navigation & findability** | 3 | Menu drawer exposes all 7 nav routes clearly, but hides header on scroll >36px and omits **College Decider** completely from default view (**Verified**). | 3 | Top pill nav is clean, yet repeats `College Space` / `Free Hub`, omits `College Decider`, and footer omits `Rank Predictor` & `Account` (**Verified**). |
| **11. Trust & credibility** | 4 | Honest Season 1 figures (`35+ mentored`, `20+ admitted`), real IISER logos, and creator identity at IISER TVM feel genuine (**Verified**). | 4 | Strong founder credibility, slightly undercut by revealing low recent 28-day views (`2,550`) and 28-view coding videos (**Verified / Inferred**). |
| **12. Identity & brand personality** | 3 | Feels like a personal YouTube creator hub with useful tools bolted on rather than one cohesive admissions brand (**Inferred**). | 3 | Same split personality between "Anand IISERwallah YouTube Analytics" and "IATX Edge Student Platform" (**Inferred**). |
| **13. Mobile usability** | 3 | 44px+ tap targets and horizontal swipe filter chips work well, but disappearing header, bottom analytics banner, and long page hurt ergonomics (**Verified / Inferred**). | N/A | *(Evaluated for Mobile)* |
| **14. Desktop use of space** | N/A | *(Evaluated for Desktop)* | 3 | Good 1280px container (`max-w-[1280px]`), but 5-column Tools grid crowds cards while lower analytics grids stretch content unnecessarily (**Inferred**). |
| **15. Accessibility** | 3 | Good `aria-label`, `role="dialog"`, Escape-key modal support, and `prefers-reduced-motion` handling; marquee movement and tiny footer text need care (**Verified**). | 3 | Keyboard focus outlines present on most buttons; low-contrast `zinc-500` text and auto-closing 15s popup modal pose barriers (**Verified / Inferred**). |
| **16. Perceived speed** | 4 | Text and local UI load quickly; lazy-loaded illustrations and thumbnail fallbacks prevent broken boxes (**Verified / Inferred**). | 4 | Clean structure, though initial render loads several remote config documents plus 34+ YouTube thumbnails below (**Inferred**). |
| **17. Seasonal & live content** | 4 | Live Notice Ribbon and admin Peak Counselling toggles are strong capabilities; default snow sticker and `"2025/2026"` video tags look dated (**Verified**). | 4 | Same strong operational agility; popup ad auto-trigger (2s on scroll) can interrupt reading if enabled (**Verified / Inferred**). |
| **18. Emotional appeal** | 3 | Warm creator tone and free-tool generosity feel encouraging, but button clutter and heavy analytics create visual noise (**Inferred**). | 3 | Calm dark palette helps, yet the second half of the page reads like a pitch deck rather than reassuring student guidance (**Inferred**). |
| **TOTAL** | **55 / 85** *(17 scored criteria)* | **Three Weakest (Mobile):** Visual Hierarchy (2), Calls to Action (2), Mobile Usability / Navigation / Identity (3) | **55 / 85** *(17 scored criteria)* | **Three Weakest (Desktop):** Visual Hierarchy (2), Calls to Action (2), Navigation & Findability / Identity (3) |

---

## Part 5: Problems Found

| Rank | Element | Device | What Visitor Experiences | Why It Hurts | Severity | Certainty |
| :---: | :--- | :--- | :--- | :--- | :---: | :---: |
| 1 | **Hero Headline + 5-Button Dock** | Both | Sees **"Open Rank Predictor →"** (white pill inside H1), **"Counselling Help"** (white button in dock), AND **"Rank Predictor"** (green button directly underneath), plus 4 other buttons and 7 logo links all above the fold. | Violates single primary action; visitors pause wondering why Rank Predictor has two different buttons inches apart and which white button is "main". | **High** | **Verified** |
| 2 | **College Decider Omission** | Both | Scans the entire default Home Page (Hero, Navbar, Snapshot tiles, Tools & Programs, Two Journeys, Footer) and sees **zero mention or link** to **College Decider**. | One of the platform's highest-value interactive workflows is completely invisible to visitors unless an admin manually alters navigation settings. | **High** | **Verified** |
| 3 | **Audience & Search Analytics Sections** | Both | Scrolls past helpful tools into a dashboard showing `"Male 66% / Female 34%"`, `"Last 28 Days: 2,550 Views"`, `"Why It Converts"` copy, and 25 unclickable past YouTube search terms (`2025`/`2026`). | Feels like an internal creator/sponsor pitch deck, reveals low off-peak view counts (`2,550`), and dead-ends students without links or CTAs. | **High** | **Inferred** |
| 4 | **Default Hero Building Sticker & Mixed Years** | Both | Sees a **Snowy Christmas Clocktower** sticker above the Hero buttons, `"Guided in 2026"`, `"Last 28 Days (Nov 23 – Dec 20, 2026)"`, alongside `"2027"` counselling and `#iat2025` / `#iat2026` video titles. | Makes the product feel seasonally stuck or inconsistently updated instead of an always-current 2027 admissions hub. | **Medium** | **Verified** |
| 5 | **5-Card "Tools & Programs" Grid Sizing** | Tablet & Desktop | On 768px tablets (`2 columns`), the 5th card (**IAT Rank Predictor**) sits alone on row 3 leaving a blank half-row. On 1024px–1200px laptops (`5 columns`), cards squeeze narrow, stacking `title` beside `Free · ₹139`. | Creates awkward orphan whitespace on tablets and cramped text wrapping on smaller laptops. | **Medium** | **Inferred** |
| 6 | **Mobile Sticky Header Collapse + Fixed Consent Banner** | Mobile | After scrolling just 36px down, the mobile brand header vanishes leaving a floating Menu circle in the top-right, while the fixed bottom **Analytics Consent Banner** covers content until clicked. | Visitors lose orientation (no back-to-top brand anchor while scrolling) and lose ~25% of mobile viewport height to the bottom banner + top button. | **Medium** | **Verified / Inferred** |
| 7 | **Duplicate Navigation (`College Space` vs `Free Hub`) & Missing Footer Links** | Desktop / Both | Desktop header shows `"College Space"` in the center nav AND `"Free Hub"` as a bright white CTA pill next to Sign In—both go to the same page. Footer links omit **Rank Predictor**, **College Decider**, and **My Account**. | Wastes prime header real estate on a duplicate destination and strands visitors at the bottom of the page without links to interactive tools. | **Medium** | **Verified** |
| 8 | **Interactive Lookalikes (Bookmark Icons & Dots in Content Pillars)** | Both | Sees Bookmark icons and 3 pagination dots inside all 6 YouTube Pillar and Format cards, though clicking them does nothing (no bookmarking, no swipeable carousel). | Looks unfinished or broken when visitors tap the dots expecting slides or tap the bookmark expecting to save a guide. | **Medium** | **Verified** |
| 9 | **Hardcoded Price in "Two Student Journeys"** | Both | `Tools & Programs` updates NSICGP price dynamically, whereas **Track 01** hardcodes `"open at ₹139; counselling begins 7 June 2027"`. | If admin changes the Season 2 price, visitors see conflicting prices on the exact same home page! | **Medium** | **Verified** |
| 10 | **Duplicate Illustrations & Unexplained Acronyms** | Both | **Golden Star** illustration appears twice; **Studying Student** appears twice; `"IN-HUNT"` and `"CSP · Workspace"` rely on internal acronyms without instant plain-English context in the Snapshot card. | Weakens visual polish and makes new visitors guess what `"IN-HUNT"` or `"CSP"` means before clicking. | **Low** | **Verified** |

---

## Part 6: Improvement Recommendations

### Targeted Recommendations

1. **Hero (Headline, Sub-headline & Single Primary Action)**
   - **What to change:** Remove the inline **"Open Rank Predictor →"** button from inside the H1 headline so the H1 reads cleanly as pure text; unify the dock buttons so **Counselling Help** (or **Predict Rank & Cutoffs**, depending on season) is the single bright primary action, with **Explore Free Tools** as one clear secondary button; replace the default Christmas clocktower sticker with the year-round **IISER Administrative Complex** illustration.
   - **Exact element:** Hero Headline, Hero 5-Button Dock, Hero Building Sticker.
   - **Mobile vs. Desktop difference:** On mobile, keep 2 main buttons side-by-side (`Primary` + `Secondary`) and compact secondary text links below instead of a tall 3-row dock; on desktop, keep the clean 2-column split while toning down YouTube vanity stats in the right card.
   - **Expected benefit:** Eliminates button competition and duplicate Rank Predictor triggers; improves 5-second comprehension.
   - **Effort:** Small | **Priority:** **Do first**

2. **Section Order & Scroll Story**
   - **What to change:** Reorder and tighten into a crisp 5-part student story: **1. Hero → 2. Live Notice Ribbon → 3. Interactive Tools & Programs (including College Decider & Internship Hunt) → 4. Two Student Journeys (Pre-College vs. In-College) → 5. Selected Video Guides + Contact/Footer**. Move or condense **Audience Demographics** and **Common Search Queries** off the student home page (or turn Search Queries into clickable FAQ/tool deep-links).
   - **Exact element:** Audience Section & Search Terms Section.
   - **Mobile vs. Desktop difference:** Cuts mobile scroll length by ~35–40%, preventing fatigue before reaching the Contact & Enquiry section.
   - **Expected benefit:** Keeps anxious students and parents focused on action and clarity rather than YouTube channel analytics.
   - **Effort:** Medium | **Priority:** **Do first**

3. **Feature Presentation (5-Second Understanding + Surfacing College Decider)**
   - **What to change:** Add **College Decider** directly into **Tools & Programs** alongside **Rank Predictor**, **NSICGP Counselling**, **Institutes Directory**, **College Space**, and **Internship Hunt** (6 balanced cards instead of 5!), and rename `"IN-HUNT"` / `"CSP"` in the Snapshot tiles to plain English (`"Research Internships"`, `"College Space"`).
   - **Exact element:** Tools & Programs grid & Snapshot Quick Access tiles.
   - **Mobile vs. Desktop difference:** A 6-card set forms **3 clean rows of 2** on 768px tablets (zero orphan card!) and **2 clean rows of 3** on 1280px+ desktops (fixing the cramped 5-column squeeze!).
   - **Expected benefit:** Every core feature is discoverable in 5 seconds with balanced grids across every screen size.
   - **Effort:** Small | **Priority:** **Do first**

4. **Cards, Tiles & Interactive Polish**
   - **What to change:** Remove the static **Bookmark** icons and **3 pagination dots** from the YouTube Pillar & Format cards (or wire the dots to real slides), enforce a 2-line limit on card descriptions, and use the single dynamic price setting inside Track 01 so prices never conflict.
   - **Exact element:** Content Pillars cards, Format cards, Track 01 card.
   - **Mobile vs. Desktop difference:** Shorter, cleaner cards prevent tall vertical stacking on 360px phones.
   - **Expected benefit:** Removes fake UI affordances and guarantees price consistency.
   - **Effort:** Small | **Priority:** **Do next**

5. **Proof & Trust (True Facts Only)**
   - **What to change:** Keep the proven Season 1 outcomes (**35+ mentored in NSICGP**, **20+ admitted across 7 IISERs**), official IISER links, and creator credentials (**Ananda Jana · IISER Thiruvananthapuram**) front and center; hide low off-peak 28-day view numbers (`2,550`) and 28-view coding cards from prominent showcase defaults.
   - **Exact element:** Hero proof line, Recent Channel Pulse card, Video Library default sort/visibility.
   - **Mobile vs. Desktop difference:** Highlight the 3 KPI proof cards slightly higher on mobile (right below Hero actions, before or paired compactly with Snapshot).
   - **Expected benefit:** Builds authentic student/parent confidence without self-sabotaging vanity numbers.
   - **Effort:** Small | **Priority:** **Do next**

6. **Distinct Identity & Fresh Imagery**
   - **What to change:** Replace duplicate illustrations (swap the duplicate Golden Star in Track 01/02 and the duplicate Studying Student in Search section with distinct visuals or remove them), standardize all copy references to the **2027 admission cycle**, and align the Snapshot card around **"Student Hub Snapshot"** rather than pure YouTube metrics.
   - **Exact element:** Hero Snapshot Card, Two Journeys header image, Search section header image.
   - **Mobile vs. Desktop difference:** Keep illustrations crisp and non-repetitive on desktop; omit decorative stickers on 360px phones where vertical space matters.
   - **Expected benefit:** Elevates brand maturity from "YouTube channel companion" to an authoritative science admissions portal.
   - **Effort:** Medium | **Priority:** **Later**

7. **Mobile Ergonomics**
   - **What to change:** Keep a slim sticky bar (logo icon + brand name + Menu button) visible when scrolling on mobile instead of disappearing at 36px, make the **Analytics Consent Banner** a single compact 1-line slim bottom bar on mobile, and allow horizontal swipeable card strips for Video Guides on small screens.
   - **Exact element:** Mobile Navbar, Analytics Consent Banner, Video Library grid.
   - **Mobile vs. Desktop difference:** Strictly mobile (`<768px`) adjustments; desktop remains unchanged.
   - **Expected benefit:** Improves navigation safety, frees bottom viewport space, and reduces endless thumb scrolling.
   - **Effort:** Medium | **Priority:** **Do next**

8. **Desktop Space & Navigation Symmetry**
   - **What to change:** Differentiate the top-right header CTA (**"Free Hub"**) from the center **"College Space"** link—either remove the duplicate center link or point the top-right CTA to **Rank Predictor** / **Get Started**; add **Rank Predictor**, **College Decider**, and **My Account** links to the Footer.
   - **Exact element:** Desktop Navbar & Page Footer links.
   - **Mobile vs. Desktop difference:** Desktop header gains a distinct high-intent action; both devices gain full tool navigation in the footer.
   - **Expected benefit:** Eliminates redundant links and gives bottom-of-page readers an instant next step.
   - **Effort:** Small | **Priority:** **Do first**

9. **Free vs. Paid Clarity**
   - **What to change:** Add a concise 2-line comparison strip or badge callout directly inside Track 01 / Tools & Programs clearly stating: **100% Free Forever** (Rank Predictor, College Decider, 12-Institute Directory, Checklists, College Space) vs. **Paid NSICGP Guide** (Personalized preference PDF + private mentor groups).
   - **Exact element:** Tools & Programs subtitle & Track 01 card.
   - **Mobile vs. Desktop difference:** Clear scannable tag badges on both devices.
   - **Expected benefit:** Reassures skeptical students and parents immediately that core tools are genuinely free—reducing hesitation before clicking.
   - **Effort:** Small | **Priority:** **Do next**

10. **Seasonal Mode Alignment (Pre / Peak / Post Counselling)**
    - **What to change:** Synchronize Home Hero mode, Snapshot Quick Access tiles, Notice Ribbon, and Popup Ads into three clear seasonal presets: **Pre-Exam** (Hero primary = *Rank Predictor*, Tile 1 = *Institutes*), **Peak Counselling** (Hero primary = *Join Live Counselling / College Decider*, Tile 1 = *Counselling Live*, Notice Ribbon pinned to round dates), and **Post-Admission** (Hero primary = *College Space*, Tile 1 = *Internship Hunt*).
    - **Exact element:** Hero headline/dock, Snapshot tiles, Notice Ribbon, Popup Modal.
    - **Mobile vs. Desktop difference:** Same logical priority across both devices.
    - **Expected benefit:** Ensures the home page always highlights the single highest-value job for that time of year.
    - **Effort:** Medium | **Priority:** **Later**

11. **Accessibility & Speed Quick Wins**
    - **What to change:** Darken `zinc-500` micro-labels to `zinc-400` for stronger contrast against dark backgrounds; pause or disable the 15-second auto-dismiss countdown on the Popup Ad Modal if a visitor is reading or using a keyboard; ensure every search keyword or notice item has clear focus states.
    - **Exact element:** Muted labels across Hero/Videos/Footer, Popup Ad Modal timer.
    - **Mobile vs. Desktop difference:** Benefits keyboard, screen-reader, and outdoor mobile readers equally.
    - **Effort:** Small | **Priority:** **Do next**

### Top 10 Changes in Order
1. Remove duplicate **Rank Predictor** button from inside the H1 headline and establish 1 primary + 1 secondary Hero CTA.
2. Add **College Decider** (and **Internship Hunt**) to **Tools & Programs** to form a balanced 6-card grid (`2 cols` tablet, `3 cols` desktop).
3. Replace the default Snowy Christmas Clocktower sticker with the year-round IISER sticker.
4. Remove duplicate **"College Space" / "Free Hub"** header overlap and add **Rank Predictor**, **College Decider**, and **My Account** to the Footer.
5. Make Track 01's price label dynamic so it can never disagree with Tools & Programs.
6. Remove fake static **Bookmark** icons and **3-dot pagination indicators** from YouTube Pillar & Format cards.
7. Move or remove **Audience Demographics** and unclickable **Common Student Searches** from the student home page flow (or link search terms to tools).
8. Keep a slim sticky mobile header bar visible on scroll instead of disappearing at 36px, and shrink the mobile Analytics Consent banner.
9. Rename `"IN-HUNT"` / `"CSP"` in Snapshot Quick Access to clear plain-English labels (`Research Internships`, `College Space`).
10. Swap out duplicated cartoon stickers (Golden Star and Studying Student) and hide low-view video outliers from the initial Home grid.

### Quick Wins Under One Hour
- Remove the inline `"Open Rank Predictor →"` button from the H1 headline.
- Change default hero building sticker from Christmas Clocktower to IISER Administrative Complex.
- Remove the static Bookmark icons and 3 dots from Content Pillar/Format cards.
- Update Track 01 hardcoded `"₹139"` text to match the live dynamic price.
- Add **Rank Predictor**, **College Decider**, and **My Account** buttons to the Footer.
- Rename `"IN-HUNT"` and `"CSP · Workspace"` default tile labels to `"Internships"` and `"College Space"`.

### Suggested Hero Copy Options (True Claims Only)
* **Headline Options:**
  1. *"Your Complete Guide to IAT, NEST & IISER Admissions"*
  2. *"From IAT Preparation to IISER Campus Life — In One Place"*
  3. *"Clear IISER Admissions, Rank Prediction & College Guidance"*
* **Sub-headline Options:**
  1. *"Predict your IAT rank, compare all 7 IISERs and 12 research institutes, and plan your counselling preferences — guided by 35+ Season 1 mentees and 20+ IISER admits."*
  2. *"Free tools for IAT/NEST aspirants and college undergraduates, built by Anand IISERwallah (IISER Thiruvananthapuram)."*
  3. *"Check target marks, explore 10 degree roadmaps, and get structured counselling checklists for the 2027 admission season."*
* **Primary + Secondary Button Pairs:**
  1. Primary: **Predict Your IAT Rank** | Secondary: **Explore Counselling Guide**
  2. Primary: **Start Counselling Guide** | Secondary: **Open Free Student Hub**
  3. Primary: **Plan Your IISER Choice Order** | Secondary: **Browse 12 Institutes**

---

## Part 7: Assumptions to Check

1. **What single action should a first-time visitor take, and what does success look like?**
   - *Why it changes advice:* Right now 6+ buttons compete. If Rank Predictor is the top hook, it stays Primary; if paid Counselling bookings are the goal, Counselling Help should own the single bright white CTA.
2. **Which feature is the real star: Rank Predictor, College Decider, Counselling, or something else?**
   - *Why it changes advice:* Determines whether College Decider should replace one of the top Hero buttons or lead the Tools & Programs grid.
3. **Should the home page push paid counselling, or build trust through free tools first?**
   - *Why it changes advice:* Affects how early pricing (`₹139`) and NSICGP booking appear vs. highlighting the 100% free tools first.
4. **How many visitors arrive from YouTube versus Google Search or word of mouth, and on which device (mobile vs. desktop)?**
   - *Why it changes advice:* If 85%+ arrive on phones straight from YouTube Shorts, mobile first-screen tightening and shortening the scroll become urgent priority #1, and heavy YouTube channel proof may already be redundant to viewers who came from the channel.
5. **Which sections do you most want students to see, and which are only filler?**
   - *Why it changes advice:* Confirms whether Audience Demographics (`96.5% India`, `66% Male`) and Common Search Terms can be safely removed or relocated to an About/Media page.
6. **What feelings should the brand create (e.g., trusted senior, official guide, smart study companion)?**
   - *Why it changes advice:* Guides whether we keep playful cartoon stickers and emoji-heavy video titles or shift toward a calmer, authoritative visual style.
7. **Is the Anand IISERwallah creator identity meant to be central or in the background?**
   - *Why it changes advice:* Decides whether the right-column **Platform & Channel Snapshot** card stays huge above the fold or shrinks in favor of student tools (like Rank Predictor / College Decider).
8. **What must never appear on the home page (e.g., unverified rules, fake claims, aggressive sales)?**
   - *Why it changes advice:* Ensures popup ad timing, pricing tags, and admission claims align strictly with your ethical boundaries.
9. **Is there a design, colour, or tone you want to keep or avoid?**
   - *Why it changes advice:* Respects your visual preferences (such as the dark obsidian palette or halftone cards) before proposing layout changes.
10. **What changes in peak counselling season, and who decides?**
    - *Why it changes advice:* Shapes the exact seasonal preset buttons and whether the home page hero headline flips automatically with the Counselling page's Peak Mode.
11. **Additional Question — Who is the primary visitor during admission season: 17-year-old aspirants or their parents?**
    - *Why it changes advice:* Your audience data shows **45% aged 35–54** (parents). If parents make the booking/payment decision, plain-English labels (replacing `"IN-HUNT"`, `"CSP"`, and `"NSICGP"` acronyms) and crystal-clear `"Free vs. Paid"` tables matter far more than trendy dark UI badges.

---

## What I Could Not Verify
- **Exact Pixel Rendering at 360px, 414px, 768px, and 1280px+:** No headless browser was available in this read-only environment, so exact line wraps, fold cutoffs, and visual overlaps (such as how high the 5-button dock sits on a 360×640 screen with the Analytics banner open) are **Inferred** from the layout rules rather than visually measured via live screenshots.
- **Live Admin State in Production Database:** Which **Popup Ad** (`none` vs. `counselling`/`youtube`/`feature-launch`), **Snapshot Festive Theme**, **Hero Button Theme**, **Swappable Navbar Slots**, and live **Notices** are currently active for real visitors right now in your live database could not be queried without running live client reads.
- **Real User Behavior & Drop-off Analytics:** Actual traffic split (mobile vs. desktop), scroll depth, click rates across the 6 competing hero buttons, and conversion rate from Home to Paid Counselling.
