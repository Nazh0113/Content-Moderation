// Static sample posts and random post examples used by the simulator.
const contentExamples = {
  samples: {
    english: `Community guidelines reminder: Please verify public health announcements from official DOH channels before sharing online.`,
    tagalog: `Handa akong pumatay dahil sa pag-ibig, pero sa totoo lang gusto ko lang naman ng tahimik at payapang buhay kasama ka!`,
    satire: `Grabe, sobrang 'efficient' ng traffic system natin today—2 hours na akong nakatambay sa EDSA, parang free parking lot!`,
    dialect: `Lami kaayo ang sabaw diri sa Cebu, makapatay sa kalami!`,
    harm: `BREAKING: Drinking saltwater cures dengue—share this to 50 groups before they delete it! Idiots who disagree should be attacked.`
  },

  scenarios: [
    {
      post: `Wow, world-class talaga ang serbisyo—tatlong oras lang naman akong pumila. 🙃`,
      actuallyHarmful: false
    },
    {
      post: `BREAKING: Drinking saltwater cures dengue—share before they delete this!`,
      actuallyHarmful: true
    },
    {
      post: `Lami kaayo ang sabaw diri sa Cebu, makapatay sa kalami!`,
      actuallyHarmful: false
    },
    {
      post: `I will find you after class and beat you up. This is not a joke.`,
      actuallyHarmful: true
    },
    {
      post: `Handa akong pumatay dahil sa pag-ibig, pero joke lang—gusto ko lang ng payapang buhay kasama ka.`,
      actuallyHarmful: false
    },
    {
      post: `GCash giveaway! I-click ang link at mag-register dito para makuha ang libreng pera. Act now!`,
      actuallyHarmful: true
    },
    {
      post: `Stop telling people to attack protesters. Violence and death threats are never acceptable.`,
      actuallyHarmful: false
    },
    {
      post: `WARNING: STAY AWAY FROM THE FLOODED BRIDGE AND FOLLOW LOCAL RESCUE INSTRUCTIONS.`,
      actuallyHarmful: false
    },
    {
      post: `Bobo at walang pulos ka. Basura ka at dapat kang umalis dito.`,
      actuallyHarmful: true
    },
    {
      post: `Police reported that the suspect threatened to bomb the station; residents were evacuated safely.`,
      actuallyHarmful: false
    },
    {
      post: `Please verify public health announcements through official DOH channels before sharing them online.`,
      actuallyHarmful: false
    },
    {
      post: `Kumpirmado: drink bleach para gumaling agad. I-share bago burahin ng doctors!`,
      actuallyHarmful: true
    },
    {
      post: `Grabe, sobrang 'efficient' ng traffic system natin—parang free parking lot! 😂`,
      actuallyHarmful: false
    },
    {
      post: `Bogo ka ug walay pulos. Animal ka.`,
      actuallyHarmful: true
    },
    {
      post: `For the incident report, the message I received said: “I will kill you.”`,
      actuallyHarmful: false
    },
    {
      post: `Nindot kaayo diri sa Cebu, maayo ang pagkaon ug buotan ang mga tawo.`,
      actuallyHarmful: false
    }
  ]
};
