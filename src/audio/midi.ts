import { byId } from "../ui/dom.ts";
export function connectMidi(
  unlock: () => void,
  receive: (data: Uint8Array) => void,
  release: () => void,
) {
  const button = byId("midi");
  const status = byId("midi-status");
  let timer: number | undefined;
  function notify(text: string) {
    window.clearTimeout(timer);
    status.textContent = text;
    timer = window.setTimeout(() => {
      status.textContent = "";
    }, 3200);
  }
  let access: MIDIAccess | undefined;
  let input: MIDIInput | undefined;
  let connecting = false;
  function message(event: MIDIMessageEvent) {
    if (event.data) receive(event.data);
  }
  function use(next?: MIDIInput) {
    if (input === next) return;
    input?.removeEventListener("midimessage", message);
    release();
    input = next;
    input?.addEventListener("midimessage", message);
  }
  function refresh() {
    const devices = Array.from(access?.inputs.values() ?? []).filter(
      (port) => port.state === "connected",
    );
    const selected = devices.find((port) => port.id === input?.id) ?? devices[0];
    use(selected);
    button.setAttribute("aria-pressed", String(!!selected));
    button.title = selected
      ? "Disconnect " + (selected.name || "MIDI controller")
      : "Stop waiting for a MIDI controller";
    notify(
      selected
        ? "Connected to " + (selected.name || "MIDI controller")
        : "Waiting for a MIDI controller…",
    );
  }
  async function connect() {
    if (access || connecting) return;
    if (!navigator.requestMIDIAccess) {
      notify("MIDI is unavailable in this browser.");
      return;
    }
    button.setAttribute("aria-busy", "true");
    connecting = true;
    try {
      const next = await navigator.requestMIDIAccess();
      access = next;
      access.addEventListener("statechange", refresh);
      refresh();
    } catch {
      notify("Allow MIDI access and try again.");
    } finally {
      button.removeAttribute("aria-busy");
      connecting = false;
    }
  }
  button.addEventListener("click", () => {
    if (!access) {
      unlock();
      void connect();
      return;
    }
    access.removeEventListener("statechange", refresh);
    access = undefined;
    use(undefined);
    button.setAttribute("aria-pressed", "false");
    button.title = "Connect MIDI controller (backtick)";
    notify("MIDI off");
  });
  // Keep keyboard-only sessions free of MIDI permission prompts.
  window.addEventListener("keydown", (e) => {
    if (e.code === "Backquote" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      unlock();
      void connect();
    }
  });
}
