# Pune Metro Saathi: Features

## 1. Problems: citizens and Pune's metro lines

- **Two names, one interchange.** Line 3 (Pink Line on the event page) starts at District Court. The Purple and Aqua lines meet at Civil Court. Reports describe a foot overbridge of about 200 m linking them, still under development. Confirm it's open before the demo.
- **Route apps show switches, not the walk.** They don't guide riders through the change, the platform, or the exit.
- **Timing.** Timetable apps estimate departures. Few plan backward from an arrival time.
- **Last mile.** PMPML added 11 feeder routes and 22 bus stops for the Line 3 corridor in November 2026. Riders still need the way from the station exit to their address.
- **Gates and tickets.** A recent rule keeps gates closed until a valid QR ticket, card, or WhatsApp pass is scanned. When a card fails, riders are often sent between the bank and the metro.
- **Scattered help.** Helpline numbers are spread across several pages. Riders don't know which one to call.
- **Language.** Passengers have asked for the PMPML app to work in Marathi as well as English.
- **Emergencies.** Riders need the right number and the station location quickly. Pune Metro's official notice says emergency buttons are on trains, platforms, and in lifts.
- **A new line.** Line 3 opened on 3 November 2026, with 17 of its 23 stations at launch, according to reports.

## 2. Core features (the main job)

1. **Where are you?** Four ways to set your start: search, map, photo of a station board, or "I'm on the train" (pick the last station passed). *Works even when GPS is weak inside stations.*
2. **Where are you going?** Search a station or landmark, or photograph a sign. *A clear destination.*
3. **Route plan.** Line, changes, platforms, exit, and time, on one screen. *The whole journey at a glance.*
4. **Step-by-step guidance.** One card per step, with a "Done" button and a progress bar. *Guides every change and platform.*
5. **Final path.** The exit to use and the walk to the address. *Answers "which exit?" and the last stretch.*
6. **Photo helper: where am I?** Photograph a station board, platform sign, or exit sign. Gemini confirms the station and the next step. *Confirms location where GPS fails.*
7. **Surroundings plan: lost?** Photograph what's around you. Gemini matches it to mapped stations and exits and suggests the way. *Helps riders who are lost.*
8. **Two-name finder.** "District Court" and "Civil Court" are shown as one interchange, with the walk between them. *Removes the naming confusion.*
9. **Arrive-by planner.** Enter your arrival time to get the leave time, train, change, and buffer. *Helps riders arrive on time.*
10. **Three languages.** Marathi, Hindi, and English, by text or voice. *Reaches older riders and people who don't read English.*
11. **Correct directions.** Only verified data is used. Missing data is labelled and sent to station staff. *Riders can trust the route.*

## 3. Extra features (chances to select)

Each extra is a separate module. The core works without them.

| Module | What it does | Data needed | Difficulty | Saturday? |
|---|---|---|---|---|
| **A. Ticket and service help** | Pick the problem (gate, QR, card, refund, lift, lost item, other). Shows where to go, the help point, the right number, email, or WhatsApp line, and a message to copy in the rider's language. | Contacts file | Easy | Yes |
| **B. Station directory** | For each station: address, help points, customer care, lifts, and toilets | Station data | Easy to medium | Yes, for the 7 event stops |
| **C. Emergency and panic help** | Panic button on every screen. Tap-to-call 112, 108, 100, 101, 1091, and the metro control room. Gemini emergency guide: picks a category from a fixed list, says to call first, shows approved steps, and writes a three-line operator message. Shows metro emergency buttons. | Verified numbers file, approved first-aid text | Medium | Panic screen: yes. Gemini guide: stretch. |
| **D. Accessibility and boarding help** | "Help me board": how to ask the entrance guard for help. Wheelchair and accessibility information. | Official guidance | Easy | Stretch |
| **E. Lost something** | Report a lost item with a photo, station, and time. Get a reference number. | Process confirmed with Maha Metro | Medium | Stretch |
| **F. Safe trip share** | Share trip progress with one trusted contact. Ends at the exit. | Device location (with consent) | Medium | Stretch |

**Emergency rules (for module C)**
- The first action is always to call. Every emergency screen shows "Call 112 now."
- Gemini never diagnoses and never adds numbers or steps outside the approved file.
- Nothing is dialled automatically. The rider taps to call.
- The app makes no claim of automatic dispatch.
- Approved first-aid steps are reviewed by a doctor or certified first-aid instructor before release.

## 4. Future: a core design principle

- **Data-driven.** Stations, lines, languages, and services live in data files. Adding a station means editing data, not code.
- **Modular.** Each extra is a separate module.
- **Roadmap.** More stations and lines; live train timings, if official data becomes available; feeder buses and autos on the same map; offline maps for every station; a voice-first mode for seniors; and partnership with Maha Metro for official updates.

## 5. How it helps citizens

- **First-time riders:** Know the platform, change, and exit before boarding.
- **Hinjewadi commuters:** Arrive on time, with a buffer, and avoid wrong turns.
- **Senior citizens:** Simple steps in their own language, with boarding help.
- **Marathi and Hindi speakers:** Directions without needing English.
- **Anyone with a ticket problem:** Knows who to contact, where to go, and what to say.
- **Anyone in an emergency:** The right number first, and the station details to give.
- **Women and night travellers:** Safe trip share and the women's helpline.
- **The city:** More riders on the metro, and fewer cars on congested roads.

## 6. What's realistic on Saturday

| Feature | Saturday? | Notes |
|---|---|---|
| Core route, steps, and final path | Yes | Verified data and a simple graph |
| Two-name finder and arrive-by | Yes | Needs the overbridge confirmed |
| Photo: where am I? | Mostly | Works when signs are readable. Fallback: manual pick. |
| Surroundings plan | Partly | Works near mapped stations only |
| Three languages | Yes | Gemini drafts. Native speakers check. |
| Ticket and service help | Yes | Static contacts and message templates |
| Station directory | Yes | For the 7 event stops |
| Panic screen and numbers | Yes | Verified numbers only |
| Gemini emergency guide | Stretch | Only if the core is finished |
| Boarding help, lost item, trip share | Stretch | Only if time allows |
| Live train times | No | Future |
