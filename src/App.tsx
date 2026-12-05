import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Info,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PhoneCall,
  Play,
  Share2,
  ShieldCheck,
  Square,
} from 'lucide-react';
import type {
  AgentTimelineItem,
  ConsolidatedReport,
  InvestigateRequest,
} from '../shared/types';
import { MoreSafetyTools } from './components/MoreSafetyTools';
import { DEMO_CASES, type DemoCaseTemplate } from './data/demoCases';
import { streamInvestigation } from './lib/api';
import { buildPlainLanguageReasons } from './lib/plainLanguage';
import {
  deleteCaseFromHistory,
  loadCaseHistory,
  saveCaseToHistory,
} from './lib/storage';

const DEFAULT_TIMELINE: AgentTimelineItem[] = [
  { agentId: 'evidence', agentName: 'Agent 01: Evidence Intelligence', role: 'Digital evidence extraction', status: 'Waiting' },
  { agentId: 'social_engineering', agentName: 'Agent 02: Social Engineering', role: 'Psychological manipulation detection', status: 'Waiting' },
  { agentId: 'relationship', agentName: 'Agent 03: Relationship Intelligence', role: 'Entity & knowledge graph mapping', status: 'Waiting' },
  { agentId: 'verification', agentName: 'Agent 04: Verification Intelligence', role: 'Independent claim verification', status: 'Waiting' },
  { agentId: 'intervention', agentName: 'Agent 05: Intervention Intelligence', role: 'Victim protection & response', status: 'Waiting' },
];

const DEMO_LABELS: Record<string, string> = {
  'CASE-001': 'Fake police call',
  'CASE-002': 'Fake bank KYC message',
  'CASE-003': 'Fake job offer',
};

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function App() {
  const [history, setHistory] = useState<ConsolidatedReport[]>(() => loadCaseHistory());
  const [activeReport, setActiveReport] = useState<ConsolidatedReport | null>(null);
  const [timeline, setTimeline] = useState<AgentTimelineItem[]>(DEFAULT_TIMELINE);
  const [text, setText] = useState('');
  const [imageBase64, setImageBase64] = useState<string | undefined>(undefined);
  const [imageName, setImageName] = useState<string | undefined>(undefined);
  const [moneyTransferred, setMoneyTransferred] = useState(false);

  const [isAnalysing, setIsAnalysing] = useState(false);
  const [showDemoPicker, setShowDemoPicker] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Microphone / Speech-to-text state
  const [isListening, setIsListening] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  const runAnalysis = async (req: InvestigateRequest) => {
    setErrorMsg(null);
    setShareFeedback(null);
    setIsAnalysing(true);
    setTimeline(DEFAULT_TIMELINE);
    try {
      const report = await streamInvestigation(req, (nextTimeline) => {
        setTimeline(nextTimeline);
      });
      setActiveReport(report);
      setHistory(saveCaseToHistory(report));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not complete the check. Please try again.'
      );
    } finally {
      setIsAnalysing(false);
    }
  };

  const handleToggleListening = () => {
    setErrorMsg(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      setMicMessage('Stopped listening. Tap "Check this message" to check what was heard.');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicMessage(
        'Live voice listening is not supported in this browser. Please type or paste what the caller said below.'
      );
      textareaRef.current?.focus();
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      let committedText = text.trim() ? `${text.trim()} ` : '';

      recognition.onstart = () => {
        setIsListening(true);
        setMicMessage(
          'Listening through your microphone now. Put the call on speaker and tap Stop when done.'
        );
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            committedText += `${piece} `;
          } else {
            interim += piece;
          }
        }
        setText((committedText + interim).trim());
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setMicMessage(
            'Microphone permission was blocked. Allow the microphone, or type or paste below.'
          );
        } else {
          setMicMessage('Could not hear clearly. Please type or paste what they said below.');
        }
        textareaRef.current?.focus();
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setMicMessage(
        'Microphone could not start. Please type or paste what the caller said below.'
      );
      textareaRef.current?.focus();
    }
  };

  const handleCheckMessage = () => {
    if (!text.trim() && !imageBase64) {
      setErrorMsg('Please paste a message, speak into the mic, or upload a screenshot first.');
      textareaRef.current?.focus();
      return;
    }
    void runAnalysis({
      caseId: `OZ-${Date.now().toString(36).toUpperCase()}`,
      title: 'Safety Check',
      sourceType: isListening ? 'Live Microphone Transcript' : 'Pasted Message / Transcript',
      text: text.trim(),
      imageBase64,
      imageName,
      moneyTransferred,
      isSimulated: false,
    });
  };

  const handleLaunchDemo = (demo: DemoCaseTemplate) => {
    setShowDemoPicker(false);
    setText(demo.text);
    setMoneyTransferred(Boolean(demo.moneyTransferred));
    void runAnalysis({
      caseId: `${demo.caseId}-${Date.now().toString(36).toUpperCase()}`,
      title: demo.title,
      sourceType: demo.sourceType,
      text: demo.text,
      moneyTransferred: demo.moneyTransferred,
      isSimulated: true,
    });
  };

  const handleAlertFamily = async () => {
    if (!activeReport) return;
    const message = activeReport.intervention.familyNotificationMessage;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Urgent Safety Alert',
          text: message,
        });
        setShareFeedback('Safety alert shared.');
        return;
      } catch {
        // Fall through to copy fallback if user cancelled or share failed
      }
    }

    try {
      await navigator.clipboard.writeText(message);
      setShareFeedback('Safety message copied! Paste it in WhatsApp or SMS to your family.');
    } catch {
      setShareFeedback('Call a trusted family member right now and tell them what happened.');
    }
  };

  const handleOpenHistoryReport = (report: ConsolidatedReport) => {
    setActiveReport(report);
    setTimeline(report.timeline);
    setText(report.submittedEvidence.text);
    setMoneyTransferred(report.moneyTransferred);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCase = (caseId: string) => {
    setHistory(deleteCaseFromHistory(caseId));
    if (activeReport?.caseId === caseId) {
      setActiveReport(null);
    }
  };

  // Derive Risk Meter state from actual analysis engine result
  const riskScore = activeReport ? activeReport.riskScore : 0;
  const isHighRisk = activeReport ? riskScore >= 70 || activeReport.riskLevel === 'CRITICAL' || activeReport.riskLevel === 'HIGH' : false;
  const isSuspicious = activeReport ? !isHighRisk && (riskScore >= 25 || activeReport.riskLevel === 'MEDIUM') : false;

  const meterColor = isHighRisk
    ? '#DC2626'
    : isSuspicious
      ? '#D97706'
      : '#15803D';

  const statusText = isAnalysing
    ? 'Checking for warning signs...'
    : isHighRisk
      ? `HIGH SCAM RISK — ${riskScore}%`
      : isSuspicious
        ? `Be careful — ${riskScore}%`
        : `Looks safe so far — ${riskScore}%`;

  const plainReasons = activeReport ? buildPlainLanguageReasons(activeReport) : [];
  const showActionCard = Boolean(activeReport && (isHighRisk || isSuspicious));

  return (
    <div className="min-h-screen bg-[#F4F6F9] text-[#0F172A]">
      {/* Compact Full-Width Royal-Blue Top Header */}
      <header className="w-full bg-[#0B3D91] px-4 py-5 text-white shadow-sm">
        <div className="mx-auto flex max-w-[640px] flex-col items-center text-center">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-8 w-8 shrink-0 text-white" aria-hidden="true" />
            <h1 className="text-[26px] font-extrabold tracking-tight text-white">
              OPERATION ZERO
            </h1>
          </div>
          <p className="mt-1 text-[16px] font-semibold text-blue-100">
            Check suspicious calls and messages before you trust them.
          </p>
        </div>
      </header>

      {/* Single-Column Centered Content (max 640px) */}
      <main className="mx-auto max-w-[640px] space-y-5 px-4 py-6">
        {/* LIVE RISK METER + PRIMARY ACTION BUTTONS */}
        <section
          aria-label="Your safety check"
          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-[#0F172A]">
              <ShieldCheck className="h-6 w-6 text-[#0B3D91]" aria-hidden="true" />
              Your safety check
            </h2>
            {activeReport?.isSimulated && (
              <span className="rounded-full border border-amber-300 bg-amber-50 px-3 py-0.5 text-[13px] font-bold text-[#D97706]">
                Simulated Demo
              </span>
            )}
          </div>

          {/* Pill-shaped progress bar + numerical risk score */}
          <div className="mt-4 flex items-center gap-3">
            <div
              role="progressbar"
              aria-label="Scam risk meter"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={riskScore}
              className="h-5 flex-1 overflow-hidden rounded-full bg-[#E5E7EB]"
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${Math.max(activeReport ? riskScore : 4, 4)}%`,
                  backgroundColor: meterColor,
                }}
              />
            </div>
            <span className="min-w-[54px] rounded-lg bg-[#F4F6F9] px-2.5 py-1 text-center text-[16px] font-extrabold tabular-nums text-[#0F172A]">
              {riskScore}%
            </span>
          </div>

          {/* Large centered status (Icon + Text, never colour alone) */}
          <div
            aria-live="polite"
            className="mt-4 flex items-center justify-center gap-2 text-center"
          >
            {isAnalysing ? (
              <Loader2 className="h-6 w-6 animate-spin text-[#0B3D91]" aria-hidden="true" />
            ) : isHighRisk ? (
              <AlertCircle className="h-6 w-6 shrink-0 text-[#DC2626]" aria-hidden="true" />
            ) : isSuspicious ? (
              <AlertTriangle className="h-6 w-6 shrink-0 text-[#D97706]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-6 w-6 shrink-0 text-[#15803D]" aria-hidden="true" />
            )}
            <p
              className="text-[20px] font-extrabold"
              style={{ color: isAnalysing ? '#0B3D91' : meterColor }}
            >
              {statusText}
            </p>
          </div>

          {/* Vertically Stacked Primary Action Buttons */}
          <div className="mt-5 space-y-3">
            <button
              type="button"
              onClick={handleToggleListening}
              aria-pressed={isListening}
              className={`flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full px-5 py-3 text-[18px] font-bold text-white shadow-sm transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F59E0B] ${
                isListening
                  ? 'bg-[#DC2626] hover:bg-red-700'
                  : 'bg-[#0B3D91] hover:bg-[#082f70]'
              }`}
            >
              {isListening ? (
                <>
                  <Square className="h-5 w-5" aria-hidden="true" />
                  <span>Stop listening</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" aria-hidden="true" />
                  <span>Start listening</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowDemoPicker((prev) => !prev)}
              aria-expanded={showDemoPicker}
              className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-full border-2 border-[#0B3D91] bg-white px-5 py-3 text-[18px] font-bold text-[#0B3D91] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F59E0B]"
            >
              <Play className="h-5 w-5" aria-hidden="true" />
              <span>Try a demo scam call</span>
            </button>
          </div>

          {/* Demo Scenario Selector */}
          {showDemoPicker && (
            <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] p-4 space-y-2.5">
              <p className="text-[16px] font-bold text-[#0F172A]">
                Choose a simulated scam call to test:
              </p>
              {DEMO_CASES.map((demo) => (
                <button
                  key={demo.caseId}
                  type="button"
                  onClick={() => handleLaunchDemo(demo)}
                  className="flex min-h-[52px] w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 text-left text-[17px] font-bold text-[#0B3D91] hover:border-[#0B3D91] hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-[#F59E0B]"
                >
                  <span>{DEMO_LABELS[demo.caseId] || demo.title}</span>
                  <span className="text-[14px] font-semibold text-[#475569]">Simulated</span>
                </button>
              ))}
            </div>
          )}

          {/* Helper text */}
          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-[16px] text-[#475569]">
            <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Allow microphone access, or type or paste a message below.</span>
          </p>

          {micMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mt-3 flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F4F6F9] p-3 text-[16px] text-[#0F172A]"
            >
              {isListening ? (
                <Mic className="mt-1 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
              ) : (
                <MicOff className="mt-1 h-5 w-5 shrink-0 text-[#475569]" aria-hidden="true" />
              )}
              <span>{micMessage}</span>
            </div>
          )}
        </section>

        {/* CARD 1: WHAT THE CALLER SAID */}
        <section
          aria-label="What the caller said"
          className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
        >
          <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-[#0F172A]">
            <MessageSquare className="h-6 w-6 text-[#0B3D91]" aria-hidden="true" />
            What the caller said
          </h2>

          {!text.trim() && (
            <p className="mt-2 text-[16px] text-[#475569]">
              Nothing yet. Start listening or paste a message.
            </p>
          )}

          <div className="mt-3">
            <label htmlFor="caller-text-input" className="sr-only">
              Paste a suspicious message or what someone said
            </label>
            <textarea
              id="caller-text-input"
              ref={textareaRef}
              rows={4}
              maxLength={15000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste a suspicious message or what someone said..."
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3.5 text-[18px] text-[#0F172A] placeholder:text-[#64748B] focus:border-[#0B3D91] focus:bg-white focus:outline-none focus:ring-3 focus:ring-[#F59E0B]"
            />
          </div>

          <button
            type="button"
            disabled={isAnalysing}
            onClick={handleCheckMessage}
            className="mt-3 flex min-h-[56px] w-full items-center justify-center rounded-xl bg-[#0B3D91] px-5 py-3 text-[18px] font-bold text-white shadow-sm transition hover:bg-[#082f70] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F59E0B]"
          >
            {isAnalysing ? 'Checking...' : 'Check this message'}
          </button>

          {errorMsg && (
            <div
              role="alert"
              className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-[16px] font-semibold text-[#DC2626]"
            >
              {errorMsg}
            </div>
          )}
        </section>

        {/* CARD 2: WHY SHOULD YOU BE CAREFUL? (Only shown with evidence-backed findings) */}
        {activeReport && plainReasons.length > 0 && (
          <section
            aria-label="Why should you be careful"
            className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-6"
          >
            <h2 className="flex items-center gap-2 text-[20px] font-extrabold text-[#0F172A]">
              <AlertTriangle className="h-6 w-6 text-[#D97706]" aria-hidden="true" />
              Why should you be careful?
            </h2>
            <ul className="mt-3 space-y-2.5 text-[18px] text-[#0F172A]">
              {plainReasons.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span
                    className="mt-2.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#D97706]"
                    aria-hidden="true"
                  />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* CARD 3: WHAT TO DO NOW (Shown prominently when suspicious or high risk) */}
        {showActionCard && activeReport && (
          <section
            aria-label="What to do now"
            className={`rounded-2xl border-2 p-5 shadow-sm sm:p-6 ${
              isHighRisk
                ? 'border-[#DC2626]/50 bg-[#FEF2F2]'
                : 'border-[#D97706]/50 bg-[#FFFBEB]'
            }`}
          >
            <h2
              className={`flex items-center gap-2 text-[20px] font-extrabold ${
                isHighRisk ? 'text-[#DC2626]' : 'text-[#92400E]'
              }`}
            >
              <AlertCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
              What to do now
            </h2>

            <p className="mt-2 text-[18px] font-bold text-[#0F172A]">
              {isHighRisk
                ? 'STOP. Do not send money or share your OTP.'
                : 'Pause and check with someone you trust before replying.'}
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <a
                href="tel:1930"
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-3 text-[18px] font-bold text-white shadow-sm transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F59E0B]"
              >
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
                <span>Call 1930 Helpline</span>
              </a>

              <button
                type="button"
                onClick={handleAlertFamily}
                className="flex min-h-[56px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-4 py-3 text-[18px] font-bold text-white shadow-sm transition hover:bg-green-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#F59E0B]"
              >
                <Share2 className="h-5 w-5" aria-hidden="true" />
                <span>Alert my family</span>
              </button>
            </div>

            {shareFeedback && (
              <p
                role="status"
                aria-live="polite"
                className="mt-3 rounded-xl bg-white/90 p-3 text-[16px] font-semibold text-[#15803D]"
              >
                {shareFeedback}
              </p>
            )}

            <p className="mt-4 text-center text-[16px] text-[#475569]">
              or report online at{' '}
              <a
                href="https://cybercrime.gov.in/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-bold text-[#0B3D91] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
              >
                <span>cybercrime.gov.in</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </p>
          </section>
        )}

        {/* EXPANDABLE MORE SAFETY TOOLS */}
        <MoreSafetyTools
          history={history}
          activeReport={activeReport}
          timeline={timeline}
          imageBase64={imageBase64}
          imageName={imageName}
          moneyTransferred={moneyTransferred}
          onImageChange={(url, name) => {
            setImageBase64(url);
            setImageName(name);
          }}
          onMoneyTransferredChange={setMoneyTransferred}
          onCheckScreenshot={handleCheckMessage}
          onOpenReport={handleOpenHistoryReport}
          onDeleteCase={handleDeleteCase}
        />

        <footer className="pb-4 pt-2 text-center text-[15px] text-[#475569]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-4 w-4 text-[#0B3D91]" aria-hidden="true" />
            Stay alert. Stay safe.
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;
