import { Voice, PresetVoiceName } from './types';

// Gemini TTS Voices (Neural Studio Mode — supported prebuilt voices)
export const VOICES: Voice[] = [
  { name: "Charon", gender: "Male", category: "Authoritative", description: "Serious, formal, and steady. Ideal for briefings, narration, and documentary work." },
  { name: "Fenrir", gender: "Male", category: "Deep", description: "Cinematic, deep, and resonant with commanding presence." },
  { name: "Zephyr", gender: "Male", category: "Narrative", description: "Warm, balanced storyteller suited for long-form scripts and podcasts." },
  { name: "Kore", gender: "Female", category: "Gentle", description: "Calm, clear, and empathetic voice for wellness, guides, and editorial reads." },
  { name: "Puck", gender: "Male", category: "Energetic", description: "Upbeat, expressive, and bright for commercials, launches, and lively dialogue." }
];

// Gradio Preset Voices (Custom Voice Mode)
export interface PresetVoiceProfile {
  id: PresetVoiceName;
  label: string;
  gender: 'Male' | 'Female';
  category: string;
  description: string;
}

export const PRESET_VOICE_PROFILES: PresetVoiceProfile[] = [
  { id: 'serena', label: 'Serena', gender: 'Female', category: 'Professional', description: 'A clear, confident American voice for corporate and educational content.' },
  { id: 'vivian', label: 'Vivian', gender: 'Female', category: 'Narrative', description: 'A warm, engaging British voice, perfect for storytelling and audiobooks.' },
  { id: 'ono_anna', label: 'Ono Anna', gender: 'Female', category: 'Gentle', description: 'A soft and gentle Japanese voice, ideal for calm and soothing narration.' },
  { id: 'sohee', label: 'Sohee', gender: 'Female', category: 'Energetic', description: 'A bright and upbeat Korean voice, great for commercials and promotions.' },
  { id: 'aiden', label: 'Aiden', gender: 'Male', category: 'Neutral', description: 'A standard, versatile American male voice for general purpose use.' },
  { id: 'dylan', label: 'Dylan', gender: 'Male', category: 'Energetic', description: 'A youthful and dynamic American voice, suitable for modern media.' },
  { id: 'eric', label: 'Eric', gender: 'Male', category: 'Professional', description: 'An authoritative and articulate British voice for formal announcements.' },
  { id: 'ryan', label: 'Ryan', gender: 'Male', category: 'Narrative', description: 'A deep, resonant American voice for documentary and cinematic narration.' },
  { id: 'uncle_fu', label: 'Uncle Fu', gender: 'Male', category: 'Character', description: 'A deep, aged Mandarin voice with a wise and thoughtful character.' }
];

// Voice Design Archetypes (Generative Mode)
export interface VoiceArchetype {
  id: string;
  label: string;
  category: string;
  value: string;
}

export const DESIGN_ARCHETYPES: VoiceArchetype[] = [
  // Narrator
  { id: 'n1', label: 'Deep Narrator', category: 'Narrative', value: 'A mature man with a deep, resonant voice, speaking with gravitas and calm authority.' },
  { id: 'n2', label: 'Warm Storyteller', category: 'Narrative', value: 'A soft-spoken woman with a warm, melodic tone, ideal for cozy bedtime stories.' },
  { id: 'n3', label: 'Mystery Voice', category: 'Narrative', value: 'A gravelly, whispered male voice with intense pacing, perfect for true crime or noir thrillers.' },
  { id: 'n4', label: 'Classic Orator', category: 'Narrative', value: 'A formal, mid-range male voice with perfect elocution and a rhythmic, traditional delivery.' },
  { id: 'n5', label: 'Elderly Sage', category: 'Narrative', value: 'An aged, raspy male voice, slow-paced and filled with weathered wisdom.' },
  { id: 'n6', label: 'Gentle Reader', category: 'Narrative', value: 'A calming, neutral female voice with a steady cadence for long-form non-fiction.' },
  { id: 'n7', label: 'The Explorer', category: 'Narrative', value: 'An enthusiastic, breathy male voice with a wide dynamic range for travel documentaries.' },
  { id: 'n8', label: 'Fairy Tale Queen', category: 'Narrative', value: 'A regal, light female voice with a magical, ethereal quality and high clarity.' },
  { id: 'n9', label: 'History Professor', category: 'Narrative', value: 'An intellectual mid-range voice, slightly dry but engaging and highly articulate.' },
  { id: 'n10', label: 'Epic Voyager', category: 'Narrative', value: 'A booming, cinematic male voice that sounds heroic and legendary.' },

  // Professional
  { id: 'p1', label: 'Corporate Trainer', category: 'Professional', value: 'A professional female voice, clear, confident, and business-like for e-learning modules.' },
  { id: 'p2', label: 'News Anchor', category: 'Professional', value: 'A crisp, authoritative male voice with a fast, urgent, and highly articulate delivery.' },
  { id: 'p3', label: 'The Analyst', category: 'Professional', value: 'A detached, neutral mid-range male voice focused on clarity and data-driven precision.' },
  { id: 'p4', label: 'Medical Expert', category: 'Professional', value: 'A trustworthy, calm, and reassuring female voice with high articulation for complex terms.' },
  { id: 'p5', label: 'The Consultant', category: 'Professional', value: 'A mid-range male voice, persuasive and polished, sounding like a high-level executive.' },
  { id: 'p6', label: 'Tech Support', category: 'Professional', value: 'A friendly, patient, and clear mid-range female voice with a helpful, guiding tone.' },
  { id: 'p7', label: 'Financial Advisor', category: 'Professional', value: 'A serious, steady male voice that conveys stability and deep industry expertise.' },
  { id: 'p8', label: 'Virtual Assistant', category: 'Professional', value: 'A synthetic-but-friendly female voice, polite, efficient, and perfectly clear.' },
  { id: 'p9', label: 'Legal Counsel', category: 'Professional', value: 'A sharp, articulate male voice with an analytical tone and direct phrasing.' },
  { id: 'p10', label: 'Sales Director', category: 'Professional', value: 'A bold, energetic female voice that sounds motivational and results-oriented.' },

  // Character
  { id: 'c1', label: 'Grumpy Wizard', category: 'Character', value: 'A croaky, eccentric male voice, filled with sighs and mystical irritation.' },
  { id: 'c2', label: 'Heroic Knight', category: 'Character', value: 'A bold, chivalrous male voice with a slight metallic resonance and honorable tone.' },
  { id: 'c3', label: 'Evil Overlord', category: 'Character', value: 'A deep, sinister male voice with slow, calculated pacing and a dark, booming reverb.' },
  { id: 'c4', label: 'Squeaky Goblin', category: 'Character', value: 'A high-pitched, scratchy male voice, fast-talking and mischievously frantic.' },
  { id: 'c5', label: 'Helpful Robot', category: 'Character', value: 'A monotone, slightly metallic mid-range voice with precise, robotic timing.' },
  { id: 'c6', label: 'Old Witch', category: 'Character', value: 'A high-pitched, cackling female voice with a raspy, uneven texture.' },
  { id: 'c7', label: 'Giant Ogre', category: 'Character', value: 'An extremely deep, rumbling male voice with slow, slurred, and heavy pronunciation.' },
  { id: 'c8', label: 'Space Captain', category: 'Character', value: 'A gritty, commanding mid-range male voice, sounding like a weary space-faring veteran.' },
  { id: 'c9', label: 'Playful Pixie', category: 'Character', value: 'A tiny, light-hearted female voice, very fast and filled with airy giggles.' },
  { id: 'c10', label: 'Ancient Sensei', category: 'Character', value: 'A very slow, deliberate male voice with a thin, wispy, and contemplative texture.' },
  { id: 'c11', label: 'Cyberpunk Hacker', category: 'Character', value: 'A cool, detached young male voice with a cynical, fast-paced street edge.' },
  { id: 'c12', label: 'Steampunk Pilot', category: 'Character', value: 'An adventurous female voice with a rough, energetic, and slightly eccentric tone.' },

  // Commercial
  { id: 'ad1', label: 'Excited Pitchman', category: 'Commercial', value: 'A high-energy, fast-paced male voice designed to drive sales and excitement.' },
  { id: 'ad2', label: 'Luxury Brand', category: 'Commercial', value: 'A sophisticated, breathy female voice, slow and seductive for high-end fashion.' },
  { id: 'ad3', label: 'Hard Sell', category: 'Commercial', value: 'A gritty, forceful male voice that commands immediate consumer attention.' },
  { id: 'ad4', label: 'Retail Enthusiast', category: 'Commercial', value: 'A bright, friendly female voice with an upbeat and approachable shopping-guide tone.' },
  { id: 'ad5', label: 'The Innovator', category: 'Commercial', value: 'A modern, inspired mid-range male voice for tech product launches.' },
  { id: 'ad6', label: 'Soft Touch', category: 'Commercial', value: 'A gentle, whispering female voice for beauty products and health brands.' },
  { id: 'ad7', label: 'Automotive Power', category: 'Commercial', value: 'A deep, gravelly male voice that sounds rugged and powerful for truck ads.' },
  { id: 'ad8', label: 'Holiday Cheer', category: 'Commercial', value: 'A festive, warm female voice filled with joy and seasonal excitement.' },
  { id: 'ad9', label: 'The Disruptor', category: 'Commercial', value: 'A rebellious, young male voice with a punchy, non-traditional delivery.' },
  { id: 'ad10', label: 'Global Citizen', category: 'Commercial', value: 'A mid-range, worldly female voice that sounds inclusive and compassionate.' },

  // Cinematic
  { id: 'm1', label: 'Trailer Voice', category: 'Cinematic', value: 'The classic "In a world" movie trailer voice—deep, dramatic, and epic.' },
  { id: 'm2', label: 'Action Hero', category: 'Cinematic', value: 'A gritty, determined mid-range male voice, breathy and focused during high-tension.' },
  { id: 'm3', label: 'Noir Detective', category: 'Cinematic', value: 'A dry, cynical male voice, often accompanied by the sound of a mental monologue.' },
  { id: 'm4', label: 'Sci-Fi AI', category: 'Cinematic', value: 'A sophisticated, emotionless female voice with a digital shimmer and vast intellect.' },
  { id: 'm5', label: 'Fallen Legend', category: 'Cinematic', value: 'A weary, deep male voice filled with regret and somber resonance.' },
  { id: 'm6', label: 'The Villainess', category: 'Cinematic', value: 'A cold, elegant female voice with a sharp, dangerous, and superior tone.' },
  { id: 'm7', label: 'War Correspondent', category: 'Cinematic', value: 'A strained, urgent male voice, sounding like it is speaking over background chaos.' },
  { id: 'm8', label: 'Cosmic Entity', category: 'Cinematic', value: 'A vast, echoey male voice that sounds multi-dimensional and infinitely ancient.' },
  { id: 'm9', label: 'Street Rebel', category: 'Cinematic', value: 'A gritty, young female voice with a defiant attitude and fast cadence.' },
  { id: 'm10', label: 'Haunted Soul', category: 'Cinematic', value: 'A thin, trembling female voice that sounds terrified and hollow.' },
  { id: 'm11', label: 'The Commander', category: 'Cinematic', value: 'A stern, military-grade male voice that expects immediate obedience.' },
  { id: 'm12', label: 'Prophetic Seer', category: 'Cinematic', value: 'A rhythmic, chanting female voice that sounds entranced and mystical.' },
  { id: 'm13', label: 'Cyber Ninja', category: 'Cinematic', value: 'A sharp, whispering male voice with digital artifacting and lethal precision.' }
];

export const CATEGORIES = ["All", "Authoritative", "Deep", "Narrative", "Gentle", "Energetic"];
export const PRESET_CATEGORIES = ["All", "Professional", "Narrative", "Gentle", "Energetic", "Neutral", "Character"];
export const DESIGN_CATEGORIES = ["All", "Narrative", "Professional", "Character", "Commercial", "Cinematic"];

// Neural Studio Voice Instructions Options & Templates
export const DEFAULT_STUDIO_INSTRUCTIONS: import('./types').StudioVoiceInstructions = {
  accent: '',
  speed: '',
  tone: '',
  delivery: '',
  pitch: '',
  cadence: '',
  custom: '',
};

export const STUDIO_ACCENTS = [
  'General American',
  'British RP',
  'Australian',
  'Irish',
  'Scottish',
  'Southern US',
  'New York',
  'French-accented English',
  'Spanish-accented English',
  'Indian English',
  'Nordic English',
];

export const STUDIO_SPEEDS = [
  'Very slow and deliberate',
  'Measured and steady',
  'Natural conversational',
  'Brisk and urgent',
  'Rapid-fire and energetic',
];

export const STUDIO_TONES = [
  'Warm and empathetic',
  'Authoritative and commanding',
  'Calm and soothing',
  'Cheerful and bright',
  'Dramatic and intense',
  'Mysterious and brooding',
  'Cynical and dry',
  'Playful and wry',
  'Somber and reflective',
];

export const STUDIO_DELIVERIES = [
  'Crisp studio broadcast',
  'Close-mic intimate',
  'Breathy and soft',
  'Gravelly and weathered',
  'Whispered and hush',
  'Projected theatrical',
  'Casual unscripted',
];

export const STUDIO_PITCHES = [
  'Deep bass',
  'Low baritone',
  'Balanced mid-range',
  'Bright upper-mid',
  'Light and airy',
];

export const STUDIO_CADENCES = [
  'Theatrical pauses',
  'Tight broadcast cut',
  'Lyrical storytelling',
  'Punchy ad emphasis',
  'Even documentary flow',
];

export const INSTRUCTION_TEMPLATE_CATEGORIES = [
  'All',
  'Narrative',
  'Broadcast',
  'Commercial',
  'Character',
  'Wellness',
];

export const STUDIO_INSTRUCTION_TEMPLATES: import('./types').InstructionTemplate[] = [
  {
    id: 'tpl_bbc_doc',
    label: 'Prestige Documentary',
    category: 'Narrative',
    description: 'British RP authority with unhurried pacing and thoughtful pauses.',
    instructions: {
      accent: 'British RP',
      speed: 'Measured and steady',
      tone: 'Authoritative and commanding',
      delivery: 'Crisp studio broadcast',
      pitch: 'Low baritone',
      cadence: 'Even documentary flow',
      custom: 'Speak with quiet prestige and wonder, letting key observations land cleanly.',
    },
  },
  {
    id: 'tpl_late_night_radio',
    label: 'Late-Night Radio Host',
    category: 'Broadcast',
    description: 'Warm, close-mic intimacy with relaxed phrasing for after-hours.',
    instructions: {
      accent: 'General American',
      speed: 'Measured and steady',
      tone: 'Warm and empathetic',
      delivery: 'Close-mic intimate',
      pitch: 'Low baritone',
      cadence: 'Lyrical storytelling',
      custom: 'Velvet late-night FM host vibe, unhurried and deeply welcoming.',
    },
  },
  {
    id: 'tpl_breaking_news',
    label: 'Breaking News Anchor',
    category: 'Broadcast',
    description: 'Urgent, razor-sharp diction with tight broadcast pacing.',
    instructions: {
      accent: 'General American',
      speed: 'Brisk and urgent',
      tone: 'Authoritative and commanding',
      delivery: 'Crisp studio broadcast',
      pitch: 'Balanced mid-range',
      cadence: 'Tight broadcast cut',
      custom: 'Live newsroom urgency with crystal-clear consonants and steady composure.',
    },
  },
  {
    id: 'tpl_noir_detective',
    label: 'Noir Detective',
    category: 'Character',
    description: 'Gravelly, cynical monologue with slow, smoky pacing.',
    instructions: {
      accent: 'New York',
      speed: 'Very slow and deliberate',
      tone: 'Cynical and dry',
      delivery: 'Gravelly and weathered',
      pitch: 'Deep bass',
      cadence: 'Theatrical pauses',
      custom: 'World-weary 1940s private eye delivering an internal rain-soaked monologue.',
    },
  },
  {
    id: 'tpl_guided_meditation',
    label: 'Guided Meditation',
    category: 'Wellness',
    description: 'Soft, airy breathiness with slow, grounding cadence.',
    instructions: {
      accent: 'General American',
      speed: 'Very slow and deliberate',
      tone: 'Calm and soothing',
      delivery: 'Breathy and soft',
      pitch: 'Light and airy',
      cadence: 'Theatrical pauses',
      custom: 'Gentle mindfulness guide encouraging slow breathing with soft, unhurried phrasing.',
    },
  },
  {
    id: 'tpl_product_keynote',
    label: 'Launch Keynote',
    category: 'Commercial',
    description: 'Inspired, upbeat clarity built for stage and product reveals.',
    instructions: {
      accent: 'General American',
      speed: 'Natural conversational',
      tone: 'Cheerful and bright',
      delivery: 'Projected theatrical',
      pitch: 'Balanced mid-range',
      cadence: 'Punchy ad emphasis',
      custom: 'Confident visionary speaker building momentum toward big product milestones.',
    },
  },
  {
    id: 'tpl_luxury_atelier',
    label: 'Luxury Atelier Spot',
    category: 'Commercial',
    description: 'Whispered French elegance with poised, unhurried allure.',
    instructions: {
      accent: 'French-accented English',
      speed: 'Very slow and deliberate',
      tone: 'Mysterious and brooding',
      delivery: 'Whispered and hush',
      pitch: 'Low baritone',
      cadence: 'Theatrical pauses',
      custom: 'Poised haute-couture voiceover with effortless sophistication.',
    },
  },
  {
    id: 'tpl_scifi_ship_ai',
    label: 'Orbital Ship AI',
    category: 'Character',
    description: 'Hyper-articulate, emotionless synthetic telemetry readout.',
    instructions: {
      accent: 'British RP',
      speed: 'Measured and steady',
      tone: 'Calm and soothing',
      delivery: 'Crisp studio broadcast',
      pitch: 'Balanced mid-range',
      cadence: 'Even documentary flow',
      custom: 'Clinical, hyper-precise spacecraft computer with zero emotional inflection.',
    },
  },
  {
    id: 'tpl_fireside_folklore',
    label: 'Fireside Storyteller',
    category: 'Narrative',
    description: 'Lyrical Irish warmth with expressive, inviting cadence.',
    instructions: {
      accent: 'Irish',
      speed: 'Natural conversational',
      tone: 'Warm and empathetic',
      delivery: 'Casual unscripted',
      pitch: 'Balanced mid-range',
      cadence: 'Lyrical storytelling',
      custom: 'Expressive folklore narrator drawing listeners closer around the hearth.',
    },
  },
  {
    id: 'tpl_sports_caller',
    label: 'Championship Call',
    category: 'Broadcast',
    description: 'Rapid-fire excitement and dramatic stadium projection.',
    instructions: {
      accent: 'General American',
      speed: 'Rapid-fire and energetic',
      tone: 'Dramatic and intense',
      delivery: 'Projected theatrical',
      pitch: 'Bright upper-mid',
      cadence: 'Punchy ad emphasis',
      custom: 'High-stakes final-minute play-by-play announcer riding a wave of crowd energy.',
    },
  },
];