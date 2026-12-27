# All Campus Is Dead

A top-down school survival game with a connected campus, a rooftop, six escape routes and a six-stage campaign.

## Launch

Open **All Campus Is Dead.html** in a modern desktop browser for the standalone version. No installation or internet connection is required.

For the source version, open a terminal in this folder and run:

    node server.js

Then visit http://127.0.0.1:8080. Node.js 18 or newer is recommended. You can also open `index.html` directly. Browser rules for local files can vary, so the local server is recommended if saving does not work when opening a file.

## Controls

| Control | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift | Sprint |
| C | Toggle crouch |
| E | Interact, search, open doors, use stairs, recruit or hide |
| F | Push nearby infected away |
| Space | Dodge |
| G | Toss a noise bottle |
| B | Barricade a nearby door or window with a board |
| L | Lock or unlock a nearby door |
| Q | Toggle flashlight |
| R | Use a battery |
| I | Inventory |
| M | Open or close the live campus map |
| T | Open or close the survivor radio |
| Home | Center the game view on the player |
| Esc | Pause or close a dialog |

Touch devices show movement and action controls. More actions are in the **More** menu.

The expanded map shows room names and survivor signals on each floor. Scroll or use the zoom buttons to zoom, drag to pan, and select a friend to focus their location. Shift + scroll pans horizontally and Alt + scroll pans vertically. The simulation continues while the map is open. You can also drag or scroll the game scene to look around, then press Home to return to the player.

The field radio connects you to the game's survivor characters. They send messages and location updates during play. Select a contact to request their location, share yours, send a text message, or ask them to follow, stay hidden, or head to reception. Select a location in a message to open it on the map. Rings mark the last shared positions. Radio history and shared positions are saved locally.

Gold squares on the expanded map mark hiding spots. Near a spot, look for the H marker and press E to hide. Stay still to remain concealed, and press E or move to leave. Very close infected may still notice you.

## Playing

Leave the classroom, search two supply caches, and reach the playground. You can recruit students with E and lead them to reception or the medical room. Reaching either safe area also advances the campaign if you choose to travel alone.

Explore the campus for keys and supplies. The main gate is immediately available once the campaign reaches the escape stage. The back gate needs the gate key, the car needs a vehicle key, the bus needs a vehicle key and fuel, the rooftop needs the roof access key, and the boundary wall needs a board. Search the principal’s office, storage room, security locker and parking supplies for these items. Interact with an exit to begin its final horde event and stay near the exit until the timer ends.

Inventory has a weight limit. Use or discard supplies in the inventory screen. Doors can be opened or locked, and selected desks can be moved with E. Crouching and hiding reduce detection. Saves are stored in the browser automatically and can also be made from the pause menu. Continue loads the latest save. Starting a new game replaces it after confirmation.

Sound starts after a user gesture. Settings include volume, brightness and camera smoothing. Audio uses browser synthesis and speech where available.

## Source and checks

- `world.js` contains campus geometry and authored placements.
- `core.js` contains simulation, navigation, inventory, missions and persistence.
- `art.js` draws the original procedural environment and characters.
- `ui.js`, `index.html` and `style.css` provide rendering and interface.
- `map-view.js` handles map panning, zooming and viewport bounds.
- `theme.css` contains the crimson horror theme and radio styling.
- `server.js` serves the source files locally.
- `build.js` creates the standalone HTML file.
- `tests.js` and `ui-tests.js` cover simulation and interface integration with a DOM/canvas test double.

Run `npm test` for the automated checks and `npm run build` to rebuild the standalone HTML. No package installation is needed.

Higgsfield image generation could not be submitted because the connected account had no credits. The game uses locally drawn original art throughout. The survival action uses non-graphic pushing and distraction, without a weapon system.
