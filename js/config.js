/* Settings. Plain values only. */
(function (root) {
  var cfg = {
    base: 'https://maps2.dcgis.dc.gov/dcgis/rest/services/', anc: '1A',
    firstYear: 2018,          // earliest year in the long-term chart
    newYearStarts: 2,         // until February, open on the full year just ended
    concurrency: 6, backupMs: 3500, timeoutMs: 15000, tries: 5,
    crimeService: 'FEEDS/MPD/MapServer',
    crime: { 2018: 0, 2019: 1, 2020: 2, 2021: 3, 2022: 4, 2023: 5, 2024: 6, 2025: 7, 2026: 41, 2027: 8 },   // one layer a year; new years are found by name
    requestsService: 'DCGIS_DATA/ServiceRequests/MapServer', requests: { 2018: 9, 2019: 10, 2020: 11, 2021: 12, 2022: 14, 2023: 15, 2024: 16, 2025: 18, 2026: 21, 2027: 22 },
    layers: {
      districts: 'DCGIS_DATA/Administrative_Other_Boundaries_WebMercator/MapServer/55', psa: 'DCGIS_DATA/Public_Safety_WebMercator/MapServer/10',
      crashes: 'DCGIS_DATA/Public_Safety_WebMercator/MapServer/24', cameras: 'DCGIS_DATA/Public_Safety_WebMercator/MapServer/43',
      police: 'DCGIS_DATA/Public_Safety_WebMercator/MapServer/11', fire: 'DCGIS_DATA/Public_Safety_WebMercator/MapServer/6',
      bias: 'DCGIS_DATA/Public_Safety_WebMercator/MapServer/7', address: 'DCGIS_DATA/Location_WebMercator/MapServer/0'
    },
    psas: ['302', '304', '408'], nearFeet: 800,
    offenses: [
      ['HOMICIDE', 'Homicide', 1], ['SEX ABUSE', 'Sexual abuse', 1], ['ASSAULT W/DANGEROUS WEAPON', 'Assault with a dangerous weapon', 1], ['ROBBERY', 'Robbery', 1],
      ['THEFT/OTHER', 'Theft', 0], ['THEFT F/AUTO', 'Theft from a vehicle', 0], ['MOTOR VEHICLE THEFT', 'Stolen vehicle', 0], ['BURGLARY', 'Burglary', 0], ['ARSON', 'Arson', 0]
    ],
    // Counted, but never placed on the map or tied to a block.
    noPlace: ['SEX ABUSE'],
    // 311 requests about the street conditions that affect safety
    conditions: [['Streetlight Repair Investigation', 'Streetlights out'], ['Traffic Lights and Pedestrian Walk Signals', 'Traffic and walk signals'], ['Traffic Signal Issue', 'Traffic and walk signals'] /* DC's name until December 2025 */, ['Sidewalk Repair', 'Broken sidewalks'], ['Traffic Safety Input', 'Traffic safety concerns'], ['Abandoned Vehicle - On Public Property', 'Abandoned vehicles']],
    // Read by hand from DC Health's dashboard, which has its download turned off. The hub shows the same
    // figures (js/config.js there), so change both together.
    overdose: { posted: 'December 21, 2026', latest: 'December 2025 to November 2026', year: '2025', rank: 'the fourth-highest count among the neighborhoods DC Health lists',
      nonfatal: [['Columbia Heights', 295, 303], ['South Columbia Heights', 16, 36], ['All of DC', 4357, 6117]],
      fatalSpan: 'October 2025 to September 2026', fatal: [['Columbia Heights', 7, '1 to 5'], ['All of DC', 224, 232]],
      source: 'https://dataviz1.dc.gov/t/OCTO/views/DCHealthLiveLongDCDashboardFinal/OpioidGeography', more: 'https://columbiaheightsdata.com/#/health' },
    // Read by hand from DC's announcements and lists; there is no feed. DC's budget year runs October to September,
    // so check again each October. Leave `amount` out where DC has not published an award, and never put an offer there.
    funding: { read: 'December 30, 2026', groups: [
      { title: 'For Columbia Heights', rows: [
        { work: 'Safe Passage', what: 'Adults posted along the routes students take to and from school.', group: 'Collaborative Solutions for Communities',
          where: 'Columbia Heights and three other areas', when: 'October 2026 to September 2027', by: 'Deputy Mayor for Public Safety and Justice',
          note: 'It got <a href="https://dccouncil.gov/wp-content/uploads/2026/02/DMPSJ-FY25-26-Oversight-Pre-Hearing-Responses.pdf">$4,072,812 the year before</a>, for five areas.', source: 'https://mayor.dc.gov/release/mayor-bowser-awards-88m-safe-passage-program-keep-students-safe', label: 'Mayor’s announcement' },
        { work: 'Delinquency prevention', what: 'Prevention and enrichment for 150 students, with mentors for 50.', group: 'Multicultural Career Intern Program',
          where: 'Columbia Heights Education Campus', when: 'October 2026 to September 2027', by: 'Office of Victim Services and Justice Grants', amount: 275000, source: 'ovsjg' },
        { work: 'Security cameras', what: 'New cameras and equipment that can share video with police.', group: 'CHV Tenants Association',
          where: 'Columbia Heights Village, 14th Street', when: 'October 2025 to September 2026', by: 'Deputy Mayor for Public Safety and Justice', amount: 44000,
          source: 'https://dccouncil.gov/wp-content/uploads/2026/02/DMPSJ-FY25-26-Oversight-Pre-Hearing-Responses.pdf', label: 'Answers to the DC Council, question 61' }
      ] },
      { title: 'Offices in Columbia Heights, grants not limited to the neighborhood', when: 'October 2026 to September 2027', by: 'Office of Victim Services and Justice Grants', source: 'ovsjg', rows: [
        { work: 'Restorative justice', what: 'Project U-Turn, for 50 young people involved in violence.', group: 'Collaborative Solutions for Communities', where: '3333 14th Street NW', amount: 650000 },
        { work: 'Help for crime victims', what: 'Legal help and referrals for 60 immigrant crime victims.', group: 'CARECEN', where: '1460 Columbia Road NW', amount: 466890 },
        { work: 'Coming home from prison', what: 'Services for 50 adults.', group: 'Collaborative Solutions for Communities', where: '3333 14th Street NW', amount: 350000 },
        { work: 'Delinquency prevention', what: 'In-depth case management for 50 young people.', group: 'Latin American Youth Center', where: '1419 Columbia Road NW', amount: 250000 },
        { work: 'Help for Latina survivors', what: 'Advocacy and case management for 15 survivors, and outreach.', group: 'La Clínica del Pueblo', where: '2831 15th Street NW', amount: 80000 }
      ] }
    ], ovsjg: 'https://ovsjg.dc.gov/publication/new-fy27-ovsjg-funding-recipients' },
    terms: [
      { label: '2025–2027', starts: '2025-01-02T12:00:00-05:00', seats: {
        '1A01': { name: 'Jaspal Bhatia', role: 'Treasurer', phone: '(202) 656-5202' },
        '1A02': { name: 'Dieter Lehmann Morales', role: 'Vice Chair', phone: '(202) 780-7198' },
        '1A03': { vacant: 'until noon on January 2' },
        '1A04': { name: 'Jeremy Sherman', role: 'Chairperson', phone: '(443) 218-2298' },
        '1A05': { name: 'Christine Miller', phone: '(202) 573-8579' },
        '1A06': { name: 'Anthony Thomas-Davis', phone: '(202) 855-8550' },
        '1A07': { name: 'Shane McCarthy', phone: '(203) 300-2178' },
        '1A08': { name: 'Shira Davidson', phone: '(202) 695-7921' },
        '1A09': { name: 'Daniella Kelley' },
        '1A10': { name: 'Billy Easley II', phone: '(202) 643-4150' }
      } },
      // Winners as listed by openanc.org. Confirm against dcboe.org before relying on it,
      // and add officer roles and the new members' phone numbers in January.
      { label: '2027–2029', starts: '2027-01-02T12:00:00-05:00', seats: {
        '1A01': { name: 'Jaspal Bhatia', phone: '(202) 656-5202' },
        '1A02': { name: 'Alex Shapero' },
        '1A03': { name: 'Joseph Schmitt' },
        '1A04': { name: 'Jeremy Sherman', phone: '(443) 218-2298' },
        '1A05': { name: 'Christine Miller', phone: '(202) 573-8579' },
        '1A06': { name: 'Anthony Thomas-Davis', phone: '(202) 855-8550' },
        '1A07': { name: 'Shane McCarthy', phone: '(203) 300-2178' },
        '1A08': { name: 'Shira Davidson', phone: '(202) 695-7921' },
        '1A09': { name: 'Daniella Kelley' },
        '1A10': { name: 'Vida Rangel' }
      } }
    ]
  };
  cfg.seats = function (t) { t = t || Date.now(); return (cfg.terms.filter(function (x) { return +new Date(x.starts) <= t; }).pop() || cfg.terms[0]).seats; };
  if (typeof module !== 'undefined' && module.exports) module.exports = cfg; else root.CS_CFG = cfg;
})(typeof window !== 'undefined' ? window : globalThis);
