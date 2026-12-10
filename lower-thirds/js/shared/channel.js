/**
 * Messaging between the control panel and the browser source(s).
 *
 * Messages (all plain objects with a `type`):
 *   panel  -> source   { type: 'render',  items: RenderItem[] }   live output
 *   panel  -> preview  { type: 'preview', items: RenderItem[] }   panel preview only
 *   source -> panel    { type: 'hello', preview: boolean }        "send me the current state"
 *   panel  -> source   { type: 'ping' }
 *   source -> panel    { type: 'pong',  preview: boolean }        "a source is listening"
 *
 * BroadcastChannel only connects pages of the same origin, so the panel and
 * the source must be opened the same way (both file://, or both from the same
 * http://localhost server).
 */
(function (ALT) {
  'use strict';

  const CHANNEL_NAME = 'animated-lower-thirds';

  function open(onMessage) {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event) => {
      const message = event.data;
      if (message && typeof message.type === 'string') onMessage(message);
    };
    return {
      send(message) {
        channel.postMessage(message);
      },
      close() {
        channel.close();
      },
    };
  }

  ALT.channel = { CHANNEL_NAME, open };
})((globalThis.ALT = globalThis.ALT || {}));
