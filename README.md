# Horn Center Study Group Station Reservation Prototype

## Overview

This project is a **UI prototype for reserving group study stations** in the CSULB Horn Center Computer Lab.
It demonstrates user-centered design principles by providing a **visual lab layout and an interactive calendar** for reserving stations. The prototype focuses on improving usability by making it easier for students to quickly view station availability and book time slots.

This is a **front-end prototype only** and does not require a backend server.

---

## How to Run the Prototype
1. Download or clone the project folder.
2. Ensure the following files are in the same directory:
base.html
modal.js
style.css

3. Open the prototype in a web browser:
* Double-click **`base.html`**, or
* Right-click **`base.html` → Open With → Browser**

The interface will load and you can interact with the lab layout and reservation system.

## Basic Usage
1. Click on any **station monitor** to open the booking interface.
2. Select a **day** from the calendar.
3. **Drag on the calendar** to choose a time slot (or enter times manually).
4. Enter **3–6 attendees** with name and student ID.
5. Click **Confirm Booking**.

Existing reservations can be clicked to **edit or delete** them.

## Technologies Used
* HTML
* CSS
* JavaScript

## Notes
* This prototype stores reservations **locally in memory** while the page is open.
* Refreshing the page will reset all reservations.
* The system enforces Horn Center rules such as:
  * Minimum **3 people** per reservation
  * Minimum **30 minute booking**
  * Maximum **3 hour booking**
