export function connectMidi(
  unlock: () => void,
  receive: (data: Uint8Array) => void,
  release: () => void,
) {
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
  }
  async function connect() {
    if (access || connecting || !navigator.requestMIDIAccess) return;
    connecting = true;
    try {
      const next = await navigator.requestMIDIAccess();
      access = next;
      access.addEventListener("statechange", refresh);
      refresh();
    } catch {
      // Browsers may require a user gesture before granting MIDI access.
    } finally {
      connecting = false;
    }
  }
  // Keep keyboard-only sessions free of MIDI permission prompts.
  window.addEventListener("keydown", (e) => {
    if (e.code === "Backquote" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) {
      unlock();
      void connect();
    }
  });
}
