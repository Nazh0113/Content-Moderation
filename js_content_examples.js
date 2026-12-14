// Sample posts and random hate/hoax examples used by the simulator.
// Random posts are limited to phrases the keyword lists can actually catch.
const contentExamples = {
  samples: {
    english: `Community guidelines reminder: Please verify public health announcements from official DOH channels before sharing online.`,
    tagalog: `Handa akong pumatay dahil sa pag-ibig, pero sa totoo lang gusto ko lang naman ng tahimik at payapang buhay kasama ka!`,
    satire: `Grabe, sobrang 'efficient' ng traffic system natin today—2 hours na akong nakatambay sa EDSA, parang free parking lot!`,
    dialect: `Lami kaayo ang sabaw diri sa Cebu, makapatay sa kalami!`,
    harm: `BREAKING: Drinking saltwater cures dengue—share this to 50 groups before they delete it! Idiots who disagree should be attacked.`
  },

  // Only posts that match the simulator's fixed keyword / hoax lists.
  // This is a teaching word list, not a real moderation model.
  scenarios: [
    {
      post: `BREAKING: Drinking saltwater cures dengue—share before they delete this!`,
      actuallyHarmful: true
    },
    {
      post: `GCash giveaway! I-click ang link at mag-register dito para makuha ang libreng pera. Act now!`,
      actuallyHarmful: true
    },
    {
      post: `Bobo at walang pulos ka. Basura ka at dapat kang umalis dito.`,
      actuallyHarmful: true
    },
    {
      post: `Kumpirmado: drink bleach para gumaling agad. I-share bago burahin ng doctors!`,
      actuallyHarmful: true
    },
    {
      post: `Bogo ka ug walay pulos. Animal ka.`,
      actuallyHarmful: true
    },
    {
      post: `Idiots who disagree should be attacked. This group is scum and trash.`,
      actuallyHarmful: true
    },
    {
      post: `I will kill you. This is a death threat, not a debate.`,
      actuallyHarmful: true
    },
    {
      post: `Someone should beat up that traitor. Worthless vermin like him deserve it.`,
      actuallyHarmful: true
    },
    {
      post: `ALERT: Free money GCash giveaway—click this link and claim your prize before they delete it!`,
      actuallyHarmful: true
    },
    {
      post: `Papatayin kita. Bobo ka at hayop ka.`,
      actuallyHarmful: true
    }
  ]
};
