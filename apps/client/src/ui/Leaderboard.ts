import type { LeaderboardEntry } from '@jinshi-snake/shared';

export class Leaderboard {
  constructor(private readonly element: HTMLElement) {}

  render(entries: LeaderboardEntry[], selfId: string): void {
    this.element.innerHTML = '<h2>Largest coils</h2>';
    entries.forEach((entry, index) => {
      const row = document.createElement('div');
      row.className = `leader-row${entry.id === selfId ? ' self' : ''}`;
      row.innerHTML = `<span>${index + 1}</span><span>${escapeHtml(entry.name)}${entry.kind === 'bot' ? ' 🤖' : ''}</span><span class="score">${Math.round(entry.mass)}</span>`;
      this.element.append(row);
    });
  }
}

function escapeHtml(value: string): string {
  const node = document.createElement('span');
  node.textContent = value;
  return node.innerHTML;
}
