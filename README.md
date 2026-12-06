# RakshaSetu – safety network for women and students

**Live app:** https://rakshasetu-sant-web.web.app  
**Demo video:** https://www.youtube.com/watch?v=JkA6deT6k1g  
**Track:** InnovateHER 2026 – Safety & Accessibility  
**Built by:** Mohit Katara

## The problem
In 2022, India registered 4,45,256 cases of crimes against women, about 51 every hour (NCRB, *Crime in India 2022*). A normal phone SOS reaches family, who may be hundreds of kilometres away. For a girl in a hostel, PG or college, the people who can actually reach her in two minutes are the warden and campus security, and today they are not in the loop.

## What RakshaSetu does
- **Hold-to-SOS** (also voice SOS like "bachao", shake to SOS, silent SOS): sends live location, starts a tracking link for family, one tap to call 112.
- **Hostel / campus control room:** the institution gets a join code. When a member sends an SOS it appears instantly with name, emergency type and location. The warden marks *On the way* and *Resolved*; response time is recorded, and a monthly safety report (PDF) is generated.
- **Gemini incident reports:** describe what happened; Gemini fills type, severity, summary and next step, then a downloadable incident report with a SHA-256 evidence fingerprint.
- **AI safety assistant** (with function calling for real app actions), **legal aid** in plain words, **safety score** for the area, community safety map.
- Safety timer, fake call, buddy walk, safe zones, CCTV map, community forum. Hindi, English, Bengali, Tamil, Telugu.
- Users are always free; institutions pay for the control room.

## Tech
Plain HTML/CSS/JS (no build step), PWA · Firebase Hosting · Cloud Firestore · Gemini via Firebase AI Logic · Firebase App Check (reCAPTCHA Enterprise) · Leaflet + OpenStreetMap. Built with Google Antigravity and Google AI Studio.

## Run it yourself
1. Create a Firebase project (free Spark plan), add a web app, enable Firestore and Firebase AI Logic (Gemini Developer API).
2. Put your web config in `public/firebase-config.js` (the file here is intentionally empty).
3. `firebase deploy --only hosting,firestore:rules` (or run `bash setup.sh YOUR_PROJECT_ID`).
Without a config the app still runs and stores data on the device only.

Demo hostel: join code `DEMO24`, control room key `DEMOADMIN`.
