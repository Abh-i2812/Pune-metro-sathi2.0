# Civil Court (District Court): Research and Lost-Rider Guide

**Version:** 1.0, 2 December 2026
**Use:** The data source for the station page, the map, and the lost-rider AI guide. Items marked `[verify]` must be checked on a site visit before they appear as directions.

---

## 1. Read first: the name problem

- The official name is **District Court**. The older name is **Civil Court**. Wikipedia describes the station as formerly Civil Court Metro Station.
- Marathi names differ across sources. The official map uses **जिल्हा न्यायालय** (District Court). One Wikipedia list uses **दिवाणी न्यायालय** (Civil Court).
- **Two stations use the name District Court.** The Line 3 station is separate from the Maha Metro interchange. Reports say a 150 m foot overbridge (FOB) links them. A rider can see "District Court" on two different stations.
- **Nearby stops:** Shivaji Nagar (Purple) is the stop before District Court when coming from PCMC. Kasba Peth (Purple) is the stop after District Court, towards Swargate.
- **Name mismatches across sources:**
  - Event page "Civil Court (District Court)" = map "District Court"
  - Event page "Balewadi Stadium" = map "Shree Shiv Chhatrapati Sports Complex, Mhalunge" `[verify]`
  - Event page "Maan (Megapolis Circle)" = map terminal "Maan" `[verify]`

**Why this matters for the app:** Riders can't tell whether "District Court" means the Line 3 station or the interchange. The app must show both names and the walk between them.

---

## 2. Station facts and confidence

| Topic | What sources say | Confidence |
|---|---|---|
| Opened | 1 August 2023, as the Purple and Aqua interchange | High (Wikipedia, official pages) |
| Lines | Purple (Line 1, underground); Aqua (Line 2, elevated); Pink (Line 3, from 4 November 2026) | High |
| Depth | 33.1 m, the deepest metro station in India (Maha Metro statement) | High |
| Build method | Cut and cover | High (official page) |
| Level link | Staircase, escalators, and lifts connect the underground and elevated levels | High (official page) |
| Vertical transport | 18 escalators and 8 lifts (reported before opening) | Medium `[verify]` |
| Access sides | Dengle Bridge side, Kamgar Putala side, and District Court side (Maha Metro statement) | Medium-high |
| Landmarks | District and Sessions Court, Family Court, Kumbhar Wada | High (official page) |
| Site | Nyaymurti Ranade Path and Dengle Bridge Road on two sides; Mutha River on a third | High (official page) |
| Line 3 link | 150 m FOB (November 2026 reports). Earlier reports said about 200 m. | **Conflict.** Measure on site. |
| Tickets | Reports say separate tickets at first. Other reports say a common card works across networks. | **Conflict.** Verify before the demo. |
| Footfall | About 25,000 movements at District Court on Line 3's first day | Medium |
| Line 3 frequency | About 6 minutes at peak, 12 minutes off-peak | Medium-high |
| Line 3 first train | 6 AM | Medium |
| Feeder buses | Reported as hosted at Civil Court | Medium `[verify]` |
| Parking | Reported as available by one source and not by another | **Conflict.** Verify. |
| Accessibility | Maha Metro offers lifts from entrance to platform for disabled passengers at its stations | Medium. Check Civil Court specifically. |

**Not in public sources:** platform numbers, exit labels, help point locations, and the exact walking steps. These come only from a site visit.

---

## 3. Levels: where things are

- **Street level:** Three access sides (Dengle Bridge, Kamgar Putala, District Court side) `[verify which exits go where]`
- **Concourse (mezzanine):** Ticket gates, staff, and help points `[verify location]`
- **Elevated level:** Aqua Line (Line 2) platforms, towards Ramwadi or Vanaz `[verify platform numbers]`
- **Underground level:** Purple Line (Line 1) platforms, towards PCMC or Swargate `[verify platform numbers]`
- **Line 3 station:** A separate station, reached by the FOB `[verify walking route]`

---

## 4. Pink Line stations from the official map (Maan to District Court, 23 stations)

1. Maan (terminal, also called Megapolis Circle)
2. Maan - MIDC Circle, Phase II
3. Maan Bus Depot
4. Hinjawadi Phase II Circle II
5. Hinjawadi Phase II Circle I
6. Padmabhushan Chowk
7. Hinjawadi Phase I
8. Shree Shiv Chhatrapati Shivaji Maharaj Chowk, Hinjawadi
9. Wakad Chowk
10. Shree Shiv Chhatrapati Sports Complex, Mhalunge (event page: Balewadi Stadium)
11. Mitcon Balewadi
12. R. K. Laxman Museum, Balewadi
13. Balewadi High Street
14. Balewadi Phata
15. Baner Gaon
16. Baner Pashan Link Road
17. Aundh
18. Sakalnagar
19. Savitribai Phule Pune University
20. Bhosalenagar - RBI
21. Agriculture College
22. Shivajinagar
23. District Court (Line 3 station)

**Marathi names:** Copy them from the map and the station boards, one by one. Don't translate from memory. Hindi names aren't on the map.

**Other lines, from the same map (for the next data step):**
- Purple (Line 1), north to south: PCMC Bhavan, Sant Tukaram Nagar, Bhosari (Nashik Phata), Kasarwadi, Phugewadi, Dapodi, Bopodi, Khadki, Range Hills, Shivaji Nagar, District Court, Kasba Peth, Mahatma Phule Mandai, Swargate.
- Aqua (Line 2), east from District Court: R.T.O. Pune, Pune Railway Station, Ruby Hall Clinic, Bund Garden, Yerawada, Kalyani Nagar, Ramwadi.
- Aqua (Line 2), southwest from District Court: PMC, Chhatrapati Sambhaji Udyan, Deccan Gymkhana, Garware College, S.N.D.T. College, Paud Phata, Anand Nagar, Vanaz.

---

## 5. The map feature

- **Where it appears:** The "Where are you going?" screen and the Route screen.
- **What it shows:** A schematic map that we draw ourselves, using the three line colours. Interchanges use the interchange symbol.
- **Route:** The route is highlighted. Each change is marked with a stop number.
- **"You are here":** A dot moves when the rider picks a station, confirms a photo, or answers the lost-rider questions.
- **Tap a station:** Shows English and Marathi names, the lines it serves, and the help point and lifts, if verified.
- **Civil Court zoom:** A diagram of the four levels (street, concourse, elevated, underground) with the route drawn through it.
- **Licence:** The official map is a Pune Metro and PMRDA document. Redraw it, or ask Maha Metro for permission before using the image in the app. Use the official map only as a reference for station order.

---

## 6. How the lost-rider guide works

**The logic, in six steps:**

1. The rider taps **"I'm lost."**
2. The app asks three button questions: *Where are you?* *What do you see?* *Where do you want to go?*
3. Optional: the rider takes a photo. Gemini reads any sign and matches it to a landmark in the data.
4. The app picks a **zone** (a known area of the station). The zone list is in section 7.
5. For that zone and the rider's destination, the app takes the **verified steps** from the data.
6. Gemini rewrites the steps in simple words, in the rider's language, and shows the map pin.

**Safety rules:**
- Gemini never adds a step that isn't in the data.
- If the zone is unclear (under 70 percent confidence), the app asks for another photo, or says "Ask station staff at the help point."
- Every answer ends with a check (ticket, level, or direction).

**Zones for District Court:**

| Zone ID | Where the rider is | Cues the rider can see |
|---|---|---|
| street-kamgar-putala | Outside, Kamgar Putala side | Kamgar Putala Vasahat, Metro signs |
| street-dengle-bridge | Outside, Dengle Bridge side | Dengle Bridge Road |
| street-court-side | Outside, District Court side | District and Sessions Court building, Nyaymurti Ranade Path |
| concourse | Inside, ticket gates and help points | Gates, staff, help point |
| elevated-aqua | Elevated level, Aqua Line | Aqua Line signs, Ramwadi or Vanaz boards |
| underground-purple | Underground level, Purple Line | Purple Line signs, PCMC or Swargate boards |
| line3-station | Line 3 (Pink) station | Pink Line signs, Maan or Hinjawadi boards |
| fob | On the overbridge | Overbridge signs |

---

## 7. Data draft: civil_court.json

```json
{
  "station": "District Court (formerly Civil Court)",
  "marathi_names": {
    "map": "जिल्हा न्यायालय, पुणे",
    "other_source": "दिवाणी न्यायालय"
  },
  "lines": ["Purple (Line 1, underground)", "Aqua (Line 2, elevated)", "Pink (Line 3, separate station, 150 m FOB)"],
  "depth_m": 33.1,
  "level_links": "stairs, escalators, and lifts (official)",
  "access_sides": ["Dengle Bridge", "Kamgar Putala", "District Court side"],
  "landmarks": ["District and Sessions Court", "Family Court", "Kumbhar Wada"],
  "zones": [
    { "id": "street-kamgar-putala", "cues": ["Kamgar Putala"], "next": "Enter and go to the ticket gates [verify]" },
    { "id": "street-dengle-bridge", "cues": ["Dengle Bridge"], "next": "Enter and go to the ticket gates [verify]" },
    { "id": "street-court-side", "cues": ["District and Sessions Court"], "next": "Enter and go to the ticket gates [verify]" },
    { "id": "concourse", "cues": ["ticket gates", "help point"], "next": "Choose: Purple or Aqua stairs, or the Line 3 overbridge [verify]" },
    { "id": "elevated-aqua", "cues": ["Aqua Line", "Ramwadi", "Vanaz"], "next": "Board towards your direction [verify platform]" },
    { "id": "underground-purple", "cues": ["Purple Line", "PCMC", "Swargate"], "next": "Board towards your direction [verify platform]" },
    { "id": "line3-station", "cues": ["Line 3", "Pink Line", "Maan", "Hinjawadi"], "next": "Board towards Maan [verify]" },
    { "id": "fob", "cues": ["overbridge"], "next": "Walk to the other station (about 150 m) [verify]" }
  ],
  "transfers": [
    {
      "from": "line3-station",
      "to": "underground-purple",
      "steps": ["Walk the overbridge (about 150 m) [verify]", "Enter the interchange", "Go down to the Purple Line platforms [verify]"]
    },
    {
      "from": "line3-station",
      "to": "elevated-aqua",
      "steps": ["Walk the overbridge [verify]", "Enter the interchange", "Go up to the Aqua Line platforms [verify]"]
    }
  ],
  "tickets": { "note": "Reports conflict: separate tickets at first, or a common card. Verify before the demo." },
  "help_point": "[verify location]",
  "maha_metro_pune_office": "A2, A3 Block, District Court Interchange Metro Station, Nyaymurti Ranade Path, Shivajinagar, Pune 411005",
  "nearby": {
    "Shivaji Nagar (Purple)": "the stop before District Court when coming from PCMC",
    "Kasba Peth (Purple)": "the stop after District Court, towards Swargate"
  }
}
```

---

## 8. Gemini prompt for lost riders

> You help a lost metro rider at District Court (formerly Civil Court), Pune. Use only the facts in civil_court.json and the photo, if one is given. Reply in the rider's language: English, Marathi, or Hindi. Use simple words that a child can read. Format: (1) One line saying where the rider is. (2) Up to three steps, each under 15 words, using only landmark and level names from the data. (3) One check: ticket, level, or direction. If you are not sure, say: "I'm not sure. Please ask station staff at the help point." Never invent signs, platforms, exits, or times.

---

## 9. Sample answers (simple words, from the data)

**A. Line 3 rider wants Purple Line to Swargate**
> You are on the Line 3 side.
> 1. Walk through the overbridge to the interchange. It is about 150 metres.
> 2. Go down to the underground platform for Purple Line trains towards Swargate.
> 3. Check your ticket. Lines may need separate tickets at first. Ask at the counter if you're not sure.

**B. Lost outside, near the court**
> You are near the court.
> 1. Find the Metro entrance closest to Kamgar Putala.
> 2. Go in and follow the sign for Metro trains.
> 3. At the ticket gates, ask staff for the help point if you need more help.

**C. Elevated level, photo shows an Aqua Line sign**
> You are on the elevated Aqua Line level.
> 1. Trains towards Ramwadi use this level. Check the board for your direction.
> 2. For Purple Line, use the stairs, escalator, or lift to go down.
> 3. Confirm your platform on the board before you board.

**D. Rider is not sure**
> I'm not sure where you are. Take a photo of the nearest sign, or ask station staff at the help point.

---

## 10. Checks before the demo (site visit list)

- [ ] Ticketing across Line 3 and Lines 1 and 2: separate tickets or a common card?
- [ ] Overbridge length (150 m or 200 m) and whether it is open
- [ ] Platform numbers and directions for Purple and Aqua at Civil Court
- [ ] Exit labels and which entrance is on which side
- [ ] Lifts and escalators working
- [ ] Parking and feeder bus stop locations
- [ ] Help point location and staff desk
- [ ] Marathi station names copied from the boards
- [ ] Event page names matched to map names (Balewadi Stadium, Maan, District Court)

---

## 11. Sources

- Wikipedia, District Court Pune metro station (formerly Civil Court): https://en.wikipedia.org/wiki/District_Court_Pune_metro_station
- Maha Metro, Civil Court station page: https://www.punemetrorail.org/station/civil-court/
- Maha Metro, District Court station page: https://punemetrorail.org/station/District%20Court/
- Maha Metro statement on the interchange (depth, access sides): https://www.mypunepulse.com/?p=24721
- Maha Metro statement on vertical transport (via Elevator World): https://elevatorworld.com/news/daily-news/deep-metro-station-in-india-with-26-vt-units-nearly-complete
- Free Press Journal, Line 3 guide (FOB, levels, first train): https://www.freepressjournal.in/pune/excited-to-travel-on-pune-metro-line-3-connecting-hinjawadi-shivajinagar-here-are-8-things-to-know-before-you-travel
- Punekar News, Line 3 launch and FOB (separate tickets): https://www.punekarnews.in/pune-hinjawadi-metro-launch-expected-to-add-50000-75000-riders-to-existing-routes/
- Free Press Journal, Line 3 first-day footfall: https://www.freepressjournal.in/pune/pune-metro-line-3-records-50000-passenger-movements-on-day-one-district-court-sees-25000
- Rail Journal, Line 3 opening, frequency, and forecast: https://www.railjournal.com/regions/asia/pune-metro-line-3-opens-for-passenger-services/
- Hexa Home, Line 3 stations and status: https://www.hexahome.in/blog/guides/pune-metro-line-3-hinjewadi-shivajinagar/
- Native Planet, Line 3 update (feeder buses, parking): https://www.nativeplanet.com/news/pune-metro-line-3-update-inauguration-status-safety-inspections-2026-011-24117.html
- Yometro, Civil Court station page (parking claim, disputed): https://yometro.com/civil-court-metro-station-240011
- Maha Metro official map (user-supplied image): Pune Metro system map, Pink, Aqua, and Purple lines
