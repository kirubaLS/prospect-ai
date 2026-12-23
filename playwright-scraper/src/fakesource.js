// A made-up people source for tests and load tests (PEOPLE_SOURCE=fake).
// It calls nobody and costs nothing; the people it returns do not exist.
// FAKE_SOURCE_DELAY_MS sets how long each call pretends to take.
const { defineSource, registerSource } = require('./sources');

const TITLES = ['Chief Technology Officer', 'IT Director', 'Head of IT', 'IT Manager', 'Procurement Manager', 'Finance Director', 'Operations Manager', 'Chief Financial Officer'];
const FIRST = ['Asha', 'Ben', 'Chen', 'Dara', 'Elif', 'Femi', 'Gita', 'Hugo'];

function fakeSource(env = process.env) {
  const delay = parseInt(env.FAKE_SOURCE_DELAY_MS || '50', 10);
  return defineSource({
    name: 'fake',
    newLedger: () => ({ peopleSearch: 0, orgSearch: 0, orgEnrich: 0, peopleEnrich: 0, peopleEnriched: 0, estimatedCredits: 0, webSearches: 0 }),
    async searchPeople(org, filters = {}, opts = {}) {
      if (opts.ledger) opts.ledger.peopleSearch++;
      if (delay) await new Promise((r) => setTimeout(r, delay));
      const slug = String(org.domain || org.name || 'company').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      const want = (filters.titles || []).map((t) => String(t).toLowerCase());
      const all = TITLES.map((title, i) => ({ apolloId: `fake-${slug}-${i}`, name: `${FIRST[i]} ${slug.slice(0, 6)}son`, firstName: FIRST[i], lastMasked: '', nameMasked: false, title, headline: title, seniority: '', departments: [], profileUrl: `https://www.linkedin.com/in/fake-${slug}-${i}`, location: 'Testland', company: org.name || slug, apolloOrgName: org.name || slug }));
      const people = want.length ? all.filter((p) => want.some((w) => p.title.toLowerCase().includes(w) || w.includes(p.title.toLowerCase()))) : all;
      const page = filters.page || 1;
      const per = filters.perPage || 10;
      return { people: people.slice((page - 1) * per, page * per), total: people.length };
    }
  });
}
registerSource('fake', fakeSource);

module.exports = { fakeSource };
