# 🧳 TravelMate

> A smart travel planning and companion finder platform that helps tourists plan trips, hire Admin-verified tour guides, track expenses, and connect with solo travel companions.

![Status](https://img.shields.io/badge/status-in%20development-orange)
![Project](https://img.shields.io/badge/project-MCA%20Academic-blue)
![Tech](https://img.shields.io/badge/stack-Flask%20%7C%20MySQL%20%7C%20HTML%2FCSS%2FJS-green)

---

## 📌 1. Project Overview
**TravelMate** is an MCA academic project that brings all core travel planning and coordination tasks into one unified web platform: exploring destinations, generating personalized day-wise itineraries, booking Admin-verified local tour guides, tracking trip expenses, and matching solo travelers with compatible companions for safe real-time chat.

## ❗ 2. Problem Statement
Travelers typically rely on separate apps for researching destinations, building itineraries, hiring local guides, and tracking budgets. Additionally, solo travelers lack a reliable way to verify whether a local guide is genuine or connect safely with fellow travelers heading to the same destination. **TravelMate** solves this in **one platform** with structured trip planning, Admin-verified guides, and trip-linked companion matching.

## 🎯 3. Project Objectives
- Provide a single web platform for end-to-end trip planning and expense management.
- Enable tourists to discover destinations and attractions filtered by budget and interests.
- Allow tourists to browse and book **Admin-verified** local tour guides.
- Track estimated vs. actual trip expenses and generate a post-trip summary report.
- Help solo travelers find compatible companions on overlapping trips and communicate via chat.
- Provide an Admin dashboard to verify guides, manage destinations/attractions, and monitor platform activity.

## ✨ 4. Main Features
- 🔐 **Role-Based Authentication:** Separate registration, login, and dashboards for Tourists, Guides, and Admins.
- 🗺️ **Destination & Attraction Explorer:** Hierarchical catalog of cities/destinations and attractions with entry fees and categories.
- 🧭 **Smart Trip & Itinerary Planner:** Day-wise itinerary and ordered route planning based on budget, dates, and interests.
- 📅 **Tour Guide Booking:** Filter guides by languages, expertise, and rates; send and manage booking requests.
- 💰 **Expense Tracker & Trip Report:** Log category-wise expenses and compare planned budget against actual spending.
- 🤝 **Solo Companion Finder & Chat:** Match with travelers visiting the same destination during overlapping dates, send buddy requests, and chat after acceptance.
- 🛡️ **Admin Management & Verification:** Approve/reject guide profiles and manage destination and attraction records.

## 🧩 5. Project Modules
Based on the system diagrams in [`Documentation/diagrams/`](Documentation/diagrams/):

| # | Module | Description | Primary Tables Used |
|---|--------|-------------|---------------------|
| 1.0 | **User & Guide Management** | Registration, login, profile updates, and Admin verification of guides | `USER` |
| 2.0 | **Destination & Attraction Management** | Browse and manage destinations and child attractions | `DESTINATION` |
| 3.0 | **Trip & Itinerary Planning** | Create trips and organize day-wise attraction stops in visit order | `TRIP`, `ITINERARY` |
| 4.0 | **Expense Tracking & Trip Report** | Record estimated/actual expenses and generate trip summaries | `EXPENSE`, `TRIP`, `ITINERARY` |
| 5.0 | **Tour Guide Booking** | Search verified guides, request bookings, and accept/reject requests | `GUIDE_BOOKING`, `USER`, `TRIP` |
| 6.0 | **Companion Finder & Chat** | Match solo travelers by trip, send companion requests, and exchange messages | `COMPANION_CHAT`, `TRIP`, `USER` |

## 👥 6. User Roles
| Role | Responsibilities & System Access |
|------|----------------------------------|
| 🧍 **Tourist** | Register/login, create trips, view/edit itineraries, track expenses, generate trip reports, find & chat with companions, and book verified guides. |
| 🧑‍🏫 **Tour Guide** | Register/login, set languages, expertise, and charges, and accept or reject booking requests from tourists. |
| 🛡️ **Admin** | Verify or reject guide profiles, add/manage destinations and attractions, and monitor users, trips, and bookings. |

## 🛠️ 7. Technology Stack
| Layer | Technology |
|-------|------------|
| **Frontend** | HTML5, CSS3, JavaScript, Bootstrap |
| **Backend** | Python 3, Flask |
| **Database** | MySQL |
| **Diagrams & Design** | Miro, Mermaid.js |
| **Version Control** | Git & GitHub |

## 🗄️ 8. Database Design (7-Table Normalized Schema)
The database uses a **7-table relational schema** designed to reduce redundancy while keeping queries clean and efficient:

| # | Table Name | Purpose |
|---|------------|---------|
| 1 | **`USER`** | Stores Tourist, Guide, and Admin accounts along with guide details (`languages`, `expertise`, `charges`, `verification_status`). |
| 2 | **`DESTINATION`** | Self-referencing table storing both main destinations (`place_type = 'Destination'`) and attractions (`parent_id` → `destination_id`). |
| 3 | **`TRIP`** | Stores tourist trip plans, budget, travel dates, interests, and `looking_for_companion` preference. |
| 4 | **`ITINERARY`** | Stores the day-wise schedule (`day_number`, `visit_order`, `visit_time`) linking trips to attractions. |
| 5 | **`EXPENSE`** | Tracks `estimated_amount` and `actual_amount` by category for budget comparison and trip reports. |
| 6 | **`GUIDE_BOOKING`** | Manages guide booking requests and statuses (`Pending`, `Accepted`, `Rejected`, `Completed`) linked to trips. |
| 7 | **`COMPANION_CHAT`** | Handles both companion requests (`interaction_type = 'Request'`) and private messages (`interaction_type = 'Message'`). |

📂 **Diagrams & SQL:**
- Level-1 DFD: [`Documentation/diagrams/TravelMate-DFD-Level1.pdf`](Documentation/diagrams/TravelMate-DFD-Level1.pdf)
- ER Diagram & Use Case Diagram: [`Documentation/diagrams/`](Documentation/diagrams/)
- Schema & Data Dictionary: [`Database/README.md`](Database/README.md)

## 📁 9. Repository Structure
TravelMate/
├── Frontend/                 # HTML, CSS, JS templates and static assets
│   ├── index.html
│   └── README.md
├── Backend/                  # Flask application, routes, and database connection
│   ├── app.py
│   └── README.md
├── Database/                 # MySQL schema scripts and Data Dictionary
│   ├── travelmate.sql
│   └── README.md
├── Documentation/            # Project scope, DFD, ERD, and Use Case diagrams
│   ├── project-scope.md
│   └── diagrams/
│       └── TravelMate-DFD-Level1.pdf
├── Testing/                  # Module-wise test plan and test cases
│   └── README.md
├── .gitignore
└── README.md

## ⚙️ 10. Installation and Setup
Clone the repository:
```bash
git clone https://github.com/Vaishnaviiieeee/TravelMate.git
cd TravelMate
```
Dependency installation steps will be added after the technology stack is confirmed. Never commit `.env` files or API keys; share a `.env.example` instead.

## ▶️ 11. How to Run the Project
Currently only placeholder pages exist, so there is nothing functional to run. Open `Frontend/index.html` in a browser to see the blank page. Run instructions will be updated as development progresses.

## 🧪 12. Testing Information
No automated tests exist yet. A module-wise test plan outline is in [`Testing/README.md`](Testing/README.md).

## 📊 13. Project Status
| Module | Design (DFD) | Implementation |
|--------|:-----------:|:--------------:|
| 1.0 Manage Accounts and Auto-Verify Guides | ✅ Done | ⏳ Planned |
| 2.0 Book Tour Guide | ✅ Done | ⏳ Planned |
| 3.0 Explore Destinations | ✅ Done | ⏳ Planned |
| 4.0 Plan Trip | ✅ Done | ⏳ Planned |
| 5.0 Manage Expenses and Trip Report | ✅ Done | ⏳ Planned |
| 6.0 Match Companions and Chat | ✅ Done | ⏳ Planned |
| 7.0 Auto-Moderate Reports | ✅ Done | ⏳ Planned |

**Current stage:** Repository set up, analysis/design phase (Level-1 DFD complete). Implementation has not started.

## 🚀 14. Future Enhancements
*(Ideas beyond the current scope — to be discussed with your guide)*
- Mobile application version
- Notifications for bookings and chat messages
- Multi-language support

## 👩‍💻 15. Development Team / Contributors
| Name | Role | GitHub |
|------|------|--------|
| Vaishnavi Sonawane | Developer | [@Vaishnaviiieeee](https://github.com/Vaishnaviiieeee) |
| Vedanti Pawar | Developer | [@Vedantii17]https://github.com/Vedantii17). |

**Institution / Course:** MCA *(IMCC College Kothrud Pune)*  
**Project Guide:** *(Mukul L. Kulkarni)*
