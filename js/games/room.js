/* games/room.js — Realtime transport.
   Presence says who is online and which room each person is hosting;
   broadcast carries game state (host -> players) and actions (players -> host).
   Nothing is written to the database. */
(function () {
  const G = window.NosGames = window.NosGames || { types: {} };
  const TOPIC = 'nos-team-games';
  const tabId = Math.random().toString(36).slice(2, 10);

  let channel = null;
  let ready = false;
  let info = null;
  let people = [];

  G.room = {
    tabId,
    get ready() { return ready; },
    get connected() { return !!channel; },
    people() { return people; },

    connect(handlers) {
      channel = sbClient.channel(TOPIC, {
        config: { presence: { key: tabId }, broadcast: { self: false } }
      });
      channel
        .on('presence', { event: 'sync' }, () => {
          people = Object.entries(channel.presenceState())
            .map(([key, metas]) => Object.assign({ key }, metas[metas.length - 1]));
          handlers.onPeople();
        })
        .on('broadcast', { event: 'game' }, ({ payload }) => handlers.onMessage(payload))
        .subscribe(status => {
          ready = status === 'SUBSCRIBED';
          if (ready && info) channel.track(info);
          handlers.onStatus();
        });
    },

    announce(next) {
      info = next;
      if (ready) channel.track(info);
    },

    send(message) {
      if (ready) channel.send({ type: 'broadcast', event: 'game', payload: message });
    },

    disconnect() {
      if (channel) sbClient.removeChannel(channel);
      channel = null;
      ready = false;
      info = null;
      people = [];
    }
  };
})();
