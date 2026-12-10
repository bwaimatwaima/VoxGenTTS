import React from 'react';
import { motion } from 'framer-motion';
import { 
  Mic2, 
  Zap, 
  Cpu, 
  LayoutGrid, 
  ArrowRight, 
  Volume2, 
  Shield, 
  Globe,
  Sparkles,
  Layers,
  Activity
} from 'lucide-react';

interface LandingPageProps {
  onGetStarted: () => void;
}

const CREATOR_BADGES = [
  { initials: 'AK', bg: 'bg-indigo-600' },
  { initials: 'MR', bg: 'bg-emerald-600' },
  { initials: 'SL', bg: 'bg-amber-600' },
  { initials: 'JT', bg: 'bg-zinc-700' },
];

const LandingPage: React.FC<LandingPageProps> = ({ onGetStarted }) => {
  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-white selection:bg-indigo-500/30 overflow-x-hidden">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 h-20 border-b border-white/5 bg-[#09090b]/80 backdrop-blur-xl z-50 px-8 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-white text-black flex items-center justify-center font-black text-lg rounded-sm">VG</div>
          <span className="font-grotesk font-bold tracking-tighter text-xl">VOXGEN AI</span>
        </div>
        <div className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
          <a href="#features" className="hover:text-white transition-colors">Features</a>
          <a href="#workflow" className="hover:text-white transition-colors">Workflow</a>
          <a href="#get-started" className="hover:text-white transition-colors">Get Started</a>
        </div>
        <button 
          type="button"
          onClick={onGetStarted}
          className="px-5 py-2 bg-white text-black text-sm font-bold rounded-sm hover:bg-zinc-200 transition-colors flex items-center gap-2"
        >
          Enter Studio <ArrowRight size={16} />
        </button>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-40 pb-20 px-8 max-w-7xl mx-auto">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full -z-10 overflow-hidden pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500/10 blur-[120px] rounded-full" />
          <div className="absolute bottom-[10%] right-[-10%] w-[30%] h-[30%] bg-emerald-500/10 blur-[120px] rounded-full" />
        </div>

        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="space-y-8"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-bold uppercase tracking-widest">
              <Sparkles size={12} /> Next-Gen Voice Synthesis
            </div>
            <h1 className="text-7xl md:text-8xl font-grotesk font-black leading-[0.9] tracking-tighter">
              THE FUTURE <br />
              <span className="text-indigo-500">HAS A VOICE.</span>
            </h1>
            <p className="text-xl text-zinc-400 max-w-lg leading-relaxed">
              Design, clone, and deploy professional-grade synthetic voices with unprecedented emotional depth and clarity. Powered by Neural Studio 3.0.
            </p>
            <div className="flex flex-wrap gap-4 pt-4">
              <button 
                type="button"
                onClick={onGetStarted}
                className="px-8 py-4 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-sm transition-all flex items-center gap-3 group shadow-lg shadow-indigo-500/20"
              >
                Start Creating Now <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
              </button>
              <button 
                type="button"
                onClick={() => scrollToSection('features')}
                className="px-8 py-4 bg-zinc-900 hover:bg-zinc-800 text-white font-bold rounded-sm border border-white/5 transition-all"
              >
                Explore Features
              </button>
            </div>
            <div className="flex items-center gap-6 pt-8 border-t border-white/5">
              <div className="flex -space-x-3">
                {CREATOR_BADGES.map((badge) => (
                  <div
                    key={badge.initials}
                    className={`w-10 h-10 rounded-full border-2 border-[#09090b] ${badge.bg} flex items-center justify-center text-xs font-bold text-white`}
                  >
                    {badge.initials}
                  </div>
                ))}
              </div>
              <div className="text-sm text-zinc-500">
                Built for <span className="text-white font-bold">audio creators</span> &amp; studio workflows
              </div>
            </div>
          </motion.div>

          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.2 }}
            className="relative aspect-square"
          >
            <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/20 to-transparent rounded-3xl blur-3xl" />
            <div className="relative h-full w-full bg-zinc-900/50 border border-white/10 rounded-2xl overflow-hidden backdrop-blur-sm p-8 flex flex-col gap-6">
              <div className="flex items-center justify-between border-b border-white/5 pb-4">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500/50" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/50" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/50" />
                </div>
                <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">Neural_Forge_v3.0</div>
              </div>
              
              <div className="flex-1 flex flex-col justify-center gap-8">
                <div className="space-y-2">
                  <div className="h-2 w-1/3 bg-zinc-800 rounded-full" />
                  <div className="h-12 w-full bg-zinc-800/50 rounded-lg border border-white/5 flex items-center px-4">
                    <div className="w-full h-1 bg-indigo-500/30 rounded-full overflow-hidden">
                      <motion.div 
                        animate={{ x: ["-100%", "100%"] }}
                        transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                        className="h-full w-1/3 bg-indigo-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  {[
                    { icon: Zap, label: "Pipeline", value: "Chunked WAV" },
                    { icon: Activity, label: "Mastering", value: "24kHz PCM" },
                    { icon: Globe, label: "Directions", value: "10 Presets" },
                    { icon: Shield, label: "Storage", value: "Local Cache" }
                  ].map((stat, i) => (
                    <div key={i} className="p-4 bg-white/5 border border-white/5 rounded-lg">
                      <stat.icon size={16} className="text-indigo-400 mb-2" />
                      <div className="text-[10px] text-zinc-500 uppercase font-bold">{stat.label}</div>
                      <div className="text-lg font-grotesk font-bold">{stat.value}</div>
                    </div>
                  ))}
                </div>

                <div className="p-4 bg-indigo-500/10 border border-indigo-500/20 rounded-lg flex items-center gap-4">
                  <div className="w-10 h-10 bg-indigo-500 rounded-full flex items-center justify-center">
                    <Volume2 size={20} />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                      <div className="h-full w-3/4 bg-white" />
                    </div>
                    <div className="flex justify-between text-[8px] font-mono text-indigo-300 uppercase">
                      <span>Neural Studio Ready</span>
                      <span>WAV Export</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Grid */}
      <section id="features" className="py-24 px-8 border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 space-y-4">
            <h2 className="text-4xl font-grotesk font-bold">ENGINEERED FOR EXCELLENCE</h2>
            <p className="text-zinc-400 max-w-xl">A comprehensive suite of tools designed to handle every aspect of modern voice production.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: Cpu,
                title: "Neural Studio",
                desc: "AI-driven script analysis, voice direction controls, and segmented production pipeline for long-form scripts."
              },
              {
                icon: Mic2,
                title: "Voice Cloning",
                desc: "Upload reference audio with built-in AI transcription and synthesize custom voice clones via your Gradio bridge."
              },
              {
                icon: LayoutGrid,
                title: "Voice Design",
                desc: "Describe your ideal voice character in natural language or choose from curated archetypes."
              },
              {
                icon: Zap,
                title: "Instant Previews",
                desc: "Audition voices and style directions on short snippets before launching full script rendering."
              },
              {
                icon: Layers,
                title: "Multi-Track Export",
                desc: "Download individual validated segments or compile a dynamics-compressed WAV master track."
              },
              {
                icon: Shield,
                title: "Resilient Local Cache",
                desc: "Segments cache locally in IndexedDB with portable .vox project save and reload support."
              }
            ].map((feature, i) => (
              <div key={i} className="group p-8 bg-zinc-900/30 border border-white/5 hover:border-indigo-500/50 transition-all rounded-sm">
                <div className="w-12 h-12 bg-white/5 rounded-sm flex items-center justify-center mb-6 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                  <feature.icon size={24} />
                </div>
                <h3 className="text-xl font-bold mb-3">{feature.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="py-24 px-8 border-t border-white/5">
        <div className="max-w-7xl mx-auto">
          <div className="mb-16 space-y-4">
            <h2 className="text-4xl font-grotesk font-bold">THREE-STEP PRODUCTION WORKFLOW</h2>
            <p className="text-zinc-400 max-w-xl">Go from raw script to mastered WAV audio without leaving the workspace.</p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: '01', title: 'Draft & Analyze', desc: 'Paste your script and run AI Insights to get casting recommendations, pacing notes, and reading directions.' },
              { step: '02', title: 'Direct the Delivery', desc: 'Pick a voice profile and dial in accent, speed, tone, vocal texture, pitch, and cadence—or apply a studio template.' },
              { step: '03', title: 'Validate & Master', desc: 'Inspect every generated segment for loudness and coverage, then export individual WAV files or a compressed master.' },
            ].map((item) => (
              <div key={item.step} className="p-8 bg-zinc-900/30 border border-white/5 rounded-sm space-y-4">
                <span className="text-xs font-mono text-indigo-400 font-bold">{item.step}</span>
                <h3 className="text-xl font-bold">{item.title}</h3>
                <p className="text-zinc-400 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section id="get-started" className="py-32 px-8">
        <div className="max-w-5xl mx-auto bg-indigo-600 rounded-2xl p-12 md:p-20 text-center space-y-8 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.1),transparent)]" />
          <h2 className="text-5xl md:text-6xl font-grotesk font-black tracking-tighter relative z-10">
            READY TO GIVE YOUR <br /> SCRIPT A VOICE?
          </h2>
          <p className="text-indigo-100 text-xl max-w-2xl mx-auto relative z-10">
            Launch Neural Studio 3.0 to analyze scripts, direct expressive performances, and compile broadcast-ready WAV tracks.
          </p>
          <div className="pt-4 relative z-10">
            <button 
              type="button"
              onClick={onGetStarted}
              className="px-10 py-5 bg-white text-indigo-600 font-black text-lg rounded-sm hover:bg-zinc-100 transition-all shadow-xl"
            >
              LAUNCH STUDIO
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-8 border-t border-white/5 text-zinc-500">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-white/20 text-white flex items-center justify-center font-black text-xs rounded-sm">VG</div>
            <span className="font-grotesk font-bold tracking-tighter text-sm text-white">VOXGEN AI 3.0</span>
          </div>
          <div className="flex gap-8 text-xs font-bold uppercase tracking-widest">
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#workflow" className="hover:text-white transition-colors">Workflow</a>
            <button type="button" onClick={onGetStarted} className="hover:text-white transition-colors uppercase">Enter Studio</button>
          </div>
          <div className="text-xs">
            © 2026 VOXGEN NEURAL SYSTEMS. ALL RIGHTS RESERVED.
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
