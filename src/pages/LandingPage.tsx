import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  Compass,
  Smartphone,
  Users,
  AlertTriangle,
  BarChart3,
  Eye,
  Monitor,
  CheckCircle2,
} from 'lucide-react';
import { FocusLensIcon, FocusLensWordmark } from '@/components/FocusLensBrand';
import { Button } from '@/components/ui/primitives';
import { motion } from 'framer-motion';

export default function LandingPage() {
  const navigate = useNavigate();

  const capabilities = [
    {
      icon: Camera,
      title: 'Face Presence & Absence',
      desc: 'Continuously verifies the student face via webcam and triggers alerts after sustained absence.',
    },
    {
      icon: Users,
      title: 'Multiple Faces Detection',
      desc: 'Immediately flags additional people entering the camera frame during an active examination.',
    },
    {
      icon: Compass,
      title: '3D Head-Pose Estimation',
      desc: 'Tracks Yaw, Pitch, and Roll angles in real time to detect prolonged looking left, right, up, or down.',
    },
    {
      icon: Smartphone,
      title: 'Prohibited Object Detection',
      desc: 'Real-time AI object detection (COCO-SSD / YOLO) identifies mobile phones and unauthorized study materials.',
    },
    {
      icon: AlertTriangle,
      title: 'Warnings & Suspicion Score',
      desc: 'Generates instant student warnings, logs timestamped events with snapshots, and computes a 0–100 suspicion score.',
    },
    {
      icon: Monitor,
      title: 'Real-Time Proctor Dashboard',
      desc: 'Live telemetry grid, risk analytics, captured evidence review, final decision controls, and PDF report export.',
    },
  ];

  const flowSteps = [
    {
      step: '01',
      title: 'Webcam & Consent Check',
      desc: 'Student selects an active exam, verifies webcam access, and enters fullscreen proctored mode.',
    },
    {
      step: '02',
      title: 'Continuous CV Monitoring',
      desc: 'Face landmarks, 3D head-pose angles (Yaw/Pitch/Roll), and object detection analyze every frame.',
    },
    {
      step: '03',
      title: 'Warnings & Suspicion Score',
      desc: 'Suspicious events trigger real-time alerts, capture evidence snapshots, and update the suspicion score.',
    },
    {
      step: '04',
      title: 'Proctor Dashboard Review',
      desc: 'Human proctors inspect live sessions, event timelines, and export PDF reports for final judgment.',
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border sticky top-0 bg-background/95 backdrop-blur z-40">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
              <FocusLensIcon onDark className="w-4 h-4" />
            </div>
            <FocusLensWordmark />
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">
            <button
              onClick={() => document.getElementById('capabilities')?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-foreground transition-colors"
            >
              Capabilities
            </button>
            <button
              onClick={() => document.getElementById('workflow')?.scrollIntoView({ behavior: 'smooth' })}
              className="hover:text-foreground transition-colors"
            >
              System Flow
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate('/auth')}>
              Sign In
            </Button>
            <Button size="sm" onClick={() => navigate('/auth')}>
              Launch Portal <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-6 pt-16 pb-20">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-3xl"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full border border-border bg-card text-muted-foreground mb-5">
            <Eye className="w-3.5 h-3.5 text-red-600" /> Automated Proctoring & Head-Pose Detection System
          </span>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight leading-[1.12] mb-5">
            Intelligent Online Exam Supervision with Real-Time Head-Pose & Object AI.
          </h1>
          <p className="text-base md:text-lg text-muted-foreground leading-relaxed mb-8 max-w-2xl">
            Monitors candidate webcams continuously to detect face absence, multiple faces, unusual head movements (Yaw, Pitch, Roll), and prohibited mobile phones—calculating an actionable suspicion score for proctor review.
          </p>

          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={() => navigate('/auth')}>
              Enter Student / Proctor Portal <ArrowRight className="w-4 h-4" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => document.getElementById('workflow')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Explore System Flow
            </Button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 mt-12 pt-8 border-t border-border">
            {[
              { value: '468+', label: '3D Facial Landmarks' },
              { value: 'Yaw / Pitch / Roll', label: 'Head-Pose Tracking' },
              { value: '0–100', label: 'Suspicion Scoring' },
              { value: 'Live WS', label: 'Proctor Telemetry' },
            ].map((s, i) => (
              <div key={i}>
                <div className="text-lg font-bold font-mono">{s.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      <section id="capabilities" className="border-t border-border bg-card py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="mb-10">
            <h2 className="text-2xl font-bold mb-1.5">Detection & Monitoring Modules</h2>
            <p className="text-sm text-muted-foreground">
              Unified computer vision pipeline combining face tracking, head-pose estimation, object detection, and browser lockdown.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {capabilities.map((cap, idx) => (
              <div
                key={idx}
                className="bg-background border border-border rounded-xl p-5 hover:border-foreground/25 transition-colors"
              >
                <cap.icon className="w-5 h-5 text-primary mb-3" />
                <h3 className="font-semibold text-sm mb-1.5">{cap.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{cap.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="workflow" className="border-t border-border py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="mb-10">
            <h2 className="text-2xl font-bold mb-1.5">End-to-End Proctoring Flow</h2>
            <p className="text-sm text-muted-foreground">
              Designed to assist human invigilators by automating detection and evidence logging.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {flowSteps.map((item) => (
              <div key={item.step} className="border border-border rounded-xl p-5 bg-card/50">
                <div className="text-2xl font-bold font-mono text-muted-foreground/50 mb-2">
                  {item.step}
                </div>
                <h3 className="font-semibold text-sm mb-1.5">{item.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 border border-border rounded-xl p-5 bg-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <BarChart3 className="w-5 h-5 text-primary mt-0.5 shrink-0" />
              <div>
                <h4 className="font-semibold text-sm">Ready to test the live proctoring pipeline?</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Sign in with one click using the pre-configured Student or Proctor demo accounts.
                </p>
              </div>
            </div>
            <Button onClick={() => navigate('/auth')}>
              <CheckCircle2 className="w-4 h-4" /> Open Demo Login
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
