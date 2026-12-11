import React, { useEffect, useState } from "react";
import { ArrowLeft, Maximize2, Minimize2 } from "lucide-react";
import type { ActiveScreen, EditorTab, LessonConfig, VoiceSettings } from "./types/lesson";
import { syncGreetingWithClassInfo } from "./data/lessons";
import { audioManager } from "./utils/audio";
import { exportStandaloneGameHtml } from "./utils/exportHtml";
import { pwaManager, type PwaInstallState } from "./utils/pwa";
import { SecretCallScreen } from "./components/SecretCallScreen";
import { HubScreen } from "./components/HubScreen";
import { Stage1Runner } from "./components/Stage1Runner";
import { Stage2HeadTilt } from "./components/Stage2HeadTilt";
import { Stage3Tracing } from "./components/Stage3Tracing";
import { Stage4AppleHarvest } from "./components/Stage4AppleHarvest";
import { Stage5MagicBook } from "./components/Stage5MagicBook";
import { Stage6QuizizzGame } from "./components/Stage6QuizizzGame";
import { Stage7WordwallSort } from "./components/Stage7WordwallSort";
import { Stage8MemoryWrite } from "./components/Stage8MemoryWrite";
import { Stage9FlowerGarden } from "./components/Stage9FlowerGarden";
import { Stage10LetterDance } from "./components/Stage10LetterDance";
import { Stage11PronunciationBoard } from "./components/Stage11PronunciationBoard";
import { Stage12LetterDetective } from "./components/Stage12LetterDetective";
import { LessonEditorModal } from "./components/LessonEditorModal";
import { VoiceSettingsModal } from "./components/VoiceSettingsModal";
import { InstallAppModal } from "./components/InstallAppModal";
import "./game-engine.css";

export interface MamNonGamePlayerProps {
  initialLesson: LessonConfig;
  initialScreen?: ActiveScreen;
  onSaveLesson?: (updated: LessonConfig) => void | Promise<void>;
  onExit?: () => void;
}

export const MamNonGamePlayer: React.FC<MamNonGamePlayerProps> = ({
  initialLesson,
  initialScreen = "hub",
  onSaveLesson,
  onExit,
}) => {
  const [lesson, setLesson] = useState<LessonConfig>(initialLesson);
  const [screen, setScreen] = useState<ActiveScreen>(initialScreen);
  const [voiceSettings, setVoiceSettings] = useState<VoiceSettings>(() =>
    audioManager.getSettings(),
  );
  const [pwaState, setPwaState] = useState<PwaInstallState>(() => pwaManager.getState());
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorInitialTab, setEditorInitialTab] = useState<EditorTab>("general");
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    setLesson(initialLesson);
  }, [initialLesson]);

  useEffect(() => {
    const unsubAudio = audioManager.subscribe((next) => setVoiceSettings(next));
    const unsubPwa = pwaManager.subscribe((next) => setPwaState(next));
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);

    return () => {
      unsubAudio();
      unsubPwa();
      document.removeEventListener("fullscreenchange", onFsChange);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      audioManager.stopRingtone();
      audioManager.stopSpeaking();
    };
  }, []);

  const openEditorOnTab = (tab: EditorTab) => {
    setEditorInitialTab(tab);
    setEditorOpen(true);
  };

  const handleSaveLesson = (updated: LessonConfig) => {
    setLesson(updated);
    void onSaveLesson?.(updated);
  };

  const handleSelectPreset = (preset: LessonConfig) => {
    const merged: LessonConfig = {
      ...structuredClone(preset),
      id: lesson.id,
      schoolName: lesson.schoolName,
      className: lesson.className,
      teacherNames: lesson.teacherNames,
      tracingOverrides: lesson.tracingOverrides,
      secretCallGreeting: syncGreetingWithClassInfo(
        preset.secretCallGreeting,
        lesson.teacherNames,
        lesson.className,
      ),
    };
    handleSaveLesson(merged);
  };

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on unsupported browsers
    }
  };

  const handleExit = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    audioManager.stopRingtone();
    audioManager.stopSpeaking();
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
    onExit?.();
  };

  return (
    <div className="mamnon-game-root fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-sky-50">
      {/* Floating compact teacher controls to exit back to MamNonStudio or toggle TV fullscreen */}
      <div className="fixed bottom-3 left-3 z-[60] flex items-center gap-1.5">
        {onExit && (
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-bold shadow-lg backdrop-blur-xs cursor-pointer"
            title="Quay lại MamNonStudio (tắt âm thanh & webcam)"
          >
            <ArrowLeft size={14} />
            Thoát trò chơi
          </button>
        )}
        <button
          type="button"
          onClick={() => void toggleFullscreen()}
          className="inline-flex items-center justify-center w-9 h-9 rounded-2xl bg-slate-900/70 hover:bg-slate-900 text-white shadow-lg backdrop-blur-xs cursor-pointer"
          title={isFullscreen ? "Thu nhỏ màn hình" : "Chiếu toàn màn hình Tivi 16:9"}
        >
          {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>
      </div>

      {screen === "call" && (
        <SecretCallScreen
          lesson={lesson}
          pwaState={pwaState}
          onFinishCall={() => setScreen("hub")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
          onInstallApp={() => setInstallModalOpen(true)}
        />
      )}

      {screen === "hub" && (
        <HubScreen
          lesson={lesson}
          muted={voiceSettings.muted}
          pwaState={pwaState}
          onToggleMute={() => audioManager.updateSettings({ muted: !voiceSettings.muted })}
          onNavigate={setScreen}
          onSelectPreset={handleSelectPreset}
          onOpenEditor={() => openEditorOnTab("general")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
          onExportHtml={() => exportStandaloneGameHtml(lesson)}
          onInstallApp={() => setInstallModalOpen(true)}
        />
      )}

      {screen === "stage1" && (
        <Stage1Runner
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage2")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage2" && (
        <Stage2HeadTilt
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage3")}
          onOpenEditor={() => openEditorOnTab("questions")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
          onExportHtml={() => exportStandaloneGameHtml(lesson)}
        />
      )}

      {screen === "stage3" && (
        <Stage3Tracing
          lesson={lesson}
          editorOpen={editorOpen}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage4")}
          onOpenEditor={() => openEditorOnTab("tracing")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage4" && (
        <Stage4AppleHarvest
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage5")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage5" && (
        <Stage5MagicBook
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage6")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage6" && (
        <Stage6QuizizzGame
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage7")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage7" && (
        <Stage7WordwallSort
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage8")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage8" && (
        <Stage8MemoryWrite
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage9")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage9" && (
        <Stage9FlowerGarden
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage10")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage10" && (
        <Stage10LetterDance
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage11")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage11" && (
        <Stage11PronunciationBoard
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onNextStage={() => setScreen("stage12")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      {screen === "stage12" && (
        <Stage12LetterDetective
          lesson={lesson}
          onBackHub={() => setScreen("hub")}
          onOpenVoiceSettings={() => setVoiceModalOpen(true)}
        />
      )}

      <LessonEditorModal
        open={editorOpen}
        lesson={lesson}
        initialTab={editorInitialTab}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveLesson}
        onExportHtml={(updated) => exportStandaloneGameHtml(updated)}
      />

      <VoiceSettingsModal
        open={voiceModalOpen}
        settings={voiceSettings}
        onChangeSettings={(patch) => audioManager.updateSettings(patch)}
        onResetSettings={() => audioManager.resetSettings()}
        onClose={() => setVoiceModalOpen(false)}
      />

      <InstallAppModal
        open={installModalOpen}
        pwaState={pwaState}
        lesson={lesson}
        onClose={() => setInstallModalOpen(false)}
      />
    </div>
  );
};
