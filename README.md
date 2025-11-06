# LeftOverFoodDistribution — Auth UI (Login & Signup)

A lightweight, framework-free auth interface (login and signup) for the LeftOverFoodDistribution website.

## Getting Started

Open `index.html` (Login) or `signup.html` (Signup) in a modern browser. No build step required.

## Files

- `index.html`: Login page entry and markup container
- `styles.css`: Visual styles and responsive layout
- `app.js`: Login logic and validation
- `signup.html`: Signup page markup
- `signup.js`: Signup logic and validation
- `distribution.html`: Leftover food distribution page
- `distribution.js`: Capture and list leftover entries

## Customization

- Update colors in `:root` within `styles.css`.
- Replace the placeholder brand mark in `app.js` if you have a logo.
- Wire up the submit handlers in `app.js` and `signup.js` to your real auth API.
  - After login, the app redirects to `distribution.html`.

## Accessibility

- Semantic form controls with labels
- Focus styles and keyboard navigation
- Live regions for validation errors

## Notes

- OAuth buttons are placeholders. Connect them to your provider flows.
 - Demo auth stores users in `localStorage` on signup and validates on login. Not for production.
