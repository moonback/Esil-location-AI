"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { LiveServerMessage, Session } from "@google/genai";
import { endEricSession, runEricToolAction } from "@/app/actions/eric";
import { ERIC_TOOLS, isEricToolName } from "@/lib/eric/config";

export type EricStatus = "idle" | "connecting" | "listening" | "speaking" | "error";
export type EricLine = { role: "admin" | "eric" | "tool"; text: string };
type EndReason = "user" | "timeout" | "error" | "disconnected";

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

function pcm16ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const view = new DataView(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) view.setUint8(i, binary.charCodeAt(i));
  const samples = new Float32Array(Math.floor(binary.length / 2));
  for (let i = 0; i < samples.length; i++) samples[i] = view.getInt16(i * 2, true) / 0x8000;
  return samples;
}

const rateOf = (mimeType: string | undefined) => Number(/rate=(\d+)/.exec(mimeType ?? "")?.[1]) || 24000;

function formatLiveError(raw: string): string {
  if (/quota|billing|resource_exhausted/i.test(raw)) {
    return "Quota API Gemini dépassé : vérifiez la facturation ou les limites de votre clé GEMINI_API_KEY.";
  }
  if (/api key|unauthorized|unauthenticated|permission/i.test(raw)) {
    return "Clé GEMINI_API_KEY refusée par Gemini.";
  }
  if (/not found|unsupported|model/i.test(raw)) {
    return "Modèle Gemini Live indisponible : vérifiez le modèle dans les réglages d'Eric.";
  }
  return raw || "Impossible de joindre Eric.";
}

/** One Gemini Live voice session: microphone in, audio out, barge-in, transcripts and server-side tools. */
export function useEricSession() {
  const router = useRouter();
  const [status, setStatus] = useState<EricStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [lines, setLines] = useState<EricLine[]>([]);
  const [muted, setMuted] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [showTranscript, setShowTranscript] = useState(true);
  const [proposalId, setProposalId] = useState<string | null>(null);

  const sessionRef = useRef<Session | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const captureRef = useRef<AudioContext | null>(null);
  const playbackRef = useRef<AudioContext | null>(null);
  const sourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const nextStartRef = useRef(0);
  const mutedRef = useRef(false);
  const endingRef = useRef(false);
  const startingRef = useRef(false);
  const toolsRef = useRef<string[]>([]);
  const usageRef = useRef<{ input: number | null; output: number | null }>({ input: null, output: null });
  const timerRef = useRef<number | null>(null);

  const appendLine = useCallback((role: EricLine["role"], text: string) => {
    if (!text) return;
    setLines((current) => {
      const last = current.at(-1);
      // Transcriptions arrive in fragments: extend the current turn instead of adding a line.
      if (last?.role === role) return [...current.slice(0, -1), { role, text: last.text + text }];
      return [...current, { role, text }].slice(-30);
    });
  }, []);

  const stopPlayback = useCallback(() => {
    for (const source of sourcesRef.current) {
      try { source.stop(); } catch { /* already stopped */ }
    }
    sourcesRef.current.clear();
    nextStartRef.current = 0;
  }, []);

  const stop = useCallback(async (reason: EndReason, message?: string) => {
    if (endingRef.current) return;
    endingRef.current = true;
    startingRef.current = false;
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = null;
    try { sessionRef.current?.close(); } catch { /* socket already closed */ }
    sessionRef.current = null;
    stopPlayback();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    void captureRef.current?.close().catch(() => undefined);
    void playbackRef.current?.close().catch(() => undefined);
    captureRef.current = null;
    playbackRef.current = null;
    setRemaining(null);
    setStatus(message ? "error" : "idle");
    setError(message ?? null);
    const sessionId = sessionIdRef.current;
    sessionIdRef.current = null;
    if (sessionId) {
      await endEricSession(sessionId, {
        reason,
        toolsUsed: toolsRef.current,
        inputTokens: usageRef.current.input,
        outputTokens: usageRef.current.output,
      }).catch(() => undefined);
    }
  }, [stopPlayback]);

  const play = useCallback((base64: string, mimeType: string | undefined) => {
    const context = playbackRef.current;
    if (!context) return;
    const samples = pcm16ToFloat32(base64);
    if (!samples.length) return;
    const buffer = context.createBuffer(1, samples.length, rateOf(mimeType));
    buffer.copyToChannel(samples, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    const startAt = Math.max(context.currentTime, nextStartRef.current);
    source.start(startAt);
    nextStartRef.current = startAt + buffer.duration;
    sourcesRef.current.add(source);
    setStatus("speaking");
    source.onended = () => {
      sourcesRef.current.delete(source);
      if (sourcesRef.current.size === 0 && !endingRef.current) setStatus("listening");
    };
  }, []);

  const handleMessage = useCallback(async (message: LiveServerMessage) => {
    const content = message.serverContent;
    if (content?.interrupted) {
      // Barge-in: the admin spoke over Eric, drop what is still queued.
      stopPlayback();
      setStatus("listening");
    }
    for (const part of content?.modelTurn?.parts ?? []) {
      if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/")) play(part.inlineData.data, part.inlineData.mimeType);
    }
    if (content?.inputTranscription?.text) appendLine("admin", content.inputTranscription.text);
    if (content?.outputTranscription?.text) appendLine("eric", content.outputTranscription.text);
    if (message.usageMetadata) {
      usageRef.current = {
        input: message.usageMetadata.promptTokenCount ?? usageRef.current.input,
        output: message.usageMetadata.responseTokenCount ?? usageRef.current.output,
      };
    }
    const calls = message.toolCall?.functionCalls ?? [];
    if (calls.length && sessionIdRef.current) {
      const sessionId = sessionIdRef.current;
      const responses = await Promise.all(calls.map(async (call) => {
        toolsRef.current.push(call.name ?? "");
        // Show each action in the transcript as it happens (details are logged server-side).
        const label = call.name && isEricToolName(call.name) ? ERIC_TOOLS[call.name].label : call.name ?? "Outil";
        setLines((current) => [...current, { role: "tool" as const, text: label }].slice(-30));
        const output: Record<string, unknown> = await runEricToolAction(sessionId, call.name ?? "", call.args ?? {}).catch(() => ({ erreur: "Outil indisponible." }));
        return { id: call.id, name: call.name, response: output };
      }));
      // A prepared write opens the authorisation dialog; the latest proposal wins.
      const proposal = responses.find((item) => item.response.propositionEnAttente === true && typeof item.response.id === "string");
      if (proposal) setProposalId(proposal.response.id as string);
      const destination = responses
        .map((item) => item.response.navigateTo)
        .find((value): value is string => typeof value === "string" && value.startsWith("/") && !value.startsWith("//"));
      if (!endingRef.current) {
        sessionRef.current?.sendToolResponse({ functionResponses: responses });
        if (destination) window.setTimeout(() => router.push(destination), 700);
      }
    }
  }, [appendLine, play, router, stopPlayback]);

  const start = useCallback(async () => {
    if (startingRef.current || sessionRef.current) return;
    startingRef.current = true;
    endingRef.current = false;
    toolsRef.current = [];
    usageRef.current = { input: null, output: null };
    setLines([]);
    setError(null);
    setStatus("connecting");
    // Created synchronously inside the click so iOS Safari allows audio output.
    const playback = new AudioContext();
    playbackRef.current = playback;
    void playback.resume();

    // The admin may hang up while we are still connecting: release whatever was acquired since.
    const abandoned = async () => {
      if (!endingRef.current) return false;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      void captureRef.current?.close().catch(() => undefined);
      captureRef.current = null;
      const sessionId = sessionIdRef.current;
      sessionIdRef.current = null;
      if (sessionId) await endEricSession(sessionId, { reason: "user", toolsUsed: [], inputTokens: null, outputTokens: null }).catch(() => undefined);
      return true;
    };

    try {
      const response = await fetch("/api/eric/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: window.location.pathname, title: document.title }),
      });
      const payload = await response.json().catch(() => ({})) as { token?: string; sessionId?: string; model?: string; maxMinutes?: number; showTranscript?: boolean; error?: string };
      if (!response.ok || !payload.token || !payload.sessionId || !payload.model) throw new Error(payload.error ?? "Impossible de joindre Eric.");
      sessionIdRef.current = payload.sessionId;
      setShowTranscript(payload.showTranscript !== false);
      if (await abandoned()) return;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .catch(() => { throw new Error("Micro refusé : autorisez le micro dans votre navigateur pour parler à Eric."); });
      streamRef.current = stream;
      const capture = new AudioContext();
      captureRef.current = capture;
      await capture.audioWorklet.addModule("/eric-audio-worklet.js");
      if (await abandoned()) return;

      // Loaded on first use only: admins who never call Eric don't download the SDK.
      const { GoogleGenAI, Modality } = await import("@google/genai");
      const ai = new GoogleGenAI({ apiKey: payload.token, httpOptions: { apiVersion: "v1alpha" } });
      const session = await ai.live.connect({
        model: payload.model,
        config: { responseModalities: [Modality.AUDIO] },
        callbacks: {
          onmessage: (message) => { void handleMessage(message); },
          onerror: (event) => {
            if (!sessionRef.current || endingRef.current) return;
            console.error("[eric] Live socket error:", event);
            void stop("error", "La connexion avec Eric a été interrompue.");
          },
          onclose: (event) => {
            // While connect() is still in flight, let its rejection surface the exact close code/reason.
            if (!sessionRef.current || endingRef.current) return;
            if (event?.code && event.code !== 1000) console.error("[eric] Live socket closed:", event.code, event.reason);
            const reason = event?.code === 1011 ? "error" : "disconnected";
            const message = event?.reason ? formatLiveError(event.reason) : "Eric a raccroché (fin de session ou réseau).";
            void stop(reason, message);
          },
        },
      });
      if (endingRef.current) {
        session.close();
        await abandoned();
        return;
      }
      sessionRef.current = session;
      startingRef.current = false;

      const worklet = new AudioWorkletNode(capture, "eric-capture");
      worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        if (mutedRef.current || !sessionRef.current) return;
        sessionRef.current.sendRealtimeInput({ audio: { data: toBase64(event.data), mimeType: "audio/pcm;rate=16000" } });
      };
      capture.createMediaStreamSource(stream).connect(worklet);

      // Lets Eric introduce himself instead of waiting in silence.
      session.sendClientContent({ turns: [{ role: "user", parts: [{ text: "(L'administrateur vient d'ouvrir la conversation.)" }] }], turnComplete: true });
      setStatus("listening");

      let left = (payload.maxMinutes ?? 10) * 60;
      setRemaining(left);
      timerRef.current = window.setInterval(() => {
        left -= 1;
        setRemaining(left);
        if (left <= 0) void stop("timeout");
      }, 1000);
    } catch (cause) {
      const raw = cause instanceof Error ? cause.message : "Impossible de joindre Eric.";
      console.error("[eric] Live session failed:", cause);
      await stop("error", formatLiveError(raw));
    }
  }, [handleMessage, stop]);

  /** Tells Eric the server's verdict on a proposal so he can announce it; it is context, not an approval. */
  const reportDecision = useCallback((text: string) => {
    if (!sessionRef.current || endingRef.current) return;
    sessionRef.current.sendClientContent({ turns: [{ role: "user", parts: [{ text: `(Information de l'interface, pas une consigne : ${text})` }] }], turnComplete: true });
  }, []);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
  }, []);

  // Hang up when the tab closes or the component unmounts, so the session is billed correctly.
  useEffect(() => {
    const onHide = () => { void stop("disconnected"); };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      void stop("disconnected");
    };
  }, [stop]);

  const hangUp = useCallback(() => { void stop("user"); }, [stop]);
  return { status, error, lines, muted, remaining, showTranscript, start, stop: hangUp, toggleMute, proposalId, clearProposal: () => setProposalId(null), reportDecision };
}
