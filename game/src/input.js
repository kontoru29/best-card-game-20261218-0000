// Lantern Duel — Nine Tides: mouse, touch and keyboard input.
//
// One delegated click listener on the stage routes everything by
// data-action / data-card-id / data-lane, so re-rendering the table
// never loses handlers. Keyboard mirrors the mouse exactly:
// 1-7 select a hand card (Surge and Run can grow the hand past five),
// Q/W/E play it to a lane, Space ends the
// turn, M mutes, H opens help, R rematches, Esc backs out.

export function attachInput(stage, handlers) {
  stage.addEventListener('click', (event) => {
    const actionEl = event.target.closest('[data-action]');
    if (actionEl) {
      handlers.onAction(actionEl.dataset.action, actionEl.dataset, actionEl);
      return;
    }
    const laneEl = event.target.closest('.lane');
    const cardEl = event.target.closest('.player-hand .card');
    if (cardEl) {
      handlers.onSelectCard(Number(cardEl.dataset.cardId), cardEl);
      return;
    }
    if (laneEl) {
      handlers.onLane(Number(laneEl.dataset.lane), laneEl);
    }
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '7') {
      handlers.onSelectIndex(Number(key) - 1);
    } else if (key === 'q' || key === 'w' || key === 'e') {
      handlers.onLane('qwe'.indexOf(key), null);
    } else if (key === ' ' || key === 'enter') {
      event.preventDefault();
      handlers.onAction('end-turn', {}, null);
    } else if (key === 'm') {
      handlers.onAction('mute', {}, null);
    } else if (key === 'h') {
      handlers.onAction('how', {}, null);
    } else if (key === 'r') {
      handlers.onAction('rematch', {}, null);
    } else if (key === 'escape') {
      handlers.onEscape();
    }
  });
}
