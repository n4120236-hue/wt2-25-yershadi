# Web Technologies 2 — Assignment 1 (Variant 25: City Bike Sharing)

Student: Nurassyl Yershadi (Group SE-2524)

## Overview
Pure Node.js (node:http) server-side application for Variant 25 (City Bike Sharing).
Calculates ride fares across three plans (pay-as-you-go, day-pass, subscription), identifies the cheapest plan, and calculates CO2 saved (distance * 120 g), persisting calculation history to data/history.json.

## Run & Test
npm test
npm run dev
npm start

Server listens on process.env.PORT || 3000.

## Routes
- GET / — HTML form and calculation history
- GET /style.css — stylesheet
- POST /calculate — HTML form submission (application/x-www-form-urlencoded)
- GET / POST /api/calculate — JSON/query calculation endpoint
- GET /api/history — calculation history (?limit=N supported, newest first)
- DELETE /api/history — clears history (204 No Content)
