import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { Activity, Archive, ArrowDown, ArrowUp, ArrowUpRight, BookOpen, BriefcaseBusiness, Check, ChevronRight, Compass, Crosshair, Download, Headphones, Home, Map, Mic, Move3D, Pause, Play, Radio, RotateCcw, Settings, Shield, Signal, Trash2, Upload, Volume2, X, Zap } from 'lucide-react'
import { ensureAtmosphere, setAtmosphereVolumes, stopAtmosphere, voiceVolume } from './game/audio'
import { captureLocalSave, missions, useGameStore, type CampaignChoiceChapter, type Zone } from './game/store'
import { chapters, pointsOfInterest } from './game/content'

const World = lazy(() => import('./game/World'))

type Panel = 'orion' | 'sera' | 'missions' | 'map' | 'archive' | 'inventory' | 'hq' | 'settings' | null
type Message = { from: 'orion' | 'player'; text: string }
type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }> }
type Recognition = { lang: string; interimResults: boolean; continuous: boolean; onresult: ((event: { results: { [index: number]: { transcript: string } }[] }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start: () => void; stop: () => void }
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }
const zoneNames: Record<Zone, string> = { headquarters: 'HEADQUARTERS', central: 'CENTRAL NOVARA', institute: 'RESEARCH INSTITUTE', 'old-quarter': 'OLD QUARTER', 'azure-coast': 'AZURE COAST', 'sector-09': 'SECTOR 09', verdant: 'VERDANT CANOPY' }
const campaignChoiceCopy: Record<CampaignChoiceChapter, { prompt: string; options: { id: string; label: string; detail: string }[] }> = {
  'chapter-02': { prompt: 'The coastal echo can be followed quietly or answered with a controlled ping.', options: [{ id: 'trace-source', label: 'TRACE THE SOURCE', detail: 'Stay silent and map the signal route.' }, { id: 'controlled-ping', label: 'SEND A CONTROLLED PING', detail: 'Risk a reply to confirm the sender is listening.' }] },
  'chapter-03': { prompt: 'Sera has testified. Decide what protection the truth needs.', options: [{ id: 'publish-testimony', label: 'PUBLISH THE TESTIMONY', detail: 'Make the record public and put Sera in the open.' }, { id: 'protect-witness', label: 'PROTECT THE WITNESS', detail: 'Keep Sera’s identity private while preserving the evidence.' }] },
  'chapter-04': { prompt: 'The network can become a public utility—or remain a tightly held safeguard.', options: [{ id: 'open-relay', label: 'OPEN THE NEIGHBORHOOD RELAY', detail: 'Give Novara residents a voice in the network.' }, { id: 'keep-private', label: 'KEEP THE NETWORK PRIVATE', detail: 'Limit access to the verified custodians.' }] },
}

function describeItem(item: string) {
  const name = item.toLowerCase()
  if (name.includes('fragment')) return 'A repeating 47-second carrier, isolated from the rooftop array.'
  if (name.includes('transcript')) return 'A primary-source relay log with an unexplained gap on the night the array went dark.'
  if (name.includes('lens')) return 'A calibrated optic for reading low-energy emissions and altered archival traces.'
  if (name.includes('route map')) return 'A silent bearing that traces the sender’s path from the coast back into Novara.'
  if (name.includes('handshake')) return 'A short return pulse confirms that the carrier can receive a controlled response.'
  if (name.includes('testimony')) return 'A public, verified copy of Sera’s account with its source chain intact.'
  if (name.includes('protection')) return 'A sealed record preserving Sera’s evidence without exposing her identity.'
  if (name.includes('charter')) return 'A local agreement giving neighborhood custodians access to their relay.'
  if (name.includes('custodian')) return 'A restricted key that keeps the relay network with its verified custodians.'
  return 'Local proof of access to Novara and its connected systems.'
}
function BrandMark({ small = false }: { small?: boolean }) {
  return <div className={`brand-mark ${small ? 'brand-small' : ''}`}><span className="brand-glyph">O</span><span>ORION<span className="brand-dot">.</span></span></div>
}
function MenuScreen({ onStart, hasSave }: { onStart: () => void; hasSave: boolean }) {
  const [showSettings, setShowSettings] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null)
  useEffect(() => {
    const beforeInstall = (event: Event) => { event.preventDefault(); setInstallPrompt(event as InstallPromptEvent) }
    const installed = () => setInstallPrompt(null)
    window.addEventListener('beforeinstallprompt', beforeInstall)
    window.addEventListener('appinstalled', installed)
    return () => { window.removeEventListener('beforeinstallprompt', beforeInstall); window.removeEventListener('appinstalled', installed) }
  }, [])
  const install = async () => { if (!installPrompt) return; await installPrompt.prompt(); await installPrompt.userChoice; setInstallPrompt(null) }
  return <main className="menu-screen">
    <div className="menu-world menu-skyline" aria-hidden="true"><div className="skyline-depth skyline-far"/><div className="skyline-depth skyline-near"/></div>
    <div className="menu-vignette" />
    <header className="menu-header"><BrandMark /><div className="build-label"><span className="status-pulse" /> NOVARA // FIELD BUILD 01</div><button className="icon-button menu-settings" aria-label="Settings" onClick={() => setShowSettings(true)}><Settings size={18} /></button></header>
    <section className="hero-copy">
      <p className="eyebrow"><span className="eyebrow-line" /> A NARRATIVE ADVENTURE <span className="eyebrow-line" /></p>
      <h1>THE<br /><span>PROTOCOL</span></h1>
      <p className="hero-subtitle">A world waiting to be discovered.<br />An intelligence waiting to be understood.</p>
      <div className="hero-actions"><button className="primary-button" onClick={() => { ensureAtmosphere(); onStart() }}><Play size={15} fill="currentColor" /> {hasSave ? 'RESUME YOUR STORY' : 'BEGIN YOUR STORY'} <ChevronRight size={16} /></button><button className="text-button" onClick={() => setShowSettings(true)}>EXPERIENCE SETTINGS <ArrowUpRight size={13} /></button></div>
      <div className="chapter-preview"><div className="chapter-number">01</div><div><span className="micro-label">FIVE-CHAPTER CAMPAIGN</span><strong>THE INVITATION</strong></div><span className="chapter-line" /><span className="chapter-time">15 MISSIONS</span></div>
    </section>
    <div className="menu-footer"><span>YOUR WORLD. YOUR INTELLIGENCE. YOUR DECISIONS.</span><span className="menu-footer-actions">{installPrompt && <button className="install-button" onClick={() => void install()}>INSTALL APP <ArrowDown size={12}/></button>}<span className="offline-note"><span className="tiny-dot" /> OFFLINE READY</span></span></div>
    {showSettings && <SettingsPanel onClose={() => setShowSettings(false)} />}
  </main>
}
function SettingsPanel({ onClose }: { onClose: () => void }) {
  const sound = useGameStore(s => s.sound), toggleSound = useGameStore(s => s.toggleSound)
  return <div className="modal-backdrop" onClick={onClose}><section className="settings-card" onClick={e => e.stopPropagation()}><div className="panel-top"><div><span className="micro-label">PREFERENCES</span><h2>Experience settings</h2></div><button className="icon-button" onClick={onClose}><X size={19} /></button></div><div className="setting-row"><div className="setting-icon"><Volume2 size={17} /></div><div><strong>Soundscape</strong><small>Ambient audio & interface sounds</small></div><button className={`toggle ${sound ? 'on' : ''}`} onClick={toggleSound}><span /></button></div><div className="setting-row"><div className="setting-icon"><Move3D size={17} /></div><div><strong>Graphics profile</strong><small>Balanced · tuned for mobile</small></div><span className="setting-value">BALANCED</span></div><p className="privacy-note"><Shield size={14} /> Your progress is saved on this device. No account required.</p></section></div>
}

function HUD({ onPanel, onAction, onPause, completed }: { onPanel: (panel: Panel) => void; onAction: () => void; onPause: () => void; completed: string[] }) {
  const camera = useGameStore(s => s.camera), setCamera = useGameStore(s => s.setCamera)
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine)
  useEffect(() => { const on = () => setOnline(true), off = () => setOnline(false); window.addEventListener('online', on); window.addEventListener('offline', off); return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) } }, [])
  const zone = useGameStore(s => s.zone), floor = useGameStore(s => s.floor)
  const locationName = zone === 'headquarters' ? ['THE ATRIUM', 'ORION COMMAND', 'RESEARCH LAB', 'PRIVATE QUARTERS', 'ROOFTOP ARRAY'][floor] : zone === 'central' ? 'CENTRAL DISTRICT' : zoneNames[zone]
  const active = missions.find(m => !completed.includes(m.id))
  const storyChoice = useGameStore(s => s.storyChoice)
  return <>
    <header className="hud-top">
      <div className="hud-brand"><BrandMark small /><span className="separator" /><div className="zone-label"><span className="micro-label">CURRENT LOCATION</span><strong>{locationName} <span>·</span> NOVARA</strong></div></div>
      <div className="hud-top-right"><div className="connection"><span className={`status-pulse ${online ? '' : 'offline'}`} /> {online ? 'LOCAL SAVE · ONLINE' : 'OFFLINE · LOCAL PLAY'}</div><button className="hud-icon" title="Pause" onClick={onPause}><Pause size={17} /></button><button className="hud-icon" title="Settings" onClick={() => onPanel('settings')}><Settings size={17} /></button></div>
    </header>
    <div className="hud-left">
      <div className="mission-card"><div className="mission-kicker"><span className="tiny-dot" /> CURRENT DIRECTIVE <span className="mission-count">{String(Math.min(completed.length + 1, missions.length)).padStart(2, '0')} / {String(missions.length).padStart(2, '0')}</span></div><h2>{active ? active.title : storyChoice ? 'Campaign complete' : 'Final decision awaits'}</h2><p>{active ? active.detail : storyChoice ? 'Your AETHER Protocol choice is saved on this device.' : 'Open the mission log to choose whether to transmit the signal or preserve the archive.'}</p><button onClick={() => onPanel('missions')}>MISSION LOG <ArrowUpRight size={13} /></button></div>
      <div className="location-card"><div className="location-icon"><Compass size={16} /></div><div><span className="micro-label">NOVARA CITY</span><strong>{zone === 'headquarters' ? `Headquarters · ${floor + 1}F` : zone === 'central' ? 'Central Novara' : zoneNames[zone]}</strong></div><span className="coordinate">N 04.28</span></div>
    </div>
    <div className="hud-right"><div className="mini-map"><div className="map-label"><span>AREA SCAN</span><Signal size={13} /></div><div className="map-grid"><i className="map-road road-a"/><i className="map-road road-b"/><i className="map-road road-c"/><i className="map-building b1"/><i className="map-building b2"/><i className="map-building b3"/><span className="map-player"><span /></span><span className="map-target" /></div><div className="map-footer"><span>{zone === 'headquarters' ? ['ATRIUM','COMMAND','LAB','QUARTERS','ROOFTOP'][floor] : zoneNames[zone]}</span><span>LOCAL MAP <span className="tiny-dot" /></span></div></div></div>
    <div className="hud-bottom">
      <div className="bottom-nav"><button onClick={() => onPanel('map')}><Map size={17} /><span>MAP</span></button><button onClick={() => onPanel('missions')}><Crosshair size={17} /><span>MISSIONS</span></button><button onClick={() => onPanel('archive')}><Archive size={17} /><span>ARCHIVE</span></button><button onClick={() => onPanel('inventory')}><BriefcaseBusiness size={17} /><span>INVENTORY</span></button><button onClick={() => onPanel('hq')}><Home size={17} /><span>HEADQUARTERS</span></button></div>
      <div className="bottom-right"><button className="camera-switch" onClick={() => setCamera(camera === 'third' ? 'first' : 'third')}><RotateCcw size={15} /><span>{camera === 'third' ? 'THIRD PERSON' : 'FIRST PERSON'}</span></button><button className="interact-button" onClick={onAction}><span className="interact-key">E</span><span>INTERACT</span></button></div>
    </div>
  </>
}
function TouchPad({ input }: { input: React.MutableRefObject<{ x: number; y: number }> }) {
  const pad = useRef<HTMLDivElement>(null)
  const update = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect(); const dx = e.clientX - rect.left - rect.width / 2, dy = e.clientY - rect.top - rect.height / 2
    const length = Math.max(1, Math.hypot(dx, dy)), scale = Math.min(length, rect.width * .32)
    input.current = { x: dx / length * scale / (rect.width * .32), y: dy / length * scale / (rect.width * .32) }
    const knob = pad.current?.querySelector('.pad-knob') as HTMLElement | null
    if (knob) knob.style.transform = `translate(${input.current.x * 22}px, ${input.current.y * 22}px)`
  }
  return <div className="touch-pad" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); update(e) }} onPointerMove={e => { if (e.buttons) update(e) }} onPointerUp={() => { input.current = { x: 0, y: 0 }; const knob = pad.current?.querySelector('.pad-knob') as HTMLElement | null; if (knob) knob.style.transform = 'translate(0,0)' }} onPointerCancel={() => { input.current = { x: 0, y: 0 } }}><span className="pad-crosshair">+</span><div className="pad-knob" ref={pad} /></div>
}
function LookPad({ look, mirrored }: { look: React.MutableRefObject<{ x: number; y: number }>; mirrored: boolean }) {
  const pointer = useRef({ x: 0, y: 0 })
  return <div className={`look-control ${mirrored ? 'mirrored' : ''}`} aria-label="Drag to look around" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); pointer.current = { x: event.clientX, y: event.clientY } }} onPointerMove={event => { if (!event.buttons) return; const dx = event.clientX - pointer.current.x, dy = event.clientY - pointer.current.y; pointer.current = { x: event.clientX, y: event.clientY }; look.current.x += dx * .006; look.current.y = Math.max(-.4, Math.min(.4, look.current.y + dy * .004)) }} onPointerUp={() => { pointer.current = { x: 0, y: 0 } }} onPointerCancel={() => { pointer.current = { x: 0, y: 0 } }}><span>DRAG TO LOOK</span></div>
}
function ChatPanel({ onClose, memories, onRemember, zone, floor, completed, discoveries, inventory, speaker = 'orion' }: { onClose: () => void; memories: string[]; onRemember: (memory: string) => void; zone: Zone; floor: number; completed: string[]; discoveries: string[]; inventory: string[]; speaker?: 'orion' | 'sera' }) {
  const speakerName = speaker === 'sera' ? 'SERA VALE' : 'ORION'
  const initialGreeting = speaker === 'sera' ? 'You must be the new arrival. Sera Vale — building archives, off the record. There is something strange about the old institute files.' : 'Good evening. Your access to the Novara residence is confirmed. I have been looking forward to meeting you.'
  const [messages, setMessages] = useState<Message[]>([{ from: 'orion', text: initialGreeting }])
  const [value, setValue] = useState('')
  const [listening, setListening] = useState(false)
  const voiceURI = useGameStore(s => s.voiceURI), speechRate = useGameStore(s => s.speechRate)
  const recognition = useRef<Recognition | null>(null)
  const send = (text: string) => {
    if (!text.trim()) return
    const playerText = text.trim(); setMessages(m => [...m, { from: 'player', text: playerText }]); setValue('')
    const lower = playerText.toLowerCase(); let answer = speaker === 'sera' ? 'The city has a way of keeping its secrets. I learned to listen to what the archives leave out.' : 'I will keep that in mind. There is more to Novara than its carefully maintained public records suggest.'
    if (lower.includes('remember') || lower.includes('decided')) { answer = 'Understood. I have added that to my personal notes. I will remember what matters to you.'; onRemember(playerText) }
    else if (speaker === 'sera' && (lower.includes('archive') || lower.includes('institute'))) answer = 'The Institute sealed its lower archive in 2041. Officially, it was a routine data migration. Unofficially? The gaps begin on the exact night the Aether array went dark.'
    else if (speaker === 'sera' && (lower.includes('signal') || lower.includes('transmission'))) answer = 'I heard the same pulse three nights ago. It sounded like a reply, not a distress call. Be careful what you answer.'
    else if (speaker === 'sera') answer = 'I trust records more than rumours, but those records have been edited. If you find the original relay transcript, bring it to me.'
    else if (lower.includes('mission') || lower.includes('help')) { const next = missions.find(mission => !completed.includes(mission.id)); answer = `You are in ${zone === 'headquarters' ? ['the Atrium', 'the ORION command floor', 'the research lab', 'your private quarters', 'the rooftop array'][floor] : zoneNames[zone]}. ${next ? `Your next directive is ${next.title}: ${next.detail}` : 'The five-chapter campaign is complete. Your final choice is saved locally.'}` }
    else if (lower.includes('building') || lower.includes('atrium') || lower.includes('where')) answer = `${zone === 'headquarters' ? `You are on ${['the ground-floor atrium', 'the command centre', 'the research floor', 'the residential level', 'the rooftop observation deck'][floor]}` : `You are in ${zoneNames[zone]}`}. Your local archive contains ${discoveries.length} field record${discoveries.length === 1 ? '' : 's'}. ${zone === 'central' ? 'Sera Vale is nearby, by the district beacon.' : ''}`
    else if (lower.includes('signal') || lower.includes('transmission')) answer = discoveries.some(item => item.toLowerCase().includes('carrier')) ? 'I have the carrier fragment in our field archive. Its 47-second pulse is a handshake pattern. Someone—or something—expects an answer.' : 'A faint carrier wave was detected before your arrival. Reach the rooftop array to isolate it. I will log the fragment once we have a clean read.'
    else if (lower.includes('inventory') || lower.includes('evidence')) answer = `You are carrying ${inventory.length ? inventory.join(', ') : 'no physical evidence yet'}. ${discoveries.length} discoveries are preserved in the field archive.`
    else if (lower.includes('sera') || lower.includes('researcher')) answer = 'Sera Vale is a records specialist at the Institute. She knows the old archive better than anyone still working there.'
    window.setTimeout(() => setMessages(m => [...m, { from: 'orion', text: answer }]), 350)
  }
  const submit = (e: FormEvent) => { e.preventDefault(); send(value) }
  return <div className="panel-backdrop" onClick={onClose}><section className="orion-panel" onClick={e => e.stopPropagation()}><div className="orion-heading"><div className="orion-avatar"><span>{speaker === 'sera' ? 'S' : 'O'}</span><i /></div><div><span className="micro-label">{speaker === 'sera' ? 'NOVARA RESEARCH INSTITUTE' : 'PERSONAL INTELLIGENCE'}</span><h2>{speakerName} <span className="online-tag"><i /> {speaker === 'sera' ? 'NEARBY' : 'LOCAL'}</span></h2><small>{speaker === 'sera' ? 'Records specialist · Independent researcher' : 'Analytical · Observant · At your service'}</small></div><button className="icon-button" onClick={onClose}><X size={18} /></button></div><div className="context-strip"><span><Activity size={13} /> CONTEXT AWARE</span><span><Map size={13} /> {zone === 'headquarters' ? ['ATRIUM', 'COMMAND', 'LAB', 'QUARTERS', 'ROOFTOP'][floor] : zoneNames[zone]}</span><span><BookOpen size={13} /> {memories.length} MEMORIES</span></div><div className="chat-messages">{messages.map((m, i) => <div className={`chat-message ${m.from}`} key={i}><span className="chat-name">{m.from === 'orion' ? speakerName : 'YOU'}{m.from === 'orion' && <button className="chat-speak" aria-label="Speak response" onClick={() => { if ('speechSynthesis' in window) { window.speechSynthesis.cancel(); const utterance = new SpeechSynthesisUtterance(m.text); utterance.volume = voiceVolume(); utterance.rate = speechRate; utterance.voice = window.speechSynthesis.getVoices().find(voice => voice.voiceURI === voiceURI) ?? null; window.speechSynthesis.speak(utterance) } }}><Volume2 size={12}/></button>}</span><p>{m.text}</p></div>)}<div className="suggestion-row"><button onClick={() => send('Tell me about this building')}>Tell me about this place <ArrowUpRight size={12} /></button><button onClick={() => send('What should I do next?')}>What should I do next? <ArrowUpRight size={12} /></button></div></div><form className="chat-input" onSubmit={submit}><input value={value} onChange={e => setValue(e.target.value)} placeholder="Ask ORION anything..." aria-label="Message ORION"/><button type="button" aria-label={listening ? 'Stop voice input' : 'Start voice input'} className={listening ? 'listening' : ''} onClick={() => { if (listening) { recognition.current?.stop(); setListening(false); return } const speech = window as SpeechWindow; const SpeechAPI = speech.SpeechRecognition ?? speech.webkitSpeechRecognition; if (!SpeechAPI) { setValue('Voice input is not available in this browser.'); return } const activeRecognition = new SpeechAPI(); recognition.current = activeRecognition; activeRecognition.lang = 'en-IN'; activeRecognition.interimResults = false; activeRecognition.continuous = false; activeRecognition.onresult = event => send(event.results[0][0].transcript); activeRecognition.onend = () => setListening(false); activeRecognition.onerror = () => setListening(false); setListening(true); activeRecognition.start() }}><Mic size={17} /></button><button className="send-button" type="submit"><ArrowUpRight size={16} /></button></form><div className="ai-disclaimer">FICTIONAL COMPANION · LOCAL STORY INTELLIGENCE <span><Shield size={12} /> PRIVATE</span></div></section></div>
}
function LocalSavePanel() {
  const [message, setMessage] = useState('Saves stay on this device. Export a copy before changing phones.')
  const input = useRef<HTMLInputElement>(null)
  const exportBackup = () => {
    try {
      const blob = new Blob([JSON.stringify(captureLocalSave(), null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob), anchor = document.createElement('a')
      anchor.href = url; anchor.download = 'orion-local-save.json'; anchor.click(); URL.revokeObjectURL(url)
      setMessage('A portable local save was exported to your downloads.')
    } catch { setMessage('The local save could not be exported.') }
  }
  const importBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 2_000_000) { setMessage('That backup is too large to import safely.'); return }
    if (!window.confirm('Import this local save? Your current IndexedDB save will be retained as a recovery backup.')) return
    try {
      const parsed = JSON.parse(await file.text()) as unknown
      const restored = useGameStore.getState().restoreSave(parsed)
      setMessage(restored ? 'Save imported. The previous device save is preserved as a recovery copy.' : 'This save version is unsupported or failed validation.')
    } catch { setMessage('The selected file is not a valid ORION save.') }
  }
  const eraseLocal = async () => {
    if (!window.confirm('Erase this device’s ORION progress, memories, room layout and local recovery save? Export a backup first if you might want it later.')) return
    await useGameStore.getState().clearLocalSave()
    setMessage('Local story data and recovery backup erased.')
  }
  return <section className="local-save-panel"><div className="local-save-heading"><div className="setting-icon"><Shield size={17}/></div><div><strong>Private local save</strong><small>IndexedDB · no account · never uploaded</small></div><span className="local-only-tag"><i/>ON DEVICE</span></div><div className="local-save-actions"><button onClick={exportBackup}><Download size={14}/> EXPORT SAVE</button><button onClick={() => input.current?.click()}><Upload size={14}/> IMPORT SAVE</button><button className="local-delete" onClick={() => void eraseLocal()}><Trash2 size={14}/> ERASE</button><input ref={input} type="file" accept="application/json,.json" hidden onChange={event => void importBackup(event)}/></div><p className="local-save-message" role="status">{message}</p></section>
}
function InfoPanel({ panel, onClose, completed, discoveries, inventory, onTravel, onTrack }:  { panel: Exclude<Panel, 'orion' | 'sera' | null>; onClose: () => void; completed: string[]; discoveries: string[]; inventory: string[]; onTravel: (zone: Zone) => void; onTrack: (id: string) => void }) {
  const [toast, setToast] = useState('')
  const [selectedItem, setSelectedItem] = useState<string | null>(null)
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([])
  const floorIndex = useGameStore(s => s.floor), setGameFloor = useGameStore(s => s.setFloor)
  const zone = useGameStore(s => s.zone), storyChoice = useGameStore(s => s.storyChoice), chapterChoices = useGameStore(s => s.chapterChoices), attributes = useGameStore(s => s.attributes)
  const sound = useGameStore(s => s.sound), graphics = useGameStore(s => s.graphics), leftHanded = useGameStore(s => s.leftHanded)
  const toggleSound = useGameStore(s => s.toggleSound), addFurniture = useGameStore(s => s.addFurniture), removeFurniture = useGameStore(s => s.removeFurniture), setGraphics = useGameStore(s => s.setGraphics), volumes = useGameStore(s => s.volumes), setVolume = useGameStore(s => s.setVolume), toggleLeftHanded = useGameStore(s => s.toggleLeftHanded)
  const voiceURI = useGameStore(s => s.voiceURI), speechRate = useGameStore(s => s.speechRate), setVoiceURI = useGameStore(s => s.setVoiceURI), setSpeechRate = useGameStore(s => s.setSpeechRate)
  const placedOnFloor = useGameStore(s => s.furnitureItems.filter(item => item.floor === floorIndex).length)
  const announce = (text: string) => { setToast(text); window.setTimeout(() => setToast(''), 2200) }
  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const loadVoices = () => setAvailableVoices(window.speechSynthesis.getVoices())
    loadVoices()
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', loadVoices)
  }, [])
  const title = { missions: 'Mission log', map: 'Novara city map', archive: 'Field archive', inventory: 'Evidence & equipment', hq: 'Your headquarters', settings: 'Settings' }[panel]
  const unlockedZones: Record<Zone, boolean> = { headquarters: true, central: true, institute: completed.includes('signal'), 'old-quarter': completed.includes('archive'), 'azure-coast': completed.includes('street-relay'), verdant: completed.includes('sera-testimony'), 'sector-09': completed.includes('green-relay') }
  const destinations: { zone: Zone; name: string; detail: string }[] = [{ zone: 'headquarters', name: 'HEADQUARTERS', detail: 'Safe house · five floors' }, { zone: 'central', name: 'CENTRAL NOVARA', detail: 'Connected streets · Sera Vale' }, { zone: 'institute', name: 'RESEARCH INSTITUTE', detail: 'Sector 09 · public archive' }, { zone: 'old-quarter', name: 'OLD QUARTER', detail: 'Workshops · relay trail' }, { zone: 'azure-coast', name: 'AZURE COAST', detail: 'Harbor · coastal receiver' }, { zone: 'verdant', name: 'VERDANT CANOPY', detail: 'Green infrastructure · relay' }, { zone: 'sector-09', name: 'SECTOR 09', detail: 'Research perimeter · node nine' }]
  return <div className="panel-backdrop" onClick={onClose}><section className="info-panel" onClick={e => e.stopPropagation()}><div className="panel-top"><div><span className="micro-label">{panel === 'hq' ? 'YOUR SAFE HOUSE' : panel === 'map' ? 'NOVARA CITY' : 'THE AETHER PROTOCOL'}</span><h2>{title}</h2></div><button className="icon-button" onClick={onClose}><X size={19} /></button></div>
    {panel === 'missions' && <div className="mission-list">{chapters.map(chapter => { const chapterMissions = missions.filter(m => m.chapterId === chapter.id), chapterDone = chapterMissions.filter(m => completed.includes(m.id)).length, choiceConfig = chapter.id in campaignChoiceCopy ? campaignChoiceCopy[chapter.id as CampaignChoiceChapter] : null, choiceKey = chapter.id as CampaignChoiceChapter, chosen = chapterChoices[choiceKey]; return <section className="campaign-chapter" key={chapter.id}><div className="campaign-heading"><span>CHAPTER {String(chapter.number).padStart(2, '0')}</span><b>{chapterDone}/{chapterMissions.length}</b><strong>{chapter.title}</strong><p>{chapter.synopsis}</p><div className="chapter-progress"><i style={{ width: `${chapterDone / chapterMissions.length * 100}%` }}/></div></div>{chapterMissions.map((m, i) => { const done = completed.includes(m.id), decisionGate = (m.id === 'archive-originals' && !chapterChoices['chapter-02']) || (m.id === 'green-relay' && !chapterChoices['chapter-03']) || (m.id === 'stabilize-array' && !chapterChoices['chapter-04']), locked = Boolean((m.prerequisite && !completed.includes(m.prerequisite)) || decisionGate), active = !done && !locked; return <article className={`mission-row ${done ? 'done' : ''}`} key={m.id}><div className="mission-index">{done ? <Check size={17} /> : `${chapter.number}.${i + 1}`}</div><div className="mission-info"><div className="mission-state">{done ? 'COMPLETE' : decisionGate ? 'CHOOSE PREVIOUS CHAPTER OUTCOME' : active ? 'ACTIVE DIRECTIVE' : 'LOCKED'} <span>· {m.reward}</span></div><h3>{m.title}</h3><p>{m.detail}</p></div>{active && <button className="small-action" onClick={() => { onTrack(m.id); onClose() }}>TRACK <ChevronRight size={14} /></button>}</article>})}{choiceConfig && chapterDone === chapterMissions.length && <div className="branch-choice"><span className="micro-label">CHAPTER DECISION · REQUIRED TO CONTINUE</span><p>{choiceConfig.prompt}</p>{chosen ? <div className="choice-recorded"><Check size={14}/><span>RECORDED · {choiceConfig.options.find(option => option.id === chosen)?.label}</span></div> : <div className="branch-options">{choiceConfig.options.map(option => <button key={option.id} onClick={() => { if (useGameStore.getState().chooseChapterOutcome(choiceKey, option.id)) announce(`Choice recorded · ${option.label.toLowerCase()}`) }}><strong>{option.label}<ArrowUpRight size={13}/></strong><small>{option.detail}</small></button>)}</div>}</div>}</section>})}<div className="campaign-total"><span>CAMPAIGN PROGRESS</span><div><i style={{ width: `${Math.min(100, completed.length / missions.length * 100)}%` }}/></div><b>{completed.length}/{missions.length}</b></div>{completed.includes('final-relay') && <div className="ending-choice"><span className="micro-label">AETHER PROTOCOL · FINAL DECISION</span><h3>{storyChoice ? 'Your decision is recorded.' : 'What should Novara hear?'}</h3><p>{storyChoice ? storyChoice === 'transmit' ? 'You chose to answer the unknown sender. The city may not stay quiet for long.' : 'You chose to preserve the archive before answering. The truth comes first.' : 'The network is ready. This final choice will be remembered in your local archive.'}</p>{!storyChoice && <div className="choice-actions"><button onClick={() => { useGameStore.getState().chooseEnding('transmit'); useGameStore.getState().remember('Final choice: transmit the Aether signal'); announce('Decision recorded · signal transmitted') }}>TRANSMIT THE SIGNAL <ArrowUpRight size={13}/></button><button onClick={() => { useGameStore.getState().chooseEnding('preserve'); useGameStore.getState().remember('Final choice: preserve the Aether archive'); announce('Decision recorded · archive preserved') }}>PRESERVE THE ARCHIVE <BookOpen size={13}/></button></div>}{Object.keys(chapterChoices).length > 0 && <div className="branch-recap"><span className="micro-label">YOUR NOVARA · CHAPTER DECISIONS</span>{Object.entries(chapterChoices).map(([chapterId, choice]) => { const copy = campaignChoiceCopy[chapterId as CampaignChoiceChapter]; return <small key={chapterId}>{copy?.options.find(option => option.id === choice)?.label ?? choice}</small>})}</div>}</div>}</div>}
    {panel === 'map' && <div className="map-panel-content"><div className="large-map"><div className="map-water"/><div className="map-district district-central"><span>CENTRAL<br/>NOVARA</span></div><div className="map-district district-old"><span>OLD<br/>QUARTER</span></div><div className="map-district district-sector"><span>SECTOR 09</span></div><div className="map-district district-coast"><span>AZURE COAST</span></div><div className="map-district district-verdant"><span>VERDANT</span></div><div className="large-road road-one"/><div className="large-road road-two"/><div className="large-road road-three"/><div className="map-location player-pin"><span/><i>YOU ARE HERE</i></div><div className={`map-location institute-pin ${unlockedZones.institute ? '' : 'locked-pin'}`} onClick={() => { if (unlockedZones.institute) { onTravel('institute'); onClose() } }}><span/><i>RESEARCH INSTITUTE</i></div><div className="map-location hq-pin" onClick={() => { onTravel('headquarters'); onClose() }}><span/><i>HEADQUARTERS</i></div><div className="map-compass">N<br/><ArrowUpRight size={13}/></div></div><div className="map-legend"><span><i className="legend-dot cyan"/> DISCOVERED</span><span><i className="legend-dot gold"/> POINT OF INTEREST</span><span><i className="legend-dot grey"/> UNEXPLORED</span></div><div className="destination-list"><span className="micro-label">DISTRICTS · COMPLETE FIELD OBJECTIVES TO UNLOCK ROUTES</span>{destinations.map((destination, index) => <button key={destination.zone} disabled={!unlockedZones[destination.zone]} className={`${zone === destination.zone ? 'selected' : ''} ${!unlockedZones[destination.zone] ? 'destination-locked' : ''}`} onClick={() => { onTravel(destination.zone); onClose() }}>{String(index + 1).padStart(2, '0')} <span>{destination.name}<small>{unlockedZones[destination.zone] ? destination.detail : 'Route not yet identified'}</small></span>{!unlockedZones[destination.zone] ? <Shield size={14}/> : <ChevronRight size={15}/>}</button>)}</div></div>}
    {panel === 'inventory' && <div className="inventory-content"><div className="archive-intro"><BriefcaseBusiness size={20}/><p>Field kit · {inventory.length} item{inventory.length === 1 ? '' : 's'} carried. Select an entry to inspect it.</p></div>{inventory.length === 0 ? <div className="empty-state"><div className="empty-icon"><BriefcaseBusiness size={20}/></div><strong>Your field kit is empty.</strong><span>Mission items and equipment will be kept here automatically.</span></div> : inventory.map((item, i) => <button className={`inventory-item ${selectedItem === item ? 'selected' : ''}`} key={item} onClick={() => setSelectedItem(selectedItem === item ? null : item)}><span className="inventory-item-icon">{item.toLowerCase().includes('key') ? <Shield size={18}/> : item.toLowerCase().includes('lens') ? <Crosshair size={18}/> : item.toLowerCase().includes('transcript') ? <BookOpen size={18}/> : <Radio size={18}/>}</span><span><small>FIELD ITEM 0{i+1}</small><strong>{item}</strong>{selectedItem === item && <em>{describeItem(item)}</em>}</span><ChevronRight size={15}/></button>)}<div className="attribute-panel"><span className="micro-label">PLAYER DEVELOPMENT · MISSION REWARDS</span>{([['observation','OBSERVATION','Reveals evidence details'],['engineering','ENGINEERING','Opens technology interactions'],['insight','INSIGHT','Unlocks nuanced dialogue']] as const).map(([key,label,description]) => <div className="attribute-row" key={key}><div><strong>{label}</strong><small>{description}</small></div><div className="attribute-meter">{[1,2,3,4,5].map(level => <i className={attributes[key] >= level ? 'filled' : ''} key={level}/>)}</div><b>{attributes[key]}</b></div>)}</div></div>}
    {panel === 'archive' && <div className="archive-content"><div className="archive-intro"><Archive size={20}/><p>Every trace leaves a story. Discoveries and important moments will be catalogued here.</p></div>{discoveries.length === 0 && <div className="empty-state"><div className="empty-icon"><Radio size={21}/></div><strong>Nothing filed. Yet.</strong><span>Explore the atrium and follow the first signal to uncover your first records.</span><button onClick={() => { onTravel('headquarters'); onClose() }}>RETURN TO HEADQUARTERS <Home size={13}/></button></div>}{discoveries.map((item, i) => <div className="evidence-item" key={item}><span className="evidence-number">EVIDENCE 0{i+1}</span><strong>{item}</strong><small>RECORDED · JUST NOW</small></div>)}</div>}
    {panel === 'hq' && <div className="hq-content"><div className="floor-scene"><div className="floor-horizon"/><div className="floor-room"><div className="floor-window"/><div className="floor-console"/><div className="floor-desk"/><div className="floor-lamp"/><div className="floor-plants">✳</div><span>YOUR SPACE, YOUR STORY</span></div></div><div className="floor-tabs">{['GROUND','LEVEL 01','LEVEL 02','LEVEL 03','ROOFTOP'].map((f,i) => <button className={floorIndex === i ? 'active' : ''} onClick={() => setGameFloor(i)} key={f}><small>0{i+1}</small>{f}</button>)}</div><div className="room-summary"><div><span className="micro-label">CURRENT FLOOR</span><h3>{['The Atrium', 'Command centre', 'Research laboratory', 'Private quarters', 'Observation deck'][floorIndex]}</h3><p>A quiet place above the noise of the city.</p></div><button className="outline-action" onClick={() => { setGameFloor(floorIndex); onClose(); announce('Room loaded · explore the highlighted object') }}>EXPLORE ROOM <ArrowUpRight size={13}/></button></div><div className="customise-row"><div className="setting-icon"><Zap size={16}/></div><div><strong>Room personalisation</strong><small>{placedOnFloor} objects on this floor · Personalisation is saved</small></div><div className="furniture-actions"><button className="small-action" onClick={() => { addFurniture(); announce('Object placed · layout saved') }}>PLACE OBJECT <span>+</span></button>{placedOnFloor > 0 && <button className="small-action remove-furniture" onClick={() => { removeFurniture(); announce('Last object removed from this floor') }}>PICK UP <span>−</span></button>}</div></div></div>}
    {panel === 'settings' && <div className="settings-in-panel"><div className="setting-row"><div className="setting-icon"><Volume2 size={17}/></div><div><strong>Soundscape</strong><small>Ambient audio & interface sounds</small></div><button className={`toggle ${sound ? 'on' : ''}`} onClick={() => { toggleSound(); announce('Audio preference updated') }}><span/></button></div><div className="setting-row"><div className="setting-icon"><Move3D size={17}/></div><div><strong>Graphics profile</strong><small>Adaptive quality · WebGL renderer</small></div><select className="profile-select" value={graphics} onChange={e => setGraphics(e.target.value as 'battery' | 'balanced' | 'performance')}><option value="battery">BATTERY</option><option value="balanced">BALANCED</option><option value="performance">PERFORMANCE</option></select></div><div className="setting-row"><div className="setting-icon"><Crosshair size={17}/></div><div><strong>Touch layout</strong><small>Move the joystick to the opposite hand</small></div><button className={`toggle ${leftHanded ? 'on' : ''}`} aria-label="Toggle left-handed touch layout" aria-pressed={leftHanded} onClick={toggleLeftHanded}><span/></button></div><div className="setting-row"><div className="setting-icon"><Headphones size={17}/></div><div><strong>Companion voice</strong><small>Voice playback · microphone starts only when tapped</small></div><select className="profile-select voice-select" value={voiceURI} onChange={e => setVoiceURI(e.target.value)}><option value="">SYSTEM DEFAULT</option>{availableVoices.map(voice => <option value={voice.voiceURI} key={voice.voiceURI}>{voice.name.slice(0, 28)}</option>)}</select></div><label className="rate-row"><span>VOICE SPEED</span><input type="range" min=".75" max="1.25" step=".05" value={speechRate} onChange={e => setSpeechRate(Number(e.target.value))}/><b>{speechRate.toFixed(2)}×</b></label><div className="volume-mixer">{([['master','MASTER'],['music','MUSIC'],['environment','ENVIRONMENT'],['effects','EFFECTS'],['orion','ORION VOICE']] as const).map(([channel,label]) => <label className="volume-row" key={channel}><span>{label}</span><input type="range" min="0" max="1" step=".01" value={volumes[channel]} onChange={e => setVolume(channel, Number(e.target.value))}/><b>{Math.round(volumes[channel] * 100)}%</b></label>)}</div><LocalSavePanel/></div>}
    {toast && <div className="toast"><Check size={14}/>{toast}</div>}
  </section></div>
}
function PausePanel({ onResume, onSettings }: { onResume: () => void; onSettings: () => void }) {
  return <div className="pause-screen"><div className="pause-top"><BrandMark small /><span>FIELD SESSION PAUSED</span></div><div className="pause-center"><span className="micro-label">NOVARA CITY · PERSONAL FIELD SESSION</span><h2>Take a moment.</h2><p>Your progress is saved locally as you explore.</p><button className="primary-button" onClick={onResume}><Play size={15} fill="currentColor"/> RETURN TO NOVARA</button><button className="text-button" onClick={onSettings}><Settings size={14}/> EXPERIENCE SETTINGS</button></div><div className="pause-bottom"><span>SESSION AUTOSAVED</span><span className="offline-note"><span className="tiny-dot"/> OFFLINE READY</span></div></div>
}
function GameScreen() {
  const panelSetter = useState<Panel>(null), panel = panelSetter[0], setPanel = panelSetter[1]
  const [paused, setPaused] = useState(false)
  const [interactionNotice, setInteractionNotice] = useState('')
  const input = useRef({ x: 0, y: 0 })
  const look = useRef({ x: 0, y: 0 })
  const completed = useGameStore(s => s.completed), discoveries = useGameStore(s => s.discoveries), memories = useGameStore(s => s.memories), inventory = useGameStore(s => s.inventory)
  const zone = useGameStore(s => s.zone), floor = useGameStore(s => s.floor), leftHanded = useGameStore(s => s.leftHanded)
  const remember = useGameStore(s => s.remember), travel = useGameStore(s => s.travel), setGameFloor = useGameStore(s => s.setFloor)
  useEffect(() => { input.current = { x: 0, y: 0 }; look.current = { x: 0, y: 0 } }, [zone, floor])
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && (e.target.isContentEditable || ['INPUT', 'TEXTAREA'].includes(e.target.tagName))) return
      if (e.key === 'Escape') { setPanel(null); setPaused(v => !v); return }
      const key = e.key.toLowerCase()
      if (key === 'w' || key === 'arrowup') input.current.y = -1
      if (key === 's' || key === 'arrowdown') input.current.y = 1
      if (key === 'a' || key === 'arrowleft') input.current.x = -1
      if (key === 'd' || key === 'arrowright') input.current.x = 1
      if (key === 'e' || key === ' ') doInteraction()
      if (key === 'o') setPanel('orion')
    }
    const up = (e: KeyboardEvent) => { const key = e.key.toLowerCase(); if (['w','s','arrowup','arrowdown'].includes(key)) input.current.y = 0; if (['a','d','arrowleft','arrowright'].includes(key)) input.current.x = 0 }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])
  function doInteraction() {
    const current = useGameStore.getState()
    const closeTo = (x: number, z: number, radius = 2.15) => Math.hypot(current.position.x - x, current.position.z - z) <= radius
    const notice = (message: string) => { setInteractionNotice(message); window.setTimeout(() => setInteractionNotice(''), 2600) }
    const activeMission = missions.find(mission => !current.completed.includes(mission.id))
    if (activeMission && !['welcome', 'signal', 'archive'].includes(activeMission.id) && activeMission.zone === current.zone && (activeMission.floor === undefined || activeMission.floor === current.floor)) {
      const point = pointsOfInterest.find(candidate => candidate.id === activeMission.point && candidate.zone === activeMission.zone)
      const pointPosition = point?.position ?? [0, -1.65]
      if (closeTo(pointPosition[0], pointPosition[1], activeMission.point === 'sera-vale' ? 1.35 : 2.15)) {
        current.completeMission(activeMission.id)
        current.discover(activeMission.discovery)
        current.addInventory(activeMission.reward)
        current.remember(`${activeMission.title}: ${activeMission.discovery}`)
        if (activeMission.point === 'sera-vale') { current.speakToSera(); setPanel('sera') }
        notice(`${activeMission.reward} recorded · Chapter ${activeMission.chapterNumber} objective complete`)
        return
      }
    }
    if (current.zone === 'headquarters') {
      if (!closeTo(0, -1.65)) { notice('Move close to the highlighted object to interact.'); return }
      if (current.floor === 0) {
        const ok = current.completeMission('welcome')
        if (ok) { current.discover('Novara access granted · invitation accepted'); current.addInventory('Novara access key'); current.remember('The player accepted an invitation to the Novara residence.'); notice('Invitation accepted · first mission complete') }
        else notice('Terminal: invitation already accepted. The rooftop array is your next lead.')
      } else if (current.floor === 1) {
        current.remember('Met ORION in the command centre.'); setPanel('orion')
      } else if (current.floor === 2) {
        current.discover('Lab note · carrier wave predates the city network'); current.addInventory('Spectral calibration lens'); notice('Research note logged · item added to inventory')
      } else if (current.floor === 3) {
        current.discover('Evidence wall · transmission signature matches an archived incident'); setPanel('archive')
      } else if (current.floor === 4) {
        if (!current.completed.includes('welcome')) { notice('ORION: Accept your invitation at the main terminal first.'); return }
        const ok = current.completeMission('signal')
        if (ok) { current.discover('Aether transmission · 47-second carrier fragment'); current.addInventory('Aether signal fragment'); current.remember('The rooftop array isolated a repeating 47-second Aether carrier.'); notice('Signal isolated · second mission complete') }
        else notice('The rooftop receiver is calibrated. Visit the Institute archive to continue.')
      }
    } else if (current.zone === 'central') {
      if (closeTo(-1.5, -2, 1.25)) {
        if (current.npcTrust === 0) { current.discover('Sera Vale · independent archive researcher'); current.remember('Met Sera Vale in Central Novara; she suspects Institute records were edited.') }
        current.speakToSera(); setPanel('sera')
      } else if (closeTo(0, -1.65, 1.65)) { current.discover('Central Novara · district beacon registered'); notice('Central District mapped · location saved') }
      else notice('Approach a marked point of interest to investigate.')
    } else if (current.zone === 'institute') {
      if (!closeTo(0, -1.65)) { notice('Move close to the archive terminal to investigate.'); return }
      if (!current.completed.includes('signal')) { notice('The archive is sealed. Isolate the rooftop transmission first.'); return }
      const ok = current.completeMission('archive')
      if (ok) { current.discover('Forgotten Archive · public records contain deliberate gaps'); current.addInventory('Original relay transcript'); current.remember('The Forgotten Archive contains a gap on the night the Aether array went dark.'); notice('Original relay transcript recovered · next chapter unlocked') }
      else notice(activeMission?.id === 'archive-originals' ? 'The next archive entry is ready. Review the mission log to track it.' : 'Archive terminal: no new records available. Check your current directive.')
    } else {
      notice(`You are in ${zoneNames[current.zone]}. Track the active field directive to locate its highlighted relay.`)
    }
  }
  function trackMission(id: string) {
    const mission = missions.find(entry => entry.id === id)
    if (!mission) return
    if (mission.zone === 'headquarters') setGameFloor(mission.floor ?? 0)
    else travel(mission.zone)
  }
  return <main className="game-screen"><div className="game-world"><Suspense fallback={<div className="world-loading"><span className="loading-ring"/><strong>PREPARING NOVARA</strong><small>RESTORING LOCAL SAVE</small></div>}><World input={input} look={look}/></Suspense></div><div className="game-vignette"/><LookPad look={look} mirrored={leftHanded}/><HUD onPanel={setPanel} onAction={doInteraction} onPause={() => setPaused(true)} completed={completed}/><div className="crosshair"><span/><i/></div>{interactionNotice && <div className="interaction-notice" role="status" aria-live="polite"><span className="tiny-dot"/>{interactionNotice}</div>}<div className={`touch-controls ${leftHanded ? 'left-handed' : ''}`}><TouchPad input={input}/><button className="mobile-orion" onClick={() => setPanel('orion')}><span>O</span><i/></button><button className="mobile-use" onClick={doInteraction}><span>E</span></button></div><div className="move-hint"><ArrowUp size={13}/> MOVE <span>W A S D</span></div>
    {(panel === 'orion' || panel === 'sera') && <ChatPanel speaker={panel === 'sera' ? 'sera' : 'orion'} onClose={() => setPanel(null)} memories={memories} onRemember={remember} zone={zone} floor={floor} completed={completed} discoveries={discoveries} inventory={inventory}/>}{panel && panel !== 'orion' && panel !== 'sera' && <InfoPanel panel={panel} onClose={() => setPanel(null)} completed={completed} discoveries={discoveries} inventory={inventory} onTravel={travel} onTrack={trackMission}/>}{paused && <PausePanel onResume={() => setPaused(false)} onSettings={() => { setPaused(false); setPanel('settings') }}/>}
  </main>
}
export default function App() {
  const [updateAvailable, setUpdateAvailable] = useState(false)
  const started = useGameStore(s => s.started), setStarted = useGameStore(s => s.setStarted), completed = useGameStore(s => s.completed), sound = useGameStore(s => s.sound), volumes = useGameStore(s => s.volumes)
  useEffect(() => { const prevent = (e: Event) => e.preventDefault(); document.addEventListener('contextmenu', prevent); return () => document.removeEventListener('contextmenu', prevent) }, [])
  useEffect(() => { const ready = () => setUpdateAvailable(true); window.addEventListener('orion-update-available', ready); return () => window.removeEventListener('orion-update-available', ready) }, [])
  useEffect(() => { if (started && sound) ensureAtmosphere(); else if (!sound) stopAtmosphere() }, [started, sound])
  useEffect(() => { setAtmosphereVolumes() }, [volumes])
  useEffect(() => {
    const onVisibility = () => { if (document.hidden) stopAtmosphere(); else if (started && sound) ensureAtmosphere() }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [started, sound])
  return <>{started ? <GameScreen/> : <MenuScreen onStart={() => setStarted(true)} hasSave={completed.length > 0}/>}{updateAvailable && <div className="update-banner"><span><span className="tiny-dot"/> A FIELD UPDATE IS READY</span><button onClick={() => window.location.reload()}>RELOAD & RESUME <ArrowUpRight size={13}/></button></div>}</>
}
