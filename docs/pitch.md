# CanopyQuest: pitch and demo script

Target: under 3 minutes in total, with the live demo taking 90 seconds. Rehearse it twice and time it.

## Before judging (5 minutes)

1. `cd backend`, then `python make_sample_receipts.py` so the sample receipts carry today's date. Print `data/sample_receipts/presto_bus.png` and `data/sample_receipts/go_train.png`.
2. `python seed.py` to reset the demo data. "You" starts on a 4-day bus streak.
3. `python app.py` and open http://localhost:5000. Pick "You (Zone 3 - Old Oakville)" in the top-right.
4. Check that the map tiles load. If the Wi-Fi is down, play the backup video instead.
5. Allow the browser to use the webcam once, before the judges arrive.

## Pitch (about 3 minutes)

**Problem (20 s).** "Canadians emit about 17 tonnes of CO2e each, nearly three times the world average. Transportation is 22% of Canada's emissions, and 74% of Toronto-area commuters drive. Daily trips are where a student can actually make a dent."

**What it is (15 s).** "CanopyQuest turns your bus rides, bike trips and refills into points for your neighbourhood. Every number comes from a cited factor, so the same trip always gives the same result."

**Live demo (90 s).** Follow the script below.

**How it scales (15 s).** "Swap the zone file and the factors file, and it runs in any city."

**Close (15 s).** Show the sources slide. Next step: a school-against-school challenge.

## 90-second demo script

| Time | Do this | Say this |
|---|---|---|
| 0:00 | **Map** tab: point at the map and the zone card | "This is Oakville split into 6 zones. Colour is the Green Index: CO2e avoided this week. My zone, Old Oakville, has the thick outline." |
| 0:15 | **Home** tab: tap **6**, then **Bus** | "I took the bus to school, 6 km. One tap." Read the result: "0.32 kg CO2e avoided compared with driving, estimated." |
| 0:25 | Point at the 🔥 streak chip in the top bar and the pop-up | "My car-free streak just hit day 5, and two badges unlocked: Car-Free Week and Transit Regular." |
| 0:35 | Type **30** in Distance. On a phone, tap **Scan pass or receipt** and take a photo of the printed GO receipt. On a laptop, tap **Use webcam**, hold it up and tap **Capture**. Then tap **Confirm and log** | "Now the wow part. I hold my GO Train receipt to the webcam. OpenCV cleans the image, Tesseract reads it, and the app finds the GO Train trip. The photo is never saved." |
| 0:55 | **Profile** tab: point at the badges and the level | "That's 4.1 kg avoided, and the 5 kg Club badge unlocks. All 5 badges are now unlocked." |
| 1:05 | **Team** tab: point at the challenge bar and the leaderboard | "My zone's car-free week bar fills up, and the zone turns greener on the map. We're still behind River Oaks this week." |
| 1:15 | Drag the what-if slider to 50% | "And if 50% more students took the bus, here's how the weekly total changes, using the same calculator." |
| 1:25 | **Map** tab: tap a zone | "Trees are one layer: Old Oakville's canopy keeps its air about 1.4 °C cooler, estimated." |

If the scan fails, say "the lighting is tricky, so it falls back to a confirm screen", and tap **GO Train** by hand with 30 km.

## Numbers to quote (all in `data/factors.csv`)

- Driving 6 km in the baseline car (2026 Corolla, 6.7 L/100 km × 2.29 kg CO2 per litre): 0.92 kg CO2.
- The same trip by bus: 0.32 kg avoided. The bus factor is a team estimate, so say "estimated".
- A 30 km GO Train trip: 4.1 kg avoided (Metrolinx: about 90% less than driving).
- Cooling: about 0.3 °C per 10% more canopy (World Resources Institute).

## Sources slide

- ECCC, National Inventory Report 2026 summary: 685 Mt CO2e in 2024, 17 t per person.
- ECCC, Global GHG emissions indicator: world average 6.17 t per person.
- ECCC, GHG emissions indicator: transportation is 22% (151 Mt).
- Statistics Canada, Census 2021: 73.8% of Toronto CMA commuters went by car, truck or van.
- NRCan, Auto$mart factsheet 6: 2.29 kg CO2 per litre of gasoline.
- Metrolinx, "Transit for cleaner air": GO cuts emissions by 90% compared with driving.
- NIH NEMS: footprint of a 500 mL PET bottle.
- World Resources Institute: 0.3 °C cooling per 10% canopy.
- USGS (2022): 66 L of rain caught per m² of street-tree canopy.
- Town of Oakville, Oakville's Urban Forest (UFORE, 2006): canopy by land use.

## If a judge asks

- **"Where do the numbers come from?"** Open `data/factors.csv`. Every row has a source, or the label "team estimate".
- **"What about privacy?"** Photos are read in memory and never saved. Only the action, date and amount are kept.
- **"Are the zones real?"** They are approximate demo areas, not official ward boundaries. Swap in the town's open GIS file to make them real.

## Backup screen recording

Record the 90-second demo on the demo laptop, with the map tiles loaded, using OBS or the built-in recorder (Windows: Win+Alt+R, Mac: Cmd+Shift+5). Save it to the desktop as `canopyquest-demo.mp4`.
