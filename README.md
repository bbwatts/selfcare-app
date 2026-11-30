# Mental Health Selfcare App

A mobile and web app built with React Native and Expo that helps a user clear their mind with a daily walk and track how they feel over time.

## What It Does

- **Walk map:** Shows the user's live location on a map during a walk.
- **Mood notes:** The user picks a mood from 1 to 5, writes a short note (up to 200 characters), and saves it.
- **Full note management (CRUD):** Saved notes can be created, viewed in a list, edited, and deleted. Saving an edit replaces the old note instead of creating a duplicate.
- **Local database storage:** Notes are saved on the device in a SQLite database, so they are still there when the app is closed and reopened, and when the web page is refreshed.
- **Error handling:** Loading and saving notes are wrapped in try/catch, so a storage problem shows a plain status message instead of crashing the app.

Each note is also marked with a sync status, "pending" when it is created or edited. Tapping Sync Now updates every pending note to "synced" in the database with a single UPDATE statement.

The saved notes list also has a search box. Typing in it filters the list to only the notes whose text contains the search term.

## How To Run It

1. Clone this repository.
2. Run `npm install` in the project folder.
3. Run `npx expo start`.
4. For mobile, open the app in Expo Go or an emulator. For web, press `w` in the Expo terminal, or run `npx expo start --web`.

The web version uses a `metro.config.js` file in the project root. It adds `wasm` to Metro's asset types and adds the Cross-Origin-Embedder-Policy and Cross-Origin-Opener-Policy headers, which the web build of SQLite needs to load.

## Tech Stack

- React Native with Expo and TypeScript
- Expo Router for navigation between screens
- expo-sqlite for the local database
- Expo Location and maps for the live walk map

## Data Storage: SQLite

Notes are stored in a SQLite database file named `notes.db`, in a table named `notes`:

| Column | Type | Notes |
| --- | --- | --- |
| id | TEXT | Primary key, one unique id per note |
| text | TEXT | The note text, 200 characters or less |
| createdAt | TEXT | Date and time the note was created |
| mood | INTEGER | Mood rating from 1 to 5 |
| syncStatus | TEXT | "pending" or "synced" |

No note data is stored in JSON or in JavaScript files. AsyncStorage is not used for notes.

### CRUD Operations

- **Create:** Saving a new note runs `INSERT INTO notes (id, text, createdAt, mood, syncStatus) VALUES (?, ?, ?, ?, ?)`.
- **Read:** When the screen opens, `SELECT * FROM notes` loads every saved note into the list.
- **Update:** Saving an edit runs `UPDATE notes SET text = ?, mood = ?, syncStatus = ? WHERE id = ?`, so the edited note keeps its original id and date.
- **Delete:** Tapping Delete runs `DELETE FROM notes WHERE id = ?`, removing only that note.

On mobile the database is opened with `openDatabaseAsync`. The same async code also runs on web, where the SQLite worker needs time to load before the database can be opened.

## Data Structures

This project uses three ways of holding and finding the notes data: an Array, a Hash Table, and the SQLite table.

### 1. Array (in the app)

The notes on screen are held in a JavaScript array in React state. Each item in the array is a note object with text, createdAt, id, syncStatus, and mood fields. The array keeps the notes in order, and the list screen walks the whole array to display every note, which is a traversal. The search box also works on the array: it filters the array by checking each note's text against the search term.

In memory, the array is a single ordered collection of references to note objects. Adding a note appends a new object reference at the end, deleting rebuilds the array without the removed item, and editing replaces the fields of the matching object.

### 2. Hash Table (JavaScript Map, in the app)

The app also builds a JavaScript `Map` named `notesById` from the array. A Map is a hash table: each note's id is the key, and the note object is the value. The id is run through a hash function to decide where the entry is stored, so the note can be found again directly from its id instead of by scanning. The Edit button uses this structure: when a note is tapped for editing, `notesById.get(item.id)` returns that exact note.

The Map is rebuilt from the current array whenever the notes change, which costs O(n) to build, and after that each lookup is O(1) on average.

### 3. SQLite Table (on disk, B-tree storage)

In the database, the same notes are stored as rows in a table. SQLite stores a table as a B-tree keyed by the primary key, so looking up, updating, or deleting one row by id uses the tree instead of scanning every row. Each row holds the same five fields as the array objects, in fixed columns.

### Comparison: Two Implementations of Finding One Note by ID

Finding one note by its id is implemented two different ways in this app, once with the Array and once with the Hash Table:

| | Array search | Hash Table lookup (`Map.get()`) |
| --- | --- | --- |
| How it works | Checks notes one at a time from the start until the id matches | Hashes the id and goes straight to the matching entry |
| Time | O(n), slower as the list grows | O(1) average, does not grow with the list |
| Extra cost | None, the array is already there | Building the Map costs O(n) and O(n) extra memory |
| Order | Keeps display order | No useful order, keys only |
| Best for | Small lists, and showing notes in order | Finding one exact note fast, like loading it into the edit form |

The Array version is simpler and is what displays and filters the list. The Hash Table version is faster for the single-note lookup Edit needs, at the cost of building and storing the index. With a handful of notes the difference is invisible, but at thousands of notes the Array search checks up to thousands of items while the Hash Table still goes straight to the answer.

## Complexity Analysis

n = the number of saved notes.

| Operation | Array (in app) | Hash Table (Map) | SQLite table |
| --- | --- | --- | --- |
| Insert a note | O(1) to append at the end | O(1) average to add one entry (rebuilding the whole Map is O(n)) | O(log n) to insert the row into the B-tree |
| Delete a note | O(n), the array is searched and rebuilt without it | O(1) average to remove one entry | O(log n) to find the row by id and remove it |
| Search by id | O(n) worst case, checking each note in order | O(1) average using the hashed key | O(log n) using the primary key |
| Traverse / display all notes | O(n), every note is visited once | O(n), every entry is visited once | O(n) for `SELECT *`, every row is returned |
| Memory / storage | O(n), one object per note | O(n), one entry per note, in addition to the array | O(n), one row per note |

All three structures use O(n) space, because every note has to be stored once in each place it is held. The difference is search time: the array pays O(n) to find a note by id, the hash table pays O(1) on average, and the database pays O(log n) because of its tree index.

## What I Learned

The biggest part of this project was moving my notes from AsyncStorage to a real SQLite database. AsyncStorage was storing my notes as JSON, so I rebuilt saving, loading, editing, and deleting around SQL: INSERT to create, SELECT to read, UPDATE to edit, and DELETE to remove. Getting edit to save over the old note instead of making a duplicate took the most debugging.

The web version taught me the most about how the tools work under the app. SQLite on web runs as WebAssembly in a worker, so I had to add a Metro config for wasm files, and then switch from the sync database calls to the async ones because the web worker is not ready the instant the screen loads. The same async code ended up working on mobile and web, which was a better design anyway.

For the data structures part of the project, I added a search box that filters the notes array, and a hash table (a JavaScript Map keyed by note id) that the Edit button uses to find a note directly instead of scanning the array. Comparing those two ways of finding the same note made the Big O difference real: the array search gets slower with every note added, the hash table lookup does not.

## Track

Software Development (SD) track. Final Capstone Project and Mobile Application Development final project.
