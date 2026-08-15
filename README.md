# Skillpath Courses Component

This is a Framer React code component built for the WebVeda junior developer assignment.

The component fetches live course data from the provided API and renders a responsive course grid for Skillpath, a fake learning platform. It handles loading, error, empty, and working states, including the flaky API behavior described in the assignment.

Features include:

- Live course data fetching with `fetch()`
- Country-based INR/USD price formatting
- Fallback INR pricing when the country API fails
- Responsive grid: 3 columns desktop, 2 tablet, 1 mobile
- Loading skeleton cards
- Retry button for API errors
- Search by course title
- Sort by price
- Refundable badge
- Two Framer property controls: accent color and refundable badge visibility
