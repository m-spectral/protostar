// Distinctive activities can establish several independent routes in one passage.
// General topic words only nominate candidates for a curator.
const rules = {
  'Governance and Strategy': [
    /\b(board (?:of directors|meeting|packet|resolution|vote|approval)|quorum|bylaws?|strategic (?:goal|plan)s?|trustees?|motions? (?:passed|adopted))\b/i,
    /\b(board|meeting|strategy|motion|governance)\b/i
  ],
  'Resource Development': [
    /\b(fundrais\w*|donors?|funder briefings?|grant (?:application|proposal|opportunit\w*)s?|letters? of inquiry|stewardship|pledges?|funding opportunit\w*)\b/i,
    /\b(grants?|funders?|proposal|funding)\b/i
  ],
  'Programs and Impact': [
    /\b(service (?:delivery|visits?|sessions?)|participants?|beneficiar\w*|eligibility criteria|referrals?|program (?:outcomes?|delivery|services?)|households? served|meals? (?:served|delivered))\b/i,
    /\b(programs?|partners?|services?|impact)\b/i
  ],
  'Communications and Advocacy': [
    /\b(press releases?|newsletters?|media statements?|spokespersons?|advocacy|campaign messaging|social media|public statements?|policy briefs?)\b/i,
    /\b(communications?|publicity|media|campaigns?)\b/i
  ],
  'Finance, Legal and Operations': [
    /\b(budgets?|expenditures?|invoices?|allowable costs?|audit\w*|financial reports?|grant compliance|grant reporting|reporting (?:deadline|requirement)s?|contract renewals?|accounts? payable|operating (?:fund|expense)s?)\b/i,
    /\b(agreements?|contracts?|finance|spending|amendments?|operations?)\b/i
  ],
  'People and Culture': [
    /\b(hiring|recruitment|job descriptions?|volunteer (?:training|onboarding|roles?)|staff (?:training|onboarding)|employee\w*|handbooks?|personnel|human resources|onboarding)\b/i,
    /\b(staff|roles?|volunteers?|training|people)\b/i
  ]
};

function suggest(fact) {
  const passage = [fact.predicate, fact.quote].join(' ').replace(/[_-]/g, ' ');
  const strong = [], weak = [], matches = [];
  for (const [pillar, [distinctive, general]] of Object.entries(rules)) {
    const hit = distinctive.exec(passage);
    if (hit) {
      strong.push(pillar);
      matches.push(hit[0]);
    } else if (general.test(passage + ' ' + fact.subject)) weak.push(pillar);
  }
  return {suggested: strong.length ? strong : weak, pillars: strong.slice(), held: !strong.length,
    reason: strong.length ? 'Matched: ' + matches.join(', ') :
      weak.length ? 'Only general topic or heading cues matched.' : 'No distinctive pillar cue matched.'};
}

module.exports = {suggest, PILLARS: Object.keys(rules)};
