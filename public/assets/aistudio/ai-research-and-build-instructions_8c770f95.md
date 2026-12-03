# AI Research and Build Instructions: Pune Metro Saathi

**For:** The AI tool (Google AI Studio, Google Antigravity, or a research assistant) and the team
**Version:** 1.0, 2 December 2026
**Read first:** description.md, features.md, plan.md, civil-court-research.md

---

## 0. Rules for the AI (read these before anything else)

1. **Work in this order:** research, then data, then a working core, then the map, then the photo feature, then extras, then design polish. Don't skip ahead.
2. **Working first, looking good second.** A plain app with correct directions beats a beautiful app with wrong ones.
3. **Never guess.** A station, platform, exit, number, or time that isn't in verified data must not appear as a direction. Show "Ask station staff" instead.
4. **Keep the interface plain.** This is a utility, not a chatbot. Gemini works behind simple buttons.
5. **Stop and report** if a request conflicts with these rules. Don't silently change the rules.

---

## 1. Research steps (do them in order)

**R1. Read the project files.**
Output: A ten-line summary of the core features and the extras, in your own words.

**R2. Build the station list.**
From the official Pink, Aqua, and Purple system map, and from Maha Metro station pages, list every station with: English name, Marathi name (copied from the map or the board), lines served, and its order on the line.
Output: `stations.json` draft.
Done when: All 23 Pink Line stations and the Purple and Aqua stations are listed, and each name is marked verified or `[verify]`.

**R3. Research Civil Court (District Court).**
Use civil-court-research.md. For each fact in the table, mark it as confirmed, reported, or conflict.
Done when: Every conflict has a named verification task (for example, "measure the overbridge").

**R4. Match names across sources.**
The event page, the map, and the official pages use different names. For example, "Balewadi Stadium" on the event page matches "Shree Shiv Chhatrapati Sports Complex, Mhalunge" on the map.
Output: An alias table, with alias → station ID.
Done when: Every event stop has exactly one station ID.

**R5. Find the data gaps.**
For the eight event stops (Civil Court/District Court, SPPU, Aundh, Balewadi High Street, Balewadi Stadium, Wakad Chowk, Maan, and Swargate), list what's missing: platform numbers, exit labels, lifts, help points, transfer walking steps, and addresses.
Output: A one-page fieldwork checklist, with each item assigned to a person.

**R6. Look at how transit apps are laid out.**
Review public screenshots of Delhi Metro's official app and Maha Metro's app. Note only layout patterns: where the search fields sit, how the route list looks, where the map goes. Don't copy text, icons, or colours.
Output: Five layout patterns to use.

**R7. Gather the words.**
Collect short phrases for each step type (walk, change, board, exit, ask staff) in English, Marathi, and Hindi. Use the same words riders already see on station boards.
Output: `phrases.json`.
Done when: A Marathi speaker and a Hindi speaker have reviewed it.

**R8. Check emergency content (extra only).**
Use national first-aid guidance for common emergencies. Mark every approved step with the reviewer's name, role, and date.
Done when: Each emergency step has a reviewer. No review means no release.

**R9. Check the rules.**
Re-read the Luma event page and the Kaggle competition page.
Output: A one-page checklist of submission rules and deadlines. Note anything you couldn't open.

**R10. Check the name.**
Search the app stores for the placeholder name and close matches. Known close matches include "Yatri Saathi" (Kolkata) and the Sarthi and Saarthi names used by Delhi and NCR metro apps.
Output: One line per name checked.

---

## 2. The logic (rules the code must follow)

**L1. Routes.** Compute every route with a graph search over the data files. The AI explains the route. It never chooses it.

**L2. Steps.** Each step comes from a data item with a verified date. An unverified step appears as "Ask station staff."

**L3. Leave time.** Leave time = arrival time − travel time − 10-minute buffer. Label the result "approximate" unless live data is available.

**L4. Changes.** At every change, show: the line, the direction, the level (underground or elevated, if verified), and the walk to the platform.

**L5. Lost rider.** Ask three button questions: where are you, what do you see, and where do you want to go. Match the answers to a zone. Show that zone's verified steps. If unsure, ask for a photo, or send the rider to station staff.

**L6. Photos.** Gemini chooses only from the candidate list. Below 70% confidence, show "Not sure. Try another photo." Process photos in memory. Never store them.

**L7. Ticket help.** Show the steps in order: step aside, try once more, go to the help point, note the station, time, and transaction ID. Then show the contacts from the data file. Never invent a number.

**L8. Emergencies.** The first action is always "Call 112 now." Nothing dials automatically. Gemini chooses only from approved categories.

**L9. Language.** All interface text comes from language files. Gemini replies in the rider's chosen language and uses station names from the data.

**L10. Privacy.** Use location only after the rider gives permission. Don't store photos. Don't save trip history unless the rider chooses to.

**L11. Network failure.** Show a plain message ("No signal. Your last route is still shown.") and keep the last verified route on screen.

---

## 3. Build steps (in order)

Each step has a "done when" test. Don't start a step until the previous one passes.

**B1. Set up.** Create the repo and README. Store the Gemini key as an environment variable. Make sure the key never appears in the browser.
Done when: A hello page runs on Cloud Run.

**B2. Load the data.** Load `stations.json`, `transfers.json`, `exits.json`, `contacts.json`, and `emergency.json`. Validate that every station has an ID, names, lines, and order.
Done when: A malformed file produces a clear error message.

**B3. Build the route engine.** Use a graph search.
Done when: 10 test pairs match manual checks.

**B4. Build the Plan screen.** Add the From field, the To field, and "Show my way."
Done when: A route appears within 2 seconds.

**B5. Build the Route screen.** Show the step list, progress, and a Done button.
Done when: A rider can finish a full route using taps only.

**B6. Add the map.** Draw a schematic map with the route highlighted. Don't use the official image.
Done when: Every station on the route is visible and tappable.

**B7. Build the lost flow with buttons only.** No AI yet.
Done when: Each zone shows its verified steps.

**B8. Add Gemini phrasing.** Gemini rewrites the verified steps in the chosen language. It adds no new facts.
Done when: Marathi and Hindi versions match the English meaning, as checked by a native speaker.

**B9. Add photo help.** Gemini matches a photo to the candidate list.
Done when: 8 of 10 test photos are correct, and unsure cases show "Not sure."

**B10. Add service help.** Show the problem picker, the contacts, and a copy-message button.
Done when: Four issue types work end to end.

**B11. Add station info.** Show addresses and help points, marked verified only.
Done when: The eight event stops have complete, verified entries.

**B12. Add emergency help (extra).** Show a number screen with call buttons. "Call 112 now" comes first.
Done when: Every emergency screen starts with the call action.

**B13. Test and ship.** Test on a phone, on mobile data. Fix anything that breaks. Deploy to Cloud Run. Make the repo public.
Done when: The public URL works on a phone.

---

## 4. UI skill: simple, clear, and not "AI-looking"

### 4.1 What the app should look like
- A simple transit tool, like a bus or metro timetable app, with clear fields and big buttons.
- The home screen shows two main choices: "Plan my trip" and "I'm lost." Nothing else is loud.
- Gemini is invisible. Riders see buttons, not a chat window.

### 4.2 Do not use
- A chat screen as the main interface
- Purple, blue, or pink gradient backgrounds
- Glowing buttons, sparkle icons, robot icons, or the word "AI" on buttons
- Animated text, typing effects, or heavy motion
- Cards inside cards, or more than one main action per screen
- Emoji used as icons
- Long paragraphs

### 4.3 Do use
- A white or light grey background, dark text, and one main action colour (dark navy or black)
- Line colours only for the lines (Pink, Aqua, Purple), never for ordinary buttons
- Standard icons with labels: walk, change, board, exit, phone, help
- A system font, plus Noto Sans Devanagari for Marathi and Hindi
- Text at least 16 px. Main buttons at least 48 px high.
- Contrast of at least 4.5:1 for normal text
- Short verbs in the steps: "Walk," "Change at District Court," "Board the Aqua Line towards Ramwadi," "Take Exit A"
- Plain messages: "Route ready." "Photo not clear. Try again."

### 4.4 Screen-by-screen layout

| Screen | What is on it | Main action |
|---|---|---|
| **Home** | Language switch (EN, मराठी, हिंदी). "Plan my trip" and "I'm lost" as large buttons. "Ticket help" and "Station info" below. "Emergency numbers" small, at the bottom. | Plan my trip |
| **Plan** | "From" field with "Use my location" and "Pick on map." "To" field with search. | Show my way |
| **Route** | Small map at the top. Numbered steps with icons. "Step 2 of 5" progress. | Done |
| **Arrived** | "You are at [station]. Take Exit [label]. Then walk [steps]." | Finish |
| **I'm lost** | Three button questions. "Take a photo" button. Result card with up to three steps and a map pin. "Ask staff" option. | Take a photo |
| **Ticket help** | Problem buttons. Result with steps, where to go, the contact, and a copy-message button. | Copy message |
| **Station info** | Station search. Address. Help point. Lifts (verified only). | Search |
| **Emergency** | "Call 112" first. Other numbers below. Approved steps for common emergencies. | Call 112 |

### 4.5 Simple-to-use tests (all must pass)
- **Five-second test:** Show someone the home screen for five seconds. They can name what to press first.
- **Six-tap test:** A rider reaches a route in six taps or fewer, using the suggestions.
- **No-English test:** A Marathi speaker completes a route in Marathi without help.
- **Arm's-length test:** The step list is readable at arm's length on a phone.
- **Old-phone test:** The app runs smoothly on a low-cost Android phone.
- **No-chat test:** A judge can't tell that AI is involved, except through the results.

---

## 5. Tests before each release

- **Route tests:** 10 station pairs. Correct steps. No invented stations.
- **Missing-data tests:** An unverified step shows "Ask station staff."
- **Photo tests:** 10 photos. Unsure cases show "Not sure."
- **Language tests:** Every screen in three languages, with no missing text.
- **Lost-flow tests:** Five scenarios. Each gives verified steps or staff advice.
- **Network tests:** In airplane mode after loading, the last route stays visible.
- **Security tests:** No key in the browser. No photos stored.

---

## 6. What the AI must not do

- Show live train times as if they were real
- Show unverified exits, platforms, or numbers
- Claim the app is official
- Add features before the core works
- Use the official map image in the app without permission
- Dial numbers automatically
- Release emergency content without review
- Build a chat-only interface

---

## 7. What to hand back

1. Data files, with each item marked verified or `[verify]`
2. Test results, one line per test (pass or fail)
3. The Cloud Run URL and the repo link
4. A list of open items for the team
5. The description, under 250 words

---

## 8. Dates

- **Wed 2 Dec (today):** Start research steps R1 to R5. Register on Luma and Kaggle.
- **Thu 3 Dec, 11:59 PM IST:** Stage 1 idea submitted. Finish R1 to R10. Start fieldwork.
- **Fri 4 Dec:** Shortlist email. Confirm your seat that day. Finish fieldwork and data. Set up Cloud Run. Don't build the app yet.
- **Sat 5 Dec:** Build B1 to B13 in order. Deploy by 1:45 PM. Submit before 2:00 PM.
