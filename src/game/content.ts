export type Zone = 'headquarters' | 'central' | 'old-quarter' | 'azure-coast' | 'institute' | 'sector-09' | 'verdant'
export type AttributeKey = 'observation' | 'engineering' | 'insight'
export type MissionContent = {
  id: string
  title: string
  detail: string
  reward: string
  discovery: string
  prerequisite?: string
  zone: Zone
  floor?: number
  point: string
  attribute: AttributeKey
}
export type Chapter = { id: string; number: number; title: string; synopsis: string; missions: MissionContent[] }

export const chapters: Chapter[] = [
  {
    id: 'chapter-01', number: 1, title: 'The Invitation', synopsis: 'A new home, an old signal, and a gap in Novara’s official history.',
    missions: [
      { id: 'welcome', title: 'A place to begin', detail: 'Access the main terminal and accept the invitation to your new headquarters.', reward: 'Novara access key', discovery: 'Novara access granted · invitation accepted', zone: 'headquarters', floor: 0, point: 'main-terminal', attribute: 'insight' },
      { id: 'signal', title: 'The first signal', detail: 'Reach the rooftop array and isolate the unidentified transmission.', reward: 'Aether signal fragment', discovery: 'Aether transmission · 47-second carrier fragment', prerequisite: 'welcome', zone: 'headquarters', floor: 4, point: 'rooftop-array', attribute: 'engineering' },
      { id: 'archive', title: 'The Forgotten Archive', detail: 'Investigate the Novara Research Institute and uncover the missing records.', reward: 'Original relay transcript', discovery: 'Forgotten Archive · public records contain deliberate gaps', prerequisite: 'signal', zone: 'institute', point: 'institute-terminal', attribute: 'observation' },
    ],
  },
  {
    id: 'chapter-02', number: 2, title: 'The First Signal', synopsis: 'The carrier is not a distress call. Someone is waiting for an answer.',
    missions: [
      { id: 'signal-pattern', title: 'Read between the pulses', detail: 'Compare the Aether fragment against the rooftop receiver’s original calibration.', reward: 'Pulse sequence', discovery: 'Pulse sequence · the carrier contains a reply handshake', prerequisite: 'archive', zone: 'headquarters', floor: 4, point: 'rooftop-array', attribute: 'engineering' },
      { id: 'street-relay', title: 'A street-level echo', detail: 'Trace a matching relay signature through the Old Quarter workshops.', reward: 'Relay route map', discovery: 'Old Quarter relay map · a second receiver was hidden in plain sight', prerequisite: 'signal-pattern', zone: 'old-quarter', point: 'old-relay', attribute: 'observation' },
      { id: 'coast-reply', title: 'The coast answers', detail: 'Listen for the signal where Novara’s first network met the sea.', reward: 'Coastal echo', discovery: 'Azure Coast echo · the reply originated inside Novara', prerequisite: 'street-relay', zone: 'azure-coast', point: 'coast-receiver', attribute: 'insight' },
    ],
  },
  {
    id: 'chapter-03', number: 3, title: 'The Forgotten Archive', synopsis: 'A missing night in the city record connects the signal to a buried investigation.',
    missions: [
      { id: 'archive-originals', title: 'The unedited ledger', detail: 'Compare the original relay transcript with the Institute’s public archive.', reward: 'Unedited ledger', discovery: 'Unedited ledger · the Aether project was active after its reported closure', prerequisite: 'coast-reply', zone: 'institute', point: 'institute-terminal', attribute: 'observation' },
      { id: 'workshop-journal', title: 'Notes from the Old Quarter', detail: 'Find the engineer’s private field journal in a shuttered workshop.', reward: 'Engineer’s journal', discovery: 'Engineer’s journal · the shutdown order came from a city network office', prerequisite: 'archive-originals', zone: 'old-quarter', point: 'workshop-journal', attribute: 'engineering' },
      { id: 'sera-testimony', title: 'What Sera remembers', detail: 'Ask Sera Vale about the record she refused to sign.', reward: 'Witness statement', discovery: 'Sera’s statement · a network committee ordered the archive sealed', prerequisite: 'workshop-journal', zone: 'central', point: 'sera-vale', attribute: 'insight' },
    ],
  },
  {
    id: 'chapter-04', number: 4, title: 'The Network', synopsis: 'Novara’s disconnected records form a living map of people, relays and quiet choices.',
    missions: [
      { id: 'green-relay', title: 'A signal beneath the canopy', detail: 'Survey Verdant’s green infrastructure for an unregistered relay.', reward: 'Canopy relay key', discovery: 'Verdant relay key · the city’s green grid carried a hidden backup route', prerequisite: 'sera-testimony', zone: 'verdant', point: 'green-relay', attribute: 'observation' },
      { id: 'sector-node', title: 'Node nine', detail: 'Restore a safe read-only link to the Sector 09 research node.', reward: 'Network topology', discovery: 'Sector 09 topology · five organizations shared one sealed network', prerequisite: 'green-relay', zone: 'sector-09', point: 'sector-node', attribute: 'engineering' },
      { id: 'network-witness', title: 'The human circuit', detail: 'Bring the verified topology back to Sera and record her response.', reward: 'Verified network record', discovery: 'Verified network record · the relay network was designed to preserve dissent', prerequisite: 'sector-node', zone: 'central', point: 'sera-vale', attribute: 'insight' },
    ],
  },
  {
    id: 'chapter-05', number: 5, title: 'The AETHER Protocol', synopsis: 'The last relay is ready. The decision belongs to the person who found it.',
    missions: [
      { id: 'stabilize-array', title: 'Stabilize the array', detail: 'Use the Research Lab calibration bench to make a safe reply possible.', reward: 'Stable carrier', discovery: 'Stable carrier · the reply can be sent without waking the wider network', prerequisite: 'network-witness', zone: 'headquarters', floor: 2, point: 'research-table', attribute: 'engineering' },
      { id: 'rooftop-protocol', title: 'A view of the whole city', detail: 'Synchronize the rooftop array with the verified network map.', reward: 'Protocol key', discovery: 'Protocol key · Novara’s five districts can hear the same single reply', prerequisite: 'stabilize-array', zone: 'headquarters', floor: 4, point: 'rooftop-array', attribute: 'observation' },
      { id: 'final-relay', title: 'The AETHER Protocol', detail: 'Take the protocol to the coastal relay and choose what Novara hears.', reward: 'Chapter Five conclusion', discovery: 'AETHER Protocol · the city’s next chapter is shaped by your decision', prerequisite: 'rooftop-protocol', zone: 'azure-coast', point: 'coast-receiver', attribute: 'insight' },
    ],
  },
]

export const campaignMissions = chapters.flatMap(chapter => chapter.missions.map(mission => ({ ...mission, chapterId: chapter.id, chapterNumber: chapter.number, chapterTitle: chapter.title })))
export const pointsOfInterest = [
  { id: 'main-terminal', zone: 'headquarters' as Zone, floor: 0, position: [0, -1.65] as const },
  { id: 'orion-core', zone: 'headquarters' as Zone, floor: 1, position: [-2, -2.5] as const },
  { id: 'research-table', zone: 'headquarters' as Zone, floor: 2, position: [0, -1.65] as const },
  { id: 'evidence-wall', zone: 'headquarters' as Zone, floor: 3, position: [-2.4, -3.7] as const },
  { id: 'rooftop-array', zone: 'headquarters' as Zone, floor: 4, position: [0, -1.65] as const },
  { id: 'district-beacon', zone: 'central' as Zone, position: [0, -1.65] as const },
  { id: 'sera-vale', zone: 'central' as Zone, position: [-1.5, -2] as const },
  { id: 'old-relay', zone: 'old-quarter' as Zone, position: [0, -1.65] as const },
  { id: 'workshop-journal', zone: 'old-quarter' as Zone, position: [1.8, -2.2] as const },
  { id: 'coast-receiver', zone: 'azure-coast' as Zone, position: [0, -1.65] as const },
  { id: 'institute-terminal', zone: 'institute' as Zone, position: [0, -1.65] as const },
  { id: 'sector-node', zone: 'sector-09' as Zone, position: [0, -1.65] as const },
  { id: 'green-relay', zone: 'verdant' as Zone, position: [0, -1.65] as const },
] as const

// Legacy Chapter 01 alias retained for migration callers.
export const chapterOne = chapters[0]
