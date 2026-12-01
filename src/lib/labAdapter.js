/**
 * Adapts a `mount(stageEl, root) => cleanupFn` STEM Lab game into
 * gameonasher.com's `{ id, levels, mount(container, api) }` contract.
 */
export function wrapLabGame(id, mountFn, modeTitle = 'Interactive Lab') {
  return {
    id,
    levels: [modeTitle],
    mount(container) {
      const root = document.createElement('div');
      root.className = 'lab-game';
      const stageEl = document.createElement('div');
      stageEl.className = 'stage';
      root.appendChild(stageEl);
      container.appendChild(root);

      const cleanup = mountFn(stageEl, root);

      return {
        setLevel() {
          // Single-view interactive sandbox / progressive level mode
        },
        dispose() {
          if (typeof cleanup === 'function') cleanup();
          root.remove();
        },
      };
    },
  };
}
