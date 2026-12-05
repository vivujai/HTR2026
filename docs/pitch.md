# CanopyQuest: pitch and demo script

Target: under 3 minutes in total, with the live demo taking 90 seconds. Rehearse it twice and time it.

## Before judging (5 minutes)

1. `cd backend`, then `python seed.py` to reset the demo data. "You" starts on a 4-day bus streak with 135 XP.
2. `python app.py` and open http://localhost:5000, or open the Vercel site (it loads the same demo data on each fresh start). On a phone, use `python app.py --phone`.
3. Check that "You" shows in the top bar.

## Pitch (about 3 minutes)

**Problem (20 s).** "Canadians emit about 17 tonnes of CO2e each, nearly three times the world average. Transportation is 22% of Canada's emissions, and 74% of Toronto-area commuters drive. Daily trips are where a student can actually make a dent."

**What it is (15 s).** "CanopyQuest turns your bus rides, bike trips and refills into XP. Every XP comes from a cited emissions factor, so the same trip always gives the same result."

**Live demo (90 s).** Follow the script below.

**How it scales (15 s).** "Swap the factors file, and it runs in any city."

**Close (15 s).** Show the sources slide. Next step: a school-against-school quest.

## 90-second demo script

| Time | Do this | Say this |
|---|---|---|
| 0:00 | **Home** tab: point at the XP card | "I'm on a 4-day bus streak. XP is CO2e avoided, 100 XP for each kilogram." |
| 0:15 | Set **Activity** to Bus and **Kilometers** to 6, tap **Log** | "I took the bus to school, 6 km." Read the result: "+32 XP, estimated, compared with driving." |
| 0:25 | Point at the 🔥 streak chip and the pop-up | "My car-free streak just hit day 5, and Car-Free Week unlocked." |
| 0:35 | Set **Activity** to GO Train and **Kilometers** to 10, tap **Log** three times | "Now a few GO Train trips, 10 km each. GO cuts emissions by 90% compared with driving." |
| 0:55 | Point at the level pop-up and the Badges card | "That's over 500 XP: level 2, and the 500 XP Club badge unlocks." |
| 1:05 | **Team** tab: point at the quest bar and the leaderboard | "My zone's car-free week bar fills up. We're still behind River Oaks this week, and here's the leaderboard." |
| 1:20 | **Home** tab: tap **Download all logs (Excel)** | "Every log, with its XP and the factors and sources, downloads as one Excel file." |

If a log fails, say "the server is waking up" and tap **Log** again.

## Numbers to quote (all in `data/factors.csv`)

- Driving 6 km in the baseline car (2026 Corolla, 6.7 L/100 km × 2.29 kg CO2 per litre): 0.92 kg CO2.
- The same trip by bus: 0.32 kg avoided, which is 32 XP. The bus factor is a team estimate, so say "estimated".
- A 10 km GO Train trip: 1.4 kg avoided, 138 XP (Metrolinx: about 90% less than driving).
- XP rate and level size are team proposals: 100 XP per kg, 500 XP per level.

## Sources slide

- ECCC, National Inventory Report 2026 summary: 685 Mt CO2e in 2024, 17 t per person.
- ECCC, Global GHG emissions indicator: world average 6.17 t per person.
- ECCC, GHG emissions indicator: transportation is 22% (151 Mt).
- Statistics Canada, Census 2021: 73.8% of Toronto CMA commuters went by car, truck or van.
- NRCan, Auto$mart factsheet 6: 2.29 kg CO2 per litre of gasoline.
- Metrolinx, "Transit for cleaner air": GO cuts emissions by 90% compared with driving.
- NIH NEMS: footprint of a 500 mL PET bottle.

## If a judge asks

- **"Where do the numbers come from?"** Open `data/factors.csv`. Every row has a source, or the label "team estimate".
- **"Why 100 XP per kg?"** It is a game setting we chose. Change `xp_per_kg_co2e` in the factors file.
- **"Does the data last?"** Not on the free hosting: the demo resets on a restart. A hosted database is the next step.

## Backup screen recording

Record the 90-second demo on the demo laptop using OBS or the built-in recorder (Windows: Win+Alt+R, Mac: Cmd+Shift+5). Save it to the desktop as `canopyquest-demo.mp4`.
