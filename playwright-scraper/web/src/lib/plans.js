// Plans shown on the landing and pricing pages.
// PLACEHOLDER PRICES: every number here is an example to be replaced by the
// business before launch. The monthly limits shown come from the server
// (src/plans.js) when it is reachable; prices are charged by the payment
// provider, so keep these numbers the same as the prices set up there.
export const YEARLY_DISCOUNT = 0.2; // 20% off when billed yearly
export const CONTACT_EMAIL = ''; // set a sales address to turn "Talk to us" into an email link

export const PLANS = [
  { id: 'free', name: 'Free', monthly: 0, blurb: 'Try it on a few companies.', cta: 'Start free',
    points: ['25 verified people per month', 'Describe your customer in plain words', 'Fit score and reason for every person', 'Copy to a spreadsheet'] },
  { id: 'starter', name: 'Starter', monthly: 49, blurb: 'For one person doing outreach.', cta: 'Start free',
    points: ['300 verified people per month', 'LinkedIn activity check', 'Excel and CSV export', 'Replace a person with the next match'] },
  { id: 'growth', name: 'Growth', monthly: 149, blurb: 'For a sales team with steady volume.', cta: 'Start free', featured: true,
    points: ['1,200 verified people per month', 'Everything in Starter', 'Saved customer profiles', 'Company size and "not wanted" filters', 'AI reading of unusual designations'] },
  { id: 'scale', name: 'Scale', monthly: null, blurb: 'For agencies and large teams.', cta: 'Talk to us',
    points: ['Custom volume', 'Everything in Growth', 'Several client projects', 'Help with setup'] }
];

// Rows of the comparison table: [feature, free, starter, growth, scale]
export const COMPARE = [
  ['Verified people per month', '25', '300', '1,200', 'Custom'],
  ['Plain-language customer brief', true, true, true, true],
  ['Fit score with reason', true, true, true, true],
  ['Evidence link for every person', true, true, true, true],
  ['LinkedIn activity check', false, true, true, true],
  ['Excel and CSV export', false, true, true, true],
  ['Company size and "not wanted" filters', false, false, true, true],
  ['Saved customer profiles', false, false, true, true],
  ['Several client projects', false, false, false, true]
];

export const FAQ = [
  ['What counts as a verified person?', 'A person whose designation and current employer we read on their LinkedIn profile during your search. People we could only partly confirm are marked Likely or Unverified, and they do not use your monthly allowance.'],
  ['What if a person has left the company?', 'We check the current employer during the search. If the profile shows they have left, the person is rejected and the next match is taken.'],
  ['Do I need to know job titles?', 'No. Write what you sell and who you want to reach. We turn it into designations and seniority levels and show you what we understood before the search runs.'],
  ['Can I see why a person was picked?', 'Yes. Every person has a fit score, the reason for it, what was confirmed, and a link to the source.'],
  ['Which countries do you cover?', 'You can search any country or region. Results depend on how many people at the company have public LinkedIn profiles.'],
  ['Can I change or cancel my plan?', 'Yes, at any time, from the account panel in the app.']
];
