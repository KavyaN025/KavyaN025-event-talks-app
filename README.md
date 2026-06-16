# BigQuery Release Notes Explorer ⚡

An elegant, developer-centric dashboard to browse, search, filter, and share Google Cloud BigQuery release notes. Built using Python Flask for the backend, and vanilla HTML5, CSS3, and JavaScript on the frontend.

---

## ✨ Features

- **Granular Update Parsing**: Google's official release feed groups all updates for a single date into one block. This application parses and breaks down the XML entries into individual, selectable cards (e.g. Features, Issues, Deprecations).
- **Instant Search & Filters**: Search through release text dynamically or filter items using category filters (Feature, Issue, Deprecation) from the sidebar.
- **In-Memory Caching**: Caches parsed results for 15 minutes to guarantee instant page loads.
- **Refresh Spinner**: Bypass the cache and trigger a manual sync to pull live updates with visual feedback.
- **Twitter / X Integration**:
  - **Quick Tweet**: Post individual release cards with one click.
  - **Multi-Select Draft**: Check multiple items and press "Tweet Selected" to compile an aggregated bulleted list of releases.
  - **Composer Modal**: Preview, edit, and check character counts (warning indicators if draft exceeds 280 characters) before opening the X/Twitter intent composer.
- **Copy to Clipboard**: Copy text formatting directly from any card.
- **Responsive Layout**: Seamlessly transitions between dual-pane desktop screens and stacked mobile layouts.

---

## 🛠️ Tech Stack

- **Backend**: Python 3.13, Flask 3.1, Requests (HTTP feed requests), BeautifulSoup 4 (nested HTML node parsing).
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (custom CSS custom properties, grid layouts, glassmorphic filters, and CSS keyframe animations), ES6 JavaScript.
- **Icons**: FontAwesome 6, custom SVGs.
- **Typography**: Google Fonts (Outfit, Inter).

---

## 📁 Repository Structure

```
├── static/
│   ├── css/
│   │   └── style.css      # Themes, responsive grid, animations, glassmorphic cards
│   └── js/
│       └── main.js        # Data binding, state, filters, copy/tweet scripts
├── templates/
│   └── index.html         # Main page skeleton and modal forms
├── app.py                 # Flask server, Atom feed parsing, and cache endpoints
├── .gitignore             # Python and IDE file exclusions
└── README.md              # Project documentation
```

---

## 🚀 Setup & Installation

Follow these steps to run the application on your machine:

### 1. Clone the Repository
```bash
git clone https://github.com/KavyaN025/KavyaN025-event-talks-app.git
cd KavyaN025-event-talks-app
```

### 2. Verify Python Installation
Make sure Python is installed (the project is verified on Python `3.13.3`):
```bash
python --version
```

### 3. Run the Server
Launch the Flask development server:
```bash
python app.py
```

### 4. Open the App
Open your favorite web browser and navigate to:
```
http://127.0.0.1:5000
```
